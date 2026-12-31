#!/usr/bin/env node
/**
 * The negative self-test of the licence consistency gate.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   "A gate that has never been seen red is not a gate."
 *   (docs/design/BUILD-CONTRACT.md § 7.1)
 *
 * WHAT IT DOES
 *   The gate compares the licence statement of the repository with the
 *   licence named in the manifests, the crates, the documentation and the
 *   user interface. This self-test proves that it does:
 *
 *   1. A tree with a consistent AGPL-3.0-or-later statement stays green.
 *   2. A package.json that names another licence turns the gate red.
 *   3. A Cargo.toml that names another licence turns the gate red.
 *   4. The repository itself is green.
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
 *   node scripts/check-license.test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const GATE = path.join(SCRIPT_DIR, 'check-license.mjs');

/** The identifier every place of the repository has to agree on. */
const IDENTIFIER = 'AGPL-3.0-or-later';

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

/**
 * Create a tree with the given files.
 *
 * @param {string} name the name of the tree
 * @param {Record<string, string>} files the files, keyed by their relative path
 * @returns {string} the root of the tree
 */
function createTree(name, files) {
  const root = path.join(temporaryRoot, name);
  for (const [relativePath, content] of Object.entries(files)) {
    const file = path.join(root, relativePath);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content, 'utf8');
  }
  return root;
}

/** The licence text the gate expects. */
const LICENSE_TEXT = [
  'GNU AFFERO GENERAL PUBLIC LICENSE',
  'Version 3, 19 November 2007',
  '',
  'This project (Phomu) is licensed under the GNU Affero General Public License',
  'as published by the Free Software Foundation, either version 3 of the',
  'License, or (at your option) any later version.',
  '',
].join('\n');

/** The files of a tree with a consistent licence statement. */
const VALID_FILES = {
  'LICENSE': LICENSE_TEXT,
  'package.json': JSON.stringify(
    { name: 'phomu-fixture', version: '0.0.0', license: IDENTIFIER },
    null,
    2
  ),
  'Cargo.toml': [
    '[workspace]',
    'members = ["core/game-core", "platform/shell"]',
    '',
    `[workspace.package]`,
    `license = "${IDENTIFIER}"`,
    '',
  ].join('\n'),
  'core/game-core/Cargo.toml': [
    '[package]',
    'name = "game-core"',
    'version = "0.0.0"',
    'license.workspace = true',
    '',
  ].join('\n'),
  'platform/shell/Cargo.toml': [
    '[package]',
    'name = "shell"',
    'version = "0.0.0"',
    `license = "${IDENTIFIER}"`,
    '',
  ].join('\n'),
  'README.md': `The project is licensed under ${IDENTIFIER}.\n`,
  'CONTRIBUTING.md': `The project is licensed under ${IDENTIFIER}.\n`,
  'REQUIREMENTS.md': `The project is licensed under ${IDENTIFIER}.\n`,
  'LICENSE.md': `The project is licensed under ${IDENTIFIER}.\n`,
  'docs/licensing/APPLE-LICENSING.md': `The project is licensed under ${IDENTIFIER}.\n`,
  'src/i18n/locales/de.json': `{"license": "${IDENTIFIER}"}\n`,
  'src/i18n/locales/en.json': `{"license": "${IDENTIFIER}"}\n`,
};

const temporaryRoot = fs.mkdtempSync(
  path.join(os.tmpdir(), 'phomu-license-')
);

console.log('Self-test of the licence consistency gate');
console.log('='.repeat(72));
console.log(`temporary trees: ${temporaryRoot}`);
console.log('');

// 1. A tree with a consistent licence statement is green.
{
  const root = createTree('ok', VALID_FILES);
  const { status, output } = runGate(root);
  assert(
    `a tree with a consistent ${IDENTIFIER} statement is green`,
    status === 0,
    `exit code ${status}\n${output}`
  );
}

// 2. A package.json that names another licence is an error.
{
  const files = {
    ...VALID_FILES,
    'package.json': JSON.stringify(
      { name: 'phomu-fixture', version: '0.0.0', license: 'MIT' },
      null,
      2
    ),
  };
  const root = createTree('wrong-package-json', files);
  const { status, output } = runGate(root);
  assert(
    'a package.json with a mismatched licence turns the gate red',
    status === 1 &&
      output.includes('package.json') &&
      output.includes('licence mismatch'),
    `exit code ${status}\n${output}`
  );
}

// 3. A Cargo.toml that names another licence is an error.
{
  const files = {
    ...VALID_FILES,
    'Cargo.toml': [
      '[workspace]',
      'members = ["core/game-core", "platform/shell"]',
      '',
      '[workspace.package]',
      'license = "MIT"',
      '',
    ].join('\n'),
  };
  const root = createTree('wrong-cargo-toml', files);
  const { status, output } = runGate(root);
  assert(
    'a Cargo.toml with a mismatched licence turns the gate red',
    status === 1 &&
      output.includes('Cargo.toml') &&
      output.includes('licence mismatch'),
    `exit code ${status}\n${output}`
  );
}

// 4. The repository itself.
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
