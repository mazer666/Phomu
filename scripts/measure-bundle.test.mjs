#!/usr/bin/env node
/**
 * The self-test of the bundle measurement.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   The export budget of 20 MiB applies to the application payload — the
 *   export without the cover images. The covers leave the repository
 *   (remediation backlog 2.7), so a measurement that only knows the total
 *   cannot tell whether the application payload fits. This self-test
 *   proves that the split is computed and that the budget is checked
 *   against the right number.
 *
 * WHAT IT DOES
 *   1. The split subtracts the covers from the total.
 *   2. An export without a covers directory keeps its full size.
 *   3. An application payload of 19 MiB passes the 20 MiB budget, a
 *      payload of 21 MiB fails it.
 *   4. A large cover archive does not push the application payload over
 *      the budget.
 *   5. An export that does not exist produces no export check.
 *
 * EXIT CODE
 *   0 when every assertion holds, 1 otherwise.
 *
 * EXAMPLE
 *   node scripts/measure-bundle.test.mjs
 */

import {
  TARGETS,
  computeExportSplit,
  evaluateTargets,
} from './measure-bundle.mjs';

const MIB = 1024 * 1024;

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
  console.log(`  [${ok ? 'PASS' : 'FAIL'}] ${name}`);
  if (!ok) console.log(`         ${detail}`);
}

/**
 * A directory measurement with the given size.
 *
 * @param {number} bytes the size in bytes
 * @param {number} files the number of files
 */
function directory(bytes, files) {
  return { exists: true, files, bytes };
}

/**
 * The export statistics of a synthetic export.
 *
 * @param {number} appBytes the size of the export without the covers
 * @param {number} coversBytes the size of the cover archive
 */
function exportStats(appBytes, coversBytes) {
  return {
    out: directory(appBytes + coversBytes, 100),
    'out/_next': directory(2 * MIB, 40),
    'out/covers': directory(coversBytes, 50),
    'out/data': directory(1 * MIB, 5),
    'out/wasm': directory(1 * MIB, 2),
  };
}

/** A chunk measurement that is within every JavaScript budget. */
const chunkStats = {
  combinedUnpackedBytes: 1 * MIB,
  combinedGzipBytes: 400 * 1024,
  largestChunk: { unpackedBytes: 200 * 1024, gzipBytes: 80 * 1024 },
};

console.log('Self-test of scripts/measure-bundle.mjs');

// 1. The split subtracts the covers from the total.
{
  const split = computeExportSplit(exportStats(5 * MIB, 100 * MIB));
  assert(
    'the total is the whole export',
    split.exportTotalBytes === 105 * MIB,
    `expected ${105 * MIB} B, saw ${split.exportTotalBytes} B`
  );
  assert(
    'the application payload excludes the covers',
    split.exportAppOnlyBytes === 5 * MIB,
    `expected ${5 * MIB} B, saw ${split.exportAppOnlyBytes} B`
  );
}

// 2. An export without covers keeps its full size.
{
  const stats = exportStats(5 * MIB, 100 * MIB);
  stats['out/covers'] = { exists: false, files: 0, bytes: 0 };
  const split = computeExportSplit(stats);
  assert(
    'an export without a covers directory keeps its size',
    split.exportAppOnlyBytes === split.exportTotalBytes,
    `total ${split.exportTotalBytes} B, app only ${split.exportAppOnlyBytes} B`
  );
}

// 3. The budget is checked against the application payload.
{
  const passing = evaluateTargets(chunkStats, exportStats(19 * MIB, 1 * MIB));
  const exportCheck = passing.checks.find(
    (check) => check.name === 'exportAppOnly'
  );
  assert(
    'a payload of 19 MiB passes the 20 MiB budget',
    exportCheck?.pass === true,
    `actual ${exportCheck?.actualBytes} B, target ${exportCheck?.targetBytes} B`
  );
  assert(
    'the budget target is 20 MiB',
    TARGETS.exportAppOnlyMaxBytes === 20 * MIB,
    `saw ${TARGETS.exportAppOnlyMaxBytes} B`
  );

  const failing = evaluateTargets(chunkStats, exportStats(21 * MIB, 1 * MIB));
  const failingCheck = failing.checks.find(
    (check) => check.name === 'exportAppOnly'
  );
  assert(
    'a payload of 21 MiB fails the 20 MiB budget',
    failingCheck?.pass === false,
    `actual ${failingCheck?.actualBytes} B, target ${failingCheck?.targetBytes} B`
  );
  assert(
    'a payload over the budget turns the whole evaluation red',
    failing.allPassed === false,
    `allPassed was ${failing.allPassed}`
  );
}

// 4. A large cover archive does not push the payload over the budget.
{
  const evaluation = evaluateTargets(
    chunkStats,
    exportStats(5 * MIB, 200 * MIB)
  );
  const exportCheck = evaluation.checks.find(
    (check) => check.name === 'exportAppOnly'
  );
  assert(
    'a 200 MiB cover archive does not fail the export budget',
    exportCheck?.pass === true,
    `actual ${exportCheck?.actualBytes} B, target ${exportCheck?.targetBytes} B`
  );
}

// 5. An export that does not exist produces no export check.
{
  const missing = {
    out: { exists: false, files: 0, bytes: 0 },
    'out/_next': { exists: false, files: 0, bytes: 0 },
    'out/covers': { exists: false, files: 0, bytes: 0 },
    'out/data': { exists: false, files: 0, bytes: 0 },
    'out/wasm': { exists: false, files: 0, bytes: 0 },
  };
  const evaluation = evaluateTargets(chunkStats, missing);
  assert(
    'a missing export produces no export check',
    evaluation.checks.every((check) => check.name !== 'exportAppOnly'),
    `checks: ${evaluation.checks.map((check) => check.name).join(', ')}`
  );
}

const failed = results.filter((result) => !result.ok);
console.log(
  `\n${results.length - failed.length}/${results.length} assertions passed`
);
process.exit(failed.length === 0 ? 0 : 1);
