import { describe, expect, it } from 'vitest';
import type { GameConfig } from '@/types/game-state';
import type { Player, Team } from '@/types/player';
import { computeRoundProgress } from './game-progress';

function makeConfig(overrides: Partial<GameConfig> = {}): GameConfig {
  return {
    selectedModes: ['timeline'],
    selectedPacks: ['Global Hits 1950-2026'],
    teamMode: 'individual',
    deviceMode: 'pass-the-phone',
    endingCondition: 'rounds',
    targetPoints: 10,
    targetRounds: 10,
    targetTimeMinutes: 20,
    winCondition: 10,
    timeLimitSeconds: null,
    difficulty: 'all',
    roundsToPlay: 10,
    timelineMaxPoints: 5,
    timeDecayEnabled: false,
    timeDecayGraceSeconds: 5,
    timeDecayStepSeconds: 5,
    timeDecayStepPoints: 1,
    minPointsPerCorrect: 1,
    overrideGovernance: 'host',
    hintReleasePolicy: 'auto-publish',
    aiQueueStrategy: 'queue-retry-pending',
    chipsEnabled: false,
    noCheatMode: false,
    onlyQRCompatible: false,
    ...overrides,
  };
}

function makePlayer(id: string, score: number): Player {
  return {
    id,
    name: `Player ${id}`,
    score,
    isEliminated: false,
    isSpectator: false,
    isPilot: false,
  };
}

function makeTeam(id: string, score: number): Team {
  return {
    id,
    name: `Team ${id}`,
    playerIds: [],
    score,
    color: '#FF6B35',
  };
}

const targetPointsLabel = (points: number) => `${points} pts`;
const targetMinutesLabel = (minutes: number) => `${minutes} min`;

describe('computeRoundProgress', () => {
  describe('rounds ending condition', () => {
    it('computes percentage, targetLabel, and currentVal based on total turns', () => {
      const result = computeRoundProgress({
        config: makeConfig({ endingCondition: 'rounds', targetRounds: 10 }),
        currentRound: 5,
        turnOrderLength: 2,
        players: [makePlayer('p1', 3), makePlayer('p2', 4)],
        teams: [],
        gameStartTime: null,
        now: 1000,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result).toEqual({
        percentage: 25,
        targetLabel: '20',
        currentVal: 5,
      });
    });

    it('reaches 100% on the final turn', () => {
      const result = computeRoundProgress({
        config: makeConfig({ endingCondition: 'rounds', targetRounds: 5 }),
        currentRound: 15,
        turnOrderLength: 3,
        players: [],
        teams: [],
        gameStartTime: null,
        now: 0,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result.percentage).toBe(100);
      expect(result.targetLabel).toBe('15');
      expect(result.currentVal).toBe(15);
    });
  });

  describe('points ending condition', () => {
    it('uses the highest player score in individual mode', () => {
      const result = computeRoundProgress({
        config: makeConfig({
          endingCondition: 'points',
          teamMode: 'individual',
          targetPoints: 20,
        }),
        currentRound: 4,
        turnOrderLength: 3,
        players: [makePlayer('p1', 5), makePlayer('p2', 12), makePlayer('p3', 8)],
        teams: [makeTeam('t1', 99)],
        gameStartTime: null,
        now: 0,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result).toEqual({
        percentage: 60,
        targetLabel: '20 pts',
        currentVal: 12,
      });
    });

    it('handles tied top player scores cleanly', () => {
      const result = computeRoundProgress({
        config: makeConfig({
          endingCondition: 'points',
          teamMode: 'individual',
          targetPoints: 10,
        }),
        currentRound: 3,
        turnOrderLength: 2,
        players: [makePlayer('p1', 7), makePlayer('p2', 7)],
        teams: [],
        gameStartTime: null,
        now: 0,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result.currentVal).toBe(7);
      expect(result.percentage).toBe(70);
    });

    it('uses the highest team score in team modes (fixed or shifting)', () => {
      const result = computeRoundProgress({
        config: makeConfig({
          endingCondition: 'points',
          teamMode: 'fixed',
          targetPoints: 25,
        }),
        currentRound: 6,
        turnOrderLength: 4,
        players: [makePlayer('p1', 50)],
        teams: [makeTeam('t1', 10), makeTeam('t2', 15)],
        gameStartTime: null,
        now: 0,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result).toEqual({
        percentage: 60,
        targetLabel: '25 pts',
        currentVal: 15,
      });
    });

    it('returns 0 when there are no players or teams', () => {
      const result = computeRoundProgress({
        config: makeConfig({
          endingCondition: 'points',
          teamMode: 'individual',
          targetPoints: 10,
        }),
        currentRound: 1,
        turnOrderLength: 0,
        players: [],
        teams: [],
        gameStartTime: null,
        now: 0,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result.currentVal).toBe(0);
      expect(result.percentage).toBe(0);
    });
  });

  describe('time ending condition', () => {
    it('computes elapsed minutes and percentage when gameStartTime is set', () => {
      const start = 1_000_000;
      const now = start + 150_000; // 2.5 minutes elapsed
      const result = computeRoundProgress({
        config: makeConfig({
          endingCondition: 'time',
          targetTimeMinutes: 10,
        }),
        currentRound: 3,
        turnOrderLength: 2,
        players: [],
        teams: [],
        gameStartTime: start,
        now,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result).toEqual({
        percentage: 25,
        targetLabel: '10 min',
        currentVal: 2,
      });
    });

    it('returns default progress when gameStartTime is null', () => {
      const result = computeRoundProgress({
        config: makeConfig({
          endingCondition: 'time',
          targetTimeMinutes: 10,
        }),
        currentRound: 2,
        turnOrderLength: 2,
        players: [],
        teams: [],
        gameStartTime: null,
        now: 500_000,
        targetPointsLabel,
        targetMinutesLabel,
      });

      expect(result).toEqual({
        percentage: 0,
        targetLabel: '',
        currentVal: 2,
      });
    });
  });
});
