/**
 * @vitest-environment jsdom
 *
 * GamePage unit tests (redirects & core round transitions).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import i18n from '@/i18n/config';

const mockState = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn() },
  coreRound: {
    drawCard: vi.fn(async () => {}),
    releaseSolution: vi.fn(async () => {}),
    endRoundWithoutAnswer: vi.fn(async () => {}),
    closeRound: vi.fn(async () => {}),
    skipBrokenSong: vi.fn(async () => {}),
  },
  store: {
    players: [
      { id: 'p1', name: 'Alice', score: 10, color: '#f00', avatar: '🎸' },
      { id: 'p2', name: 'Bob', score: 25, color: '#0f0', avatar: '🎤' },
    ],
    teams: [],
    config: {
      teamMode: 'individual' as const,
      endingCondition: 'rounds' as const,
      targetRounds: 5,
      targetPoints: 50,
      targetTimeMinutes: 10,
      timeLimitSeconds: 30,
      minPointsPerCorrect: 5,
      winCondition: 'points' as const,
      selectedModes: ['guess-title'],
      selectedPacks: ['all'],
    },
    currentRound: 1,
    roundPhase: 'drawing' as 'drawing' | 'question' | 'reveal' | 'scoring',
    currentMode: 'guess-title',
    currentQuestion: null,
    currentReveal: null,
    currentAnswers: [] as Array<{
      playerId: string;
      answer: string;
      isCorrect: boolean;
      pointsAwarded: number;
      answeredInSeconds?: number;
    }>,
    playedSongIds: [] as string[],
    turnOrder: ['p1', 'p2'],
    currentTurnIndex: 0,
    isGameOver: false,
    gameStartTime: null as number | null,
    advancePhase: vi.fn(),
    submitAnswer: vi.fn(),
    awardPoints: vi.fn(),
    endGame: vi.fn(),
    initSession: vi.fn(),
    sfxEnabled: false,
    sfxVolume: 0.5,
  },
  headerProps: null as null | { onTimeUp: () => void; onExit: () => void },
  phaseAreaProps: null as null | {
    onDraw: () => Promise<void>;
    onAnswered: (ok: boolean, pts: number, sec?: number) => void;
    onReveal: () => Promise<void>;
  },
}));

vi.mock('next/navigation', () => ({ useRouter: () => mockState.router }));
vi.mock('@/stores/game-store', () => ({ useGameStore: () => mockState.store }));
vi.mock('@/hooks/useCoreSession', () => ({
  useCoreRound: () => mockState.coreRound,
}));
vi.mock('@/hooks/useOrientation', () => ({
  useOrientation: () => ({ orientation: 'portrait', width: 390, height: 844 }),
}));
vi.mock('@/hooks/useGameAudioCues', () => ({ useGameAudioCues: vi.fn() }));
vi.mock('@/components/game/GameErrorBanner', () => ({
  GameErrorBanner: () => createElement('div'),
}));
vi.mock('@/components/game/FeedbackOverlay', () => ({
  FeedbackOverlay: () => createElement('div'),
}));
vi.mock('@/components/game/DiceAnimation', () => ({
  DiceAnimation: () => createElement('div'),
}));
vi.mock('@/components/game/LastRoundBanner', () => ({
  LastRoundBanner: () => createElement('div'),
}));
vi.mock('@/components/game/Scoreboard', () => ({
  Scoreboard: () => createElement('div'),
}));
vi.mock('@/components/game/InGameSettingsPanel', () => ({
  InGameSettingsPanel: () => createElement('div'),
}));
vi.mock('@/components/game/GameFloatingActions', () => ({
  GameFloatingActions: () => createElement('div'),
}));
vi.mock('@/components/game/GameBody', () => ({
  GameBody: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
}));
vi.mock('@/components/game/GameAction', () => ({
  GameActionsProvider: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
}));
vi.mock('@/components/game/GameHeader', () => ({
  GameHeader: (props: { onTimeUp: () => void; onExit: () => void }) => {
    mockState.headerProps = props;
    return createElement('div', { 'data-testid': 'game-header' });
  },
}));
vi.mock('@/components/game/GamePhaseArea', () => ({
  GamePhaseArea: (props: NonNullable<typeof mockState.phaseAreaProps>) => {
    mockState.phaseAreaProps = props;
    return createElement('div', { 'data-testid': 'phase-area' });
  },
}));

import GamePage from './page';

describe('GamePage', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    mockState.router.push.mockClear();
    mockState.router.replace.mockClear();
    Object.values(mockState.coreRound).forEach((fn) => fn.mockClear());
    mockState.store.advancePhase.mockClear();
    mockState.store.submitAnswer.mockClear();
    mockState.store.awardPoints.mockClear();
    mockState.store.currentRound = 1;
    mockState.store.roundPhase = 'drawing';
    mockState.store.isGameOver = false;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('redirects to /lobby and renders null when currentRound is 0', async () => {
    mockState.store.currentRound = 0;

    await act(async () => {
      root.render(createElement(GamePage));
    });

    expect(mockState.router.replace).toHaveBeenCalledWith('/lobby');
    expect(container.innerHTML).toBe('');
  });

  it('redirects to /game-over when isGameOver is true', async () => {
    mockState.store.isGameOver = true;

    await act(async () => {
      root.render(createElement(GamePage));
    });

    expect(mockState.router.push).toHaveBeenCalledWith('/game-over');
  });

  it('handles draw, answer, reveal, and timeout transitions', async () => {
    mockState.store.roundPhase = 'question';

    await act(async () => {
      root.render(createElement(GamePage));
    });

    await act(async () => {
      await mockState.phaseAreaProps?.onDraw();
    });
    expect(mockState.coreRound.drawCard).toHaveBeenCalledTimes(1);

    await act(async () => {
      mockState.phaseAreaProps?.onAnswered(true, 10, 4);
    });
    expect(mockState.store.submitAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        playerId: 'p1',
        isCorrect: true,
        pointsAwarded: 10,
        answeredInSeconds: 4,
      })
    );
    expect(mockState.store.awardPoints).toHaveBeenCalledWith('p1', 10);

    await act(async () => {
      mockState.phaseAreaProps?.onAnswered(false, 0, 9);
    });
    expect(mockState.store.awardPoints).toHaveBeenCalledTimes(1);

    await act(async () => {
      await mockState.phaseAreaProps?.onReveal();
    });
    expect(mockState.coreRound.releaseSolution).toHaveBeenCalledTimes(1);
    expect(mockState.store.advancePhase).toHaveBeenCalledWith('reveal');

    await act(async () => {
      mockState.headerProps?.onTimeUp();
    });
    expect(mockState.coreRound.endRoundWithoutAnswer).toHaveBeenCalledTimes(1);
    expect(mockState.store.advancePhase).toHaveBeenCalledWith('reveal');
  });
});
