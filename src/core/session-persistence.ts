/**
 * The persistence of the session of the core.
 *
 * WHAT: the state of the session of the base — written into the storage of the
 * browser after every command of the round, read back from it when the page is
 * reloaded.
 *
 * WHY the session survives a reload: the shell of the browser is a static
 * export and the browser is the only storage it has. A session that is
 * interrupted — the tab is closed, the page is reloaded — has to be able to
 * continue, and the state of the session is the only thing that survives the
 * interruption.
 *
 * WHY the base decides what is written: the base knows which fields of a
 * session may be persisted — the question of the running round never reaches
 * the storage of the shell (docs/design/PLATFORM-ARCHITECTURE.md § 10.2,
 * rule C-4).
 *
 * EXAMPLE: after the answer of a player, the state of the base carries the
 * scores — and a reload of the page finds the game with these scores.
 */
'use client';

import {
  readSessionState,
  restoreSession,
  sessionState,
} from './session-bridge';
import {
  clearStoredState,
  readStoredState,
  timelineYearsOf,
  writeStoredState,
} from './session-storage';
import type { RoundDrawing } from './types';

/**
 * The session of the game, as the shell starts it.
 *
 * WHY the years of the timeline travel with it: a session that was restored
 * keeps the years it had — the shell draws the timeline of the core, not the
 * years of the last game.
 */
export interface CoreSessionStart extends RoundDrawing {
  /** The years of the timeline of the core. */
  timelineYears?: number[];
  /** Whether the session was restored from the stored state. */
  restored?: boolean;
}

/**
 * Writes the state of the session into the storage of the browser.
 *
 * WHY it happens after every command: the state of the base is the truth of
 * the game, and a reload of the page has to find the game as it was left.
 *
 * @param handle - The handle of the session.
 */
export function persistSessionState(handle: bigint): void {
  try {
    writeStoredState(sessionState(handle));
  } catch (failure) {
    // WHY the silence: a storage that refuses the write must not stop the
    // game. The game goes on without a state to restore.
    console.warn('the state of the session could not be written', failure);
  }
}

/**
 * Restores the session of the last game from the storage of the browser.
 *
 * WHY a fresh game is the fallback: a state that the base refuses — it is
 * broken, it belongs to another version of the base — must not stop the
 * player. The game starts fresh, and the broken state is removed so that it
 * does not fail again.
 *
 * @param catalogue - The handle of the catalogue the session draws from.
 * @returns The handle of the restored session and the view of the round, or
 *   `null` when there is no session to restore.
 */
export function restoreSessionState(
  catalogue: bigint
): { handle: bigint; start: CoreSessionStart } | null {
  const stored = readStoredState();
  if (stored === null) {
    return null;
  }
  try {
    const handle = restoreSession(stored, catalogue);
    const state = readSessionState(handle);
    const view: RoundDrawing = {
      phase: 'drawing',
      roundNumber: state.roundNumber,
      mode: state.currentMode,
      autoDraw: false,
    };
    return {
      handle,
      start: { ...view, timelineYears: timelineYearsOf(stored), restored: true },
    };
  } catch (failure) {
    console.warn(
      'the stored state of the session could not be read — a new game starts',
      failure
    );
    clearStoredState();
    return null;
  }
}

/**
 * Removes the state of the session from the storage of the browser.
 *
 * WHY it exists: the game is over — the next game starts fresh and must not
 * restore the state of the game that is over.
 */
export function forgetSessionState(): void {
  clearStoredState();
}
