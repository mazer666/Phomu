#!/usr/bin/env node
/**
 * The negative self-test of the workflow gate.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   "A gate that has never been seen red is not a gate."
 *   (docs/design/BUILD-CONTRACT.md § 7.1)
 *
 * WHAT IT DOES
 *   The gate has four channels. This self-test proves every one of them:
 *
 *   1. A job that asks for `ubuntu-latest` is an error.
 *   2. A job that asks for `macos-latest` is an error.
 *   3. A job that asks for `windows-latest` is an error.
 *   4. A job that takes its runner out of a matrix with a hosted runner in
 *      it is an error.
 *   5. A job that asks for the runner of the project (`self-hosted`) is
 *      green.
 *   6. The rule of the `secrets` context still works.
 *   7. The repository itself is green.
 *
 * WHERE THE VIOLATIONS LIVE
 *   Every violation is created in a temporary directory outside the
 *   repository and is removed again in the same run. The self-test therefore
 *   leaves no state in the repository — not even for the length of a second.
 *
 * EXIT CODE
 *   0 when every assertion holds, 1 otherwise.
 *
 * EXAMPLE
 *   node scripts/check-workflows.test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const GATE = path.join(SCRIPT_DIR, 'check-workflows.mjs');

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
 * Run the gate against a directory of workflows.
 *
 * @param {string} directory the directory with the workflow files
 * @returns {{status: number, output: string}} the exit code and the output
 */
function runGate(directory) {
  const result = spawnSync(
    process.execPath,
    [GATE, `--workflows-dir=${directory}`],
    { encoding: 'utf8', cwd: REPO_ROOT }
  );
  return {
    status: result.status === null ? 1 : result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
  };
}

/**
 * Build a workflow file with one job.
 *
 * @param {string} name the name of the workflow
 * @param {string} runsOn the value of `runs-on`
 * @param {string} [extra] an optional block below the job
 * @returns {string} the YAML of the workflow
 */
function workflow(name, runsOn, extra = '') {
  return [
    `name: ${name}`,
    '',
    'on:',
    '  workflow_dispatch:',
    '',
    'jobs:',
    '  build:',
    `    runs-on: ${runsOn}`,
    extra,
    '    steps:',
    '      - run: echo "hello"',
    '',
  ].join('\n');
}

const temporaryRoot = fs.mkdtempSync(
  path.join(os.tmpdir(), 'phomu-workflows-')
);

console.log('Self-test of the workflow gate');
console.log('='.repeat(72));
console.log(`temporary trees: ${temporaryRoot}`);
console.log('');

/**
 * Create a directory with one workflow file.
 *
 * @param {string} name the name of the directory
 * @param {string} file the name of the workflow file
 * @param {string} content the content of the workflow file
 * @returns {string} the directory
 */
function createTree(name, file, content) {
  const directory = path.join(temporaryRoot, name);
  fs.mkdirSync(directory, { recursive: true });
  fs.writeFileSync(path.join(directory, file), content, 'utf8');
  return directory;
}

// 1. A job that asks for `ubuntu-latest` is an error.
{
  const directory = createTree(
    'ubuntu',
    'build.yml',
    workflow('Build', 'ubuntu-latest')
  );
  const { status, output } = runGate(directory);
  assert(
    'a job with "ubuntu-latest" turns the gate red',
    status === 1 && output.includes('GitHub-hosted runner "ubuntu-latest"'),
    `exit code ${status}\n${output}`
  );
}

// 2. A job that asks for `macos-latest` is an error.
{
  const directory = createTree(
    'macos',
    'build.yml',
    workflow('Build', 'macos-latest')
  );
  const { status, output } = runGate(directory);
  assert(
    'a job with "macos-latest" turns the gate red',
    status === 1 && output.includes('GitHub-hosted runner "macos-latest"'),
    `exit code ${status}\n${output}`
  );
}

// 3. A job that asks for `windows-latest` is an error.
{
  const directory = createTree(
    'windows',
    'build.yml',
    workflow('Build', 'windows-latest')
  );
  const { status, output } = runGate(directory);
  assert(
    'a job with "windows-latest" turns the gate red',
    status === 1 && output.includes('GitHub-hosted runner "windows-latest"'),
    `exit code ${status}\n${output}`
  );
}

// 4. A job that takes its runner out of a matrix is an error.
{
  const content = [
    'name: Build',
    '',
    'on:',
    '  workflow_dispatch:',
    '',
    'jobs:',
    '  build:',
    '    runs-on: ${{ matrix.os }}',
    '    strategy:',
    '      matrix:',
    '        os: [ubuntu-latest]',
    '    steps:',
    '      - run: echo "hello"',
    '',
  ].join('\n');
  const directory = createTree('matrix', 'build.yml', content);
  const { status, output } = runGate(directory);
  assert(
    'a job whose matrix contains "ubuntu-latest" turns the gate red',
    status === 1 && output.includes('ubuntu-latest'),
    `exit code ${status}\n${output}`
  );
}

// 5. A job that asks for the runner of the project is green.
{
  const directory = createTree(
    'self-hosted',
    'build.yml',
    workflow('Build', 'self-hosted')
  );
  const { status, output } = runGate(directory);
  assert(
    'a job with "self-hosted" is green',
    status === 0,
    `exit code ${status}\n${output}`
  );
}

// 6. The rule of the `secrets` context still works.
{
  const content = [
    'name: Deploy',
    '',
    'on:',
    '  workflow_dispatch:',
    '',
    'jobs:',
    '  deploy:',
    "    if: ${{ secrets.DEPLOY_TOKEN != '' }}",
    '    runs-on: self-hosted',
    '    steps:',
    '      - run: echo "hello"',
    '',
  ].join('\n');
  const directory = createTree('secrets', 'deploy.yml', content);
  const { status, output } = runGate(directory);
  assert(
    'a job that reads "secrets" in its condition turns the gate red',
    status === 1 && output.includes('reads "secrets" in its condition'),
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
