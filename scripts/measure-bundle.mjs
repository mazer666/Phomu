#!/usr/bin/env node
/**
 * Measure Next.js client bundle JS chunk sizes and static export directory sizes
 * against the targets in docs/BEST_IN_CLASS.md §3.
 *
 * Usage:
 *   node scripts/measure-bundle.mjs [--json] [--strict]
 */

import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = process.cwd();
const KIB = 1024;
const MIB = 1024 * 1024;

const TARGETS = {
  jsUnpackedMaxBytes: Math.round(1.5 * MIB),
  jsGzippedMaxBytes: 600 * KIB,
  largestChunkMaxBytes: 800 * KIB,
  exportTotalMaxBytes: 20 * MIB,
};

function parseArgs(argv) {
  return {
    json: argv.includes('--json'),
    strict: argv.includes('--strict'),
  };
}

function walkFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkFiles(fullPath));
    } else if (entry.isFile()) {
      files.push(fullPath);
    }
  }
  return files;
}

function measureDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) {
    return { exists: false, files: 0, bytes: 0 };
  }
  const files = walkFiles(dirPath);
  let bytes = 0;
  for (const file of files) {
    bytes += fs.statSync(file).size;
  }
  return { exists: true, files: files.length, bytes };
}

function resolveChunksDir() {
  const candidates = [
    path.join(ROOT, 'out', '_next', 'static', 'chunks'),
    path.join(ROOT, '.next', 'static', 'chunks'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function measureChunks(chunksDir) {
  const jsFiles = walkFiles(chunksDir)
    .filter((filePath) => filePath.endsWith('.js'))
    .sort();

  const buffers = [];
  const chunks = jsFiles.map((filePath) => {
    const content = fs.readFileSync(filePath);
    buffers.push(content);
    const gzipBytes = gzipSync(content).length;
    return {
      path: path.relative(ROOT, filePath),
      unpackedBytes: content.length,
      gzipBytes,
    };
  });

  const combinedUnpackedBytes = chunks.reduce(
    (sum, chunk) => sum + chunk.unpackedBytes,
    0
  );
  const combinedGzipBytes =
    buffers.length > 0 ? gzipSync(Buffer.concat(buffers)).length : 0;
  const chunkGzipSumBytes = chunks.reduce(
    (sum, chunk) => sum + chunk.gzipBytes,
    0
  );

  const largestChunk = chunks.reduce(
    (max, chunk) =>
      max === null || chunk.unpackedBytes > max.unpackedBytes ? chunk : max,
    null
  );

  return {
    chunksDir: path.relative(ROOT, chunksDir),
    chunkCount: chunks.length,
    combinedUnpackedBytes,
    combinedGzipBytes,
    chunkGzipSumBytes,
    largestChunk,
    chunks,
  };
}

function formatBytes(bytes) {
  if (bytes >= MIB) return `${(bytes / MIB).toFixed(2)} MiB (${bytes} B)`;
  if (bytes >= KIB) return `${(bytes / KIB).toFixed(2)} KiB (${bytes} B)`;
  return `${bytes} B`;
}

function evaluateTargets(chunkStats, exportStats) {
  const checks = [
    {
      name: 'jsUnpacked',
      actualBytes: chunkStats.combinedUnpackedBytes,
      targetBytes: TARGETS.jsUnpackedMaxBytes,
      pass: chunkStats.combinedUnpackedBytes <= TARGETS.jsUnpackedMaxBytes,
    },
    {
      name: 'jsGzipped',
      actualBytes: chunkStats.combinedGzipBytes,
      targetBytes: TARGETS.jsGzippedMaxBytes,
      pass: chunkStats.combinedGzipBytes <= TARGETS.jsGzippedMaxBytes,
    },
    {
      name: 'largestChunk',
      actualBytes: chunkStats.largestChunk?.unpackedBytes ?? 0,
      targetBytes: TARGETS.largestChunkMaxBytes,
      pass:
        (chunkStats.largestChunk?.unpackedBytes ?? 0) <=
        TARGETS.largestChunkMaxBytes,
    },
  ];

  if (exportStats.out.exists) {
    checks.push({
      name: 'exportTotal',
      actualBytes: exportStats.out.bytes,
      targetBytes: TARGETS.exportTotalMaxBytes,
      pass: exportStats.out.bytes <= TARGETS.exportTotalMaxBytes,
    });
  }

  return {
    allPassed: checks.every((check) => check.pass),
    checks,
  };
}

function printHumanReport(report) {
  console.log(`Bundle measurement (${report.js.chunksDir})`);
  console.log(`  JS chunks:       ${report.js.chunkCount}`);
  console.log(
    `  JS unpacked:     ${formatBytes(report.js.combinedUnpackedBytes)}`
  );
  console.log(`  JS gzipped:      ${formatBytes(report.js.combinedGzipBytes)}`);
  if (report.js.largestChunk) {
    console.log(
      `  Largest chunk:   ${report.js.largestChunk.path} — ${formatBytes(report.js.largestChunk.unpackedBytes)} (${formatBytes(report.js.largestChunk.gzipBytes)} gzip)`
    );
  }
  if (report.export.out.exists) {
    console.log('\nStatic export sizes:');
    for (const [label, stats] of Object.entries(report.export)) {
      const status = stats.exists
        ? `${formatBytes(stats.bytes)} (${stats.files} files)`
        : 'missing';
      console.log(`  ${label.padEnd(12)} ${status}`);
    }
  }
  console.log('\nBEST_IN_CLASS §3 checks:');
  for (const check of report.evaluation.checks) {
    const badge = check.pass ? 'PASS' : 'FAIL';
    console.log(
      `  [${badge}] ${check.name}: ${formatBytes(check.actualBytes)} <= ${formatBytes(check.targetBytes)}`
    );
  }
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  const chunksDir = resolveChunksDir();

  if (!chunksDir) {
    console.error(
      'Error: Neither out/_next/static/chunks nor .next/static/chunks exists. Run "npm run build" first.'
    );
    process.exit(1);
  }

  const js = measureChunks(chunksDir);
  const outRoot = path.join(ROOT, 'out');
  const exportStats = {
    out: measureDirectory(outRoot),
    'out/_next': measureDirectory(path.join(outRoot, '_next')),
    'out/covers': measureDirectory(path.join(outRoot, 'covers')),
    'out/data': measureDirectory(path.join(outRoot, 'data')),
    'out/wasm': measureDirectory(path.join(outRoot, 'wasm')),
  };
  const evaluation = evaluateTargets(js, exportStats);

  const report = {
    targets: TARGETS,
    js,
    export: exportStats,
    evaluation,
  };

  if (args.json) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    printHumanReport(report);
  }

  if (args.strict && !evaluation.allPassed) {
    process.exit(1);
  }
}

main();
