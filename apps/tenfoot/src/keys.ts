/**
 * The input model of the televisions.
 *
 * WHAT: the key codes the shell understands and the test that tells a
 * navigation key from an action key.
 *
 * WHY the codes are the legacy codes: the webOS Magic Remote, the Samsung
 * remote and the browser of a television all deliver the key codes of the
 * DOM (`keyCode`), and the shell therefore speaks one language to every
 * platform. The package maps the events of its platform onto these codes
 * (`apps/webos/INPUT-MODEL.md`, `PLAT-124`).
 *
 * WHY there is no pointer: a television has no pointer. Every action of the
 * shell is reachable with the D-pad alone (`PLAT-103`).
 *
 * EXAMPLE: `press(KEY_OK)` activates the focused element.
 */

/** The key that moves the focus up. */
export const KEY_UP = 38;
/** The key that moves the focus down. */
export const KEY_DOWN = 40;
/** The key that moves the focus left. */
export const KEY_LEFT = 37;
/** The key that moves the focus right. */
export const KEY_RIGHT = 39;
/** The key that activates the focused element. */
export const KEY_OK = 13;
/** The key that goes back. */
export const KEY_BACK = 8;

/**
 * Whether the key moves the focus.
 *
 * WHY the test exists: the shell moves the focus with the four arrow keys
 * and does nothing else with them — the action keys are `KEY_OK` and
 * `KEY_BACK`.
 *
 * @param key - The key code of the press.
 * @returns True when the key is one of the four arrow keys.
 */
export function isNavigationKey(key: number): boolean {
  return (
    key === KEY_UP || key === KEY_DOWN || key === KEY_LEFT || key === KEY_RIGHT
  );
}
