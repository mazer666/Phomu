#!/usr/bin/env node
/**
 * The build of the signed Tizen package.
 * -------------------------------------------------------------------------
 * WHAT IT DOES
 *   It writes `apps/tizen/build/phomu-tizen.tpk` — the package that the
 *   Tizen Studio builds and signs, and that the television accepts
 *   (SHELL-122, SHELL-123, REL-119).
 *
 *   The `.tpk` carries the `.wgt` (the web application) and the signatures of
 *   the author and of the distributor. Both signatures come from the
 *   certificate profile of a Samsung account, and only the signing tool of
 *   the Tizen Studio can produce them.
 *
 * WHY THE SCRIPT STOPS WHEN THE TOOL IS MISSING
 *   The signing tool is not installed in every environment — and it is not
 *   installed here. A package without a signature cannot be installed on a
 *   television, and a file that is called `.tpk` but carries no signature
 *   would be a broken promise. The script therefore stops with a message
 *   that names the tool, the account and the documented command, and it
 *   writes no file.
 *
 * THE CONTRACT OF THE TOOL
 *   The script calls the signing tool of the Tizen Studio with the arguments
 *   of `signingArguments()`:
 *
 *       tizen-signing --profile <profile.p7s> --output <package.tpk> <app.wgt>
 *
 *   The profile is the certificate profile that the Tizen Studio exports for
 *   the Samsung account — it holds the author certificate and the distributor
 *   certificate. The path of the profile comes from the environment
 *   variable `PHOMU_TIZEN_PROFILE`; the path of the tool comes from
 *   `PHOMU_TIZEN_SIGNING` and falls back to `tizen-signing` in the PATH.
 *   When the installed version of the tool expects other arguments, the
 *   change belongs in `signingArguments()` and nowhere else.
 *
 * USAGE
 *   node apps/tizen/scripts/build-tpk.mjs
 *
 * THE OUTPUT
 *   The path of the package, its size in bytes and its SHA-256 checksum —
 *   only when the package carries a signature.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readZip } from '../../package-tools/zip.mjs';
import { BUILD_DIR, WGT_NAME, WGT_PATH, writePackage } from './build-wgt.mjs';
import { REPO_ROOT } from './lib/package-content.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));

/** The name of the signed package. */
export const TPK_NAME = 'phomu-tizen.tpk';
/** The path of the signed package. */
export const TPK_PATH = path.join(BUILD_DIR, TPK_NAME);

/** The name of the tool of the Tizen Studio. */
const TOOL_NAME = 'tizen-signing';

/**
 * The path of the signing tool.
 *
 * WHY the environment variable: the tool is part of the Tizen Studio and is
 * not in the PATH of a build server. The path can be given without changing
 * the script.
 *
 * @returns {string} The path or the name of the tool.
 */
function toolPath() {
  return process.env.PHOMU_TIZEN_SIGNING || TOOL_NAME;
}

/**
 * The path of the certificate profile of the Samsung account.
 *
 * @returns {string} The path of the profile.
 */
function profilePath() {
  return process.env.PHOMU_TIZEN_PROFILE || path.join(BUILD_DIR, 'profile.p7s');
}

/**
 * The arguments of the signing tool.
 *
 * WHY they live here: the arguments of the tool differ between the versions
 * of the Tizen Studio. The place where they are written down is this one.
 *
 * @param {string} profile The path of the certificate profile.
 * @param {string} output The path of the package that is written.
 * @param {string} wgt The path of the web application.
 * @returns {string[]} The arguments of the tool.
 */
function signingArguments(profile, output, wgt) {
  return ['--profile', profile, '--output', output, wgt];
}

/**
 * The message that the script prints when the tool is missing.
 *
 * WHY the message names the account: the signing tool alone is not enough —
 * the tool needs the certificate profile of a Samsung account, and the
 * account is the part that a person has to provide.
 *
 * @returns {string} The message.
 */
function missingToolMessage() {
  return [
    '',
    'The signed Tizen package cannot be built here.',
    '',
    `The signing tool "${TOOL_NAME}" of the Tizen Studio is not on the PATH.`,
    'It is part of the Tizen Studio (Tools → Signing Tool) and it needs the',
    'certificate profile of a Samsung account: the author certificate and the',
    'distributor certificate of that account.',
    '',
    'What to do:',
    '  1. Install the Tizen Studio and export the certificate profile of the',
    '     Samsung account (author and distributor) as a profile file.',
    '  2. Put the tool on the PATH or name it:',
    `       export PHOMU_TIZEN_SIGNING=/path/to/${TOOL_NAME}`,
    '  3. Name the profile of the account:',
    '       export PHOMU_TIZEN_PROFILE=/path/to/profile.p7s',
    '  4. Build the package again:',
    `       node ${path.relative(REPO_ROOT, path.join(SCRIPT_DIR, 'build-tpk.mjs'))}`,
    '',
    'The unsigned web application was not touched, and no file that claims to',
    'be signed was written.',
    '',
  ].join('\n');
}

/**
 * Whether the signing tool is on the PATH.
 *
 * @returns {boolean} True when the tool can be called.
 */
function toolIsAvailable() {
  const result = spawnSync(toolPath(), ['--version'], { encoding: 'utf8' });
  // WHY the error and not the exit code: a tool that is not on the PATH fails
  // with "ENOENT", and a tool that is on the PATH but answers "--version"
  // with a non-zero code is present all the same.
  return result.error === undefined;
}

/**
 * Builds the signed package.
 *
 * @returns {{path: string, size: number, sha256: string}} The result.
 */
export function buildSignedPackage() {
  if (!toolIsAvailable()) {
    process.stderr.write(missingToolMessage());
    process.exit(1);
  }

  const profile = profilePath();
  if (!fs.existsSync(profile)) {
    process.stderr.write(
      [
        '',
        `The certificate profile of the Samsung account is missing: ${profile}`,
        'The signing tool signs with the author certificate and the distributor',
        'certificate of a Samsung account. Export the profile in the Tizen Studio',
        'and name it with PHOMU_TIZEN_PROFILE.',
        '',
      ].join('\n')
    );
    process.exit(1);
  }

  // The web application is built first: the signed package carries it.
  writePackage();
  if (!fs.existsSync(WGT_PATH)) {
    throw new Error(`the web application ${WGT_NAME} was not built`);
  }

  fs.mkdirSync(BUILD_DIR, { recursive: true });
  const temporary = path.join(BUILD_DIR, `${TPK_NAME}.partial`);
  const result = spawnSync(
    toolPath(),
    signingArguments(profile, temporary, WGT_PATH),
    { cwd: REPO_ROOT, stdio: 'inherit' }
  );
  if (result.status !== 0 || !fs.existsSync(temporary)) {
    fs.rmSync(temporary, { force: true });
    process.stderr.write(
      `\nThe signing tool failed — no package was written. The command was:\n` +
        `  ${toolPath()} ${signingArguments(profile, temporary, WGT_PATH).join(' ')}\n`
    );
    process.exit(1);
  }

  // The package is checked before it is published: a file that carries no
  // signature cannot be installed, and a broken archive is worse than none.
  const bytes = fs.readFileSync(temporary);
  const entries = readZip(bytes);
  const names = [...entries.keys()];
  const hasSignature = names.some((name) => name.startsWith('signature'));
  const hasApplication = names.includes(WGT_NAME);
  if (!hasSignature || !hasApplication) {
    fs.rmSync(temporary, { force: true });
    process.stderr.write(
      [
        '',
        `The file that the signing tool wrote is not a signed Tizen package:`,
        `  entries: ${names.join(', ')}`,
        'A signed package carries the web application and the signatures of the',
        'author and of the distributor. Nothing was published.',
        '',
      ].join('\n')
    );
    process.exit(1);
  }

  fs.renameSync(temporary, TPK_PATH);
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  console.log('');
  console.log('Signed Tizen package');
  console.log('='.repeat(72));
  console.log(`file:   ${path.relative(REPO_ROOT, TPK_PATH)}`);
  console.log(`size:   ${bytes.length} bytes`);
  console.log(`sha256: ${sha256}`);
  console.log(`entries: ${names.join(', ')}`);
  return { path: TPK_PATH, size: bytes.length, sha256 };
}

const invokedDirectly =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
  try {
    buildSignedPackage();
  } catch (error) {
    console.error(
      `the build of the signed Tizen package failed: ${error.message}`
    );
    process.exit(1);
  }
}
