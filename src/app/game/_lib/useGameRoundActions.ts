import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { GameConfig, PlayerAnswer, RoundPhase } from '@/types/game-state';
import type { Player } from '@/types/player';
import {
  pickLastRoundMessage,
  type LastRoundMessage,
} from '@/utils/last-round-messages';
import { answerLabel } from '@/utils/mode-rules';

export interface UseGameRoundActionsOptions {
  players: Player[];
  config: GameConfig;
  currentRound: number;
  roundPhase: RoundPhase;
  currentAnswers: PlayerAnswer[];
  turnOrder: string[];
  pilotId: string | undefined;
  isGameOver: boolean;
  gameStartTime: number | null;
  now: number;
  advancePhase: (phase: RoundPhase) => void;
  submitAnswer: (answer: PlayerAnswer) => void;
  awardPoints: (playerId: string, points: number) => void;
  endGame: (winnerId?: string) => void;
  drawCard: () => Promise<void>;
  releaseSolution: () => Promise<void>;
  endRoundWithoutAnswer: () => Promise<void>;
  closeRound: () => Promise<void>;
  skipBrokenSong: () => Promise<void>;
}

/**
 * Encapsulates round phase transitions, answer submission, last-round banner
 * timing, reroll animation state, and host override handlers for GamePage.
 */
export function useGameRoundActions({
  players,
  config,
  currentRound,
  roundPhase,
  currentAnswers,
  turnOrder,
  pilotId,
  isGameOver,
  gameStartTime,
  now,
  advancePhase,
  submitAnswer,
  awardPoints,
  endGame,
  drawCard,
  releaseSolution,
  endRoundWithoutAnswer,
  closeRound,
  skipBrokenSong,
}: UseGameRoundActionsOptions) {
  const [isRerolling, setIsRerolling] = useState(false);
  const isRerollingRef = useRef(false);
  const rerollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [lastRoundBannerMsg, setLastRoundBannerMsg] =
    useState<LastRoundMessage | null>(null);
  const lastRoundBannerShown = useRef(false);
  const lastRoundClosedRef = useRef(false);
  const lastRoundTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleAnswered = useCallback(
    (isCorrect: boolean, pointsAwarded: number, answeredInSeconds?: number) => {
      if (!pilotId) return;

      const answer: PlayerAnswer = {
        playerId: pilotId,
        answer: answerLabel(isCorrect),
        isCorrect,
        pointsAwarded,
        answeredInSeconds,
      };

      submitAnswer(answer);
      if (isCorrect && pointsAwarded > 0) {
        awardPoints(pilotId, pointsAwarded);
      }
    },
    [pilotId, submitAnswer, awardPoints]
  );

  const handleReveal = useCallback(async () => {
    await releaseSolution();
    advancePhase('reveal');
  }, [advancePhase, releaseSolution]);

  const isLastRotation = useMemo(() => {
    if (config.endingCondition === 'time' && gameStartTime) {
      return now >= gameStartTime + config.targetTimeMinutes * 60 * 1000;
    }
    if (config.endingCondition === 'rounds') {
      const totalTurns = config.targetRounds * turnOrder.length;
      return currentRound + 1 >= totalTurns - turnOrder.length + 1;
    }
    return false;
  }, [config, currentRound, turnOrder, gameStartTime, now]);

  const dismissLastRoundBanner = useCallback(() => {
    if (lastRoundTimerRef.current) {
      clearTimeout(lastRoundTimerRef.current);
      lastRoundTimerRef.current = null;
    }
    if (lastRoundClosedRef.current) return;
    lastRoundClosedRef.current = true;
    setLastRoundBannerMsg(null);
    void closeRound();
  }, [closeRound]);

  const handleNextRound = useCallback(async () => {
    if (isLastRotation && !isGameOver && !lastRoundBannerShown.current) {
      lastRoundBannerShown.current = true;
      lastRoundClosedRef.current = false;
      setLastRoundBannerMsg(pickLastRoundMessage());
      if (lastRoundTimerRef.current) clearTimeout(lastRoundTimerRef.current);
      lastRoundTimerRef.current = setTimeout(dismissLastRoundBanner, 3400);
    } else {
      void closeRound();
    }
  }, [isLastRotation, isGameOver, closeRound, dismissLastRoundBanner]);

  useEffect(
    () => () => {
      if (lastRoundTimerRef.current) clearTimeout(lastRoundTimerRef.current);
      if (rerollTimerRef.current) clearTimeout(rerollTimerRef.current);
    },
    []
  );

  const handleOverrideCorrect = useCallback(() => {
    if (!pilotId) return;
    const alreadyCorrect = currentAnswers.some(
      (a) => a.playerId === pilotId && a.isCorrect
    );
    if (alreadyCorrect) return;

    const points = Math.max(1, config.minPointsPerCorrect);
    submitAnswer({
      playerId: pilotId,
      answer: 'override-correct',
      isCorrect: true,
      pointsAwarded: points,
    });
    awardPoints(pilotId, points);
  }, [
    pilotId,
    currentAnswers,
    config.minPointsPerCorrect,
    submitAnswer,
    awardPoints,
  ]);

  const handleEndGame = useCallback(() => {
    const winner = [...players].sort((a, b) => b.score - a.score)[0];
    endGame(winner?.id);
  }, [players, endGame]);

  const handleTimeUp = useCallback(async () => {
    if (roundPhase !== 'question') return;
    // WHY the core first: the core owns the phase of the round. A round
    // that the shell only reveals on the screen stays in the phase
    // `question` inside the core — and the core refuses to close such a
    // round afterwards. The timeout of the core locks the round and
    // releases the solution in one go.
    await endRoundWithoutAnswer();
    advancePhase('reveal');
  }, [roundPhase, advancePhase, endRoundWithoutAnswer]);

  const handleReroll = useCallback(() => {
    if (isRerolling || isRerollingRef.current) return;
    isRerollingRef.current = true;
    setIsRerolling(true);
    rerollTimerRef.current = setTimeout(() => {
      rerollTimerRef.current = null;
      isRerollingRef.current = false;
      void skipBrokenSong();
      setIsRerolling(false);
    }, 2000);
  }, [isRerolling, skipBrokenSong]);

  return {
    isRerolling,
    lastRoundBannerMsg,
    dismissLastRoundBanner,
    handleCardDrawn: drawCard,
    handleAnswered,
    handleReveal,
    handleNextRound,
    handleOverrideCorrect,
    handleOverrideRedraw: closeRound,
    handleEndGame,
    handleTimeUp,
    handleReroll,
  };
}
