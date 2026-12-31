// @vitest-environment jsdom
/**
 * The branches of the Timeline mode that the submission tests do not reach.
 *
 * WHAT: the answers that the base accepts, the removal of a year, the cheats,
 * the keyboard and the buttons of the footer.
 *
 * WHY the file is a file of its own: the mode carries the hardest state of
 * the shell, and the tests of the submission live in `TimelineMode.test.ts`.
 * The two files keep the state of the store apart from each other, and every
 * test starts from a known state.
 *
 * WHY the player of the song is a mock: the player is a component of its own
 * with its own tests. Here it only has to receive the media of the round.
 */
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TimelineMode } from './TimelineMode';
import { useGameStore } from '@/stores/game-store';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import type { AnswerResult, RoundQuestion } from '@/core/types';
import '@/i18n/config';

const service = vi.hoisted(() => ({
  submit: vi.fn(),
  applyCheat: vi.fn(),
  dropTimelineYear: vi.fn(),
}));
vi.mock('@/core/session-service', () => service);

const musicPlayer = vi.hoisted(() => ({
  props: [] as Record<string, unknown>[],
}));
vi.mock('../MusicPlayer', async () => {
  const { createElement: create } = await import('react');
  return {
    MusicPlayer: (props: Record<string, unknown>) => {
      musicPlayer.props.push(props);
      return create('div', { 'data-testid': 'music-player' });
    },
  };
});

/** The signature of the callback that reports the answer of the round. */
type OnAnswer = (
  isCorrect: boolean,
  pointsAwarded: number,
  answeredInSeconds?: number
) => void;

const YEARS = [1970, 1980, 1990];

const question: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'timeline',
  hints: [],
  options: [],
  identity: null,
  pointsPossible: 4,
  answersLocked: false,
  songId: 'example',
  media: {
    youtube: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    youtubeAlternatives: ['https://www.youtube.com/watch?v=altVideo1'],
    spotify: 'https://open.spotify.com/track/abc123',
    spotifyFreePreview: '/preview.mp3',
    amazonMusic: 'https://music.amazon.com/tracks/B0F3SFFFLQ',
    amazonPrimePreview: '/prime.mp3',
    coverLink: null,
    startSeconds: 0,
    endSeconds: 0,
  },
  context: { timelineYears: YEARS, genre: '', pack: null },
};

/** The result of an accepted answer of the base. */
function answerResult(overrides: Partial<AnswerResult> = {}): AnswerResult {
  return {
    score: {
      roundNumber: 1,
      isCorrect: true,
      pointsAwarded: 4,
      playerScore: 4,
      teamScore: null,
      phase: 'reveal',
    },
    feedback: {
      identity: { title: 'Example Song', artist: 'The Example', year: 1995 },
      genre: 'Pop',
      detail: { slot: 1, year: 1995 },
    },
    ...overrides,
  };
}

describe('TimelineMode branches', () => {
  let element: HTMLDivElement;
  let root: Root;
  let onAnswer: ReturnType<typeof vi.fn<OnAnswer>>;
  let onReveal: ReturnType<typeof vi.fn<() => void>>;
  let onReroll: ReturnType<typeof vi.fn<() => void>>;
  let addTimelineYear: ReturnType<typeof vi.fn<(year: number) => void>>;
  let removeTimelineYear: ReturnType<typeof vi.fn<(year: number) => void>>;
  let awardPoints: ReturnType<typeof vi.fn<(id: string, points: number) => void>>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    musicPlayer.props.length = 0;
    onAnswer = vi.fn<OnAnswer>();
    onReveal = vi.fn<() => void>();
    onReroll = vi.fn<() => void>();
    addTimelineYear = vi.fn<(year: number) => void>();
    removeTimelineYear = vi.fn<(year: number) => void>();
    awardPoints = vi.fn<(id: string, points: number) => void>();
    useGameStore.setState({
      timelineYears: YEARS,
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: false },
      turnOrder: ['p1'],
      currentTurnIndex: 0,
      addTimelineYear,
      removeTimelineYear,
      awardPoints,
    });
    element = document.createElement('div');
    document.body.appendChild(element);
    root = createRoot(element);
    await act(async () => {
      root.render(
        createElement(TimelineMode, { question, onAnswer, onReveal, onReroll })
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    element.remove();
  });

  /** Clicks the slot of the placement of the player. */
  async function selectSlot(slot = 0) {
    await act(async () => {
      element.querySelector<HTMLButtonElement>(`[data-slot="${slot}"]`)!.click();
    });
  }

  /** Clicks the button of the footer that reveals or continues. */
  async function clickMainAction() {
    await act(async () => {
      element.querySelector<HTMLButtonElement>('.phomu-primary-action')!.click();
    });
  }

  /** Presses a key on the window, as the keyboard of the table does. */
  async function pressKey(key: string, target?: HTMLElement) {
    await act(async () => {
      const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
      });
      (target ?? window).dispatchEvent(event);
    });
  }

  it('reports the points of a correct answer and adds the year to the timeline', async () => {
    service.submit.mockResolvedValueOnce(answerResult());
    await selectSlot();
    await clickMainAction();

    expect(service.submit).toHaveBeenCalledWith(
      { kind: 'timeline', slot: 0 },
      expect.any(Number)
    );
    expect(onAnswer).toHaveBeenCalledWith(true, 4, expect.any(Number));
    expect(addTimelineYear).toHaveBeenCalledWith(1995);
    expect(element.querySelector('.timeline-answer-card')).not.toBeNull();
  });

  it('removes a duplicated year from the timeline right away', async () => {
    service.submit.mockResolvedValueOnce(
      answerResult({
        feedback: {
          identity: { title: 'Example Song', artist: 'The Example', year: 1990 },
          genre: 'Pop',
          detail: { slot: 2, year: 1990, isDuplicate: true },
        },
      })
    );
    await selectSlot();
    await clickMainAction();

    expect(addTimelineYear).toHaveBeenCalledWith(1990);
    expect(removeTimelineYear).toHaveBeenCalledWith(1990);
  });

  it('offers the removal of a year and removes it when the base agrees', async () => {
    service.dropTimelineYear.mockResolvedValueOnce([]);
    service.submit.mockResolvedValueOnce(
      answerResult({
        feedback: {
          identity: { title: 'Example Song', artist: 'The Example', year: 1995 },
          genre: 'Pop',
          detail: { slot: 1, year: 1995, removalOffered: true },
        },
      })
    );
    await selectSlot();
    await clickMainAction();

    const removal = element.querySelector('details.timeline-removal');
    expect(removal).not.toBeNull();
    await act(async () => {
      element
        .querySelectorAll<HTMLButtonElement>('details.timeline-removal button')[1]!
        .click();
    });

    expect(service.dropTimelineYear).toHaveBeenCalledWith(1980);
    expect(removeTimelineYear).toHaveBeenCalledWith(1980);
    expect(element.querySelector('.timeline-removal')).toBeNull();
  });

  it('keeps the year when the base refuses the removal', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    service.dropTimelineYear.mockRejectedValueOnce(new Error('refused'));
    service.submit.mockResolvedValueOnce(
      answerResult({
        feedback: {
          identity: { title: 'Example Song', artist: 'The Example', year: 1995 },
          genre: 'Pop',
          detail: { slot: 1, year: 1995, removalOffered: true },
        },
      })
    );
    try {
      await selectSlot();
      await clickMainAction();
      await act(async () => {
        element
          .querySelectorAll<HTMLButtonElement>('details.timeline-removal button')[1]!
          .click();
      });

      expect(errorSpy).toHaveBeenCalled();
      expect(removeTimelineYear).not.toHaveBeenCalled();
      expect(element.querySelector('details.timeline-removal')).not.toBeNull();
    } finally {
      errorSpy.mockRestore();
    }
  });


  it('reveals the answer with the Enter key', async () => {
    service.submit.mockResolvedValueOnce(answerResult());
    await selectSlot();
    await pressKey('Enter');

    expect(service.submit).toHaveBeenCalledTimes(1);
    expect(onAnswer).toHaveBeenCalled();
  });

  it('moves the placement with the arrow keys and wraps around', async () => {
    await pressKey('ArrowDown');
    expect(
      element.querySelector('[data-slot="0"]')!.getAttribute('aria-pressed')
    ).toBe('true');

    await pressKey('ArrowUp');
    expect(
      element.querySelector('[data-slot="3"]')!.getAttribute('aria-pressed')
    ).toBe('true');
  });

  it('ignores the keyboard in a text field and on the other buttons', async () => {
    const input = document.createElement('input');
    element.appendChild(input);
    await pressKey('ArrowDown', input);
    expect(
      element.querySelector('[data-slot="0"]')!.getAttribute('aria-pressed')
    ).toBe('false');

    const action = element.querySelector<HTMLButtonElement>(
      '.phomu-primary-action'
    )!;
    await pressKey(' ', action);
    expect(service.submit).not.toHaveBeenCalled();
  });

  it('continues with the button of the footer after the answer', async () => {
    service.submit.mockResolvedValueOnce(answerResult());
    await selectSlot();
    await clickMainAction();
    await clickMainAction();

    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(service.submit).toHaveBeenCalledTimes(1);
  });

  it('asks the table for another song with the reroll button', async () => {
    await act(async () => {
      element.querySelector<HTMLButtonElement>('.timeline-reroll')!.click();
    });
    expect(onReroll).toHaveBeenCalledTimes(1);
  });

  it('hands the media of the round to the player', () => {
    const props = musicPlayer.props[0]!;
    expect(props.youtubeLink).toBe(question.media.youtube);
    expect(props.youtubeAlternatives).toEqual(
      question.media.youtubeAlternatives
    );
    expect(props.spotifyLink).toBe(question.media.spotify);
    expect(props.amazonMusicLink).toBe(question.media.amazonMusic);
    expect(props.blurred).toBe(true);
  });

  it('hands no media to the player that the catalogue does not carry', async () => {
    const bareQuestion: RoundQuestion = {
      ...question,
      media: {
        ...question.media,
        spotify: null,
        spotifyFreePreview: null,
        amazonMusic: null,
        amazonPrimePreview: null,
      },
    };
    await act(async () => {
      root.render(
        createElement(TimelineMode, {
          question: bareQuestion,
          onAnswer,
          onReveal,
          onReroll,
        })
      );
    });

    const props = musicPlayer.props[musicPlayer.props.length - 1]!;
    expect(props.spotifyLink).toBeUndefined();
    expect(props.spotifyFreePreview).toBeUndefined();
    expect(props.amazonMusicLink).toBeUndefined();
    expect(props.amazonPrimePreview).toBeUndefined();
  });

  it('shows no slot of the answer when the base names none', async () => {
    service.submit.mockResolvedValueOnce(
      answerResult({
        feedback: {
          identity: { title: 'Example Song', artist: 'The Example', year: 1995 },
          genre: 'Pop',
          detail: { year: 1995 },
        },
      })
    );
    await selectSlot();
    await clickMainAction();

    expect(
      element.querySelector('[data-slot="1"]')!.getAttribute('data-kind')
    ).not.toBe('correct');
  });

  it('does not move the placement after the reveal', async () => {
    service.submit.mockResolvedValueOnce(answerResult());
    await selectSlot();
    await clickMainAction();

    await act(async () => {
      element.querySelector<HTMLButtonElement>('[data-slot="2"]')!.click();
    });

    expect(
      element.querySelector('[data-slot="2"]')!.getAttribute('aria-pressed')
    ).toBe('false');
  });
});
