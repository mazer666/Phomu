// @vitest-environment jsdom
/**
 * The cheats of the Timeline mode.
 *
 * WHAT: the decade hint and the joker — the two cheats the mode offers, with
 * the points they cost and the state they leave behind.
 *
 * WHY the file is a file of its own: the cheats carry their own state and
 * their own rules, and the tests of the round live in
 * `TimelineMode-branches.test.ts`.
 *
 * WHY the player of the song is a mock: the player is a component of its own
 * with its own tests. Here it only has to receive the media of the round.
 */
import { beforeEach, afterEach, describe, it, expect, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { TimelineMode } from './TimelineMode';
import { TIMELINE_CHEAT_PENALTIES } from './timeline-logic';
import { useGameStore } from '@/stores/game-store';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import type { RoundQuestion } from '@/core/types';
import '@/i18n/config';
import i18n from '@/i18n/config';

const service = vi.hoisted(() => ({
  submit: vi.fn(),
  applyCheat: vi.fn(),
  dropTimelineYear: vi.fn(),
}));
vi.mock('@/core/session-service', () => service);

vi.mock('../MusicPlayer', async () => {
  const { createElement: create } = await import('react');
  return {
    MusicPlayer: () => create('div', { 'data-testid': 'music-player' }),
  };
});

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
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: null,
    startSeconds: 0,
    endSeconds: 0,
  },
  context: { timelineYears: [1970, 1980, 1990], genre: '', pack: null },
};

describe('TimelineMode cheats', () => {
  let element: HTMLDivElement;
  let root: Root;
  let awardPoints: ReturnType<typeof vi.fn<(id: string, points: number) => void>>;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    awardPoints = vi.fn<(id: string, points: number) => void>();
    useGameStore.setState({
      timelineYears: question.context.timelineYears,
      config: { ...DEFAULT_GAME_CONFIG, noCheatMode: false },
      turnOrder: ['p1'],
      currentTurnIndex: 0,
      awardPoints,
    });
    element = document.createElement('div');
    document.body.appendChild(element);
    root = createRoot(element);
    await act(async () => {
      root.render(
        createElement(TimelineMode, { question, onAnswer: vi.fn() })
      );
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    element.remove();
  });

  /** The button of a cheat of the header. */
  function cheatButton(key: 'modes.timeline.decadeHintShort' | 'modes.timeline.jokerShort') {
    return Array.from(element.querySelectorAll('button')).find((btn) =>
      btn.textContent?.includes(i18n.t(key))
    )!;
  }

  /** The outcome of the base that grants a decade. */
  function decadeOutcome(decadeHint: number | null) {
    return {
      penalty: TIMELINE_CHEAT_PENALTIES['timeline-decade-hint'],
      decadeHint,
      jokerSlot: null,
      options: [],
      identity: null,
    };
  }

  /** The outcome of the base that grants the joker. */
  function jokerOutcome(jokerSlot: number | null) {
    return {
      penalty: TIMELINE_CHEAT_PENALTIES['timeline-joker'],
      decadeHint: null,
      jokerSlot,
      options: [],
      identity: null,
    };
  }

  it('takes a slot away with the joker and charges the player', async () => {
    service.applyCheat.mockResolvedValueOnce(jokerOutcome(1));

    await act(async () => {
      cheatButton('modes.timeline.jokerShort').click();
    });

    expect(awardPoints).toHaveBeenCalledWith(
      'p1',
      TIMELINE_CHEAT_PENALTIES['timeline-joker']
    );
    expect(
      element.querySelector('[data-slot="1"]')?.getAttribute('data-kind')
    ).toBe('joker');
    expect(
      element.querySelector<HTMLButtonElement>('[data-slot="1"]')!.disabled
    ).toBe(true);
  });

  it('charges nothing when the base grants no slot for the joker', async () => {
    service.applyCheat.mockResolvedValueOnce(jokerOutcome(null));

    await act(async () => {
      cheatButton('modes.timeline.jokerShort').click();
    });

    // WHY the assertion: a joker without a slot gives the table nothing, and
    // the player must not pay for it.
    expect(awardPoints).not.toHaveBeenCalled();
  });

  it('takes the placement away when the joker takes its slot', async () => {
    service.applyCheat.mockResolvedValueOnce(jokerOutcome(1));
    await act(async () => {
      element.querySelector<HTMLButtonElement>('[data-slot="1"]')!.click();
    });

    await act(async () => {
      cheatButton('modes.timeline.jokerShort').click();
    });

    expect(
      element.querySelector('[data-slot="1"]')!.getAttribute('aria-pressed')
    ).toBe('false');
  });

  it('shows the decade hint after the cheat', async () => {
    service.applyCheat.mockResolvedValueOnce(decadeOutcome(1980));

    await act(async () => {
      cheatButton('modes.timeline.decadeHintShort').click();
    });

    expect(element.querySelector('.timeline-decade-hint')).not.toBeNull();
    expect(awardPoints).toHaveBeenCalledWith(
      'p1',
      TIMELINE_CHEAT_PENALTIES['timeline-decade-hint']
    );
  });

  it('buys a cheat without a decade without a hint of its own', async () => {
    service.applyCheat.mockResolvedValueOnce(decadeOutcome(null));

    await act(async () => {
      cheatButton('modes.timeline.decadeHintShort').click();
    });

    // WHY the assertion: the badge of the cheat is there, but the hint of a
    // decade that the base did not name stays empty.
    expect(element.querySelector('.timeline-decade-hint')).not.toBeNull();
    expect(
      element.querySelector('.timeline-decade-hint')!.textContent!.trim()
    ).toBe('');
    expect(awardPoints).toHaveBeenCalledWith(
      'p1',
      TIMELINE_CHEAT_PENALTIES['timeline-decade-hint']
    );
  });

  it('shows the generic hint for a decade that the base did not cover', async () => {
    service.applyCheat.mockResolvedValueOnce(decadeOutcome(1940));

    await act(async () => {
      cheatButton('modes.timeline.decadeHintShort').click();
    });

    expect(element.querySelector('.timeline-decade-hint')!.textContent).toContain(
      '1940'
    );
  });

  it('reports a cheat that the base refuses', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      service.applyCheat.mockRejectedValueOnce(new Error('cheat failed'));
      await act(async () => {
        cheatButton('modes.timeline.jokerShort').click();
      });

      expect(errorSpy).toHaveBeenCalled();
      expect(awardPoints).not.toHaveBeenCalled();
    } finally {
      errorSpy.mockRestore();
    }
  });
});
