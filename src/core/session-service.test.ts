import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AnswerChoice,
  AnswerResult,
  CheatOutcome,
  RoundDrawing,
  RoundQuestion,
  RoundReveal,
  SongIdentity,
} from './types';

const phomuCore = vi.hoisted(() => ({
  applyCheat: vi.fn(),
  createSession: vi.fn(),
  discloseIdentity: vi.fn(),
  drawRound: vi.fn(),
  drawRoundById: vi.fn(),
  endGame: vi.fn(),
  initTimeline: vi.fn(),
  addTimelineYear: vi.fn(),
  nextRound: vi.fn(),
  removeTimelineYear: vi.fn(),
  revealRound: vi.fn(),
  startGame: vi.fn(),
  skipBrokenSong: vi.fn(),
  submitChoice: vi.fn(),
  timeoutRound: vi.fn(),
}));

const sessionBridge = vi.hoisted(() => ({
  readSessionState: vi.fn(),
  restoreSession: vi.fn(),
  sessionState: vi.fn(),
}));

const catalogueService = vi.hoisted(() => ({
  openCatalogue: vi.fn(),
  catalogueYearScaleOfBase: vi.fn(),
}));

vi.mock('./phomu-core', () => phomuCore);
vi.mock('./session-bridge', () => sessionBridge);
vi.mock('./catalogue-service', () => catalogueService);

import {
  addTimelineYear,
  advance,
  applyCheat,
  currentSession,
  disclose,
  drawById,
  drawRandom,
  dropTimelineYear,
  finish,
  openSession,
  reveal,
  skipBrokenSong,
  startTimeline,
  submit,
  timeout,
  yearScale,
} from './session-service';

const SESSION_HANDLE = BigInt(42);
const CATALOGUE_HANDLE = BigInt(7);

const mockDrawing: RoundDrawing = {
  phase: 'drawing',
  roundNumber: 1,
  mode: 'timeline',
  autoDraw: false,
};

const mockQuestion: RoundQuestion = {
  phase: 'question',
  roundNumber: 1,
  mode: 'survivor',
  hints: [],
  options: [],
  identity: null,
  pointsPossible: 3,
  answersLocked: false,
  songId: 'song-1',
  media: {
    youtube: 'https://youtu.be/example',
    youtubeAlternatives: [],
    spotify: null,
    spotifyFreePreview: null,
    amazonMusic: null,
    amazonPrimePreview: null,
    coverLink: null,
    startSeconds: 0,
    endSeconds: 30,
  },
  context: { timelineYears: [], genre: 'Pop', pack: null },
};

const mockReveal: RoundReveal = {
  phase: 'reveal',
  roundNumber: 1,
  mode: 'survivor',
  title: 'Test Song',
  artist: 'Test Artist',
  year: 1995,
  isCorrect: true,
  pointsAwarded: 3,
  timelineYears: [],
  song: null,
};

describe('session-service', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    await finish();
  });

  it('starts with no active session and rejects session commands', async () => {
    expect(currentSession()).toBeNull();

    await expect(drawRandom()).rejects.toThrow('no game is running');
    await expect(drawById('song-1')).rejects.toThrow('no game is running');
    await expect(
      submit({ kind: 'survivor', guessedOneHit: true })
    ).rejects.toThrow('no game is running');
    await expect(startTimeline([1970, 1980, 1990])).rejects.toThrow(
      'no game is running'
    );
    await expect(dropTimelineYear(1980)).rejects.toThrow('no game is running');
    await expect(addTimelineYear(1980)).rejects.toThrow('no game is running');
    await expect(applyCheat('survivor-artist')).rejects.toThrow(
      'no game is running'
    );
    await expect(disclose()).rejects.toThrow('no game is running');
    await expect(reveal()).rejects.toThrow('no game is running');
    await expect(timeout()).rejects.toThrow('no game is running');
    await expect(skipBrokenSong()).rejects.toThrow('no game is running');
    await expect(advance()).rejects.toThrow('no game is running');

    // finish() is a no-op when no session is open
    await expect(finish()).resolves.toBeUndefined();
    expect(phomuCore.endGame).not.toHaveBeenCalled();
  });

  it('loads the catalogue year scale without requiring an active session', async () => {
    catalogueService.openCatalogue.mockResolvedValueOnce(CATALOGUE_HANDLE);
    catalogueService.catalogueYearScaleOfBase.mockReturnValueOnce([
      1960, 1980, 2000,
    ]);

    const scale = await yearScale();

    expect(scale).toEqual([1960, 1980, 2000]);
    expect(catalogueService.openCatalogue).toHaveBeenCalledTimes(1);
    expect(catalogueService.catalogueYearScaleOfBase).toHaveBeenCalledWith(
      CATALOGUE_HANDLE
    );
  });

  it('opens a session and forwards round lifecycle commands to phomu-core', async () => {
    catalogueService.openCatalogue.mockResolvedValueOnce(CATALOGUE_HANDLE);
    phomuCore.createSession.mockReturnValueOnce(SESSION_HANDLE);
    phomuCore.startGame.mockReturnValueOnce(mockDrawing);

    const players = [{ id: 'p1', name: 'Alice', isPilot: true }];
    const teams = [{ id: 't1', name: 'Team A', playerIds: ['p1'] }];
    const drawing = await openSession({ targetScore: 20 }, players, teams);

    expect(drawing).toEqual({
      ...mockDrawing,
      timelineYears: [],
      restored: false,
    });
    expect(currentSession()).toBe(SESSION_HANDLE);
    expect(phomuCore.createSession).toHaveBeenCalledWith(
      { targetScore: 20 },
      players,
      teams,
      CATALOGUE_HANDLE,
      expect.any(Number),
      expect.any(Number)
    );
    expect(phomuCore.startGame).toHaveBeenCalledWith(
      SESSION_HANDLE,
      expect.any(Number)
    );

    phomuCore.drawRound.mockReturnValueOnce(mockQuestion);
    expect(await drawRandom()).toEqual(mockQuestion);
    expect(phomuCore.drawRound).toHaveBeenCalledWith(SESSION_HANDLE, 'random');

    phomuCore.drawRoundById.mockReturnValueOnce(mockQuestion);
    expect(await drawById('song-1')).toEqual(mockQuestion);
    expect(phomuCore.drawRoundById).toHaveBeenCalledWith(
      SESSION_HANDLE,
      'song-1'
    );

    const choice: AnswerChoice = { kind: 'timeline', slot: 2 };
    const answerResult: AnswerResult = {
      score: {
        roundNumber: 1,
        isCorrect: true,
        pointsAwarded: 4,
        playerScore: 4,
        teamScore: null,
        phase: 'question',
      },
      feedback: {
        identity: { title: 'Test Song', artist: 'Test Artist', year: 1995 },
        genre: 'Pop',
        detail: { year: 1995, slot: 2 },
      },
    };
    phomuCore.submitChoice.mockReturnValueOnce(answerResult);
    expect(await submit(choice, 8.5)).toEqual(answerResult);
    expect(phomuCore.submitChoice).toHaveBeenCalledWith(
      SESSION_HANDLE,
      choice,
      8.5
    );

    phomuCore.initTimeline.mockReturnValueOnce([1970, 1980, 1990]);
    expect(await startTimeline([1970, 1980, 1990])).toEqual([1970, 1980, 1990]);
    expect(phomuCore.initTimeline).toHaveBeenCalledWith(
      SESSION_HANDLE,
      [1970, 1980, 1990]
    );

    phomuCore.removeTimelineYear.mockReturnValueOnce([1970, 1990]);
    expect(await dropTimelineYear(1980)).toEqual([1970, 1990]);
    expect(phomuCore.removeTimelineYear).toHaveBeenCalledWith(
      SESSION_HANDLE,
      1980
    );

    phomuCore.addTimelineYear.mockReturnValueOnce([1970, 1980, 1990]);
    expect(await addTimelineYear(1980)).toEqual([1970, 1980, 1990]);
    expect(phomuCore.addTimelineYear).toHaveBeenCalledWith(
      SESSION_HANDLE,
      1980
    );

    const cheatOutcome: CheatOutcome = {
      penalty: 1,
      decadeHint: null,
      jokerSlot: null,
      identity: null,
      options: ['Chill', 'Epic', 'Dark'],
    };
    phomuCore.applyCheat.mockReturnValueOnce(cheatOutcome);
    expect(await applyCheat('vibe-check-options')).toEqual(cheatOutcome);
    expect(phomuCore.applyCheat).toHaveBeenCalledWith(
      SESSION_HANDLE,
      'vibe-check-options'
    );

    const identity: SongIdentity = {
      title: 'Test Song',
      artist: 'Test Artist',
      year: 1995,
    };
    phomuCore.discloseIdentity.mockReturnValueOnce(identity);
    expect(await disclose()).toEqual(identity);
    expect(phomuCore.discloseIdentity).toHaveBeenCalledWith(SESSION_HANDLE);

    phomuCore.revealRound.mockReturnValueOnce(mockReveal);
    expect(await reveal()).toEqual(mockReveal);
    expect(phomuCore.revealRound).toHaveBeenCalledWith(SESSION_HANDLE);

    phomuCore.timeoutRound.mockReturnValueOnce(mockReveal);
    expect(await timeout()).toEqual(mockReveal);
    expect(phomuCore.timeoutRound).toHaveBeenCalledWith(SESSION_HANDLE);

    phomuCore.skipBrokenSong.mockReturnValueOnce(mockDrawing);
    expect(await skipBrokenSong()).toEqual(mockDrawing);
    expect(phomuCore.skipBrokenSong).toHaveBeenCalledWith(SESSION_HANDLE);

    phomuCore.nextRound.mockReturnValueOnce(mockDrawing);
    expect(await advance()).toEqual(mockDrawing);
    expect(phomuCore.nextRound).toHaveBeenCalledWith(
      SESSION_HANDLE,
      expect.any(Number)
    );
  });

  it('ends the game and clears the session handle on finish', async () => {
    catalogueService.openCatalogue.mockResolvedValueOnce(CATALOGUE_HANDLE);
    phomuCore.createSession.mockReturnValueOnce(SESSION_HANDLE);
    phomuCore.startGame.mockReturnValueOnce(mockDrawing);

    await openSession({}, [], []);
    expect(currentSession()).toBe(SESSION_HANDLE);

    await finish('p1');

    expect(phomuCore.endGame).toHaveBeenCalledWith(SESSION_HANDLE, 'p1');
    expect(currentSession()).toBeNull();
    await expect(drawRandom()).rejects.toThrow('no game is running');
  });

  it('writes the state of the session into the storage after a command', async () => {
    globalThis.localStorage.clear();
    catalogueService.openCatalogue.mockResolvedValueOnce(CATALOGUE_HANDLE);
    phomuCore.createSession.mockReturnValueOnce(SESSION_HANDLE);
    phomuCore.startGame.mockReturnValueOnce(mockDrawing);
    sessionBridge.sessionState.mockReturnValue('{"schemaVersion":1}');

    await openSession({}, [], []);

    // The state of the base is written — the game survives a reload of the
    // page.
    expect(globalThis.localStorage.getItem('phomu-core-state')).toBe(
      '{"schemaVersion":1}'
    );
    expect(sessionBridge.sessionState).toHaveBeenCalledWith(SESSION_HANDLE);

    phomuCore.drawRound.mockReturnValueOnce(mockQuestion);
    await drawRandom();

    // The state is written again — the state of the game is the truth.
    expect(sessionBridge.sessionState).toHaveBeenCalledTimes(2);
  });

  it('restores the session of the last game after a reload', async () => {
    globalThis.localStorage.clear();
    globalThis.localStorage.setItem(
      'phomu-core-state',
      JSON.stringify({ schemaVersion: 1, timelineYears: [1970, 1980, 1990] })
    );
    catalogueService.openCatalogue.mockResolvedValueOnce(CATALOGUE_HANDLE);
    sessionBridge.restoreSession.mockReturnValueOnce(SESSION_HANDLE);
    sessionBridge.readSessionState.mockReturnValueOnce({
      phase: 'drawing',
      roundNumber: 3,
      currentMode: 'survivor',
      isGameOver: false,
    });

    const start = await openSession({}, [], []);

    // The game continues where it stopped — no new session is created.
    expect(sessionBridge.restoreSession).toHaveBeenCalledWith(
      expect.any(String),
      CATALOGUE_HANDLE
    );
    expect(phomuCore.createSession).not.toHaveBeenCalled();
    expect(currentSession()).toBe(SESSION_HANDLE);
    expect(start).toEqual({
      phase: 'drawing',
      roundNumber: 3,
      mode: 'survivor',
      autoDraw: false,
      timelineYears: [1970, 1980, 1990],
      restored: true,
    });
  });

  it('starts a fresh game when the stored state is broken', async () => {
    globalThis.localStorage.clear();
    globalThis.localStorage.setItem('phomu-core-state', '{"schemaVersion":1}');
    catalogueService.openCatalogue.mockResolvedValueOnce(CATALOGUE_HANDLE);
    sessionBridge.restoreSession.mockImplementationOnce(() => {
      throw new Error('CoreError: the state is refused');
    });
    phomuCore.createSession.mockReturnValueOnce(SESSION_HANDLE);
    phomuCore.startGame.mockReturnValueOnce(mockDrawing);
    sessionBridge.sessionState.mockReturnValue('{"schemaVersion":2}');

    const start = await openSession({}, [], []);

    // A broken state must not stop the player — the game starts fresh.
    expect(phomuCore.createSession).toHaveBeenCalled();
    expect(start.restored).toBe(false);
    // The broken state is gone — the state of the new game stands in its
    // place, and the broken state does not fail again.
    expect(globalThis.localStorage.getItem('phomu-core-state')).toBe(
      '{"schemaVersion":2}'
    );
  });

  it('forgets the state of the session when the game ends', async () => {
    globalThis.localStorage.clear();
    catalogueService.openCatalogue.mockResolvedValueOnce(CATALOGUE_HANDLE);
    phomuCore.createSession.mockReturnValueOnce(SESSION_HANDLE);
    phomuCore.startGame.mockReturnValueOnce(mockDrawing);
    sessionBridge.sessionState.mockReturnValue('{"schemaVersion":1}');

    await openSession({}, [], []);
    expect(globalThis.localStorage.getItem('phomu-core-state')).not.toBeNull();

    await finish('p1');

    // The next game starts fresh — it does not restore the game that is over.
    expect(globalThis.localStorage.getItem('phomu-core-state')).toBeNull();
  });
});
