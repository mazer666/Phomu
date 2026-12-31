/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import type { TFunction } from 'i18next';
import { DEFAULT_GAME_CONFIG } from '@/config/default-game-config';
import i18n from '@/i18n/config';
import type { GameConfig } from '@/types/game-state';
import type { Player, Team } from '@/types/player';
import type { RoundProgress } from '@/utils/game-progress';
import { useRoundProgress } from './useRoundProgress';

interface HarnessProps {
  config: GameConfig;
  currentRound: number;
  turnOrderLength: number;
  players: Player[];
  teams: Team[];
  gameStartTime: number | null;
  now: number;
  t: TFunction;
  onResult: (result: RoundProgress) => void;
}

function ProgressHarness(props: HarnessProps) {
  const result = useRoundProgress({
    config: props.config,
    currentRound: props.currentRound,
    turnOrderLength: props.turnOrderLength,
    players: props.players,
    teams: props.teams,
    gameStartTime: props.gameStartTime,
    now: props.now,
    t: props.t,
  });
  props.onResult(result);
  return null;
}

function makePlayer(id: string, score: number): Player {
  return {
    id,
    name: id,
    score,
    isEliminated: false,
    isSpectator: false,
    isPilot: false,
  };
}

function makeTeam(id: string, score: number): Team {
  return {
    id,
    name: id,
    color: '#ffffff',
    playerIds: [],
    score,
  };
}

describe('useRoundProgress', () => {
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

  function renderHook(
    overrides: Partial<Omit<HarnessProps, 'onResult'>> = {}
  ): RoundProgress {
    let latest: RoundProgress | undefined;
    const props: HarnessProps = {
      config: DEFAULT_GAME_CONFIG,
      currentRound: 1,
      turnOrderLength: 2,
      players: [],
      teams: [],
      gameStartTime: null,
      now: 0,
      t: i18n.t.bind(i18n),
      onResult: (res) => {
        latest = res;
      },
      ...overrides,
    };
    act(() => {
      root.render(createElement(ProgressHarness, props));
    });
    return latest!;
  }

  it('computes progress for rounds ending condition', () => {
    const result = renderHook({
      config: {
        ...DEFAULT_GAME_CONFIG,
        endingCondition: 'rounds',
        targetRounds: 5,
      },
      currentRound: 3,
      turnOrderLength: 2,
    });

    expect(result).toEqual({
      percentage: 30,
      targetLabel: '10',
      currentVal: 3,
    });
  });

  it('computes progress for points ending condition in individual mode using translated label', () => {
    const result = renderHook({
      config: {
        ...DEFAULT_GAME_CONFIG,
        endingCondition: 'points',
        teamMode: 'individual',
        targetPoints: 20,
      },
      players: [makePlayer('p1', 6), makePlayer('p2', 14)],
    });

    expect(result).toEqual({
      percentage: 70,
      targetLabel: i18n.t('game.page.targetPoints', { count: 20 }),
      currentVal: 14,
    });
  });

  it('computes progress for points ending condition in team mode', () => {
    const result = renderHook({
      config: {
        ...DEFAULT_GAME_CONFIG,
        endingCondition: 'points',
        teamMode: 'fixed',
        targetPoints: 50,
      },
      teams: [makeTeam('t1', 25), makeTeam('t2', 10)],
    });

    expect(result).toEqual({
      percentage: 50,
      targetLabel: i18n.t('game.page.targetPoints', { count: 50 }),
      currentVal: 25,
    });
  });

  it('computes progress for time ending condition with start time and when not started', () => {
    const config: GameConfig = {
      ...DEFAULT_GAME_CONFIG,
      endingCondition: 'time',
      targetTimeMinutes: 30,
    };

    const started = renderHook({
      config,
      gameStartTime: 1_000_000,
      now: 1_000_000 + 15 * 60_000,
    });

    expect(started).toEqual({
      percentage: 50,
      targetLabel: i18n.t('game.page.targetMinutes', { count: 30 }),
      currentVal: 15,
    });

    const notStarted = renderHook({
      config,
      gameStartTime: null,
      now: 1_000_000,
    });

    expect(notStarted).toEqual({
      percentage: 0,
      targetLabel: '',
      currentVal: 1,
    });
  });

  it('memoizes the result when inputs do not change and recomputes when they do', () => {
    const tFn = i18n.t.bind(i18n);
    const config: GameConfig = {
      ...DEFAULT_GAME_CONFIG,
      endingCondition: 'rounds',
      targetRounds: 10,
    };
    const players = [makePlayer('p1', 3)];
    const teams: Team[] = [];

    const first = renderHook({
      config,
      currentRound: 2,
      turnOrderLength: 2,
      players,
      teams,
      gameStartTime: null,
      now: 100,
      t: tFn,
    });
    const second = renderHook({
      config,
      currentRound: 2,
      turnOrderLength: 2,
      players,
      teams,
      gameStartTime: null,
      now: 100,
      t: tFn,
    });

    expect(second).toBe(first);

    const third = renderHook({
      config,
      currentRound: 3,
      turnOrderLength: 2,
      players,
      teams,
      gameStartTime: null,
      now: 100,
      t: tFn,
    });

    expect(third).not.toBe(first);
    expect(third.currentVal).toBe(3);
  });
});
