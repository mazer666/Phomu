#!/usr/bin/env node
/**
 * Generates the translation resources of the Apple shells.
 *
 * WHAT: the locale files of the web shell (`src/i18n/locales/de.json` and
 * `en.json`) become one JSON document with the flattened key space of both
 * languages. The shell reads the document out of its resource bundle.
 *
 * WHY the shell reads the locales of the web shell and not its own copy:
 * the product has one translation (`SHELL-110`). A second file per language
 * in the shell would be a second translation that drifts. The document
 * produced here is a *generated* projection of the locales of the product,
 * and the generator refuses to run when a key is missing in one of the two
 * languages.
 *
 * WHY the keys are flattened: the shell asks for a key, not for a path
 * through a tree of objects. The dotted key is the name of the key in the
 * product (`game.header.round`), and the plural forms keep their suffixes
 * (`_one`, `_other`) — the shell selects the form the way the web shell
 * does.
 *
 * Usage:
 *   node apps/ios-ipados/scripts/generate-strings.mjs --out <file>
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIRECTORY = path.dirname(fileURLToPath(import.meta.url));
const REPOSITORY_ROOT = path.resolve(SCRIPT_DIRECTORY, '../../..');
const LOCALES_DIRECTORY = path.join(REPOSITORY_ROOT, 'src/i18n/locales');

/**
 * Flattens a locale into the dotted key space.
 *
 * @param {object} locale the locale of the web shell
 * @returns {Map<string, string>} the key and the text of every entry
 */
function flatten(locale) {
  const entries = new Map();
  const walk = (node, prefix) => {
    for (const [key, value] of Object.entries(node)) {
      const name = prefix ? `${prefix}.${key}` : key;
      if (value !== null && typeof value === 'object') {
        walk(value, name);
      } else {
        entries.set(name, String(value));
      }
    }
  };
  walk(locale, '');
  return entries;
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

  const german = flatten(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIRECTORY, 'de.json'), 'utf8'))
  );
  const english = flatten(
    JSON.parse(fs.readFileSync(path.join(LOCALES_DIRECTORY, 'en.json'), 'utf8'))
  );

  const missingInEnglish = [...german.keys()].filter(
    (key) => !english.has(key)
  );
  const missingInGerman = [...english.keys()].filter((key) => !german.has(key));
  if (missingInEnglish.length > 0 || missingInGerman.length > 0) {
    throw new Error(
      'the languages do not carry the same key set: ' +
        `missing in English: ${missingInEnglish.join(', ')}; ` +
        `missing in German: ${missingInGerman.join(', ')}`
    );
  }

  const document = {
    de: Object.fromEntries(
      [...german.entries()].sort(([left], [right]) => left.localeCompare(right))
    ),
    en: Object.fromEntries(
      [...english.entries()].sort(([left], [right]) =>
        left.localeCompare(right)
      )
    ),
  };

  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, `${JSON.stringify(document, null, 2)}\n`);
  process.stdout.write(
    `generate-strings: ${german.size} keys in German and ${english.size} keys in English → ${out}\n`
  );
}

main(process.argv.slice(2));
