#!/usr/bin/env node
/**
 * Quality gate: machine-generated gate evidence in REQUIREMENTS.md
 * -------------------------------------------------------------------------
 * Closes QA-DOC-003 (docs/qa/QA-09-REMEDIATION-BACKLOG.md Stage 3.1).
 *
 * Runs the repository verification gates, parses their deterministic
 * summary metrics, and writes or verifies the Markdown table between
 * `<!-- BEGIN:GATE-EVIDENCE -->` and `<!-- END:GATE-EVIDENCE -->` in
 * `REQUIREMENTS.md`.
 *
 * Usage:
 *   node scripts/generate-gate-evidence.mjs             # update REQUIREMENTS.md
 *   node scripts/generate-gate-evidence.mjs --check     # fail if table is stale
 *   node scripts/generate-gate-evidence.mjs --self-test # run unit & negative tests
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const DEFAULT_TARGET = path.join(REPO_ROOT, 'REQUIREMENTS.md');

export const BEGIN_MARKER = '<!-- BEGIN:GATE-EVIDENCE -->';
export const END_MARKER = '<!-- END:GATE-EVIDENCE -->';

const ANSI_RE = /\x1b\[[0-9;]*m/g;

/**
 * Strip ANSI escape sequences from command output.
 *
 * @param {string} text raw stdout/stderr
 * @returns {string} clean text
 */
export function stripAnsi(text) {
  return text.replace(ANSI_RE, '');
}

/**
 * Format an integer with US thousands separators for readable Markdown tables.
 *
 * @param {number|string} value numeric value
 * @returns {string} formatted string
 */
function fmtNum(value) {
  return Number(value).toLocaleString('en-US');
}

export function parseTypecheck(_output, exitCode) {
  return exitCode === 0 ? 'green (exit 0)' : `failed (exit ${exitCode})`;
}

export function parseLint(output, exitCode) {
  const clean = stripAnsi(output);
  const match = clean.match(/(\d+)\s+errors?,\s+(\d+)\s+warnings?/);
  if (match) {
    return `${match[1]} errors, ${match[2]} warnings (exit ${exitCode})`;
  }
  return exitCode === 0
    ? '0 errors, 0 warnings (exit 0)'
    : `failed (exit ${exitCode})`;
}

export function parseVitest(output, exitCode) {
  const clean = stripAnsi(output);
  const filesMatch = clean.match(/Test Files\s+(\d+)\s+passed/);
  const testsMatch = clean.match(/Tests\s+(\d+)\s+passed/);
  if (filesMatch && testsMatch) {
    const suffix = exitCode === 0 ? 'passed' : `passed (exit ${exitCode})`;
    return `${fmtNum(filesMatch[1])} test files / ${fmtNum(testsMatch[1])} tests ${suffix}`;
  }
  return exitCode === 0 ? 'passed (exit 0)' : `failed (exit ${exitCode})`;
}

export function parseCatalog(output, exitCode) {
  const clean = stripAnsi(output);
  const packs = clean.match(/Packs:\s*(\d+)/)?.[1];
  const songs = clean.match(/Songs:\s*(\d+)/)?.[1];
  const errors = clean.match(/Schema-Fehler:\s*(\d+)/)?.[1];
  const warnings = clean.match(/Schema-Warnungen:\s*(\d+)/)?.[1];
  const dupGroups = clean.match(/Duplicate-Gruppen:\s*(\d+)/)?.[1];
  const allowlist = clean.match(
    /Erlaubte Dubletten \(Allowlist\):\s*(\d+)/
  )?.[1];
  const missingYearsMatch = clean.match(
    /Fehlende Jahre \(1950-(\d{4})\):\s*(\d+)/
  );
  const coverageEndYear = missingYearsMatch?.[1];
  const missingYears = missingYearsMatch?.[2];
  if (
    packs &&
    songs &&
    errors &&
    warnings &&
    dupGroups &&
    allowlist &&
    missingYears &&
    coverageEndYear
  ) {
    return (
      `${fmtNum(packs)} pack files, ${fmtNum(songs)} songs, ${errors} schema errors, ` +
      `${warnings} warnings, ${dupGroups} duplicate groups, ${allowlist} permitted duplicates, ` +
      `${missingYears} missing years (1950-${coverageEndYear})`
    );
  }
  return exitCode === 0 ? 'passed (exit 0)' : `failed (exit ${exitCode})`;
}

export function parseI18nCount(output, exitCode) {
  const clean = stripAnsi(output);
  const literals = clean.match(/Total literal texts:\s*(\d+)/)?.[1];
  const files = clean.match(/Files checked:\s*(\d+)/)?.[1];
  if (literals !== undefined && files !== undefined) {
    return `${fmtNum(literals)} literal texts across ${fmtNum(files)} files (exit ${exitCode})`;
  }
  return exitCode === 0
    ? '0 literal texts (exit 0)'
    : `failed (exit ${exitCode})`;
}

export function parseFileSize(output, exitCode) {
  const clean = stripAnsi(output);
  const checked = clean.match(
    /Source files checked:\s*(\d+)\s+TypeScript,\s*(\d+)\s+Rust/
  );
  const summary = clean.match(
    /(\d+)\s+errors,\s*(\d+)\s+warning\(s\),\s*(\d+)\s+known legacy file\(s\)/
  );
  if (checked && summary) {
    return (
      `${fmtNum(checked[1])} TypeScript, ${fmtNum(checked[2])} Rust files; ` +
      `${summary[1]} errors, ${summary[2]} warnings, ${summary[3]} legacy exceptions`
    );
  }
  return exitCode === 0 ? 'passed (exit 0)' : `failed (exit ${exitCode})`;
}

export function parseDocLinks(output, exitCode) {
  const clean = stripAnsi(output);
  const files = clean.match(/Markdown files checked:\s*(\d+)/)?.[1];
  if (files !== undefined) {
    return exitCode === 0
      ? `${fmtNum(files)} markdown files checked, 0 dead links`
      : `${fmtNum(files)} markdown files checked (exit ${exitCode})`;
  }
  return exitCode === 0 ? '0 dead links (exit 0)' : `failed (exit ${exitCode})`;
}

export function parseDocLanguage(output, exitCode) {
  const clean = stripAnsi(output);
  const match = clean.match(
    /Markdown files checked:\s*(\d+)\s+—\s+findings:\s*(\d+)/
  );
  if (match) {
    return `${fmtNum(match[1])} markdown files checked, ${match[2]} findings`;
  }
  return exitCode === 0 ? '0 findings (exit 0)' : `failed (exit ${exitCode})`;
}

export const GATE_SPECS = [
  {
    command: '`npm run typecheck`',
    bin: 'npm',
    args: ['run', 'typecheck', '--silent'],
    source: '`tsc --noEmit`',
    parse: parseTypecheck,
  },
  {
    command: '`npm run lint`',
    bin: 'npm',
    args: ['run', 'lint', '--silent'],
    source: '`eslint .`',
    parse: parseLint,
  },
  {
    command: '`npx vitest run`',
    bin: 'npx',
    args: ['vitest', 'run'],
    source: '`vitest.config.ts`',
    parse: parseVitest,
  },
  {
    command: '`npm run validate-catalog`',
    bin: 'npm',
    args: ['run', 'validate-catalog', '--silent'],
    source: '`src/utils/validate-song-catalog.ts`',
    parse: parseCatalog,
  },
  {
    command: '`node scripts/check-i18n-completeness.mjs --count`',
    bin: process.execPath,
    args: [path.join(SCRIPT_DIR, 'check-i18n-completeness.mjs'), '--count'],
    source: '`scripts/check-i18n-completeness.mjs`',
    parse: parseI18nCount,
  },
  {
    command: '`npm run check:file-size`',
    bin: process.execPath,
    args: [path.join(SCRIPT_DIR, 'check-file-size.mjs')],
    source: '`scripts/check-file-size.mjs`',
    parse: parseFileSize,
  },
  {
    command: '`npm run check:doc-links`',
    bin: process.execPath,
    args: [path.join(SCRIPT_DIR, 'check-doc-links.mjs')],
    source: '`scripts/check-doc-links.mjs`',
    parse: parseDocLinks,
  },
  {
    command: '`npm run check:doc-language`',
    bin: process.execPath,
    args: [path.join(SCRIPT_DIR, 'check-doc-language.mjs')],
    source: '`scripts/check-doc-language.mjs`',
    parse: parseDocLanguage,
  },
];

/**
 * Render the Markdown block wrapped by BEGIN_MARKER and END_MARKER.
 *
 * WHY the table is padded: the format gate of the repository checks every
 * file of a commit with Prettier, and the block lives in `REQUIREMENTS.md`.
 * Prettier pads the columns of a Markdown table to the width of the widest
 * cell — a block that is not padded would be rewritten by the formatter on
 * every run, and the gate that verifies the block would report the drift.
 * The generator therefore writes the table in the format that the formatter
 * produces.
 *
 * @param {Array<{command: string, result: string, source: string}>} rows table rows
 * @returns {string} rendered Markdown block
 */
export function renderGateEvidenceBlock(rows) {
  const header = ['Command', 'Result', 'Source'];
  const body = rows.map((row) => [row.command, row.result, row.source]);
  const widths = header.map((cell, index) =>
    Math.max(cell.length, ...body.map((cells) => cells[index].length))
  );

  const tableRow = (cells) =>
    `| ${cells.map((cell, index) => cell.padEnd(widths[index])).join(' | ')} |`;
  const separator = `| ${widths.map((width) => '-'.repeat(width)).join(' | ')} |`;

  const lines = [
    BEGIN_MARKER,
    '',
    '**Verifiability of the gates (generated by `scripts/generate-gate-evidence.mjs`)**',
    '',
    tableRow(header),
    separator,
  ];
  for (const cells of body) {
    lines.push(tableRow(cells));
  }
  lines.push('');
  lines.push(END_MARKER);
  return lines.join('\n');
}

/**
 * Extract the existing gate-evidence block from a Markdown document.
 *
 * @param {string} markdown document contents
 * @returns {string|null} inclusive block or null if markers are missing/invalid
 */
export function extractGateEvidenceBlock(markdown) {
  const start = markdown.indexOf(BEGIN_MARKER);
  const end = markdown.indexOf(END_MARKER);
  if (start === -1 || end === -1 || end < start) {
    return null;
  }
  return markdown.slice(start, end + END_MARKER.length);
}

/**
 * Replace the gate-evidence block in a Markdown document.
 *
 * @param {string} markdown original document contents
 * @param {string} block new inclusive block
 * @returns {string} updated document contents
 */
export function replaceGateEvidenceBlock(markdown, block) {
  const start = markdown.indexOf(BEGIN_MARKER);
  const end = markdown.indexOf(END_MARKER);
  if (start === -1 || end === -1 || end < start) {
    throw new Error(
      `Missing or invalid ${BEGIN_MARKER} / ${END_MARKER} markers.`
    );
  }
  return (
    markdown.slice(0, start) + block + markdown.slice(end + END_MARKER.length)
  );
}

/**
 * Verify that the committed block in `markdown` equals `expectedBlock`.
 *
 * @param {string} markdown document contents
 * @param {string} expectedBlock freshly generated block
 * @returns {{ok: boolean, reason?: string}} verification result
 */
export function verifyGateEvidenceBlock(markdown, expectedBlock) {
  const actualBlock = extractGateEvidenceBlock(markdown);
  if (actualBlock === null) {
    return {
      ok: false,
      reason: `Missing or invalid ${BEGIN_MARKER} / ${END_MARKER} markers.`,
    };
  }
  if (actualBlock !== expectedBlock) {
    return {
      ok: false,
      reason: 'Committed gate-evidence table differs from fresh gate output.',
    };
  }
  return { ok: true };
}

/**
 * Run all configured gates and return parsed rows.
 *
 * @param {string} cwd repository root
 * @returns {Array<{command: string, result: string, source: string, exitCode: number}>} rows
 */
function measureGates(cwd) {
  const rows = [];
  for (const spec of GATE_SPECS) {
    const res = spawnSync(spec.bin, spec.args, {
      cwd,
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
    });
    const exitCode = res.status === null ? 1 : res.status;
    const combined = `${res.stdout ?? ''}\n${res.stderr ?? ''}`;
    rows.push({
      command: spec.command,
      result: spec.parse(combined, exitCode),
      source: spec.source,
      exitCode,
    });
  }
  return rows;
}

/**
 * Run isolated unit and negative self-tests for the gate-evidence generator.
 */
function runSelfTest() {
  assert.equal(parseTypecheck('', 0), 'green (exit 0)');
  assert.equal(parseTypecheck('', 2), 'failed (exit 2)');

  assert.equal(
    parseLint('\n✖ 2 problems (0 errors, 2 warnings)\n', 0),
    '0 errors, 2 warnings (exit 0)'
  );
  assert.equal(parseLint('', 0), '0 errors, 0 warnings (exit 0)');

  assert.equal(
    parseVitest(
      ' Test Files  118 passed (118)\n      Tests  725 passed (725)\n',
      0
    ),
    '118 test files / 725 tests passed'
  );

  assert.equal(
    parseCatalog(
      'Packs: 135\nSongs: 1615\nSchema-Fehler: 0\nSchema-Warnungen: 126\n' +
        'Duplicate-Gruppen: 0\nErlaubte Dubletten (Allowlist): 4\n' +
        'Fehlende Jahre (1950-2026): 0\n',
      0
    ),
    '135 pack files, 1,615 songs, 0 schema errors, 126 warnings, 0 duplicate groups, 4 permitted duplicates, 0 missing years (1950-2026)'
  );

  assert.equal(
    parseI18nCount('Total literal texts: 0\nFiles checked: 89\n', 0),
    '0 literal texts across 89 files (exit 0)'
  );

  assert.equal(
    parseFileSize(
      'Source files checked: 284 TypeScript, 151 Rust\n' +
        '✅ Gate passed — 0 errors, 0 warning(s), 0 known legacy file(s).\n',
      0
    ),
    '284 TypeScript, 151 Rust files; 0 errors, 0 warnings, 0 legacy exceptions'
  );

  assert.equal(
    parseDocLinks('Markdown files checked: 106\n✅ No dead links found.\n', 0),
    '106 markdown files checked, 0 dead links'
  );

  assert.equal(
    parseDocLanguage('Markdown files checked: 91 — findings: 0\n', 0),
    '91 markdown files checked, 0 findings'
  );

  const sampleRows = [
    {
      command: '`npm run typecheck`',
      result: 'green (exit 0)',
      source: '`tsc --noEmit`',
    },
    {
      command: '`npx vitest run`',
      result: '118 test files / 725 tests passed',
      source: '`vitest.config.ts`',
    },
  ];
  const generated = renderGateEvidenceBlock(sampleRows);

  // The block has to survive the formatter of the repository unchanged:
  // the columns are padded to the width of the widest cell, and the marker
  // is followed and preceded by an empty line.
  const generatedLines = generated.split('\n');
  const tableLines = generatedLines.filter((line) => line.startsWith('| '));
  const headerLine = tableLines[0];
  const separatorLine = tableLines[1];
  assert.ok(
    tableLines.every((line) => line.length === headerLine.length),
    'every row of the table has the same width'
  );
  const headerCells = headerLine.split('|').slice(1, -1);
  const separatorCells = separatorLine.split('|').slice(1, -1);
  assert.ok(
    headerCells.every(
      (cell, index) => separatorCells[index].trim().length === cell.length - 2
    ),
    'the separator row is as wide as the column it closes'
  );
  assert.ok(generated.startsWith(`${BEGIN_MARKER}\n\n`));
  assert.ok(generated.endsWith(`\n\n${END_MARKER}`));

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'phomu-gate-evidence-'));
  try {
    const docPath = path.join(tmpDir, 'REQUIREMENTS.md');
    const initialDoc = `# Header\n\n${BEGIN_MARKER}\nstale\n${END_MARKER}\n\n# Footer\n`;
    const updatedDoc = replaceGateEvidenceBlock(initialDoc, generated);
    fs.writeFileSync(docPath, updatedDoc, 'utf8');

    assert.ok(updatedDoc.startsWith('# Header\n\n'));
    assert.ok(updatedDoc.endsWith('\n\n# Footer\n'));
    assert.deepEqual(verifyGateEvidenceBlock(updatedDoc, generated), {
      ok: true,
    });

    // Negative test 1: drifted table must fail verification
    const driftedDoc = updatedDoc.replace(
      '725 tests passed',
      '21 tests passed'
    );
    const driftedCheck = verifyGateEvidenceBlock(driftedDoc, generated);
    assert.equal(driftedCheck.ok, false);

    // Negative test 2: missing markers must fail verification and replacement
    const missingMarkersDoc = '# Header\n\nNo markers here.\n';
    const missingCheck = verifyGateEvidenceBlock(missingMarkersDoc, generated);
    assert.equal(missingCheck.ok, false);
    assert.throws(() => replaceGateEvidenceBlock(missingMarkersDoc, generated));
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  console.log('✅ All 19 gate-evidence self-test assertions passed.');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    runSelfTest();
    return;
  }

  const checkOnly = args.includes('--check');
  const targetArg = args.find((arg) => arg.startsWith('--target='));
  const targetPath = path.resolve(
    targetArg ? targetArg.slice('--target='.length) : DEFAULT_TARGET
  );

  const rows = measureGates(REPO_ROOT);
  const block = renderGateEvidenceBlock(rows);
  const markdown = fs.readFileSync(targetPath, 'utf8');

  if (checkOnly) {
    const result = verifyGateEvidenceBlock(markdown, block);
    if (!result.ok) {
      console.error(
        `❌ ${path.relative(REPO_ROOT, targetPath)}: ${result.reason}`
      );
      console.error('   Run: npm run generate:gate-evidence');
      process.exit(1);
    }
    console.log(
      `✅ ${path.relative(REPO_ROOT, targetPath)} gate-evidence table matches fresh runs (${rows.length} gates).`
    );
    return;
  }

  const updated = replaceGateEvidenceBlock(markdown, block);
  fs.writeFileSync(targetPath, updated, 'utf8');
  console.log(
    `✅ Updated ${path.relative(REPO_ROOT, targetPath)} gate-evidence table (${rows.length} gates).`
  );
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main();
}
