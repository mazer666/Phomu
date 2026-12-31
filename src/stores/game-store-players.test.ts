// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { PHOMU_CONFIG } from '@/config/game-config';
import { useGameStore } from '@/stores/game-store';

describe('game-store player actions', () => {
  beforeEach(() => {
    useGameStore.getState().initSession();
  });

  it('adds players, trims names, assigns first player as pilot, and updates turnOrder', () => {
    const store = useGameStore.getState();
    store.addPlayer('  Ada  ', '🦊', '#ff6b35');
    store.addPlayer('Grace', '🦉', '#118ab2');

    const { players, turnOrder } = useGameStore.getState();
    expect(players).toHaveLength(2);
    expect(players[0]).toMatchObject({
      name: 'Ada',
      score: 0,
      isEliminated: false,
      isSpectator: false,
      isPilot: true,
      avatar: '🦊',
      color: '#ff6b35',
    });
    expect(players[1]).toMatchObject({
      name: 'Grace',
      isPilot: false,
      avatar: '🦉',
      color: '#118ab2',
    });
    expect(turnOrder).toEqual([players[0]!.id, players[1]!.id]);
  });

  it('enforces PHOMU_CONFIG.MAX_PLAYERS cap', () => {
    const store = useGameStore.getState();
    for (let i = 0; i < PHOMU_CONFIG.MAX_PLAYERS + 5; i++) {
      store.addPlayer(`Player ${i + 1}`);
    }

    const { players, turnOrder } = useGameStore.getState();
    expect(players).toHaveLength(PHOMU_CONFIG.MAX_PLAYERS);
    expect(turnOrder).toHaveLength(PHOMU_CONFIG.MAX_PLAYERS);
  });

  it('reassigns pilot to the first remaining player when the pilot is removed', () => {
    const store = useGameStore.getState();
    store.addPlayer('Pilot');
    store.addPlayer('Second');
    store.addPlayer('Third');

    const initialPlayers = useGameStore.getState().players;
    const pilotId = initialPlayers[0]!.id;

    store.removePlayer(pilotId);

    const { players, turnOrder } = useGameStore.getState();
    expect(players).toHaveLength(2);
    expect(players[0]!.name).toBe('Second');
    expect(players[0]!.isPilot).toBe(true);
    expect(players[1]!.isPilot).toBe(false);
    expect(turnOrder).toEqual([players[0]!.id, players[1]!.id]);
  });

  it('keeps the current pilot when a non-pilot player is removed', () => {
    const store = useGameStore.getState();
    store.addPlayer('Pilot');
    store.addPlayer('Other');

    const [, other] = useGameStore.getState().players;
    store.removePlayer(other!.id);

    const { players } = useGameStore.getState();
    expect(players).toHaveLength(1);
    expect(players[0]!.name).toBe('Pilot');
    expect(players[0]!.isPilot).toBe(true);
  });

  it('handles removing the last player cleanly', () => {
    const store = useGameStore.getState();
    store.addPlayer('Solo');
    const soloId = useGameStore.getState().players[0]!.id;

    store.removePlayer(soloId);

    expect(useGameStore.getState().players).toEqual([]);
    expect(useGameStore.getState().turnOrder).toEqual([]);
  });

  it('updates only the targeted player on updatePlayer', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada', '🦊', '#111111');
    store.addPlayer('Grace', '🦉', '#222222');

    const [ada, grace] = useGameStore.getState().players;
    store.updatePlayer(ada!.id, {
      name: 'Ada Lovelace',
      isSpectator: true,
      color: '#ffffff',
    });

    const updated = useGameStore.getState().players;
    expect(updated[0]).toMatchObject({
      id: ada!.id,
      name: 'Ada Lovelace',
      isSpectator: true,
      color: '#ffffff',
      avatar: '🦊',
    });
    expect(updated[1]).toEqual(grace);
  });
});
