/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import type { GameMode } from '@/config/game-config';
import type { RoundQuestion } from '@/core/types';

const orientationState = vi.hoisted(() => ({ isLandscape: false }));

vi.mock('@/hooks/useOrientation', () => ({
  useOrientation: () => ({
    orientation: orientationState.isLandscape ? 'landscape' : 'portrait',
    isLandscape: orientationState.isLandscape,
    isPortrait: !orientationState.isLandscape,
    isMeasured: true,
  }),
}));

function makeMockMode(testId: string) {
  return function MockMode(props: {
    onAnswer: (
      isCorrect: boolean,
      points: number,
      answeredInSeconds?: number
    ) => void;
  }) {
    return createElement(
      'button',
      {
        type: 'button',
        'data-testid': testId,
        onClick: () => props.onAnswer(true, 100, 4),
      },
      testId
    );
  };
}

vi.mock('./modes/SurvivorMode', () => ({
  SurvivorMode: makeMockMode('mode-survivor'),
}));
vi.mock('./modes/VibeCheckMode', () => ({
  VibeCheckMode: makeMockMode('mode-vibe-check'),
}));
vi.mock('./modes/HintMasterMode', () => ({
  HintMasterMode: makeMockMode('mode-hint-master'),
}));
vi.mock('./modes/TimelineMode', () => ({
  TimelineMode: makeMockMode('mode-timeline'),
}));
vi.mock('./modes/LyricsMode', () => ({
  LyricsMode: makeMockMode('mode-lyrics'),
}));
vi.mock('./modes/CoverConfusionMode', () => ({
  CoverConfusionMode: makeMockMode('mode-cover-confusion'),
}));

import { QuestionPhase } from './QuestionPhase';

function makeQuestion(mode: GameMode): RoundQuestion {
  return {
    phase: 'question',
    roundNumber: 1,
    mode,
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    options: ['a', 'b', 'c', 'd'],
    identity: null,
    pointsPossible: 100,
    answersLocked: false,
    songId: 'song-1',
    media: {
      youtube: 'dQw4w9WgXcQ',
      youtubeAlternatives: [],
      spotify: null,
      spotifyFreePreview: null,
      amazonMusic: null,
      amazonPrimePreview: null,
      coverLink: null,
      startSeconds: 0,
      endSeconds: 30,
    },
    context: {
      timelineYears: [1980, 1990],
      genre: 'Pop',
      pack: 'Global Hits',
    },
  };
}

describe('QuestionPhase', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    orientationState.isLandscape = false;
    await i18n.changeLanguage('en');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const allModes: GameMode[] = [
    'survivor',
    'vibe-check',
    'hint-master',
    'timeline',
    'lyrics',
    'cover-confusion',
  ];

  it.each(allModes)('renders the matching mode component for %s', (mode) => {
    const onAnswered = vi.fn();
    act(() => {
      root.render(
        createElement(QuestionPhase, {
          question: makeQuestion(mode),
          currentMode: mode,
          onAnswered,
          onReveal: vi.fn(),
        })
      );
    });

    const phaseEl = container.querySelector('.question-phase');
    expect(phaseEl?.getAttribute('data-mode')).toBe(mode);
    const modeButton = container.querySelector(
      `[data-testid="mode-${mode}"]`
    ) as HTMLButtonElement | null;
    expect(modeButton).not.toBeNull();

    act(() => modeButton!.click());
    expect(onAnswered).toHaveBeenCalledWith(true, 100, 4);
  });

  it('shows the generic reveal button only for survivor, vibe-check, and hint-master', () => {
    const revealLabel = i18n.t('game.question.allDoneReveal');
    for (const mode of ['survivor', 'vibe-check', 'hint-master'] as const) {
      const onReveal = vi.fn();
      act(() => {
        root.render(
          createElement(QuestionPhase, {
            question: makeQuestion(mode),
            currentMode: mode,
            onAnswered: vi.fn(),
            onReveal,
          })
        );
      });
      const revealBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.includes(revealLabel)
      );
      expect(revealBtn).toBeDefined();
      act(() => revealBtn!.click());
      expect(onReveal).toHaveBeenCalledTimes(1);
    }

    for (const mode of ['timeline', 'lyrics', 'cover-confusion'] as const) {
      act(() => {
        root.render(
          createElement(QuestionPhase, {
            question: makeQuestion(mode),
            currentMode: mode,
            onAnswered: vi.fn(),
            onReveal: vi.fn(),
          })
        );
      });
      const revealBtn = Array.from(container.querySelectorAll('button')).find(
        (b) => b.textContent?.includes(revealLabel)
      );
      expect(revealBtn).toBeUndefined();
    }
  });

  it('shows the reroll button when onReroll is passed except in timeline mode', () => {
    const rerollLabel = i18n.t('game.question.reroll');
    const onReroll = vi.fn();

    act(() => {
      root.render(
        createElement(QuestionPhase, {
          question: makeQuestion('survivor'),
          currentMode: 'survivor',
          onAnswered: vi.fn(),
          onReveal: vi.fn(),
          onReroll,
        })
      );
    });
    const rerollBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(rerollLabel)
    );
    expect(rerollBtn).toBeDefined();
    act(() => rerollBtn!.click());
    expect(onReroll).toHaveBeenCalledTimes(1);

    act(() => {
      root.render(
        createElement(QuestionPhase, {
          question: makeQuestion('timeline'),
          currentMode: 'timeline',
          onAnswered: vi.fn(),
          onReveal: vi.fn(),
          onReroll,
        })
      );
    });
    expect(
      Array.from(container.querySelectorAll('button')).find((b) =>
        b.textContent?.includes(rerollLabel)
      )
    ).toBeUndefined();
  });

  it('uses max-w-none in landscape or timeline mode and max-w-2xl in portrait non-timeline', () => {
    act(() => {
      root.render(
        createElement(QuestionPhase, {
          question: makeQuestion('survivor'),
          currentMode: 'survivor',
          onAnswered: vi.fn(),
          onReveal: vi.fn(),
        })
      );
    });
    expect(container.querySelector('.question-phase')?.className).toContain(
      'max-w-2xl'
    );

    orientationState.isLandscape = true;
    act(() => {
      root.render(
        createElement(QuestionPhase, {
          question: makeQuestion('survivor'),
          currentMode: 'survivor',
          onAnswered: vi.fn(),
          onReveal: vi.fn(),
        })
      );
    });
    expect(container.querySelector('.question-phase')?.className).toContain(
      'max-w-none'
    );
  });
});
