#!/usr/bin/env node
/**
 * The negative self-test of the configuration-vocabulary gate.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   "A gate that has never been seen red is not a gate."
 *   (docs/design/BUILD-CONTRACT.md § 7.1)
 *
 * WHAT IT DOES
 *   The gate compares the union types of the shell with the values the
 *   bridges accept. This self-test proves three things:
 *
 *   1. A mode the shell names differently from the base turns the gate red.
 *   2. A provider the base accepts and the shell cannot send turns the gate
 *      red.
 *   3. A tree whose two sides speak the same vocabulary is green, and the
 *      repository itself is green.
 *
 * WHERE THE VIOLATIONS LIVE
 *   Every violation lives in a temporary directory outside the repository
 *   and is removed again in the same run. The self-test therefore leaves no
 *   state in the repository — not even for the length of a second.
 *
 * EXIT CODE
 *   0 when every assertion holds, 1 otherwise.
 *
 * EXAMPLE
 *   node scripts/check-config-vocabulary.test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const GATE = path.join(SCRIPT_DIR, 'check-config-vocabulary.mjs');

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
 * Write a file of a tree.
 *
 * @param {string} file the path of the file
 * @param {string} content the content of the file
 */
function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

/**
 * The union types of the shell of a fixture.
 *
 * @returns {string} the content of the type file
 */
function shellTypes() {
  return `export type DeviceMode = 'pass-the-phone' | 'multi-device';

export type OverrideGovernance = 'host' | 'co-host' | 'majority';

export type MusicProvider = 'youtube' | 'spotify-free';
`;
}

/**
 * The bridges of a fixture.
 *
 * @param {string} deviceMode the value the base accepts for the device mode
 * @param {string} [extraProvider] a provider only the base accepts
 * @returns {string} the content of the bridge file
 */
function bridgeSource(deviceMode, extraProvider) {
  const provider = extraProvider
    ? `        "${extraProvider}" => MusicProvider::SpotifyPremium,\n`
    : '';
  return `pub fn parse_device_mode(value: &str) -> Option<DeviceMode> {
    match value {
        "${deviceMode}" => DeviceMode::PassThePhone,
        "multi-device" => DeviceMode::MultiDevice,
        other => None,
    }
}

pub fn parse_provider(value: &str) -> Option<MusicProvider> {
    match value {
        "youtube" => MusicProvider::Youtube,
        "spotify-free" => MusicProvider::SpotifyFree,
${provider}        other => None,
    }
}
`;
}

const temporaryRoot = fs.mkdtempSync(
  path.join(os.tmpdir(), 'phomu-config-vocabulary-')
);

console.log('Self-test of the configuration-vocabulary gate');
console.log('='.repeat(72));
console.log(`temporary trees: ${temporaryRoot}`);
console.log('');

/**
 * Create a tree with the shell types and the bridges.
 *
 * @param {string} name the name of the tree
 * @param {string} deviceMode the value the base accepts for the device mode
 * @param {string} [extraProvider] a provider only the base accepts
 * @returns {string} the root of the tree
 */
function createTree(name, deviceMode, extraProvider) {
  const root = path.join(temporaryRoot, name);
  writeFile(path.join(root, 'src/types/game-state.ts'), shellTypes());
  writeFile(
    path.join(root, 'platform/phomu-wasm/src/config.rs'),
    bridgeSource(deviceMode, extraProvider)
  );
  writeFile(
    path.join(root, 'platform/phomu-ffi/src/core_api.rs'),
    bridgeSource(deviceMode, extraProvider)
  );
  return root;
}

// 1. A mode that the two sides name differently turns the gate red.
{
  const root = createTree('mode-mismatch', 'pass-the-device');
  const { status, output } = runGate(root);
  assert(
    'a mode the shell and the base name differently turns the gate red',
    status === 1 &&
      output.includes(
        'the shell sends "pass-the-phone" for DeviceMode, the base (DeviceMode) does not accept it'
      ) &&
      output.includes(
        'the base (DeviceMode) accepts "pass-the-device", the shell (DeviceMode) cannot send it'
      ),
    `exit code ${status}\n${output}`
  );
}

// 2. A provider only the base accepts turns the gate red.
{
  const root = createTree(
    'provider-mismatch',
    'pass-the-phone',
    'spotify-premium'
  );
  const { status, output } = runGate(root);
  assert(
    'a provider only the base accepts turns the gate red',
    status === 1 &&
      output.includes(
        'the base (MusicProvider) accepts "spotify-premium", the shell (MusicProvider) cannot send it'
      ),
    `exit code ${status}\n${output}`
  );
}

// 3. A tree whose two sides speak the same vocabulary is green.
{
  const root = createTree('consistent', 'pass-the-phone');
  const { status, output } = runGate(root);
  assert(
    'a tree with a consistent vocabulary is green',
    status === 0 &&
      output.includes(
        'The shell and the base name the configuration the same way.'
      ),
    `exit code ${status}\n${output}`
  );
}

// 4. A tree without the types of the shell is red, not a crash.
{
  const root = path.join(temporaryRoot, 'no-shell-types');
  fs.mkdirSync(root, { recursive: true });
  const { status, output } = runGate(root);
  assert(
    'a tree without the types of the shell turns the gate red',
    status === 1 && output.includes('do not exist'),
    `exit code ${status}\n${output}`
  );
}

// 5. The repository itself.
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
