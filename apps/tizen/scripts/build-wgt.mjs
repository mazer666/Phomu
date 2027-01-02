#!/usr/bin/env node
/**
 * The build of the Tizen web application.
 * -------------------------------------------------------------------------
 * WHAT IT DOES
 *   It writes `apps/tizen/build/phomu-tizen.wgt` — the zip archive that the
 *   Tizen platform accepts as a web application (SHELL-122, SHELL-123).
 *
 *   The archive carries the manifest, the entry page, the boot script, the
 *   icons, the ten-foot shell, the WebAssembly module of the base, the
 *   catalogue and the translations. Everything is inside the package: the
 *   television plays the game without a network (SHELL-116).
 *
 * WHY THE OUTPUT IS DETERMINISTIC
 *   The entries are sorted, every entry carries the same timestamp and the
 *   compression is fixed. Two builds of the same sources produce the same
 *   bytes and therefore the same checksum — the checksum of the download
 *   entry has to be reproducible (PERF-106, REL-119).
 *
 * WHY THE SHELL IS BUILT HERE WHEN IT IS MISSING
 *   The shell lives in `apps/tenfoot/` and is owned by the shell of the
 *   shared ten-foot application. The package cannot be built without it, so
 *   the build calls the build of the shell and says so.
 *
 * USAGE
 *   node apps/tizen/scripts/build-wgt.mjs
 *
 * THE OUTPUT
 *   The path of the archive, its size in bytes and its SHA-256 checksum.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  collectPackageEntries,
  REPO_ROOT,
  TIZEN_ROOT,
} from './lib/package-content.mjs';
import { writeZip } from '../../package-tools/zip.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** The directory of the built artefacts. */
export const BUILD_DIR = path.join(TIZEN_ROOT, 'build');
/** The name of the archive of the web application. */
export const WGT_NAME = 'phomu-tizen.wgt';
/** The path of the archive of the web application. */
export const WGT_PATH = path.join(BUILD_DIR, WGT_NAME);

/** The directory of the built shell of the shared ten-foot application. */
const SHELL_DIR = path.join(REPO_ROOT, 'apps', 'tenfoot', 'dist');
/** The built shell of the shared ten-foot application. */
const SHELL_PATH = path.join(SHELL_DIR, 'tenfoot.js');
/** The build script of the shared ten-foot application. */
const SHELL_BUILD = path.join(REPO_ROOT, 'apps', 'tenfoot', 'build.mjs');

/**
 * Reads the built shell — and builds it, when it is missing.
 *
 * WHY the build is called here and not left to the caller: a package without
 * the shell is not a package, and the person who runs the build of the
 * television package should not have to know the order of the two builds.
 *
 * @returns {{dir: string, built: boolean}} The directory of the built shell
 *   and whether it had to be built.
 */
export function ensureShell() {
  if (fs.existsSync(SHELL_PATH)) {
    return { dir: SHELL_DIR, built: false };
  }
  if (!fs.existsSync(SHELL_BUILD)) {
    throw new Error(
      `the ten-foot shell is missing: ${path.relative(REPO_ROOT, SHELL_PATH)} does not exist ` +
        'and the build script of the shell does not exist either.'
    );
  }
  console.log('the ten-foot shell is not built — building it now:');
  console.log(`  node ${path.relative(REPO_ROOT, SHELL_BUILD)}`);
  const result = spawnSync('node', [SHELL_BUILD], {
    cwd: REPO_ROOT,
    stdio: 'inherit',
  });
  if (result.status !== 0) {
    throw new Error('the build of the ten-foot shell failed');
  }
  if (!fs.existsSync(SHELL_PATH)) {
    throw new Error(
      `the build of the ten-foot shell did not write ${path.relative(REPO_ROOT, SHELL_PATH)}`
    );
  }
  return { dir: SHELL_DIR, built: true };
}

/**
 * Builds the archive of the web application.
 *
 * @returns {{bytes: Buffer, entries: {name: string, data: Buffer}[], sources: string[]}}
 *   The archive, its entries and the paths they were read from.
 */
export function buildPackage() {
  const shell = ensureShell();
  const { entries, sources } = collectPackageEntries({ distDir: shell.dir });
  return { bytes: writeZip(entries), entries, sources };
}

/**
 * Writes the archive and prints what was built.
 *
 * @returns {{path: string, size: number, sha256: string}} The result.
 */
export function writePackage() {
  const { bytes, sources } = buildPackage();
  fs.mkdirSync(BUILD_DIR, { recursive: true });
  fs.writeFileSync(WGT_PATH, bytes);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  console.log('');
  console.log('Tizen web application');
  console.log('='.repeat(72));
  console.log(`file:   ${path.relative(REPO_ROOT, WGT_PATH)}`);
  console.log('platform: tizen — format: .wgt (web application)');
  console.log(`size:   ${bytes.length} bytes`);
  console.log(`sha256: ${sha256}`);
  console.log(`files:  ${sources.length} sources`);
  for (const source of sources) {
    console.log(`        ${source}`);
  }
  return { path: WGT_PATH, size: bytes.length, sha256 };
}

const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  try {
    writePackage();
  } catch (error) {
    console.error(`the build of the Tizen package failed: ${error.message}`);
    process.exit(1);
  }
}
