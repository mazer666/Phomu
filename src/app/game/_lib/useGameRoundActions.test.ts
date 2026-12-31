/**
 * @vitest-environment jsdom
 *
 * useGameRoundActions hook tests.
 *
 * Verifies the three guards of the round actions: the banner of the last
 * round (its timer and its deduplication), the timeout of a round that is
 * no longer in the phase of the question, and the double click on the
 * reroll of a broken song.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, createElement, useEffect } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { GameConfig, PlayerAnswer, RoundPhase } from '@/types/game-state';
import type { Player } from '@/types/player';
import { LAST_ROUND_MESSAGES } from '@/utils/last-round-messages';

vi.mock('@/utils/last-round-messages', async () => {
  const actual = await vi.importActual<
    typeof import('@/utils/last-round-messages')
  >('@/utils/last-round-messages');
  return {
    ...actual,
    pickLastRoundMessage: vi.fn(() => actual.LAST_ROUND_MESSAGES[0]),
  };
});

import { pickLastRoundMessage } from '@/utils/last-round-messages';
import {
  useGameRoundActions,
  type UseGameRoundActionsOptions,
} from './useGameRoundActions';

type RoundActions = ReturnType<typeof useGameRoundActions>;

function createConfig(overrides: Partial<GameConfig> = {}): GameConfig {
  return {
    selectedModes: ['mix-tape'],
    selectedPacks: ['rock'],
    teamMode: 'individual',
    deviceMode: 'pass-the-phone',
    endingCondition: 'rounds',
    targetPoints: 10,
    targetRounds: 2,
    targetTimeMinutes: 20,
    winCondition: 10,
    timeLimitSeconds: 30,
    difficulty: 'all',
    roundsToPlay: 10,
    timelineMaxPoints: 10,
    timeDecayEnabled: false,
    timeDecayGraceSeconds: 10,
    timeDecayStepSeconds: 5,
    timeDecayStepPoints: 1,
    minPointsPerCorrect: 1,
    overrideGovernance: 'host',
    hintReleasePolicy: 'auto-publish',
    aiQueueStrategy: 'fail-fast',
    chipsEnabled: false,
    noCheatMode: false,
    onlyQRCompatible: false,
    ...overrides,
  };
}

function createPlayer(overrides: Partial<Player> & { id: string }): Player {
  return {
    name: `Player ${overrides.id}`,
    score: 0,
    isEliminated: false,
    isSpectator: false,
    isPilot: false,
    ...overrides,
  };
}

describe('useGameRoundActions', () => {
  let container: HTMLDivElement;
  let root: Root;
  /**
   * The holder of the last result of the hook.
   *
   * WHY the object: the value of the hook changes with every render, and
   * the test needs the newest one. A plain variable that is written during
   * the render would be a side effect of the render — the holder is not.
   */
  const actionsRef: { current: RoundActions | null } = { current: null };

  const advancePhase = vi.fn();
  const submitAnswer = vi.fn<(answer: PlayerAnswer) => void>();
  const awardPoints = vi.fn<(playerId: string, points: number) => void>();
  const endGame = vi.fn<(winnerId?: string) => void>();
  const drawCard = vi.fn<() => Promise<void>>();
  const releaseSolution = vi.fn<() => Promise<void>>();
  const endRoundWithoutAnswer = vi.fn<() => Promise<void>>();
  const closeRound = vi.fn<() => Promise<void>>();
  const skipBrokenSong = vi.fn<() => Promise<void>>();

  function makeOptions(
    overrides: Partial<UseGameRoundActionsOptions> = {}
  ): UseGameRoundActionsOptions {
    return {
      players: [createPlayer({ id: 'p1', name: 'Alex', score: 5 })],
      config: createConfig(),
      currentRound: 2,
      roundPhase: 'question',
      currentAnswers: [],
      turnOrder: ['p1', 'p2'],
      pilotId: 'p1',
      isGameOver: false,
      gameStartTime: null,
      now: 0,
      advancePhase,
      submitAnswer,
      awardPoints,
      endGame,
      drawCard,
      releaseSolution,
      endRoundWithoutAnswer,
      closeRound,
      skipBrokenSong,
      ...overrides,
    };
  }

  function renderHook(options: UseGameRoundActionsOptions) {
    function Probe() {
      const value = useGameRoundActions(options);
      // WHY the effect: the result of the hook changes with every render,
      // and the test needs the newest one. Writing it after the render
      // keeps the render free of side effects.
      useEffect(() => {
        actionsRef.current = value;
      });
      return null;
    }
    act(() => {
      root.render(createElement(Probe));
    });
  }

  beforeEach(() => {
    (
      globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    vi.useFakeTimers();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
    actionsRef.current = null;
    vi.mocked(pickLastRoundMessage).mockClear();
    advancePhase.mockClear();
    submitAnswer.mockClear();
    awardPoints.mockClear();
    endGame.mockClear();
    drawCard.mockClear();
    releaseSolution.mockClear();
    endRoundWithoutAnswer.mockClear();
    closeRound.mockClear();
    skipBrokenSong.mockClear();
  });

  afterEach(() => {
    act(() => {
      root.unmount();
    });
    container.remove();
    vi.useRealTimers();
  });

  describe('the banner of the last round', () => {
    it('shows the banner and keeps the round open in the last rotation', async () => {
      renderHook(makeOptions());

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });

      expect(actionsRef.current!.lastRoundBannerMsg).not.toBeNull();
      expect(actionsRef.current!.lastRoundBannerMsg!.headline).toBe(
        LAST_ROUND_MESSAGES[0].headline
      );
      expect(closeRound).not.toHaveBeenCalled();
    });

    it('closes the round after the timer of the banner', async () => {
      renderHook(makeOptions());

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });

      await act(async () => {
        vi.advanceTimersByTime(3400);
      });

      expect(actionsRef.current!.lastRoundBannerMsg).toBeNull();
      expect(closeRound).toHaveBeenCalledTimes(1);
    });

    it('shows the banner only once', async () => {
      renderHook(makeOptions());

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });
      const firstMessage = actionsRef.current!.lastRoundBannerMsg;

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });

      expect(pickLastRoundMessage).toHaveBeenCalledTimes(1);
      expect(actionsRef.current!.lastRoundBannerMsg).toBe(firstMessage);
    });

    it('closes the round right away when the game is over', async () => {
      renderHook(makeOptions({ isGameOver: true }));

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });

      expect(actionsRef.current!.lastRoundBannerMsg).toBeNull();
      expect(closeRound).toHaveBeenCalledTimes(1);
      expect(pickLastRoundMessage).not.toHaveBeenCalled();
    });

    it('closes the round right away outside of the last rotation', async () => {
      renderHook(makeOptions({ currentRound: 1 }));

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });

      expect(actionsRef.current!.lastRoundBannerMsg).toBeNull();
      expect(closeRound).toHaveBeenCalledTimes(1);
    });

    it('dismisses the banner on demand', async () => {
      renderHook(makeOptions());

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });

      await act(async () => {
        actionsRef.current!.dismissLastRoundBanner();
      });

      expect(actionsRef.current!.lastRoundBannerMsg).toBeNull();
      expect(closeRound).toHaveBeenCalledTimes(1);
    });

    it('closes the round only once when the banner is dismissed twice', async () => {
      renderHook(makeOptions());

      await act(async () => {
        await actionsRef.current!.handleNextRound();
      });

      await act(async () => {
        actionsRef.current!.dismissLastRoundBanner();
      });
      await act(async () => {
        actionsRef.current!.dismissLastRoundBanner();
      });

      expect(closeRound).toHaveBeenCalledTimes(1);
    });
  });

  describe('the timeout of a round', () => {
    it('ends the round without an answer in the phase of the question', async () => {
      renderHook(makeOptions({ roundPhase: 'question' }));

      await act(async () => {
        await actionsRef.current!.handleTimeUp();
      });

      expect(endRoundWithoutAnswer).toHaveBeenCalledTimes(1);
      expect(advancePhase).toHaveBeenCalledWith('reveal');
    });

    it('does nothing outside of the phase of the question', async () => {
      renderHook(makeOptions({ roundPhase: 'reveal' }));

      await act(async () => {
        await actionsRef.current!.handleTimeUp();
      });

      expect(endRoundWithoutAnswer).not.toHaveBeenCalled();
      expect(advancePhase).not.toHaveBeenCalled();
    });

    it('does nothing in the phase of the drawing', async () => {
      renderHook(makeOptions({ roundPhase: 'drawing' }));

      await act(async () => {
        await actionsRef.current!.handleTimeUp();
      });

      expect(endRoundWithoutAnswer).not.toHaveBeenCalled();
      expect(advancePhase).not.toHaveBeenCalled();
    });
  });

  describe('the reroll of a broken song', () => {
    it('skips the song after the delay of the animation', async () => {
      renderHook(makeOptions());

      act(() => {
        actionsRef.current!.handleReroll();
      });

      expect(actionsRef.current!.isRerolling).toBe(true);
      expect(skipBrokenSong).not.toHaveBeenCalled();

      await act(async () => {
        vi.advanceTimersByTime(2000);
      });

      expect(skipBrokenSong).toHaveBeenCalledTimes(1);
      expect(actionsRef.current!.isRerolling).toBe(false);
    });

    it('ignores the second click on the reroll', async () => {
      renderHook(makeOptions());

      act(() => {
        actionsRef.current!.handleReroll();
      });
      act(() => {
        actionsRef.current!.handleReroll();
      });

      await act(async () => {
        vi.advanceTimersByTime(2000);
      });

      expect(skipBrokenSong).toHaveBeenCalledTimes(1);
    });

    it('allows a new reroll after the animation', async () => {
      renderHook(makeOptions());

      act(() => {
        actionsRef.current!.handleReroll();
      });
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });
      act(() => {
        actionsRef.current!.handleReroll();
      });
      await act(async () => {
        vi.advanceTimersByTime(2000);
      });

      expect(skipBrokenSong).toHaveBeenCalledTimes(2);
    });
  });
});
