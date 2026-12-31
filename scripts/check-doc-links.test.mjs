#!/usr/bin/env node
/**
 * The negative self-test of the doc link gate.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   "A gate that has never been seen red is not a gate."
 *   (docs/design/BUILD-CONTRACT.md § 7.1)
 *
 * WHAT IT DOES
 *   The gate resolves every relative Markdown link of the repository. This
 *   self-test proves that it does:
 *
 *   1. A relative link to a file that does not exist turns the gate red.
 *   2. A relative link to an anchor that does not exist turns the gate red.
 *   3. A tree with valid relative links stays green.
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
 *   node scripts/check-doc-links.test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const GATE = path.join(SCRIPT_DIR, 'check-doc-links.mjs');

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
 * Create a tree with the given Markdown files.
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

const temporaryRoot = fs.mkdtempSync(
  path.join(os.tmpdir(), 'phomu-doc-links-')
);

console.log('Self-test of the doc link gate');
console.log('='.repeat(72));
console.log(`temporary trees: ${temporaryRoot}`);
console.log('');

/** The files of the tree with valid links. */
const VALID_FILES = {
  'README.md': '# Fixture\n\nThe fixture of the self-test.\n',
  'docs/guide.md': [
    '# Guide',
    '',
    '## Abschnitt',
    '',
    'A link to the [readme](../README.md) and to the [other page](./other.md).',
    'A link to the [section](#abschnitt) of this page.',
    '',
  ].join('\n'),
  'docs/other.md': '# Other page\n\nThe second page of the fixture.\n',
};

// 1. A tree with valid relative links is green.
{
  const root = createTree('ok', VALID_FILES);
  const { status, output } = runGate(root);
  assert(
    'a tree with valid relative links is green',
    status === 0,
    `exit code ${status}\n${output}`
  );
}

// 2. A relative link to a file that does not exist is an error.
{
  const files = {
    ...VALID_FILES,
    'docs/guide.md': [
      '# Guide',
      '',
      'A link to a page that does not exist: [missing](./missing.md).',
      '',
    ].join('\n'),
  };
  const root = createTree('broken-file', files);
  const { status, output } = runGate(root);
  assert(
    'a relative link to a missing file turns the gate red',
    status === 1 &&
      output.includes('missing.md') &&
      output.includes('does not exist'),
    `exit code ${status}\n${output}`
  );
}

// 3. A relative link to an anchor that does not exist is an error.
{
  const files = {
    ...VALID_FILES,
    'docs/guide.md': [
      '# Guide',
      '',
      'A link to an anchor that does not exist: [ghost](./other.md#ghost).',
      '',
    ].join('\n'),
  };
  const root = createTree('broken-anchor', files);
  const { status, output } = runGate(root);
  assert(
    'a relative link to a missing anchor turns the gate red',
    status === 1 &&
      output.includes('#ghost') &&
      output.includes('does not exist'),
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
