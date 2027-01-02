/**
 * The ten-foot shell of Phomu.
 *
 * WHAT: the entry point of the shared television shell — a framework-free
 * TypeScript shell that plays the game through the WebAssembly bridge and is
 * driven by the remote of the television.
 *
 * WHY the shell is shared: the webOS package and the Tizen package carry the
 * same shell. The packages decide where the artefacts live and which
 * language the shell speaks; the shell decides nothing about the game
 * (`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-114`, `SHELL-121`).
 *
 * EXAMPLE: `mountTenFoot({ container, catalogueBytes, language: 'de',
 * strings, wasmUrl })` returns the shell; `press(KEY_OK)` starts the game.
 */

import { TenFootShell } from './tenfoot-app';
import type { TenFootApp, TenFootOptions } from './types';

export {
  KEY_BACK,
  KEY_DOWN,
  KEY_LEFT,
  KEY_OK,
  KEY_RIGHT,
  KEY_UP,
  isNavigationKey,
} from './keys';
export type {
  TenFootApp,
  TenFootLanguage,
  TenFootOptions,
  TenFootPhase,
} from './types';

/**
 * Mounts the ten-foot shell.
 *
 * WHY the function is the only entry point: the package needs nothing else
 * of the shell — the shell renders itself into the element it is given.
 *
 * @param options - The options of the shell.
 * @returns The shell.
 */
export function mountTenFoot(options: TenFootOptions): TenFootApp {
  return new TenFootShell(options);
}
