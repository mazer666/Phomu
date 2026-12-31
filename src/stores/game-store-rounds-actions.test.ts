// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useGameStore } from '@/stores/game-store';
import type { RoundQuestion, RoundReveal } from '@/core/types';
import type { PlayerAnswer } from '@/types/game-state';

function makeQuestion(
  songId: string,
  mode: RoundQuestion['mode'] = 'timeline'
): RoundQuestion {
  return {
    phase: 'question',
    roundNumber: 1,
    mode,
    hints: ['h1', 'h2', 'h3', 'h4', 'h5'],
    options: [],
    identity: null,
    pointsPossible: 5,
    answersLocked: false,
    songId,
    media: {
      youtube: 'https://www.youtube.com/watch?v=aaaaaaaaaaa',
      youtubeAlternatives: [],
      spotify: null,
      spotifyFreePreview: null,
      amazonMusic: null,
      amazonPrimePreview: null,
      coverLink: null,
      startSeconds: 0,
      endSeconds: 0,
    },
    context: {
      timelineYears: [],
      genre: 'Rock',
      pack: null,
    },
  };
}

function makeReveal(): RoundReveal {
  return {
    phase: 'reveal',
    roundNumber: 1,
    mode: 'timeline',
    title: 'Test Song',
    artist: 'Test Artist',
    year: 1991,
    isCorrect: true,
    pointsAwarded: 5,
    timelineYears: [1991],
    song: null,
  };
}

describe('game-store round actions', () => {
  beforeEach(() => {
    useGameStore.getState().initSession();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('startGame initializes individual turnOrder and resets round state', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.addPlayer('Grace');
    store.setConfig({ teamMode: 'individual' });

    const before = Date.now();
    store.startGame();
    const state = useGameStore.getState();

    expect(state.turnOrder).toEqual(state.players.map((p) => p.id));
    expect(state.currentTurnIndex).toBe(0);
    expect(state.currentRound).toBe(1);
    expect(state.roundPhase).toBe('drawing');
    expect(state.currentMode).toBe('timeline');
    expect(state.currentQuestion).toBeNull();
    expect(state.currentReveal).toBeNull();
    expect(state.currentAnswers).toEqual([]);
    expect(state.isGameOver).toBe(false);
    expect(state.winnerId).toBeUndefined();
    expect(state.gameStartTime).toBeGreaterThanOrEqual(before);
  });

  it('startGame uses team IDs for turnOrder when teamMode is not individual', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.addPlayer('Grace');
    store.initTeams(2);
    store.setConfig({ teamMode: 'fixed' });

    store.startGame();
    const state = useGameStore.getState();

    expect(state.turnOrder).toEqual(state.teams.map((t) => t.id));
  });

  it('nextRound ends the game on points condition in individual mode at end of rotation', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.addPlayer('Grace');
    store.setConfig({
      teamMode: 'individual',
      endingCondition: 'points',
      targetPoints: 10,
    });
    store.startGame();

    const [ada, grace] = useGameStore.getState().players;
    store.awardPoints(ada!.id, 12);

    // Not at end of rotation yet (index 0 of 2) -> advances instead of ending
    store.nextRound();
    expect(useGameStore.getState().isGameOver).toBe(false);
    expect(useGameStore.getState().currentTurnIndex).toBe(1);
    expect(useGameStore.getState().currentRound).toBe(2);

    // Now at end of rotation (index 1 of 2) -> ends game with Ada as winner
    store.awardPoints(grace!.id, 5);
    store.nextRound();
    const endState = useGameStore.getState();
    expect(endState.isGameOver).toBe(true);
    expect(endState.winnerId).toBe(ada!.id);
    expect(endState.roundPhase).toBe('scoring');
    expect(endState.totalXP).toBe(17);
  });

  it('nextRound ends the game on points condition in team mode', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.addPlayer('Grace');
    store.initTeams(2);
    const [t1, t2] = useGameStore.getState().teams;
    const [ada, grace] = useGameStore.getState().players;
    store.assignPlayerToTeam(ada!.id, t1!.id);
    store.assignPlayerToTeam(grace!.id, t2!.id);
    store.setConfig({
      teamMode: 'fixed',
      endingCondition: 'points',
      targetPoints: 5,
    });
    store.startGame();

    store.awardPoints(grace!.id, 6);
    store.nextRound(); // index 0 -> 1
    expect(useGameStore.getState().isGameOver).toBe(false);

    store.nextRound(); // index 1 (end of rotation) -> ends
    const state = useGameStore.getState();
    expect(state.isGameOver).toBe(true);
    expect(state.winnerId).toBe(t2!.id);
  });

  it('nextRound ends the game on rounds condition for individual and team modes', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.setConfig({
      teamMode: 'individual',
      endingCondition: 'rounds',
      targetRounds: 2,
    });
    store.startGame();

    // Round 1 < 2 * 1 -> advances to Round 2
    store.nextRound();
    expect(useGameStore.getState().isGameOver).toBe(false);
    expect(useGameStore.getState().currentRound).toBe(2);

    // Round 2 >= 2 * 1 -> ends
    store.nextRound();
    expect(useGameStore.getState().isGameOver).toBe(true);
    expect(useGameStore.getState().winnerId).toBeUndefined();
  });

  it('nextRound ends the game on time condition when elapsed minutes reach targetTimeMinutes', () => {
    const nowSpy = vi.spyOn(Date, 'now');
    nowSpy.mockReturnValue(1_000_000);

    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.setConfig({
      teamMode: 'individual',
      endingCondition: 'time',
      targetTimeMinutes: 5,
    });
    store.startGame();

    // 4 minutes elapsed -> should not end
    nowSpy.mockReturnValue(1_000_000 + 4 * 60_000);
    store.nextRound();
    expect(useGameStore.getState().isGameOver).toBe(false);

    // 5 minutes elapsed -> should end
    nowSpy.mockReturnValue(1_000_000 + 5 * 60_000);
    store.nextRound();
    expect(useGameStore.getState().isGameOver).toBe(true);
  });

  it('nextRound reshuffles players across teams in shifting mode when >= 2 teams exist', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    store.addPlayer('Grace');
    store.addPlayer('Alan');
    store.addPlayer('Linus');
    store.initTeams(2);
    store.setConfig({
      teamMode: 'shifting',
      endingCondition: 'rounds',
      targetRounds: 5,
    });
    store.startGame();

    store.nextRound();
    const state = useGameStore.getState();
    const assignedIds = state.teams.flatMap((t) => t.playerIds);
    expect(assignedIds).toHaveLength(4);
    expect(new Set(assignedIds).size).toBe(4);
    for (const player of state.players) {
      expect(player.teamId).toBeDefined();
      const team = state.teams.find((t) => t.id === player.teamId);
      expect(team?.playerIds).toContain(player.id);
    }
  });

  it('nextRound handles empty turnOrder gracefully', () => {
    const store = useGameStore.getState();
    store.setConfig({
      teamMode: 'individual',
      endingCondition: 'rounds',
      targetRounds: 2,
    });
    store.startGame(); // 0 players -> turnOrder = []

    store.nextRound();
    expect(useGameStore.getState().currentTurnIndex).toBe(0);
    expect(useGameStore.getState().currentRound).toBe(2);
  });

  it('setQuestion and setReveal update phase, mode, playedSongIds, and clear quickSongId', () => {
    const store = useGameStore.getState();
    store.startQuickGame('quick-1');
    expect(useGameStore.getState().quickSongId).toBe('quick-1');

    const question = makeQuestion('song-42', 'hint-master');
    store.setQuestion(question);

    let state = useGameStore.getState();
    expect(state.currentQuestion).toEqual(question);
    expect(state.currentReveal).toBeNull();
    expect(state.currentSongSource).toBe('random');
    expect(state.currentMode).toBe('hint-master');
    expect(state.roundPhase).toBe('question');
    expect(state.playedSongIds).toEqual(['quick-1', 'song-42']);
    expect(state.autoDrawIntent).toBe(false);
    expect(state.quickSongId).toBeNull();

    const reveal = makeReveal();
    store.setReveal(reveal);
    expect(useGameStore.getState().currentReveal).toEqual(reveal);
  });

  it('skipBrokenSong handles qr source differently from random source', () => {
    const store = useGameStore.getState();
    const q = makeQuestion('song-qr');
    store.setQuestion(q, 'qr');
    store.skipBrokenSong();

    let state = useGameStore.getState();
    expect(state.roundPhase).toBe('drawing');
    expect(state.autoDrawIntent).toBe(false);
    expect(state.currentQuestion).toEqual(q);

    store.setQuestion(makeQuestion('song-rand'), 'random');
    store.setReveal(makeReveal());
    store.skipBrokenSong();

    state = useGameStore.getState();
    expect(state.roundPhase).toBe('drawing');
    expect(state.autoDrawIntent).toBe(true);
    expect(state.currentQuestion).toBeNull();
    expect(state.currentReveal).toBeNull();
  });

  it('submitAnswer appends answers and resetScores clears round/score state', () => {
    const store = useGameStore.getState();
    store.addPlayer('Ada');
    const adaId = useGameStore.getState().players[0]!.id;
    store.awardPoints(adaId, 8);
    store.initTimeline([1980, 1995]);
    store.setQuestion(makeQuestion('song-1'));

    const answer: PlayerAnswer = {
      playerId: adaId,
      answer: 1991,
      isCorrect: true,
      pointsAwarded: 3,
      answeredInSeconds: 4.5,
    };
    store.submitAnswer(answer);
    expect(useGameStore.getState().currentAnswers).toEqual([answer]);

    store.resetScores();
    const state = useGameStore.getState();
    expect(state.players[0]!.score).toBe(0);
    expect(state.currentRound).toBe(0);
    expect(state.roundHistory).toEqual([]);
    expect(state.playedSongIds).toEqual([]);
    expect(state.currentAnswers).toEqual([]);
    expect(state.currentQuestion).toBeNull();
    expect(state.currentReveal).toBeNull();
    expect(state.isGameOver).toBe(false);
    expect(state.winnerId).toBeUndefined();
    expect(state.roundPhase).toBe('drawing');
    expect(state.timelineYears).toEqual([]);
  });

  it('startQuickGame creates default player when empty and preserves existing players otherwise', () => {
    const store = useGameStore.getState();
    store.setConfig({ selectedModes: ['lyrics'] });

    store.startQuickGame('song-quick-a');
    let state = useGameStore.getState();
    expect(state.players).toHaveLength(1);
    expect(state.players[0]!.name).toBe('Spieler 1');
    expect(state.currentRound).toBe(1);
    expect(state.roundPhase).toBe('drawing');
    expect(state.currentMode).toBe('lyrics');
    expect(state.currentSongSource).toBe('qr');
    expect(state.quickSongId).toBe('song-quick-a');
    expect(state.playedSongIds).toEqual(['song-quick-a']);

    // With an existing player and empty selectedModes, falls back to 'timeline'
    store.setConfig({ selectedModes: [] });
    store.startQuickGame('song-quick-b');
    state = useGameStore.getState();
    expect(state.players).toHaveLength(1);
    expect(state.currentMode).toBe('timeline');
    expect(state.quickSongId).toBe('song-quick-b');
    expect(state.playedSongIds).toEqual(['song-quick-a', 'song-quick-b']);
  });

  it('advancePhase and setCurrentMode update phase and mode directly', () => {
    const store = useGameStore.getState();
    store.advancePhase('locked-in');
    expect(useGameStore.getState().roundPhase).toBe('locked-in');

    store.setCurrentMode('vibe-check');
    expect(useGameStore.getState().currentMode).toBe('vibe-check');
  });
});
