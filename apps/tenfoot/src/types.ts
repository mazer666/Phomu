/**
 * The public contract of the ten-foot shell.
 *
 * WHAT: the types a television package needs to mount the shell and to drive
 * it with a remote control.
 *
 * WHY the contract is small: the shell is the same on every television
 * platform (webOS, Tizen, …). The package decides where the artefacts live
 * and which language the shell speaks; the shell decides nothing about the
 * game — every rule comes from the base through the bridge
 * (`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-114`).
 *
 * WHY the strings are handed over: the shell carries no text of its own.
 * Every visible text is looked up in the flattened translation that the
 * build script writes (`strings.de.json`, `strings.en.json`), so that a
 * package cannot ship a half-translated interface (`AGENTS.md` rule 11).
 *
 * EXAMPLE: `mountTenFoot({ container, catalogueBytes, language: 'de',
 * strings, wasmUrl })` returns the shell.
 */

/** The languages the shell speaks. */
export type TenFootLanguage = 'de' | 'en';

/** The options of the shell. */
export interface TenFootOptions {
  /** The element the shell renders into. */
  container: HTMLElement;
  /** The compressed catalogue artefact — the shell moves the bytes. */
  catalogueBytes: Uint8Array;
  /** The language of the interface. */
  language: TenFootLanguage;
  /** The flattened translation — the dotted keys of the locale files. */
  strings: Record<string, string>;
  /** The URL of `phomu_core_bg.wasm`. */
  wasmUrl: string;
}

/** The phase the shell is in. */
export type TenFootPhase =
  | { phase: 'loading' }
  | { phase: 'lobby' }
  | { phase: 'question'; choices: string[]; yearScale: number[] }
  | { phase: 'reveal'; title: string; artist: string; points: number }
  | { phase: 'scores' }
  | { phase: 'finished' }
  | { phase: 'error'; message: string };

/** The shell itself. */
export interface TenFootApp {
  /** Loads the base, opens the catalogue and starts the game. */
  start(): Promise<void>;
  /** Removes the shell from the page. */
  destroy(): void;
  /** The ids of the focusable elements in focus order — for tests and for the remote. */
  focusPath(): string[];
  /** Handles a key code (see `keys.ts`). */
  press(key: number): void;
  /** The current state of the shell — for tests. */
  state(): TenFootPhase;
}
