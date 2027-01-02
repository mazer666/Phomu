#!/usr/bin/env node
/**
 * The build of the webOS package.
 * -------------------------------------------------------------------------
 * WHAT IT DOES
 *   It writes `apps/webos/build/phomu-webos.ipk` — the package of the
 *   application for a LG television.
 *
 * WHAT THE PACKAGE CARRIES
 *   The application directory of the package:
 *
 *     manifest.json          the manifest of the webOS application
 *     index.html             the entry point of the application
 *     icons/icon.png         the icon of the launcher (192 px)
 *     icons/largeIcon.png    the icon of the launcher (512 px)
 *     tenfoot.classic.js     the ten-foot shell as a classic script
 *     phomu_core_bg.wasm     the module of the base
 *     catalogue.json.gz      the catalogue of the base
 *     strings.de.json        the German translation of the shell
 *     strings.en.json        the English translation of the shell
 *
 * WHY THE ARCHIVE IS WRITTEN HERE AND NOT BY THE VENDOR TOOL
 *   The vendor toolchain (`ares-package`) is not installed on every machine
 *   of the project, and the archive of the project has to be reproducible
 *   without an account. The archive is therefore written by this script — it
 *   is a zip container with sorted entries and a fixed timestamp — and the
 *   vendor tool signs the result in the release pipeline
 *   (`apps/webos/scripts/verify-signature.sh`).
 *
 * WHY THE PACKAGE IS DETERMINISTIC
 *   The checksum of a published file has to be stable. The same inputs
 *   therefore produce the same bytes — the entries are sorted, the
 *   timestamps are fixed and the compression has a fixed level.
 *
 * USAGE
 *   node apps/tenfoot/build.mjs
 *   node apps/webos/scripts/build-ipk.mjs
 */

import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { writeZip } from '../../package-tools/zip.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const WEBOS_DIR = path.resolve(SCRIPT_DIR, '..');
const REPO_ROOT = path.resolve(WEBOS_DIR, '..', '..');
const TENFOOT_DIST = path.join(REPO_ROOT, 'apps', 'tenfoot', 'dist');
const APP_DIR = path.join(WEBOS_DIR, 'webos');
const BUILD_DIR = path.join(WEBOS_DIR, 'build');
const TARGET = path.join(BUILD_DIR, 'phomu-webos.ipk');

/**
 * The files of the package: the path in the archive and the file it comes
 * from.
 */
const CONTENTS = [
  { name: 'manifest.json', source: path.join(APP_DIR, 'manifest.json') },
  { name: 'index.html', source: path.join(APP_DIR, 'index.html') },
  { name: 'icons/icon.png', source: path.join(APP_DIR, 'icons', 'icon.png') },
  {
    name: 'icons/largeIcon.png',
    source: path.join(APP_DIR, 'icons', 'largeIcon.png'),
  },
  {
    name: 'tenfoot.classic.js',
    source: path.join(TENFOOT_DIST, 'tenfoot.classic.js'),
  },
  {
    name: 'phomu_core_bg.wasm',
    source: path.join(TENFOOT_DIST, 'phomu_core_bg.wasm'),
  },
  {
    name: 'catalogue.json.gz',
    source: path.join(TENFOOT_DIST, 'catalogue.json.gz'),
  },
  {
    name: 'strings.de.json',
    source: path.join(TENFOOT_DIST, 'strings.de.json'),
  },
  {
    name: 'strings.en.json',
    source: path.join(TENFOOT_DIST, 'strings.en.json'),
  },
];

/**
 * Stops the build when an input is missing.
 *
 * @param {string} file The file that is missing.
 * @param {string} command The command that writes the file.
 */
function requireFile(file, command) {
  if (!fs.existsSync(file)) {
    throw new Error(
      `${path.relative(REPO_ROOT, file)} is missing — run \`${command}\` first`
    );
  }
}

for (const content of CONTENTS) {
  requireFile(content.source, 'node apps/tenfoot/build.mjs');
}

const entries = CONTENTS.map((content) => ({
  name: content.name,
  data: fs.readFileSync(content.source),
}));

const archive = writeZip(entries);

fs.mkdirSync(BUILD_DIR, { recursive: true });
fs.writeFileSync(TARGET, archive);

const checksum = createHash('sha256').update(archive).digest('hex');

console.log('the webOS package is built:');
console.log(`  file:     ${path.relative(REPO_ROOT, TARGET)}`);
console.log(`  size:     ${archive.length} bytes`);
console.log(`  sha256:   ${checksum}`);
console.log('  contents:');
for (const content of CONTENTS) {
  const size = fs.statSync(content.source).size;
  console.log(
    `    ${content.name.padEnd(22)} ${String(size).padStart(9)} bytes`
  );
}
console.log(
  '  signature: NOT RUN — the webOS SDK is not installed on this machine'
);
console.log('              (apps/webos/scripts/verify-signature.sh)');
