#!/usr/bin/env node
/**
 * The negative self-test of the conformance gate.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   "A gate that has never been seen red is not a gate."
 *   (docs/design/BUILD-CONTRACT.md § 7.1)
 *
 * WHAT IT DOES
 *   The gate compares the result of the TypeScript runner with the result of
 *   the Rust runner, vector by vector. This self-test proves four things:
 *
 *   1. Two identical results — both equal to the expectation of the vector —
 *      pass the gate (exit code 0).
 *   2. A vector that deviates and that is **not** named in the intentional
 *      deviations fails the gate (exit code 1) and the report names the
 *      concrete difference.
 *   3. A vector that one side did not produce fails the gate (exit code 1).
 *   4. A result file that is missing or that is not valid JSON fails loudly
 *      (exit code 2) — the gate says which file it is and stops; it does not
 *      compare nothing and pass.
 *
 * HOW THE FIXTURE IS BUILT
 *   The gate runs both runners itself — that needs a Rust toolchain and is
 *   too slow for a self-test. The gate therefore accepts the two result
 *   files (`--ts`, `--rust`), and the self-test writes them itself: a
 *   corpus of one vector, one result file per side.
 *
 *   The registry of the crate (`core/phomu-conformance/src/lib.rs`,
 *   `KNOWN_DIVERGENCES`) and the classification of the gate
 *   (`intentional-divergences.json`) have to hold the same vectors — the
 *   gate fails when they drift apart. The fixture therefore writes a
 *   classification that holds exactly the vectors of the registry, so that
 *   the only reason for a red gate is the reason under test.
 *
 * WHERE THE VIOLATIONS LIVE
 *   Every fixture lives in a temporary directory outside the repository and
 *   is removed again in the same run. The self-test leaves no state in the
 *   repository — not even for the length of a second.
 *
 * EXIT CODE
 *   0 when every assertion holds, 1 otherwise.
 *
 * EXAMPLE
 *   node scripts/verify-conformance.test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { readRegistry } from './lib/conformance-report.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const GATE = path.join(SCRIPT_DIR, 'verify-conformance.mjs');
const REGISTRY_FILE = path.join(
  REPO_ROOT,
  'core',
  'phomu-conformance',
  'src',
  'lib.rs'
);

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
 * Write a file — the parent directories are created on the way.
 *
 * @param {string} file the path of the file
 * @param {string} content the content of the file
 */
function writeFile(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

/**
 * The observation of a vector — the complete observation, so that the
 * expectation of a portable vector asserts every field.
 *
 * @param {object} [overrides] the fields that differ from the fixture
 * @returns {object} the observation
 */
function observation(overrides = {}) {
  return {
    phases: ['question'],
    currentRound: 1,
    currentMode: 'timeline',
    currentSongId: 's-1',
    currentSongSource: 'random',
    autoDrawIntent: false,
    playerScores: { p1: 5 },
    teamScores: {},
    playerTeams: { p1: null },
    teamMembers: {},
    turnOrder: ['p1'],
    currentTurnIndex: 0,
    winnerId: null,
    isGameOver: false,
    timelineYears: [],
    playedSongIds: ['s-1'],
    answers: [],
    roundCount: 0,
    totalXP: 0,
    censorHint: null,
    filteredSongIds: null,
    error: null,
    ...overrides,
  };
}

/**
 * The result file of a runner.
 *
 * @param {string} runner the name of the runner
 * @param {object[]} results the results of the runner
 * @returns {string} the content of the file
 */
function runnerFile(runner, results) {
  return JSON.stringify({ runner, schemaVersion: 1, results }, null, 2);
}

/**
 * Run the gate against a fixture.
 *
 * @param {object} fixture the fixture — the corpus and the two result files
 * @returns {{status: number, output: string, report: string}} the outcome
 */
function runGate(fixture) {
  const result = spawnSync(
    process.execPath,
    [
      GATE,
      '--vectors',
      fixture.corpus,
      '--ts',
      fixture.ts,
      '--rust',
      fixture.rust,
      '--out',
      fixture.report,
      '--quiet',
    ],
    { encoding: 'utf8', cwd: REPO_ROOT }
  );
  const report = fs.existsSync(fixture.report)
    ? fs.readFileSync(fixture.report, 'utf8')
    : '';
  return {
    status: result.status === null ? 1 : result.status,
    output: `${result.stdout ?? ''}${result.stderr ?? ''}`,
    report,
  };
}

const temporaryRoot = fs.mkdtempSync(
  path.join(os.tmpdir(), 'phomu-conformance-')
);

console.log('Self-test of the conformance gate');
console.log('='.repeat(72));
console.log(`temporary trees: ${temporaryRoot}`);
console.log('');

// The registry of the crate — the vectors that the classification of the
// gate has to hold. Without it the gate is red for a reason that has
// nothing to do with the reason under test.
const registry = readRegistry(REGISTRY_FILE);
assert(
  'the registry of the crate can be read',
  Array.isArray(registry) && registry.length > 0,
  `${REGISTRY_FILE} does not hold a readable KNOWN_DIVERGENCES`
);

/**
 * Build a fixture: a corpus with one vector and the two result files.
 *
 * @param {string} name the name of the fixture
 * @param {object} rustObservation the observation of the Rust side
 * @param {boolean} [rustHasResult] whether the Rust side produced a result
 * @returns {object} the fixture
 */
function createFixture(name, rustObservation, rustHasResult = true) {
  const root = path.join(temporaryRoot, name);
  const corpus = path.join(root, 'corpus');
  const expected = observation();

  writeFile(
    path.join(corpus, 'index.json'),
    JSON.stringify(
      {
        schemaVersion: 1,
        vectors: [
          {
            id: 'self-test/one-vector',
            file: 'self-test-one-vector.json',
            area: 'self-test',
            title: 'The vector of the self-test',
            portable: true,
          },
        ],
      },
      null,
      2
    )
  );

  writeFile(
    path.join(corpus, 'self-test-one-vector.json'),
    JSON.stringify(
      {
        schemaVersion: 1,
        id: 'self-test/one-vector',
        area: 'self-test',
        title: 'The vector of the self-test',
        portable: true,
        then: expected,
      },
      null,
      2
    )
  );

  // The classification of the gate holds exactly the vectors of the
  // registry — the two lists agree, so the gate is not red for that reason.
  writeFile(
    path.join(corpus, 'intentional-divergences.json'),
    JSON.stringify(
      {
        schemaVersion: 1,
        divergences: [
          {
            id: 'self-test/registry',
            title: 'The vectors of the registry of the crate',
            fields: ['phases'],
            reason: 'The fixture of the self-test — the registry holds them.',
            source: 'scripts/verify-conformance.test.mjs',
            vectors: registry ?? [],
          },
        ],
      },
      null,
      2
    )
  );

  const tsFile = path.join(root, 'typescript.json');
  const rustFile = path.join(root, 'rust.json');
  writeFile(
    tsFile,
    runnerFile('typescript', [
      {
        id: 'self-test/one-vector',
        area: 'self-test',
        portable: true,
        observation: expected,
      },
    ])
  );
  writeFile(
    rustFile,
    runnerFile(
      'rust',
      rustHasResult
        ? [
            {
              id: 'self-test/one-vector',
              area: 'self-test',
              portable: true,
              observation: rustObservation,
            },
          ]
        : []
    )
  );

  return {
    corpus,
    ts: tsFile,
    rust: rustFile,
    report: path.join(root, 'report.txt'),
  };
}

// 1. Two identical results pass the gate.
{
  const fixture = createFixture('clean', observation());
  const { status, report } = runGate(fixture);
  assert(
    'a clean comparison without deviations passes the gate',
    status === 0 && report.includes('PASS — 1 portable vector(s) compared'),
    `exit code ${status}\n${report}`
  );
}

// 2. A vector that deviates and that is not named in the intentional
//    deviations fails the gate — and the report names the difference.
{
  const fixture = createFixture(
    'deviating',
    observation({ winnerId: 'p2', playerScores: { p1: 0 } })
  );
  const { status, report } = runGate(fixture);
  assert(
    'a deviating vector that is not an intentional deviation fails the gate',
    status === 1 &&
      report.includes('DEVIATIONS — the gate fails') &&
      report.includes('[self-test/one-vector]') &&
      report.includes('rust-vs-typescript    winnerId'),
    `exit code ${status}\n${report}`
  );
}

// 3. A vector that one side did not produce fails the gate.
{
  const fixture = createFixture('missing', observation(), false);
  const { status, report } = runGate(fixture);
  assert(
    'a vector that one side did not produce fails the gate',
    status === 1 &&
      report.includes('MISSING — the gate fails') &&
      report.includes(
        'the Rust runner did not produce a result for this vector'
      ),
    `exit code ${status}\n${report}`
  );
}

// 4. A result file that is missing fails loudly.
{
  const fixture = createFixture('missing-runner-output', observation());
  const absent = path.join(path.dirname(fixture.rust), 'absent.json');
  const { status, output } = runGate({ ...fixture, rust: absent });
  assert(
    'a missing runner output fails loudly',
    status !== 0 &&
      output.includes('does not exist') &&
      output.includes(absent),
    `exit code ${status}\n${output}`
  );
}

// 5. A result file that is not valid JSON fails loudly.
{
  const fixture = createFixture('invalid-json', observation());
  const broken = path.join(path.dirname(fixture.rust), 'broken.json');
  writeFile(broken, '{ "runner": "rust", "results": [');
  const { status, output } = runGate({ ...fixture, rust: broken });
  assert(
    'an invalid runner output fails loudly',
    status !== 0 &&
      output.includes('is not valid JSON') &&
      output.includes(broken),
    `exit code ${status}\n${output}`
  );
}

// 6. A result file without a list of results fails loudly.
{
  const fixture = createFixture('invalid-shape', observation());
  const shapeless = path.join(path.dirname(fixture.rust), 'shapeless.json');
  writeFile(shapeless, JSON.stringify({ runner: 'rust', schemaVersion: 1 }));
  const { status, output } = runGate({ ...fixture, rust: shapeless });
  assert(
    'a runner output without results fails loudly',
    status !== 0 &&
      output.includes('has no list of results') &&
      output.includes(shapeless),
    `exit code ${status}\n${output}`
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
