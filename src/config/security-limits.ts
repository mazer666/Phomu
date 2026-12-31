/**
 * The limits of the untrusted inputs of the browser.
 *
 * WHY this module exists: some values arrive from outside — a scanned QR
 * code, a link of the catalogue — and they have to be bounded before they
 * are used. Those bounds are constants, and `src/config/` is the only
 * source of constants (ARCHITECTURE.md §7.1).
 *
 * WHY a module of its own: the limits are thematically separate from the
 * rules of the game (`game-config.ts`), from the censorship
 * (`spoiler-config.ts`) and from the year range (`song-year-range.ts`).
 * They belong to the hardening of the input, not to one game mode.
 */

/**
 * The longest input that is still parsed as a QR intent (characters).
 *
 * WHY the bound: a QR code is an untrusted input. A payload beyond this
 * length carries no intent that the product could use — a player name, a
 * pack, a session code — and it is refused before it is parsed.
 */
export const MAX_QR_INTENT_LENGTH = 512;

/**
 * The URL schemes a QR intent may have.
 *
 * WHY the list: `javascript:`, `data:`, `file:` and `http:` are refused.
 * A card of the product carries either a web link (`https:`) or the deep
 * link of the app (`phomu:`).
 */
export const ALLOWED_QR_INTENT_PROTOCOLS = ['https:', 'phomu:'] as const;
