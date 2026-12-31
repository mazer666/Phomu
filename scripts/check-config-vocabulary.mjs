#!/usr/bin/env node
/**
 * Quality gate: the shell and the base speak the same vocabulary
 * -------------------------------------------------------------------------
 * The configuration of the game crosses the bridge as strings. The shell
 * names a value one way, the base expects it another way — and the game
 * then refuses to start with "invalidConfiguration", which the player only
 * sees as a button that does nothing.
 *
 * This gate compares the two vocabularies:
 *   - the union types of the shell (`src/types/game-state.ts`)
 *   - the values the bridges accept (`platform/phomu-wasm/src/config.rs`,
 *     `platform/phomu-ffi/src/core_api.rs`)
 *
 * A value that the shell can send and the base does not accept is an error,
 * and a value the base accepts and the shell cannot send is an error too.
 *
 * OPTIONS
 *   --root=<path>   check a different tree (the isolated proof)
 *
 * Usage: npm run check:config-vocabulary
 *        node scripts/check-config-vocabulary.mjs --root=<path>
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

/** The files of the shell and the bridges, relative to the checked tree. */
const SHELL_TYPES = 'src/types/game-state.ts';
const BRIDGE_FILES = [
  'platform/phomu-wasm/src/config.rs',
  'platform/phomu-ffi/src/core_api.rs',
];

/**
 * Read an option of the command line.
 *
 * @param {string} name the name of the option
 * @param {string} fallback the value without the option
 * @returns {string} the value of the option
 */
function option(name, fallback) {
  const prefix = `--${name}=`;
  const found = process.argv
    .slice(2)
    .find((argument) => argument.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

/**
 * The union types of the shell.
 *
 * @param {string} source the content of the type file
 * @returns {Map<string, Set<string>>} the values per type
 */
function shellVocabulary(source) {
  const vocabulary = new Map();
  const pattern = /export type (\w+)\s*=\s*([^;]+);/g;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    const values = new Set(
      [...match[2].matchAll(/'([^']+)'/g)].map((entry) => entry[1])
    );
    if (values.size > 0) vocabulary.set(match[1], values);
  }
  return vocabulary;
}

/**
 * The values the bridges accept, per enum.
 *
 * @param {string} source the content of a bridge file
 * @returns {Map<string, Set<string>>} the values per enum
 */
function bridgeVocabulary(source) {
  const vocabulary = new Map();
  const pattern = /"([^"]+)"\s*=>\s*(\w+)::/g;
  let match;
  while ((match = pattern.exec(source)) !== null) {
    const enumName = match[2];
    if (!vocabulary.has(enumName)) vocabulary.set(enumName, new Set());
    vocabulary.get(enumName).add(match[1]);
  }
  return vocabulary;
}

/**
 * Compare the vocabulary of the shell with the vocabulary of the bridges.
 *
 * @param {string} root the tree that is checked
 * @returns {{
 *   shellTypes: number,
 *   bridgeEnums: number,
 *   findings: string[],
 *   error: string|null,
 * }} the numbers of the comparison, the findings and a fatal error
 */
export function runConfigVocabularyCheck(root) {
  const shellPath = path.join(root, SHELL_TYPES);
  if (!fs.existsSync(shellPath)) {
    return {
      shellTypes: 0,
      bridgeEnums: 0,
      findings: [],
      error: `the shell types ${SHELL_TYPES} do not exist in ${root}`,
    };
  }

  const shell = shellVocabulary(fs.readFileSync(shellPath, 'utf8'));
  const bridge = new Map();
  for (const relative of BRIDGE_FILES) {
    const file = path.join(root, relative);
    if (!fs.existsSync(file)) continue;
    for (const [name, values] of bridgeVocabulary(
      fs.readFileSync(file, 'utf8')
    )) {
      if (!bridge.has(name)) bridge.set(name, new Set());
      for (const value of values) bridge.get(name).add(value);
    }
  }

  const findings = [];

  // The Rust enum is named in PascalCase, the shell type in camelCase. The
  // comparison therefore runs over the normalised name.
  const normalise = (name) => name.replace(/[-_]/g, '').toLowerCase();

  for (const [typeName, values] of shell) {
    const wanted = normalise(typeName);
    let target = null;
    for (const [enumName, enumValues] of bridge) {
      if (normalise(enumName) === wanted) {
        target = [enumName, enumValues];
        break;
      }
    }
    if (!target) continue; // No counterpart — nothing to compare.

    const [enumName, enumValues] = target;
    const missing = [...values].filter((value) => !enumValues.has(value));
    const extra = [...enumValues].filter((value) => !values.has(value));

    for (const value of missing) {
      findings.push(
        `the shell sends "${value}" for ${typeName}, the base (${enumName}) does not accept it`
      );
    }
    for (const value of extra) {
      findings.push(
        `the base (${enumName}) accepts "${value}", the shell (${typeName}) cannot send it`
      );
    }
  }

  return {
    shellTypes: shell.size,
    bridgeEnums: bridge.size,
    findings,
    error: null,
  };
}

// Only run when the file was started directly as a CLI.
const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  const root = path.resolve(option('root', REPO_ROOT));
  const result = runConfigVocabularyCheck(root);

  console.log('Phomu quality gate: the vocabulary of the configuration');
  console.log(
    `Shell types: ${result.shellTypes} | Bridge enums: ${result.bridgeEnums}`
  );

  if (result.error !== null) {
    console.error(`\n❌ ${result.error}`);
    process.exit(1);
  }

  if (result.findings.length === 0) {
    console.log(
      '✅ The shell and the base name the configuration the same way.'
    );
    process.exit(0);
  }

  console.error(`\n❌ ${result.findings.length} mismatch(es):`);
  for (const finding of result.findings) console.error(`   ${finding}`);
  console.error(
    '\nA mismatch means the game refuses to start. The value of a configuration'
  );
  console.error(
    'that lives in the persisted state belongs to the shell — the base has to'
  );
  console.error('speak that spelling.');
  process.exit(1);
}
