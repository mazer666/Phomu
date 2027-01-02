#!/usr/bin/env node
/**
 * Quality gate: combined run (check:all)
 * -------------------------------------------------------------------------
 * Runs the 28 gates of CONTRACT §6 one after another:
 *   1.  i18n completeness        -> scripts/check-i18n-completeness.mjs
 *   2.  i18n completeness (self-test)
 *                                -> scripts/check-i18n-completeness.test.mjs
 *   3.  Doc link check           -> scripts/check-doc-links.mjs
 *   4.  Doc link check (self-test)
 *                                -> scripts/check-doc-links.test.mjs
 *   5.  Doc reference check      -> scripts/check-doc-refs.mjs
 *   6.  Doc reference check (self-test)
 *                                -> scripts/check-doc-refs.mjs --self-test
 *   7.  File size                -> scripts/check-file-size.mjs
 *   8.  File size (self-test)    -> scripts/check-file-size.test.mjs
 *   9.  Documentation language   -> scripts/check-doc-language.mjs
 *   10. Documentation language (self-test)
 *                                -> scripts/check-doc-language.test.mjs
 *   11. Crate boundaries         -> scripts/check-crate-boundaries.mjs
 *   12. Crate boundaries (self-test)
 *                                -> scripts/check-crate-boundaries.test.mjs
 *   13. Bridge surface           -> scripts/check-bridge-surface.mjs
 *   14. Bridge surface (self-test)
 *                                -> scripts/check-bridge-surface.mjs --self-test
 *   15. Module boundaries        -> scripts/check-module-boundaries.mjs
 *   16. Module boundaries (self-test)
 *                                -> scripts/check-module-boundaries.test.mjs
 *   17. Licence consistency      -> scripts/check-license.mjs
 *   18. Licence consistency (self-test)
 *                                -> scripts/check-license.test.mjs
 *   19. Cloudflare headers       -> scripts/generate-cloudflare-headers.mjs --check
 *   20. GitHub workflows         -> scripts/check-workflows.mjs
 *   21. GitHub workflows (self-test)
 *                                -> scripts/check-workflows.test.mjs
 *   22. Catalogue artefact       -> scripts/build-catalogue.mjs --check
 *   23. Link matcher (self-test) -> scripts/lib/link-match.test.mjs
 *   24. Configuration names      -> scripts/check-config-vocabulary.mjs
 *   25. Configuration names (self-test)
 *                                -> scripts/check-config-vocabulary.test.mjs
 *   26. Conformance gate (self-test)
 *                                -> scripts/verify-conformance.test.mjs
 *   27. Gate evidence            -> scripts/generate-gate-evidence.mjs --check
 *   28. Gate evidence (self-test)
 *                                -> scripts/generate-gate-evidence.mjs --self-test
 *
 * The negative self-test of a gate runs directly after the gate itself:
 * a gate that has never been seen red is not a gate (BUILD-CONTRACT §7.1).
 * Every self-test of the repository is part of this run — a self-test that
 * only runs in one place is a self-test that can be forgotten.
 *
 * Unlike an `&&` chain, **all** gates run through: the report shows the
 * state of every single gate, even if one of them fails. The exit code is 1
 * as soon as at least one gate is red.
 *
 * Usage: npm run check:all
 */

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

const GATES = [
  { name: 'i18n completeness', script: 'check-i18n-completeness.mjs' },
  {
    name: 'i18n completeness (self-test)',
    script: 'check-i18n-completeness.test.mjs',
  },
  { name: 'Doc link check', script: 'check-doc-links.mjs' },
  { name: 'Doc link check (self-test)', script: 'check-doc-links.test.mjs' },
  { name: 'Doc reference check', script: 'check-doc-refs.mjs' },
  {
    name: 'Doc reference check (self-test)',
    script: 'check-doc-refs.mjs',
    args: ['--self-test'],
  },
  { name: 'File size', script: 'check-file-size.mjs' },
  { name: 'File size (self-test)', script: 'check-file-size.test.mjs' },
  { name: 'Documentation language', script: 'check-doc-language.mjs' },
  {
    name: 'Documentation language (self-test)',
    script: 'check-doc-language.test.mjs',
  },
  { name: 'Crate boundaries', script: 'check-crate-boundaries.mjs' },
  {
    name: 'Crate boundaries (self-test)',
    script: 'check-crate-boundaries.test.mjs',
  },
  { name: 'Bridge surface', script: 'check-bridge-surface.mjs' },
  {
    name: 'Bridge surface (self-test)',
    script: 'check-bridge-surface.mjs',
    args: ['--self-test'],
  },
  { name: 'Module boundaries', script: 'check-module-boundaries.mjs' },
  {
    name: 'Module boundaries (self-test)',
    script: 'check-module-boundaries.test.mjs',
  },
  { name: 'Licence consistency', script: 'check-license.mjs' },
  { name: 'Licence consistency (self-test)', script: 'check-license.test.mjs' },
  { name: 'Download area', script: 'check-download-area.mjs' },
  { name: 'Download area (self-test)', script: 'check-download-area.test.mjs' },
  {
    name: 'Cloudflare headers',
    script: 'generate-cloudflare-headers.mjs',
    args: ['--check'],
  },
  { name: 'GitHub workflows', script: 'check-workflows.mjs' },
  {
    name: 'GitHub workflows (self-test)',
    script: 'check-workflows.test.mjs',
  },
  {
    name: 'Catalogue artefact',
    script: 'build-catalogue.mjs',
    args: ['--check'],
  },
  { name: 'Link matcher (self-test)', script: 'lib/link-match.test.mjs' },
  { name: 'Configuration names', script: 'check-config-vocabulary.mjs' },
  {
    name: 'Configuration names (self-test)',
    script: 'check-config-vocabulary.test.mjs',
  },
  {
    name: 'Conformance gate (self-test)',
    script: 'verify-conformance.test.mjs',
  },
  {
    name: 'Gate evidence',
    script: 'generate-gate-evidence.mjs',
    args: ['--check'],
  },
  {
    name: 'Gate evidence (self-test)',
    script: 'generate-gate-evidence.mjs',
    args: ['--self-test'],
  },
];

const results = [];

for (const gate of GATES) {
  console.log(`\n${'='.repeat(72)}`);
  console.log(`GATE: ${gate.name}  (scripts/${gate.script})`);
  console.log('='.repeat(72));

  const result = spawnSync(
    process.execPath,
    [path.join(SCRIPT_DIR, gate.script), ...(gate.args ?? [])],
    {
      stdio: 'inherit',
      encoding: 'utf8',
    }
  );

  // signalStatus !== null => the gate was terminated by a signal (e.g. SIGSEGV)
  const exitCode = result.status === null ? 1 : result.status;
  results.push({ ...gate, exitCode });
}

console.log(`\n${'='.repeat(72)}`);
console.log('SUMMARY OF THE QUALITY GATES');
console.log('='.repeat(72));

let failed = 0;
for (const result of results) {
  const status = result.exitCode === 0 ? 'PASS' : 'FAIL';
  if (result.exitCode !== 0) failed += 1;
  console.log(`  [${status}] ${result.name} (exit code ${result.exitCode})`);
}

if (failed > 0) {
  console.log(`\n❌ ${failed} of ${results.length} gates failed.`);
  process.exit(1);
}

console.log(`\n✅ All ${results.length} gates passed.`);
process.exit(0);
