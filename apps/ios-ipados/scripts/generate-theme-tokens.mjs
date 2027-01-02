#!/usr/bin/env node
/**
 * Generates the theme tokens of the Apple shells.
 *
 * WHAT: the four themes of the product and their accent colours become a
 * Swift file that the shell reads.
 *
 * WHY a projection and not a table in the shell: the tokens belong to the
 * product (`UI-001`), and every shell renders the same themes
 * (`SHELL-109`). The shell reads a generated projection of the tokens of
 * the product, it does not define its own.
 *
 * WHY the colours come from `src/config/themes.ts`: that file is the place
 * where the product keeps the accent colour of every theme and the key of
 * its name. The list of the themes and the default come from
 * `src/config/game-config.ts`.
 *
 * Usage:
 *   node apps/ios-ipados/scripts/generate-theme-tokens.mjs --out <file>
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(SCRIPT_DIRECTORY, '../../..');

/**
 * Reads the accent colour of every theme.
 *
 * @param {string} file the path of the theme configuration
 * @returns {Map<string, string>} the name and the accent colour of every theme
 */
function readThemeColors(file) {
  const colors = new Map();
  const content = fs.readFileSync(file, 'utf8');
  const block = /THEME_COLORS[^=]*=\s*\{([\s\S]*?)\}/.exec(content);
  if (!block) throw new Error(`the theme colours are not readable in ${file}`);
  const pattern = /([a-z]+):\s*'(#[0-9a-fA-F]{6})'/g;
  let match = pattern.exec(block[1]);
  while (match) {
    colors.set(match[1], match[2]);
    match = pattern.exec(block[1]);
  }
  return colors;
}

/**
 * Reads the key of the name of every theme.
 *
 * @param {string} file the path of the theme configuration
 * @returns {Map<string, string>} the name and the key of every theme
 */
function readThemeLabelKeys(file) {
  const keys = new Map();
  const content = fs.readFileSync(file, 'utf8');
  const block = /THEME_LABEL_KEYS[^=]*=\s*\{([\s\S]*?)\}/.exec(content);
  if (!block)
    throw new Error(`the theme label keys are not readable in ${file}`);
  const pattern = /([a-z]+):\s*'([^']+)'/g;
  let match = pattern.exec(block[1]);
  while (match) {
    keys.set(match[1], match[2]);
    match = pattern.exec(block[1]);
  }
  return keys;
}

/**
 * Reads the list of the themes and the default theme.
 *
 * @param {string} file the path of the game configuration
 * @returns {{themes: string[], fallback: string}} the themes and the default
 */
function readThemeList(file) {
  const content = fs.readFileSync(file, 'utf8');
  const available = /AVAILABLE_THEMES:\s*\[([\s\S]*?)\]/.exec(content);
  const fallback = /DEFAULT_THEME:\s*'([a-z]+)'/.exec(content);
  if (!available || !fallback) {
    throw new Error(`the themes are not readable in ${file}`);
  }
  const themes = [...available[1].matchAll(/'([a-z]+)'/g)].map(
    (entry) => entry[1]
  );
  return { themes, fallback: fallback[1] };
}

/**
 * Runs the generator.
 *
 * @param {string[]} argv the arguments of the process
 */
function main(argv) {
  const outIndex = argv.indexOf('--out');
  if (outIndex === -1 || argv[outIndex + 1] === undefined) {
    throw new Error('the argument --out is required');
  }
  const out = argv[outIndex + 1];

  const colors = readThemeColors(
    path.join(REPOSITORY_ROOT, 'src/config/themes.ts')
  );
  const labelKeys = readThemeLabelKeys(
    path.join(REPOSITORY_ROOT, 'src/config/themes.ts')
  );
  const list = readThemeList(
    path.join(REPOSITORY_ROOT, 'src/config/game-config.ts')
  );

  for (const theme of list.themes) {
    if (!colors.has(theme))
      throw new Error(`the theme ${theme} has no accent colour`);
    if (!labelKeys.has(theme))
      throw new Error(`the theme ${theme} has no label key`);
  }

  const lines = [
    '// GENERATED FILE — DO NOT EDIT.',
    '//',
    '// The file is written by apps/ios-ipados/scripts/generate-theme-tokens.mjs',
    '// out of the tokens of the product (src/config/themes.ts and',
    '// src/config/game-config.ts). A hand edit here is overwritten by the',
    '// next build.',
    '',
    'import Foundation',
    '',
    '/// The tokens of the four themes of the product.',
    'public enum GeneratedThemeTokens {',
    '',
    '    /// The name of the theme the product starts with.',
    '    public static let fallbackTheme: String = "' + list.fallback + '"',
    '',
    '    /// The name of every theme, in the order of the product.',
    '    public static let themeNames: [String] = [',
    ...list.themes.map((theme) => `        "${theme}",`),
    '    ]',
    '',
    '    /// The accent colour of every theme.',
    '    public static let accentColors: [String: String] = [',
    ...list.themes.map(
      (theme) => `        "${theme}": "${colors.get(theme)}",`
    ),
    '    ]',
    '',
    '    /// The key of the name of every theme in the translation.',
    '    public static let labelKeys: [String: String] = [',
    ...list.themes.map(
      (theme) => `        "${theme}": "${labelKeys.get(theme)}",`
    ),
    '    ]',
    '}',
    '',
  ];

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, lines.join('\n'));
  process.stdout.write(
    `generate-theme-tokens: ${list.themes.length} themes → ${out}\n`
  );
}

main(process.argv.slice(2));
