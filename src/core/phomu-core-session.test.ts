import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  AnswerResult,
  CheatOutcome,
  RoundDrawing,
  RoundQuestion,
  RoundReveal,
  RoundView,
  SongIdentity,
} from './types';

const wasmMocks = vi.hoisted(() => ({
  phomu_session_add_timeline_year: vi.fn(),
  phomu_session_cheat: vi.fn(),
  phomu_session_disclose: vi.fn(),
  phomu_session_init_timeline: vi.fn(),
  phomu_session_remove_timeline_year: vi.fn(),
  phomu_session_timeout: vi.fn(),
  phomu_session_draw: vi.fn(),
  phomu_session_draw_by_id: vi.fn(),
  phomu_session_end: vi.fn(),
  phomu_session_new: vi.fn(),
  phomu_session_next_round: vi.fn(),
  phomu_session_reveal: vi.fn(),
  phomu_session_skip_broken_song: vi.fn(),
  phomu_session_start: vi.fn(),
  phomu_session_submit: vi.fn(),
}));

vi.mock('./generated/phomu_wasm.js', () => ({
  default: vi.fn(),
  phomu_abi_version: vi.fn(() => '1.0.0'),
  ...wasmMocks,
}));

const SESSION_HANDLE = BigInt(101);
const CATALOGUE_HANDLE = BigInt(7);

describe('phomu-core session lifecycle & round bridge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('creates a session with serialized arguments', async () => {
    wasmMocks.phomu_session_new.mockReturnValue(SESSION_HANDLE);
    const { createSession } = await import('./phomu-core');

    const config = { targetRounds: 10 };
    const players = [{ id: 'p1', name: 'Alice' }];
    const teams = [{ id: 't1', name: 'Red' }];

    const handle = createSession(
      config,
      players,
      teams,
      CATALOGUE_HANDLE,
      12345,
      999999
    );

    expect(handle).toBe(SESSION_HANDLE);
    expect(wasmMocks.phomu_session_new).toHaveBeenCalledWith(
      JSON.stringify(config),
      JSON.stringify({ players }),
      JSON.stringify({ teams }),
      CATALOGUE_HANDLE,
      12345,
      999999
    );
  });

  it('starts, skips broken songs, draws, reveals, advances, times out, and ends a session', async () => {
    const drawing: RoundDrawing = {
      phase: 'drawing',
      roundNumber: 1,
      mode: 'timeline',
      autoDraw: false,
    };
    const question: RoundQuestion = {
      phase: 'question',
      roundNumber: 1,
      mode: 'timeline',
      hints: [],
      options: [],
      identity: null,
      pointsPossible: 3,
      answersLocked: false,
      songId: 'song-1',
      media: {
        youtube: 'https://youtu.be/abc',
        youtubeAlternatives: [],
        spotify: null,
        spotifyFreePreview: null,
        amazonMusic: null,
        amazonPrimePreview: null,
        coverLink: null,
        startSeconds: 0,
        endSeconds: 30,
      },
      context: { timelineYears: [1980, 1990], genre: 'Pop', pack: null },
    };
    const reveal: RoundReveal = {
      phase: 'reveal',
      roundNumber: 1,
      mode: 'timeline',
      title: 'Track',
      artist: 'Artist',
      year: 1985,
      isCorrect: true,
      pointsAwarded: 3,
      timelineYears: [1980, 1985, 1990],
      song: null,
    };
    const view: RoundView = drawing;

    wasmMocks.phomu_session_start.mockReturnValue(JSON.stringify(drawing));
    wasmMocks.phomu_session_skip_broken_song.mockReturnValue(
      JSON.stringify(drawing)
    );
    wasmMocks.phomu_session_draw.mockReturnValue(JSON.stringify(question));
    wasmMocks.phomu_session_draw_by_id.mockReturnValue(
      JSON.stringify(question)
    );
    wasmMocks.phomu_session_reveal.mockReturnValue(JSON.stringify(reveal));
    wasmMocks.phomu_session_timeout.mockReturnValue(JSON.stringify(reveal));
    wasmMocks.phomu_session_next_round.mockReturnValue(JSON.stringify(view));
    wasmMocks.phomu_session_end.mockReturnValue('summary-json');

    const core = await import('./phomu-core');

    expect(core.startGame(SESSION_HANDLE, 1000)).toEqual(drawing);
    expect(wasmMocks.phomu_session_start).toHaveBeenCalledWith(
      SESSION_HANDLE,
      1000
    );

    expect(core.skipBrokenSong(SESSION_HANDLE)).toEqual(drawing);
    expect(core.drawRound(SESSION_HANDLE, 'random')).toEqual(question);
    expect(wasmMocks.phomu_session_draw).toHaveBeenCalledWith(
      SESSION_HANDLE,
      'random'
    );

    expect(core.drawRoundById(SESSION_HANDLE, 'song-42')).toEqual(question);
    expect(wasmMocks.phomu_session_draw_by_id).toHaveBeenCalledWith(
      SESSION_HANDLE,
      'song-42'
    );

    expect(core.revealRound(SESSION_HANDLE)).toEqual(reveal);
    expect(core.timeoutRound(SESSION_HANDLE)).toEqual(reveal);
    expect(core.nextRound(SESSION_HANDLE, 2000)).toEqual(view);
    expect(wasmMocks.phomu_session_next_round).toHaveBeenCalledWith(
      SESSION_HANDLE,
      2000
    );

    expect(core.endGame(SESSION_HANDLE)).toBe('summary-json');
    expect(wasmMocks.phomu_session_end).toHaveBeenCalledWith(
      SESSION_HANDLE,
      null
    );

    expect(core.endGame(SESSION_HANDLE, 'p1')).toBe('summary-json');
    expect(wasmMocks.phomu_session_end).toHaveBeenCalledWith(
      SESSION_HANDLE,
      'p1'
    );
  });

  it('manages timeline years via Int32Array and scalar commands', async () => {
    wasmMocks.phomu_session_init_timeline.mockReturnValue(
      JSON.stringify({ timelineYears: [1970, 1980] })
    );
    wasmMocks.phomu_session_add_timeline_year.mockReturnValue(
      JSON.stringify({ timelineYears: [1970, 1980, 1990] })
    );
    wasmMocks.phomu_session_remove_timeline_year.mockReturnValue(
      JSON.stringify({ timelineYears: [1970, 1990] })
    );

    const core = await import('./phomu-core');

    expect(core.initTimeline(SESSION_HANDLE, [1970, 1980])).toEqual([
      1970, 1980,
    ]);
    expect(wasmMocks.phomu_session_init_timeline).toHaveBeenCalledWith(
      SESSION_HANDLE,
      new Int32Array([1970, 1980])
    );

    expect(core.addTimelineYear(SESSION_HANDLE, 1990)).toEqual([
      1970, 1980, 1990,
    ]);
    expect(wasmMocks.phomu_session_add_timeline_year).toHaveBeenCalledWith(
      SESSION_HANDLE,
      1990
    );

    expect(core.removeTimelineYear(SESSION_HANDLE, 1980)).toEqual([1970, 1990]);
    expect(wasmMocks.phomu_session_remove_timeline_year).toHaveBeenCalledWith(
      SESSION_HANDLE,
      1980
    );
  });

  it('submits choices, applies cheats, and discloses identity', async () => {
    const answerResult: AnswerResult = {
      score: {
        roundNumber: 1,
        isCorrect: true,
        pointsAwarded: 4,
        playerScore: 4,
        teamScore: null,
        phase: 'locked-in',
      },
      feedback: {
        identity: null,
        genre: 'Pop',
        detail: {},
      },
    };
    const cheatOutcome: CheatOutcome = {
      penalty: 1,
      decadeHint: null,
      jokerSlot: 2,
      options: [],
      identity: null,
    };
    const identity: SongIdentity = {
      title: 'Song Title',
      artist: 'Song Artist',
      year: 1994,
    };

    wasmMocks.phomu_session_submit.mockReturnValue(
      JSON.stringify(answerResult)
    );
    wasmMocks.phomu_session_cheat.mockReturnValue(JSON.stringify(cheatOutcome));
    wasmMocks.phomu_session_disclose
      .mockReturnValueOnce(JSON.stringify({ identity }))
      .mockReturnValueOnce(JSON.stringify({ identity: null }));

    const core = await import('./phomu-core');

    expect(
      core.submitChoice(SESSION_HANDLE, {
        kind: 'survivor',
        guessedOneHit: true,
      })
    ).toEqual(answerResult);
    expect(wasmMocks.phomu_session_submit).toHaveBeenCalledWith(
      SESSION_HANDLE,
      JSON.stringify({ kind: 'survivor', guessedOneHit: true }),
      null
    );

    expect(
      core.submitChoice(SESSION_HANDLE, { kind: 'timeline', slot: 1 }, 12.5)
    ).toEqual(answerResult);
    expect(wasmMocks.phomu_session_submit).toHaveBeenCalledWith(
      SESSION_HANDLE,
      JSON.stringify({ kind: 'timeline', slot: 1 }),
      12.5
    );

    expect(core.applyCheat(SESSION_HANDLE, 'timeline-joker')).toEqual(
      cheatOutcome
    );
    expect(wasmMocks.phomu_session_cheat).toHaveBeenCalledWith(
      SESSION_HANDLE,
      'timeline-joker'
    );

    expect(core.discloseIdentity(SESSION_HANDLE)).toEqual(identity);
    expect(core.discloseIdentity(SESSION_HANDLE)).toBeNull();
  });

  it('converts WASM JSON failures into CoreError', async () => {
    wasmMocks.phomu_session_reveal.mockImplementation(() => {
      throw JSON.stringify({
        code: 2001,
        messageKey: 'errors.answersNotLocked',
        context: { phase: 'question' },
      });
    });

    const { revealRound, CoreError } = await import('./phomu-core');

    let caught: unknown;
    try {
      revealRound(SESSION_HANDLE);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(CoreError);
    expect(caught).toMatchObject({
      code: 2001,
      messageKey: 'errors.answersNotLocked',
    });
  });
});
