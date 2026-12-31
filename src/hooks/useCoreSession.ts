/**
 * The session of the core.
 *
 * WHAT: the hook that starts the session of the Rust base when the game
 * page opens, and the commands of the round that the base owns.
 *
 * WHY the hook exists: the core owns the round — it draws the songs,
 * evaluates the answers and releases the solution. The session has to be
 * created before the first round is drawn, and it has to be created exactly
 * once per game (docs/qa/QA-02-SPOILER-FREENESS.md, QA-SPO-001).
 *
 * WHY a failure is reported: a failure used to end in a `console.error`.
 * The player saw a button that did nothing and got no hint. Every failure
 * is therefore written into the state of the session, and the screen shows
 * it. The technical text stays in the console — the player gets a message
 * he can act on.
 *
 * The bridges prepare the pack-aware timeline in the core before drawing.
 * This hook synchronizes its public anchor years from the question context.
 *
 * WHY the session of the core may be an old one: a game that was interrupted
 * — the tab was closed, the page was reloaded — continues where it stopped.
 * The state of the base survives the interruption, and the hook starts the
 * session that the base remembers.
 *
 * EXAMPLE: the game page calls `useCoreRound()` and draws the first card.
 */
'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useGameStore } from '@/stores/game-store';
import { GAME_ERROR_KEYS } from '@/stores/game-store-errors';
import {
  advance,
  drawById,
  drawRandom,
  openSession,
  reveal,
  skipBrokenSong as skipBrokenSongInBase,
  timeout,
} from '@/core/session-service';
import { isAnswersNotLocked } from '@/core/errors';
import type { RoundQuestion } from '@/core/types';

/** The commands of the round that the base owns. */
export interface CoreRound {
  /** Draws a song and opens the question phase. */
  drawCard: () => Promise<void>;
  /** Releases the solution of the round. */
  releaseSolution: () => Promise<void>;
  /** Ends the round without an answer — the timeout. */
  endRoundWithoutAnswer: () => Promise<void>;
  /** Closes the round and prepares the next one. */
  closeRound: () => Promise<void>;
  /** Skips a broken song — the base returns the round to the drawing phase. */
  skipBrokenSong: () => Promise<void>;
}

/**
 * Starts the session of the core and returns the commands of the round.
 *
 * WHY the players and the teams are handed over: the base needs them to
 * know whose turn it is — it evaluates the answer for the active player.
 *
 * WHY a success clears the failure: the failure belongs to the step that
 * failed. A step that works again means the problem is gone — an old
 * message must not stay on the screen.
 */
export function useCoreRound(): CoreRound {
  const config = useGameStore((state) => state.config);
  const players = useGameStore((state) => state.players);
  const teams = useGameStore((state) => state.teams);
  const setQuestion = useGameStore((state) => state.setQuestion);
  const setReveal = useGameStore((state) => state.setReveal);
  const setCurrentMode = useGameStore((state) => state.setCurrentMode);
  const initTimeline = useGameStore((state) => state.initTimeline);
  const nextRound = useGameStore((state) => state.nextRound);
  const setError = useGameStore((state) => state.setError);
  const clearError = useGameStore((state) => state.clearError);
  const skipBrokenSongInShell = useGameStore((state) => state.skipBrokenSong);
  const started = useRef(false);
  // WHY the promise is never cleared: the session of the core belongs to the
  // page, not to one run of the effect. The effect runs again whenever the
  // store hands a new `config`, `players` or `teams` to the hook — and the
  // promise of that run must still be awaited by the commands of the round.
  // A promise that is dropped in between lets a draw reach the base before
  // the session exists: the base refuses it ("no game is running"), the
  // failure is reported — and the banner that reports it disappears again
  // when the session finally opens. The round then stands in the drawing
  // phase without a visible reason.
  const sessionReadyPromiseRef = useRef<Promise<void> | null>(null);
  // WHY the flag is not a lock: a failure belongs to the step that failed.
  // A later step may work again — the base may have recovered — and its
  // success clears the message. The flag therefore decides only which
  // failure the player sees: the failure of the core, and not the secondary
  // failure of a draw that the missing session caused.
  const sessionFailedRef = useRef(false);

  // The core prepares a pack-aware timeline before drawing. The shell reads
  // its public anchor years from the question, just like the native shell.
  useEffect(() => {
    if (started.current) return;
    started.current = true;

    const start = async () => {
      try {
        const view = await openSession(
          config as unknown as Record<string, unknown>,
          players.map((player) => ({
            id: player.id,
            name: player.name,
            teamId: player.teamId,
            isPilot: player.isPilot,
            isSpectator: player.isSpectator,
          })),
          teams.map((team) => ({
            id: team.id,
            name: team.name,
            playerIds: team.playerIds,
          }))
        );
        setCurrentMode(view.mode);
        // WHY the years of the core: the core starts every session with an
        // empty timeline — unless the session was restored, and then the
        // years of the round are the years of the restored session. The shell
        // may still carry the years of the last game — they are persisted —
        // and a timeline that only the shell knows makes the core evaluate the
        // answer against years that are not on the screen.
        initTimeline(view.timelineYears ?? []);
        clearError();
      } catch (failure) {
        console.error('the core could not be started', failure);
        sessionFailedRef.current = true;
        setError(GAME_ERROR_KEYS.coreUnavailable);
      }
    };
    // WHY the promise never rejects: the failure of the session is reported
    // by the banner of the game. The commands of the round await the promise
    // and find out through the flag whether the session is there.
    const readyPromise = start();
    sessionReadyPromiseRef.current = readyPromise;
  }, [
    config,
    players,
    teams,
    setCurrentMode,
    initTimeline,
    setError,
    clearError,
  ]);

  const drawCard = useCallback(async () => {
    try {
      if (sessionReadyPromiseRef.current) {
        await sessionReadyPromiseRef.current;
      }
      const state = useGameStore.getState();
      let question: RoundQuestion;
      if (state.quickSongId) {
        // WHY the identifier: the player chose the song in the library, and
        // the core owns the catalogue — it draws the song by its identifier.
        try {
          question = await drawById(state.quickSongId);
        } catch (failure) {
          // WHY the fallback: a song that the player added or changed in the
          // library is not in the catalogue of the core. The round draws a
          // song from the catalogue instead of ending in a dead screen.
          console.warn(
            'the chosen song is not in the catalogue of the core — a song is drawn instead',
            failure
          );
          question = await drawRandom();
        }
        setQuestion(question, 'qr');
      } else {
        question = await drawRandom();
        setQuestion(question, 'random');
      }
      useGameStore.getState().initTimeline(question.context.timelineYears);
      // WHY the flag is cleared: the base answered — it is there. A later
      // failure is a failure of its own, and not of the session.
      sessionFailedRef.current = false;
      clearError();
    } catch (failure) {
      console.error('the song could not be drawn', failure);
      // WHY the failure of the core: a session that could not be opened
      // makes every draw of the base fail. The player sees the cause — the
      // game could not be started — and not the symptom of the draw.
      setError(
        sessionFailedRef.current
          ? GAME_ERROR_KEYS.coreUnavailable
          : GAME_ERROR_KEYS.drawFailed
      );
    }
  }, [setQuestion, setError, clearError]);

  const releaseSolution = useCallback(async () => {
    try {
      const revealed = await reveal();
      setReveal(revealed);
      clearError();
    } catch (failure) {
      // WHY the fallback: the base releases the solution only after the
      // answers are locked in (C-3). A round that nobody answered — the
      // table skipped the answer — is closed with the timeout of the base,
      // which locks the round and releases the solution in one go.
      if (isAnswersNotLocked(failure)) {
        try {
          const released = await timeout();
          setReveal(released);
          clearError();
          return;
        } catch (second) {
          console.error('the round could not be closed', second);
          setError(GAME_ERROR_KEYS.revealFailed);
          return;
        }
      }
      console.error('the solution could not be released', failure);
      setError(GAME_ERROR_KEYS.revealFailed);
    }
  }, [setReveal, setError, clearError]);

  const endRoundWithoutAnswer = useCallback(async () => {
    try {
      const released = await timeout();
      setReveal(released);
      clearError();
    } catch (failure) {
      console.error('the round could not be closed', failure);
      setError(GAME_ERROR_KEYS.revealFailed);
    }
  }, [setReveal, setError, clearError]);

  const closeRound = useCallback(async () => {
    try {
      const view = await advance();
      if (view.phase === 'drawing') {
        setCurrentMode(view.mode);
      }
      clearError();
    } catch (failure) {
      console.error('the round could not be closed', failure);
      setError(GAME_ERROR_KEYS.roundFailed);
    }
    nextRound();
  }, [nextRound, setCurrentMode, setError, clearError]);

  // WHY the base is asked first: the base holds the phase of the round. The
  // shell may not move the round on its own — otherwise the base stays in
  // the question phase and refuses the next song, and the round is stuck
  // with an error on the screen (GAME-013).
  const skipBrokenSong = useCallback(async () => {
    try {
      if (sessionReadyPromiseRef.current) {
        await sessionReadyPromiseRef.current;
      }
      const view = await skipBrokenSongInBase();
      if (view.mode) {
        setCurrentMode(view.mode);
      }
      skipBrokenSongInShell();
      sessionFailedRef.current = false;
      clearError();
    } catch (failure) {
      console.error('the broken song could not be skipped', failure);
      setError(
        sessionFailedRef.current
          ? GAME_ERROR_KEYS.coreUnavailable
          : GAME_ERROR_KEYS.drawFailed
      );
    }
  }, [setCurrentMode, setError, clearError, skipBrokenSongInShell]);

  return {
    drawCard,
    releaseSolution,
    endRoundWithoutAnswer,
    closeRound,
    skipBrokenSong,
  };
}
