/**
 * The translation of the ten-foot shell.
 *
 * WHAT: the lookup of the visible texts in the flattened translation and the
 * filling of the placeholders of a text.
 *
 * WHY the shell owns no text: every visible text comes from the locale files
 * of the project (`src/i18n/locales/*.json`). The build script flattens them
 * into `strings.de.json` and `strings.en.json`, and the shell looks the keys
 * up (`AGENTS.md` rule 11).
 *
 * WHY a missing key is not fatal: a key that is missing must not end the
 * game — the key itself is shown, so that the gap is visible on the screen
 * instead of in a log nobody reads.
 *
 * EXAMPLE: `t('game.header.round', { round: 3 })` returns `Round 3`.
 */

/** The values that fill the placeholders of a text. */
export type StringParams = Record<string, string | number>;

/** The lookup of the texts of the shell. */
export interface Translator {
  /**
   * Looks a text up and fills its placeholders.
   *
   * @param key - The dotted key of the text.
   * @param params - The values of the placeholders.
   * @returns The text of the key.
   */
  t(key: string, params?: StringParams): string;
  /**
   * Whether the translation knows the key.
   *
   * @param key - The dotted key of the text.
   * @returns True when the key is in the translation.
   */
  has(key: string): boolean;
}

/**
 * Creates the lookup of the texts.
 *
 * @param strings - The flattened translation.
 * @returns The lookup of the texts.
 */
export function createTranslator(strings: Record<string, string>): Translator {
  return {
    t(key: string, params?: StringParams): string {
      const template = strings[key];
      if (template === undefined) {
        return key;
      }
      if (params === undefined) {
        return template;
      }
      return template.replace(/\{\{(\w+)\}\}/g, (placeholder, name: string) => {
        const value = params[name];
        return value === undefined ? placeholder : String(value);
      });
    },
    has(key: string): boolean {
      return strings[key] !== undefined;
    },
  };
}

/**
 * The key of the label of a mode.
 *
 * WHY the transformation: the locale files name the labels of the modes in
 * camel case (`game.header.modeLabel.hintMaster`), while the base names the
 * modes with a dash (`hint-master`). The shell derives the key from the name
 * the base reports, so that it carries no list of the modes
 * (`SHELL-114`).
 *
 * @param mode - The identifier of the mode, as the base reports it.
 * @returns The suffix of the key of the label of the mode.
 */
export function modeKey(mode: string): string {
  return mode.replace(/-([a-z])/g, (_match: string, letter: string) =>
    letter.toUpperCase()
  );
}
