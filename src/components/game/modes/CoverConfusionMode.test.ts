// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';
import type { AnswerResult, RoundQuestion } from '@/core/types';
import { CoverConfusionMode } from './CoverConfusionMode';

const service = vi.hoisted(() => ({
  submit: vi.fn(),
}));

vi.mock('@/core/session-service', () => service);

const baseQuestion: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'cover-confusion',
  hints: ['First hint about the original', 'Second hint about the year'],
  options: ['Original Artist', 'Wrong Artist A', 'Wrong Artist B'],
  identity: null,
  pointsPossible: 5,
  answersLocked: false,
  songId: 'cover-1',
  media: {
    youtube: 'https://youtu.be/original',
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: 'https://youtu.be/cover',
    startSeconds: 0,
    endSeconds: 30,
  },
  context: { timelineYears: [], genre: 'Rock', pack: null },
};

const correctResult: AnswerResult = {
  score: {
    roundNumber: 1,
    isCorrect: true,
    pointsAwarded: 5,
    playerScore: 5,
    teamScore: null,
    phase: 'question',
  },
  feedback: {
    identity: {
      title: 'Secret Song',
      artist: 'Original Artist',
      year: 1984,
    },
    genre: 'Rock',
    detail: {},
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

describe('CoverConfusionMode', () => {
  let element: HTMLDivElement;
  let root: Root;
  let anchorScript: HTMLScriptElement;

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.clearAllMocks();
    anchorScript = document.createElement('script');
    document.head.appendChild(anchorScript);
    element = document.createElement('div');
    document.body.appendChild(element);
    root = createRoot(element);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    act(() => root.unmount());
    element.remove();
    anchorScript.remove();
  });

  it('does not leak the song identity before the player answers', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9); // who-is-it

    await act(async () => {
      root.render(
        createElement(CoverConfusionMode, {
          question: baseQuestion,
          onAnswer: vi.fn(),
        })
      );
    });

    expect(element.textContent).not.toContain('Secret Song');
    expect(element.textContent).not.toContain('Original Artist');
    expect(element.textContent).toContain(
      i18n.t('modes.cover-confusion.variationWhoIsIt')
    );
  });

  it('supports hint progression up to multiple-choice and submits the picked artist', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9); // who-is-it
    const onAnswer = vi.fn();
    service.submit.mockResolvedValueOnce({
      ...correctResult,
      score: { ...correctResult.score, pointsAwarded: 2 },
    });

    await act(async () => {
      root.render(
        createElement(CoverConfusionMode, {
          question: baseQuestion,
          onAnswer,
        })
      );
    });

    // 1st hint
    act(() => {
      findButtonByText(element, '4').click();
    });
    expect(element.textContent).toContain(baseQuestion.hints[0]);
    expect(element.textContent).not.toContain(baseQuestion.hints[1]);

    // 2nd hint
    act(() => {
      findButtonByText(element, '3').click();
    });
    expect(element.textContent).toContain(baseQuestion.hints[1]);

    // 3rd hint -> multiple choice
    act(() => {
      findButtonByText(element, '2').click();
    });
    for (const artist of baseQuestion.options) {
      expect(element.textContent).toContain(artist);
    }

    await act(async () => {
      findButtonByText(element, 'Original Artist').click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'cover-confusion',
      hintsUsed: 3,
      pickedArtist: 'Original Artist',
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 2);
    expect(element.textContent).toContain(
      i18n.t('modes.cover-confusion.correct')
    );
  });

  it('handles self-assessment and triggers onReveal from the continue button', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.9); // who-is-it
    const onAnswer = vi.fn();
    const onReveal = vi.fn();
    service.submit.mockResolvedValueOnce(correctResult);

    await act(async () => {
      root.render(
        createElement(CoverConfusionMode, {
          question: baseQuestion,
          onAnswer,
          onReveal,
        })
      );
    });

    act(() => {
      findButtonByText(element, '5').click();
    });

    await act(async () => {
      findButtonByText(element, i18n.t('modes.cover-confusion.yes')).click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'cover-confusion',
      hintsUsed: 0,
      selfAssess: true,
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 5);
    expect(element.textContent).toContain('Original Artist');

    act(() => {
      findButtonByText(element, i18n.t('modes.continue')).click();
    });
    expect(onReveal).toHaveBeenCalledTimes(1);
  });

  it('submits the original-or-cover variation choice', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1); // original-or-cover
    const onAnswer = vi.fn();
    service.submit.mockResolvedValueOnce({
      ...correctResult,
      score: { ...correctResult.score, pointsAwarded: 3 },
    });

    await act(async () => {
      root.render(
        createElement(CoverConfusionMode, {
          question: baseQuestion,
          onAnswer,
        })
      );
    });

    await act(async () => {
      findButtonByText(
        element,
        i18n.t('modes.cover-confusion.coverButton')
      ).click();
    });

    expect(service.submit).toHaveBeenCalledWith({
      kind: 'cover-confusion-variation',
      guessCover: true,
    });
    expect(onAnswer).toHaveBeenCalledWith(true, 3);
  });

  it('does not show the label of the cover version any more (GAP-011)', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1); // original-or-cover

    await act(async () => {
      root.render(
        createElement(CoverConfusionMode, {
          question: baseQuestion,
          onAnswer: vi.fn(),
        })
      );
    });

    // No song of the catalogue carries a cover link, therefore the label
    // "COVER-VERSION AKTIV" was never shown and is gone with its key.
    expect(i18n.exists('modes.cover-confusion.coverActive')).toBe(false);
    expect(element.textContent).not.toContain('COVER-VERSION');
    expect(element.textContent).not.toContain('COVER VERSION');
  });

  it.each<string | null>([null, undefined as unknown as string | null, ''])(
    'never chooses original-or-cover when coverLink is %s',
    async (coverLink) => {
      vi.spyOn(Math, 'random').mockReturnValue(0.1); // would pick original-or-cover if coverLink existed

      const questionWithoutCover: RoundQuestion = {
        ...baseQuestion,
        media: {
          ...baseQuestion.media,
          coverLink,
        },
      };

      await act(async () => {
        root.render(
          createElement(CoverConfusionMode, {
            question: questionWithoutCover,
            onAnswer: vi.fn(),
          })
        );
      });

      expect(element.textContent).toContain(
        i18n.t('modes.cover-confusion.variationWhoIsIt')
      );
      expect(element.textContent).not.toContain(
        i18n.t('modes.cover-confusion.variationCoverOrOriginal')
      );
      expect(element.textContent).not.toContain(
        i18n.t('modes.cover-confusion.coverButton')
      );
    }
  );
});
