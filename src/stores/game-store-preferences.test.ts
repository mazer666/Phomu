// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { useGameStore } from '@/stores/game-store';

describe('game-store preference actions', () => {
  beforeEach(() => {
    useGameStore.getState().initSession();
  });

  it('merges partial config updates without overwriting unrelated config fields', () => {
    const store = useGameStore.getState();
    const initialConfig = store.config;

    store.setConfig({
      targetPoints: 25,
      teamMode: 'fixed',
    });

    const updated = useGameStore.getState().config;
    expect(updated.targetPoints).toBe(25);
    expect(updated.teamMode).toBe('fixed');
    expect(updated.difficulty).toBe(initialConfig.difficulty);
    expect(updated.selectedModes).toEqual(initialConfig.selectedModes);
    expect(updated.endingCondition).toBe(initialConfig.endingCondition);
  });

  it('updates preferredPlayer and preferredMusicProvider', () => {
    const store = useGameStore.getState();

    store.setPreferredPlayer('music');
    expect(useGameStore.getState().preferredPlayer).toBe('music');

    store.setPreferredPlayer('standard');
    expect(useGameStore.getState().preferredPlayer).toBe('standard');

    store.setPreferredMusicProvider('spotify-free');
    expect(useGameStore.getState().preferredMusicProvider).toBe('spotify-free');

    store.setPreferredMusicProvider('youtube');
    expect(useGameStore.getState().preferredMusicProvider).toBe('youtube');
  });

  it('updates audio settings partially and preserves omitted fields', () => {
    const store = useGameStore.getState();
    const initial = useGameStore.getState();

    store.setAudioSettings({
      musicEnabled: false,
      musicVolume: 0.25,
    });

    let state = useGameStore.getState();
    expect(state.musicEnabled).toBe(false);
    expect(state.musicVolume).toBe(0.25);
    expect(state.sfxEnabled).toBe(initial.sfxEnabled);
    expect(state.sfxVolume).toBe(initial.sfxVolume);

    store.setAudioSettings({
      sfxEnabled: false,
      sfxVolume: 0.1,
    });

    state = useGameStore.getState();
    expect(state.musicEnabled).toBe(false);
    expect(state.musicVolume).toBe(0.25);
    expect(state.sfxEnabled).toBe(false);
    expect(state.sfxVolume).toBe(0.1);
  });

  it('resets totalXP to 0 on resetProgress', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    const adaId = useGameStore.getState().players[0]!.id;
    store.awardPoints(adaId, 12);
    store.endGame(adaId);

    expect(useGameStore.getState().totalXP).toBeGreaterThan(0);

    store.resetProgress();
    expect(useGameStore.getState().totalXP).toBe(0);
  });
});
