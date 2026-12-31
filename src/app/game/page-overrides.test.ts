/**
 * @vitest-environment jsdom
 *
 * GamePage unit tests (reroll, last-round banner, overrides, endGame, panels & exit).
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
    roundPhase: 'drawing' as const,
    currentMode: 'guess-title',
    currentQuestion: null,
    currentReveal: null,
    currentAnswers: [] as Array<{
      playerId: string;
      answer: string;
      isCorrect: boolean;
      pointsAwarded: number;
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
  headerProps: null as null | { onExit: () => void },
  phaseAreaProps: null as null | {
    onReroll: () => void;
    onNextRound: () => Promise<void>;
    onEndGame: () => void;
    onOverrideCorrect: () => void;
    onOverrideRedraw: () => void;
  },
  floatingProps: null as null | {
    onShowScoreboard: () => void;
    onShowSettings: () => void;
  },
  lastRoundBannerProps: null as null | {
    message: unknown;
    onDismiss: () => void;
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
vi.mock('@/components/game/GameBody', () => ({
  GameBody: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
}));
vi.mock('@/components/game/GameAction', () => ({
  GameActionsProvider: ({ children }: { children?: ReactNode }) =>
    createElement('div', null, children),
}));
vi.mock('@/components/game/GameHeader', () => ({
  GameHeader: (props: { onExit: () => void }) => {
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
vi.mock('@/components/game/GameFloatingActions', () => ({
  GameFloatingActions: (props: NonNullable<typeof mockState.floatingProps>) => {
    mockState.floatingProps = props;
    return createElement('div', { 'data-testid': 'floating-actions' });
  },
}));
vi.mock('@/components/game/Scoreboard', () => ({
  Scoreboard: ({ isOpen }: { isOpen: boolean }) =>
    createElement('div', {
      'data-testid': 'scoreboard',
      'data-open': String(isOpen),
    }),
}));
vi.mock('@/components/game/InGameSettingsPanel', () => ({
  InGameSettingsPanel: ({ isOpen }: { isOpen: boolean }) =>
    createElement('div', {
      'data-testid': 'settings-panel',
      'data-open': String(isOpen),
    }),
}));
vi.mock('@/components/game/DiceAnimation', () => ({
  DiceAnimation: ({ isVisible }: { isVisible: boolean }) =>
    createElement('div', {
      'data-testid': 'dice-animation',
      'data-visible': String(isVisible),
    }),
}));
vi.mock('@/components/game/LastRoundBanner', () => ({
  LastRoundBanner: (props: { message: unknown; onDismiss: () => void }) => {
    mockState.lastRoundBannerProps = props;
    return createElement('div', {
      'data-testid': 'last-round-banner',
      'data-active': String(Boolean(props.message)),
    });
  },
}));

import GamePage from './page';

describe('GamePage (overrides, banners, and overlays)', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    await i18n.changeLanguage('en');

    vi.useFakeTimers();
    mockState.router.push.mockClear();
    Object.values(mockState.coreRound).forEach((fn) => fn.mockClear());
    mockState.store.submitAnswer.mockClear();
    mockState.store.awardPoints.mockClear();
    mockState.store.endGame.mockClear();
    mockState.store.initSession.mockClear();
    mockState.store.currentRound = 1;
    mockState.store.config.targetRounds = 5;

    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    vi.useRealTimers();
    await act(async () => {
      root.unmount();
    });
    container.remove();
  });

  it('handles reroll animation timer and prevents duplicate rerolls', async () => {
    await act(async () => {
      root.render(createElement(GamePage));
    });

    await act(async () => {
      mockState.phaseAreaProps?.onReroll();
      mockState.phaseAreaProps?.onReroll();
    });
    expect(
      container
        .querySelector('[data-testid="dice-animation"]')
        ?.getAttribute('data-visible')
    ).toBe('true');

    await act(async () => {
      vi.advanceTimersByTime(2000);
    });
    expect(mockState.coreRound.skipBrokenSong).toHaveBeenCalledTimes(1);
    expect(
      container
        .querySelector('[data-testid="dice-animation"]')
        ?.getAttribute('data-visible')
    ).toBe('false');
  });

  it('shows last-round banner on final rotation and closes round on dismiss', async () => {
    mockState.store.config.targetRounds = 2;
    mockState.store.currentRound = 2;

    await act(async () => {
      root.render(createElement(GamePage));
    });

    await act(async () => {
      await mockState.phaseAreaProps?.onNextRound();
    });
    expect(
      container
        .querySelector('[data-testid="last-round-banner"]')
        ?.getAttribute('data-active')
    ).toBe('true');
    expect(mockState.coreRound.closeRound).not.toHaveBeenCalled();

    await act(async () => {
      mockState.lastRoundBannerProps?.onDismiss();
    });
    expect(mockState.coreRound.closeRound).toHaveBeenCalledTimes(1);
  });

  it('handles override actions and endGame', async () => {
    await act(async () => {
      root.render(createElement(GamePage));
    });

    await act(async () => {
      mockState.phaseAreaProps?.onOverrideCorrect();
    });
    expect(mockState.store.submitAnswer).toHaveBeenCalledWith(
      expect.objectContaining({
        playerId: 'p1',
        answer: 'override-correct',
        isCorrect: true,
        pointsAwarded: 5,
      })
    );
    expect(mockState.store.awardPoints).toHaveBeenCalledWith('p1', 5);

    await act(async () => {
      mockState.phaseAreaProps?.onOverrideRedraw();
    });
    expect(mockState.coreRound.closeRound).toHaveBeenCalledTimes(1);

    await act(async () => {
      mockState.phaseAreaProps?.onEndGame();
    });
    expect(mockState.store.endGame).toHaveBeenCalledWith('p2');
  });

  it('opens and confirms exit dialog, and toggles scoreboard/settings panels', async () => {
    await act(async () => {
      root.render(createElement(GamePage));
    });

    await act(async () => {
      mockState.floatingProps?.onShowScoreboard();
      mockState.floatingProps?.onShowSettings();
    });
    expect(
      container
        .querySelector('[data-testid="scoreboard"]')
        ?.getAttribute('data-open')
    ).toBe('true');
    expect(
      container
        .querySelector('[data-testid="settings-panel"]')
        ?.getAttribute('data-open')
    ).toBe('true');

    await act(async () => {
      mockState.headerProps?.onExit();
    });
    expect(container.querySelector('[role="dialog"]')).not.toBeNull();

    const confirmBtn = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes(i18n.t('game.page.exitConfirmAction'))
    );
    await act(async () => {
      confirmBtn?.click();
    });
    expect(mockState.store.initSession).toHaveBeenCalledTimes(1);
    expect(mockState.router.push).toHaveBeenCalledWith('/lobby');
  });
});
