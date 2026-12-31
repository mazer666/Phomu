// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { AnswerResult, RoundQuestion } from '@/core/types';
import { LyricsMode } from './LyricsMode';

const service = vi.hoisted(() => ({
  submit: vi.fn(),
}));

vi.mock('@/core/session-service', () => service);

const lyricsQuestion: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'lyrics',
  hints: [],
  options: [
    'Real lyric line one',
    'Invented fake lyric line',
    'Real lyric line two',
    'Real lyric line three',
  ],
  identity: { title: 'Lyric Song', artist: 'Lyric Artist', year: 2001 },
  pointsPossible: 4,
  answersLocked: false,
  songId: 'lyrics-1',
  media: {
    youtube: 'https://youtu.be/lyrics1',
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: null,
    startSeconds: 0,
    endSeconds: 30,
  },
  context: { timelineYears: [], genre: 'Pop', pack: null },
};

const bonusQuestion: RoundQuestion = {
  ...lyricsQuestion,
  options: [],
};

const lyricsResult: AnswerResult = {
  score: {
    roundNumber: 1,
    isCorrect: true,
    pointsAwarded: 4,
    playerScore: 4,
    teamScore: null,
    phase: 'question',
  },
  feedback: {
    identity: { title: 'Lyric Song', artist: 'Lyric Artist', year: 2001 },
    genre: 'Pop',
    detail: { inventedLine: 'Invented fake lyric line' },
  },
};

function findButtonByText(
  container: HTMLElement,
  text: string
): HTMLButtonElement {
  const buttons = Array.from(container.querySelectorAll('button'));
  const match = buttons.find((button) => button.textContent?.includes(text));
  if (!match) {
    throw new Error(`Button containing "${text}" not found`);
  }
  return match;
}

describe('LyricsMode', () => {
  let element: HTMLDivElement;
  let root: Root;
  let anchorScript: HTMLScriptElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.resetAllMocks();
    anchorScript = document.createElement('script');
    document.head.appendChild(anchorScript);
    element = document.createElement('div');
    document.body.appendChild(element);
    root = createRoot(element);
  });

  afterEach(() => {
    act(() => root.unmount());
    element.remove();
    anchorScript.remove();
  });

  it('renders all 4 options without marking the fake line before confirmation', async () => {
    await act(async () => {
      root.render(
        createElement(LyricsMode, {
          question: lyricsQuestion,
          onAnswer: vi.fn(),
          onReveal: vi.fn(),
        })
      );
    });

    for (const option of lyricsQuestion.options) {
      expect(element.textContent).toContain(option);
    }
    expect(element.textContent).not.toContain(i18n.t('modes.lyrics.fakeLine'));
    expect(element.textContent).not.toContain(i18n.t('modes.lyrics.confirm'));
  });

  it('submits the selected line, marks the invented line, and calls callbacks', async () => {
    const onAnswer = vi.fn();
    const onReveal = vi.fn();
    service.submit.mockResolvedValueOnce(lyricsResult);

    await act(async () => {
      root.render(
        createElement(LyricsMode, {
          question: lyricsQuestion,
          onAnswer,
          onReveal,
        })
      );
    });

    act(() => {
      findButtonByText(element, 'Invented fake lyric line').click();
    });

    await act(async () => {
      findButtonByText(element, i18n.t('modes.lyrics.confirm')).click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'lyrics',
      line: 'Invented fake lyric line',
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 4);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(element.textContent).toContain(i18n.t('modes.lyrics.fakeLine'));
    expect(element.textContent).toContain(i18n.t('modes.lyrics.correct'));
  });

  it('ignores a second confirm click after revealing has started while pending', async () => {
    service.submit.mockImplementation(() => new Promise(() => undefined));

    await act(async () => {
      root.render(
        createElement(LyricsMode, {
          question: lyricsQuestion,
          onAnswer: vi.fn(),
          onReveal: vi.fn(),
        })
      );
    });

    act(() => {
      findButtonByText(element, 'Real lyric line one').click();
    });

    await act(async () => {
      findButtonByText(element, i18n.t('modes.lyrics.confirm')).click();
    });

    await act(async () => {
      findButtonByText(element, i18n.t('modes.lyrics.confirm')).click();
    });

    expect(service.submit).toHaveBeenCalledTimes(1);
  });

  it('renders the bonus round when no lyric options exist and submits claim', async () => {
    const onAnswer = vi.fn();
    const onReveal = vi.fn();
    service.submit.mockResolvedValueOnce({
      ...lyricsResult,
      score: { ...lyricsResult.score, pointsAwarded: 2 },
    });

    await act(async () => {
      root.render(
        createElement(LyricsMode, {
          question: bonusQuestion,
          onAnswer,
          onReveal,
        })
      );
    });

    expect(element.textContent).toContain(i18n.t('modes.lyrics.bonusTitle'));

    await act(async () => {
      findButtonByText(element, i18n.t('modes.lyrics.bonusClaim')).click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'lyrics-bonus',
      claimed: true,
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 2);
    expect(onReveal).toHaveBeenCalledTimes(1);
    expect(element.textContent).toContain(
      i18n.t('modes.lyrics.waitingForReveal')
    );
  });
});
