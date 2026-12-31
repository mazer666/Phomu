/**
 * The bridge of the state of the session.
 *
 * WHAT: the calls into the WebAssembly module that carry the state of a
 * session — the state the base allows to be persisted, the rehydration of a
 * session from it and the state of the running session.
 *
 * WHY the calls live in a module of their own: the state of a session is a
 * concern of its own — it survives the interruption of the game, and nothing
 * else in the game loop does. The module keeps the wire format of the base in
 * one place for it (docs/design/PLATFORM-ARCHITECTURE.md § 10.2, rule C-4).
 *
 * WHY the base decides what is persisted: the base knows which fields of a
 * session may survive an interruption — the question of the running round
 * never reaches the storage of the shell.
 *
 * EXAMPLE: `sessionState` returns the document that the shell writes into the
 * storage of the browser.
 */
'use client';

import {
  phomu_session_from_state,
  phomu_session_snapshot,
  phomu_session_to_state,
} from './generated/phomu_wasm.js';
import { callBridge, parseBridge } from './errors';
import type { CoreSessionState } from './types';

/**
 * The state of the session, as the base allows it to be persisted.
 *
 * @param handle - The handle of the session.
 * @returns The state of the session as JSON.
 */
export function sessionState(handle: bigint): string {
  return callBridge(() => phomu_session_to_state(handle));
}

/**
 * Restores a session from the state the base wrote.
 *
 * WHY the catalogue is an argument: the pool of the artists is not part of
 * the state — it belongs to the catalogue the session draws from.
 *
 * @param state - The state of the session as JSON.
 * @param catalogue - The handle of the catalogue.
 * @returns The handle of the restored session.
 */
export function restoreSession(state: string, catalogue: bigint): bigint {
  return callBridge(() => phomu_session_from_state(state, catalogue));
}

/**
 * The state of the running session.
 *
 * @param handle - The handle of the session.
 * @returns The phase, the round and the mode of the session.
 */
export function readSessionState(handle: bigint): CoreSessionState {
  return callBridge(() =>
    parseBridge<CoreSessionState>(phomu_session_snapshot(handle))
  );
}
