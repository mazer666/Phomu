/**
 * The loader of the base for the ten-foot shell.
 *
 * WHAT: it loads the WebAssembly module of the base from the URL the
 * package hands over, checks the version of the base, opens the catalogue
 * and opens a session.
 *
 * WHY the shell loads the module itself: the package decides where the
 * artefacts live — the webOS package carries the module inside the archive,
 * the Tizen package carries it inside the widget — and the URL is therefore
 * a parameter of the shell (`TenFootOptions.wasmUrl`).
 *
 * WHY the check is closed: a shell that runs against a base it was not
 * written for has to stop at the start-up and not in the middle of a round
 * (`docs/design/BUILD-CONTRACT.md` § 3.2).
 *
 * WHY the configuration is empty: the base owns the modes, the number of the
 * rounds and the points. The shell hands over `{}`, so that the base applies
 * its own defaults and the shell carries no rule of the game
 * (`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-114`).
 *
 * EXAMPLE: `openTenFootSession(catalogueBytes, 'Spieler')` returns the
 * handles of the session and of the catalogue.
 */

import init, {
  phomu_abi_accepts,
} from '../../../src/core/generated/phomu_wasm.js';
import { createSession, startGame } from '../../../src/core/phomu-core';
import {
  catalogueYearScaleOfBase,
  openCatalogueInBase,
} from '../../../src/core/catalogue-service';
import { ABI_BRACKET as ABI_BRACKET_RANGE } from '../../../src/core/phomu-core';
import type { RoundDrawing } from '../../../src/core/types';

/**
 * The bracket of the base versions this shell accepts.
 *
 * WHY the bracket is imported and not stated here: the number lives in one
 * place — the wrapper of the bridge (`src/core/phomu-core.ts`). A second
 * copy of a version bracket is a second thing that has to be changed when
 * the bracket moves; the base itself carries the `any_1_x` bracket
 * (`core/phomu-core/src/abi.rs`), and the shell asks the base whether the
 * version lies inside it.
 */
const ABI_BRACKET = {
  min: parseVersion(ABI_BRACKET_RANGE.min),
  max: parseVersion(ABI_BRACKET_RANGE.max),
};

/**
 * Splits a version into its three numbers.
 *
 * @param version - The version, e.g. `1.99.0`.
 * @returns The three numbers of the version.
 */
function parseVersion(version: string): [number, number, number] {
  const parts = version
    .split('.')
    .map((part) => Number.parseInt(part, 10) || 0);
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0];
}

/** The session of the game, as the base holds it. */
export interface TenFootSession {
  /** The handle of the session. */
  session: bigint;
  /** The drawing view of the base — the mode of the first round. */
  drawing: RoundDrawing;
}

/**
 * Loads the module of the base and checks the version of the base.
 *
 * @param wasmUrl - The URL of `phomu_core_bg.wasm`.
 */
export async function loadTenFootBase(wasmUrl: string): Promise<void> {
  const response = await fetch(wasmUrl);
  if (!response.ok) {
    throw new Error(`the base could not be loaded (${response.status})`);
  }
  const bytes = await response.arrayBuffer();
  await init({ module_or_path: bytes });

  if (!phomu_abi_accepts(...ABI_BRACKET.min, ...ABI_BRACKET.max)) {
    throw new Error('the base lies outside the bracket this shell accepts');
  }
}

/**
 * Opens the catalogue of the base and a session of the game.
 *
 * @param catalogueBytes - The compressed catalogue artefact.
 * @param playerName - The name of the player of the session.
 * @returns The session of the game and the handle of the catalogue.
 */
export function openTenFootSession(
  catalogueBytes: Uint8Array,
  playerName: string
): TenFootSession & { catalogue: bigint; yearScale: number[] } {
  const catalogue = openCatalogueInBase(catalogueBytes);
  const yearScale = catalogueYearScaleOfBase(catalogue);
  return { ...openTenFootRound(catalogue, playerName), catalogue, yearScale };
}

/**
 * Opens a session of the game on an open catalogue.
 *
 * WHY the function exists: a second game of the same television reuses the
 * catalogue of the base — the artefact is inflated once.
 *
 * @param catalogue - The handle of the catalogue.
 * @param playerName - The name of the player of the session.
 * @returns The session of the game.
 */
export function openTenFootRound(
  catalogue: bigint,
  playerName: string
): TenFootSession {
  const session = createSession(
    {},
    [{ id: 'p1', name: playerName, isPilot: true }],
    [],
    catalogue,
    Date.now(),
    Date.now()
  );
  return { session, drawing: startGame(session, Date.now()) };
}
