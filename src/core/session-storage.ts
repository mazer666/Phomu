/**
 * The storage of the state of the session.
 *
 * WHAT: the state of the session of the base, written into the storage of the
 * browser and read back from it.
 *
 * WHY the state survives a reload: the shell of the browser is a static export
 * and the browser is the only storage it has. A session that is interrupted —
 * the tab is closed, the page is reloaded — has to be able to continue, and
 * the state of the session is the only thing that survives the interruption.
 *
 * WHY the base decides what is written: the base knows which fields of a
 * session may be persisted — the question of the running round never reaches
 * the storage of the shell (docs/design/PLATFORM-ARCHITECTURE.md § 10.2,
 * rule C-4). The shell writes the document of the base and reads nothing else
 * out of it than the years of the timeline.
 *
 * EXAMPLE: `writeStoredState` stores the state of the base after a command of
 * the round; `readStoredState` hands it back after a reload of the page.
 */

/** The key of the state of the session in the storage of the browser. */
export const CORE_STATE_KEY = 'phomu-core-state';

/**
 * The storage of the browser — or `null` when there is none.
 *
 * WHY the check: the shell is a static export and it is rendered on the
 * server as well — there is no storage there.
 *
 * @returns The storage of the browser, or `null` when there is none.
 */
function storage(): Storage | null {
  if (typeof globalThis === 'undefined') {
    return null;
  }
  return globalThis.localStorage ?? null;
}

/**
 * The state of the session that the storage holds.
 *
 * WHY the failure is swallowed: a storage that refuses the read — it is full,
 * it is blocked by the browser — must not stop the game. The game then starts
 * fresh.
 *
 * @returns The stored state, or `null` when there is none.
 */
export function readStoredState(): string | null {
  try {
    return storage()?.getItem(CORE_STATE_KEY) ?? null;
  } catch {
    return null;
  }
}

/**
 * Writes the state of the session into the storage of the browser.
 *
 * WHY the failure is swallowed: a storage that refuses the write must not
 * stop the game. The game then continues without a state to restore.
 *
 * @param state - The state of the session as JSON.
 */
export function writeStoredState(state: string): void {
  try {
    storage()?.setItem(CORE_STATE_KEY, state);
  } catch {
    // WHY the silence: the game goes on without a state to restore.
  }
}

/**
 * Removes the state of the session from the storage of the browser.
 *
 * WHY it exists: the game is over — the next game starts fresh and must not
 * restore the state of the game that is over.
 */
export function clearStoredState(): void {
  try {
    storage()?.removeItem(CORE_STATE_KEY);
  } catch {
    // WHY the silence: the game goes on.
  }
}

/**
 * The years of the timeline of the stored state.
 *
 * WHY the shell reads them: the base has no export that reports the timeline
 * of a restored session — the years are part of the state the base wrote, and
 * the shell needs them to draw the timeline of the round.
 *
 * @param state - The stored state as JSON.
 * @returns The years of the timeline, or an empty list when the state carries
 *   none.
 */
export function timelineYearsOf(state: string): number[] {
  try {
    const document = JSON.parse(state) as { timelineYears?: unknown };
    const years = document.timelineYears;
    return Array.isArray(years) ? years.filter((year) => typeof year === 'number') : [];
  } catch {
    return [];
  }
}
