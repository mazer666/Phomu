#!/usr/bin/env node
/**
 * The negative self-test of the i18n completeness gate.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   "A gate that has never been seen red is not a gate."
 *   (docs/design/BUILD-CONTRACT.md § 7.1)
 *
 * WHAT IT DOES
 *   The gate protects five properties of the translations. This self-test
 *   proves every one of them by running the gate against a tree that
 *   carries exactly one violation:
 *
 *   1. A key that exists only in de.json turns the gate red
 *      (the English UI would show the key itself).
 *   2. An empty value turns the gate red (the interface shows nothing).
 *   3. German text in en.json turns the gate red (the English UI shows
 *      German) — except the deliberately bilingual "…Alt" variants of the
 *      legal pages, which stay green.
 *   4. A literal UI text in a TSX file turns the gate red (the text is
 *      hard-coded instead of taken from the translation).
 *   5. A complete fixture is green, and the repository itself is green.
 *
 * WHERE THE VIOLATIONS LIVE
 *   Every violation is created in a temporary directory outside the
 *   repository and is removed again in the same run. The self-test leaves
 *   no state in the repository — not even for the length of a second.
 *
 * EXIT CODE
 *   0 when every assertion holds, 1 otherwise.
 *
 * EXAMPLE
 *   node scripts/check-i18n-completeness.test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const GATE = path.join(SCRIPT_DIR, 'check-i18n-completeness.mjs');

/** The result of one assertion. */
const results = [];

/**
 * Record the outcome of one assertion.
 *
 * @param {string} name the name of the assertion
 * @param {boolean} ok whether the assertion held
 * @param {string} detail what the assertion saw
 */
function assert(name, ok, detail) {
  results.push({ name, ok, detail });
  const mark = ok ? 'PASS' : 'FAIL';
  console.log(`  [${mark}] ${name}`);
  if (!ok) console.log(`         ${detail}`);
}

/**
 * Run the gate against a tree.
 *
 * @param {string} root the tree to check
 * @returns {{status: number, output: string}} the exit code and the output
 */
function runGate(root) {
  const result = spawnSync(process.execPath, [GATE, `--root=${root}`], {
    encoding: 'utf8',
    cwd: REPO_ROOT,
  });
  return {
    status: result.status === null ? 1 : result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

/** The German texts of the fixture — the German locale may carry umlauts. */
const BASE_DE = {
  common: {
    start: 'Runde starten',
    greeting: 'Grüße',
    pause: 'Pause',
  },
};

/** The English texts of the fixture — the same keys, translated. */
const BASE_EN = {
  common: {
    start: 'Start the round',
    greeting: 'Hello',
    pause: 'Pause',
  },
};

/** A TSX file that takes every text from the translation. */
const CLEAN_TSX = `export function StartButton() {
  return <button type="button">{t('common.start')}</button>;
}
`;

/** A TSX file with a hard-coded German UI text. */
const LITERAL_TSX = `export function SizeNotice() {
  return <p>Größe der Runde wählen</p>;
}
`;

const temporaryRoot = fs.mkdtempSync(
  path.join(os.tmpdir(), 'phomu-i18n-gate-')
);

console.log('Self-test of the i18n completeness gate');
console.log('='.repeat(72));
console.log(`temporary trees: ${temporaryRoot}`);
console.log('');

/**
 * Create a tree with the two locale files and an optional TSX file.
 *
 * @param {string} name the name of the tree
 * @param {object} de the German locale
 * @param {object} en the English locale
 * @param {string|null} tsx the content of the TSX file, or null
 * @returns {string} the root of the tree
 */
function createTree(name, de, en, tsx) {
  const root = path.join(temporaryRoot, name);
  const locales = path.join(root, 'src/i18n/locales');
  fs.mkdirSync(locales, { recursive: true });
  fs.writeFileSync(
    path.join(locales, 'de.json'),
    `${JSON.stringify(de, null, 2)}\n`,
    'utf8'
  );
  fs.writeFileSync(
    path.join(locales, 'en.json'),
    `${JSON.stringify(en, null, 2)}\n`,
    'utf8'
  );
  if (tsx) {
    const component = path.join(root, 'src/components');
    fs.mkdirSync(component, { recursive: true });
    fs.writeFileSync(path.join(component, 'Example.tsx'), tsx, 'utf8');
  }
  return root;
}

// 1. A complete fixture is green.
{
  const root = createTree('ok', BASE_DE, BASE_EN, CLEAN_TSX);
  const { status, output } = runGate(root);
  assert(
    'a complete fixture is green',
    status === 0,
    `exit code ${status}\n${output}`
  );
}

// 2. A key that exists only in de.json is an error.
{
  const en = {
    common: { start: BASE_EN.common.start, pause: BASE_EN.common.pause },
  };
  const root = createTree('key-missing', BASE_DE, en, CLEAN_TSX);
  const { status, output } = runGate(root);
  assert(
    'a key that is missing in en.json turns the gate red',
    status === 1 &&
      output.includes('[key-only-de]') &&
      output.includes('common.greeting'),
    `exit code ${status}\n${output}`
  );
}

// 3. An empty value is an error.
{
  const en = {
    common: {
      start: BASE_EN.common.start,
      greeting: BASE_EN.common.greeting,
      pause: '',
    },
  };
  const root = createTree('empty-value', BASE_DE, en, CLEAN_TSX);
  const { status, output } = runGate(root);
  assert(
    'an empty value turns the gate red',
    status === 1 &&
      output.includes('[empty-value]') &&
      output.includes('common.pause'),
    `exit code ${status}\n${output}`
  );
}

// 4. German text in the English locale is an error.
{
  const en = {
    common: {
      start: BASE_EN.common.start,
      greeting: 'Grüße',
      pause: BASE_EN.common.pause,
    },
  };
  const root = createTree('german-text', BASE_DE, en, CLEAN_TSX);
  const { status, output } = runGate(root);
  assert(
    'German text in en.json turns the gate red',
    status === 1 &&
      output.includes('[german-text]') &&
      output.includes('common.greeting'),
    `exit code ${status}\n${output}`
  );
}

// 5. The bilingual variants of the legal pages carry the other language on
//    purpose — they must stay green.
{
  const de = {
    ...BASE_DE,
    legal: {
      terms: { section1: { bodyAlt: 'Deutscher Text für die Nutzer' } },
    },
  };
  const en = {
    ...BASE_EN,
    legal: {
      terms: { section1: { bodyAlt: 'Deutscher Text für die Nutzer' } },
    },
  };
  const root = createTree('bilingual-variant', de, en, CLEAN_TSX);
  const { status, output } = runGate(root);
  assert(
    'the bilingual variant of the legal pages stays green',
    status === 0,
    `exit code ${status}\n${output}`
  );
}

// 6. A literal UI text in a TSX file is an error.
{
  const root = createTree('literal-text', BASE_DE, BASE_EN, LITERAL_TSX);
  const { status, output } = runGate(root);
  assert(
    'a literal UI text in a TSX file turns the gate red',
    status === 1 &&
      output.includes('[literal-text]') &&
      output.includes('Größe der Runde wählen'),
    `exit code ${status}\n${output}`
  );
}

// 7. The repository itself.
{
  const result = spawnSync(process.execPath, [GATE], {
    encoding: 'utf8',
    cwd: REPO_ROOT,
  });
  const output = `${result.stdout ?? ''}${result.stderr ?? ''}`;
  assert(
    'the repository is green',
    result.status === 0,
    `exit code ${result.status}\n${output}`
  );
}

fs.rmSync(temporaryRoot, { recursive: true, force: true });
assert(
  'the temporary trees are removed',
  !fs.existsSync(temporaryRoot),
  `${temporaryRoot} still exists`
);

console.log('');
console.log('='.repeat(72));
const failed = results.filter((result) => !result.ok);
if (failed.length > 0) {
  console.log(`❌ ${failed.length} of ${results.length} assertions failed.`);
  process.exit(1);
}
console.log(`✅ All ${results.length} assertions passed.`);
process.exit(0);
