/** @vitest-environment jsdom */
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '@/i18n/config';
import type { RoundQuestion, RoundReveal } from '@/core/types';
import type { GameConfig } from '@/types/game-state';

vi.mock('./DrawingPhase', () => ({
  DrawingPhase: (props: { pilotName?: string; onDraw: () => void }) =>
    createElement(
      'button',
      {
        type: 'button',
        'data-testid': 'drawing-phase',
        onClick: props.onDraw,
      },
      props.pilotName ?? 'no-pilot'
    ),
}));

vi.mock('./QuestionPhase', () => ({
  QuestionPhase: (props: { currentMode: string; onReveal: () => void }) =>
    createElement(
      'button',
      {
        type: 'button',
        'data-testid': 'question-phase',
        onClick: props.onReveal,
      },
      props.currentMode
    ),
}));

vi.mock('./RevealPhase', () => ({
  RevealPhase: (props: { song: { title: string }; onNextRound: () => void }) =>
    createElement(
      'button',
      {
        type: 'button',
        'data-testid': 'reveal-phase',
        onClick: props.onNextRound,
      },
      props.song.title
    ),
}));

import { GamePhaseArea } from './GamePhaseArea';

const baseConfig: GameConfig = {
  selectedModes: ['timeline'],
  selectedPacks: ['Global Hits'],
  teamMode: 'individual',
  deviceMode: 'pass-the-phone',
  endingCondition: 'points',
  targetPoints: 1000,
  targetRounds: 10,
  targetTimeMinutes: 30,
  winCondition: 1000,
  timeLimitSeconds: null,
  difficulty: 'medium',
  roundsToPlay: 10,
  timelineMaxPoints: 100,
  timeDecayEnabled: false,
  timeDecayGraceSeconds: 5,
  timeDecayStepSeconds: 5,
  timeDecayStepPoints: 10,
  minPointsPerCorrect: 10,
  overrideGovernance: 'host',
  hintReleasePolicy: 'auto-publish',
  aiQueueStrategy: 'queue-retry-pending',
  chipsEnabled: false,
  noCheatMode: false,
  onlyQRCompatible: false,
};

const sampleQuestion: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'timeline',
  hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
  options: [],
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
    timelineYears: [1980],
    genre: 'Pop',
    pack: 'Global Hits',
  },
};

const sampleReveal: RoundReveal = {
  phase: 'reveal',
  roundNumber: 1,
  mode: 'timeline',
  title: 'Never Gonna Give You Up',
  artist: 'Rick Astley',
  year: 1987,
  isCorrect: true,
  pointsAwarded: 100,
  timelineYears: [1980, 1987],
  song: {
    id: 'song-1',
    title: 'Never Gonna Give You Up',
    artist: 'Rick Astley',
    year: 1987,
    genre: 'Pop',
    mood: ['Dance Floor'],
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    lyrics: null,
    isOneHitWonder: false,
    links: { youtube: 'dQw4w9WgXcQ' },
  },
};

describe('GamePhaseArea', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function renderArea(
    overrides: Partial<Parameters<typeof GamePhaseArea>[0]> = {}
  ) {
    act(() => {
      root.render(
        createElement(GamePhaseArea, {
          roundPhase: 'drawing',
          currentMode: 'timeline',
          currentQuestion: null,
          currentReveal: null,
          currentAnswers: [],
          players: [],
          teams: [],
          config: baseConfig,
          isGameOver: false,
          playedSongIds: [],
          pilotName: 'Alice',
          onDraw: vi.fn(),
          onAnswered: vi.fn(),
          onReveal: vi.fn(),
          onReroll: vi.fn(),
          onNextRound: vi.fn(),
          onEndGame: vi.fn(),
          onOverrideCorrect: vi.fn(),
          onOverrideRedraw: vi.fn(),
          ...overrides,
        })
      );
    });
  }

  it('renders DrawingPhase when roundPhase is drawing and forwards onDraw', () => {
    const onDraw = vi.fn();
    renderArea({ roundPhase: 'drawing', pilotName: 'Alice', onDraw });

    const btn = container.querySelector(
      '[data-testid="drawing-phase"]'
    ) as HTMLButtonElement | null;
    expect(btn).not.toBeNull();
    expect(btn?.textContent).toBe('Alice');
    act(() => btn!.click());
    expect(onDraw).toHaveBeenCalledTimes(1);
  });

  it('renders game over and redirecting text when roundPhase is scoring', () => {
    renderArea({ roundPhase: 'scoring' });

    expect(container.textContent).toContain(i18n.t('game.page.gameOver'));
    expect(container.textContent).toContain(i18n.t('game.page.redirecting'));
  });

  it('renders QuestionPhase visibly during question and locked-in phases', () => {
    renderArea({
      roundPhase: 'question',
      currentMode: 'timeline',
      currentQuestion: sampleQuestion,
    });

    const main = container.querySelector('main');
    expect(main?.className).toContain('overflow-hidden');
    const qBtn = container.querySelector('[data-testid="question-phase"]');
    expect(qBtn).not.toBeNull();
    expect((qBtn?.parentElement as HTMLElement | null)?.style.display).not.toBe(
      'none'
    );
    expect(container.querySelector('[data-testid="reveal-phase"]')).toBeNull();
  });

  it('keeps QuestionPhase mounted with display:none and renders RevealPhase during reveal', () => {
    const onNextRound = vi.fn();
    renderArea({
      roundPhase: 'reveal',
      currentMode: 'timeline',
      currentQuestion: sampleQuestion,
      currentReveal: sampleReveal,
      onNextRound,
    });

    const main = container.querySelector('main');
    expect(main?.className).toContain('overflow-y-auto');

    const qBtn = container.querySelector('[data-testid="question-phase"]');
    expect(qBtn).not.toBeNull();
    expect((qBtn?.parentElement as HTMLElement | null)?.style.display).toBe(
      'none'
    );

    const rBtn = container.querySelector(
      '[data-testid="reveal-phase"]'
    ) as HTMLButtonElement | null;
    expect(rBtn).not.toBeNull();
    expect(rBtn?.textContent).toBe('Never Gonna Give You Up');
    act(() => rBtn!.click());
    expect(onNextRound).toHaveBeenCalledTimes(1);
  });

  it('does not render RevealPhase when currentReveal.song is missing', () => {
    renderArea({
      roundPhase: 'reveal',
      currentMode: 'survivor',
      currentQuestion: sampleQuestion,
      currentReveal: null,
    });

    expect(
      container.querySelector('[data-testid="question-phase"]')
    ).not.toBeNull();
    expect(container.querySelector('[data-testid="reveal-phase"]')).toBeNull();
  });
});
