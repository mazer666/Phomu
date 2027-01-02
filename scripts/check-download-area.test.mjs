#!/usr/bin/env node
/**
 * The negative self-test of the download area gate.
 * -------------------------------------------------------------------------
 * WHY THIS EXISTS
 *   "A gate that has never been seen red is not a gate."
 *   (docs/design/BUILD-CONTRACT.md § 7.1)
 *
 * WHAT IT DOES
 *   The gate checks the manifest of the download area. This self-test proves
 *   that it does:
 *
 *   1. A manifest that carries every published package with its checksum,
 *      its version label and its source stays green.
 *   2. The empty state — nothing published, all three platforms named as
 *      pending — stays green.
 *   3. An APK for webOS turns the gate red: the platform accepts no APK.
 *   3b. An APK for macOS turns the gate red: the desktop platform accepts no
 *      APK either — the format follows the operating system.
 *   3c. An AppImage for Windows turns the gate red.
 *   4. A package without a checksum turns the gate red.
 *   4b. A package that points at another release turns the gate red: the
 *       download area holds several releases, and every package belongs to
 *       the one whose tag its URL names.
 *   5. A platform that is neither published nor pending turns the gate red.
 *   6. An installation instruction with an anchor that does not exist turns
 *      the gate red.
 *   7. A download URL that writes the `+` of the version code as `%2B` stays
 *      green: both spellings address the same file.
 *   8. A download URL that names another file turns the gate red.
 *
 * WHERE THE VIOLATIONS LIVE
 *   Every violation is created in a temporary directory outside the
 *   repository and is removed again in the same run. The self-test leaves
 *   no state in the repository.
 *
 * EXIT CODE
 *   0 when every assertion holds, 1 otherwise.
 *
 * EXAMPLE
 *   node scripts/check-download-area.test.mjs
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const GATE = path.join(SCRIPT_DIR, 'check-download-area.mjs');

/** The results of the assertions. */
const results = [];

/**
 * Records the outcome of one assertion.
 *
 * @param {string} name - The name of the assertion.
 * @param {boolean} holds - Whether the assertion holds.
 * @param {string} detail - The detail that made it readable.
 */
function assert(name, holds, detail) {
  results.push({ name, holds, detail });
}

/**
 * A manifest that is complete in every field.
 *
 * @returns {object} The manifest.
 */
function completeManifest() {
  return {
    pending: [
      'tv-webos',
      'tv-tizen',
      'android',
      'desktop-macos',
      'desktop-linux',
      'desktop-windows',
    ],
    releases: [
      {
        version: '0.1.0-alpha.1',
        publishedAt: '2027-01-01',
        tag: 'tv-v0.1.0-alpha.1',
        packages: [
          {
            platform: 'tv-android',
            label: 'Android TV, Google TV, Fire TV',
            file: 'phomu-tv-0.1.0+0.9.0.tv.apk',
            format: 'apk',
            versionLabel: '0.1.0+0.9.0.tv.apk',
            size: 12_345_678,
            sha256: 'a'.repeat(64),
            downloadUrl:
              'https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/phomu-tv-0.1.0+0.9.0.tv.apk',
            sourceUrl:
              'https://github.com/mazer666/Phomu/archive/refs/tags/tv-v0.1.0-alpha.1.tar.gz',
            signature: 'apksigner verify --print-certs',
            installation:
              'docs/guides/INSTALL-SMART-TV.md#2-android-tv--google-tv--fire-tv-apk',
          },
        ],
      },
    ],
  };
}

/**
 * Writes a tree with a manifest and an installation guide into a temporary
 * directory.
 *
 * @param {object} manifest - The manifest of the tree.
 * @returns {string} The path of the temporary directory.
 */
function writeTree(manifest) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'phomu-download-'));
  fs.mkdirSync(path.join(root, 'public', 'downloads'), { recursive: true });
  fs.mkdirSync(path.join(root, 'docs', 'guides'), { recursive: true });
  fs.writeFileSync(
    path.join(root, 'public', 'downloads', 'releases.json'),
    JSON.stringify(manifest, null, 2)
  );
  fs.writeFileSync(
    path.join(root, 'docs', 'guides', 'INSTALL-SMART-TV.md'),
    [
      '# Installation',
      '',
      '## 2. Android TV / Google TV / Fire TV (`.apk`)',
      '',
      'The text of the instruction.',
      '',
    ].join('\n')
  );
  return root;
}

/**
 * Runs the gate against a temporary tree.
 *
 * @param {object} manifest - The manifest of the tree.
 * @returns {{status: number, output: string}} The result of the gate.
 */
function runGate(manifest) {
  const root = writeTree(manifest);
  try {
    const result = spawnSync(process.execPath, [GATE, `--root=${root}`], {
      encoding: 'utf8',
    });
    return {
      status: result.status,
      output: `${result.stdout}${result.stderr}`,
    };
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
}

// 1. A complete manifest stays green.
{
  const result = runGate(completeManifest());
  assert(
    'A complete manifest stays green',
    result.status === 0,
    `exit code ${result.status}`
  );
}

// 2. The empty state stays green.
{
  const manifest = {
    pending: [
      'tv-android',
      'tv-webos',
      'tv-tizen',
      'android',
      'desktop-macos',
      'desktop-linux',
      'desktop-windows',
    ],
    releases: [],
  };
  const result = runGate(manifest);
  assert(
    'The empty state stays green',
    result.status === 0,
    `exit code ${result.status}`
  );
}

// 3. An APK for webOS turns the gate red.
{
  const manifest = completeManifest();
  manifest.releases[0].packages.push({
    ...manifest.releases[0].packages[0],
    platform: 'tv-webos',
    file: 'phomu-tv-0.1.0+0.9.0.webos.apk',
    format: 'apk',
    downloadUrl:
      'https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/phomu-tv-0.1.0+0.9.0.webos.apk',
  });
  manifest.pending = [
    'tv-tizen',
    'android',
    'desktop-macos',
    'desktop-linux',
    'desktop-windows',
  ];
  const result = runGate(manifest);
  assert(
    'An APK for webOS turns the gate red',
    result.status === 1 && result.output.includes('accepts ipk'),
    `exit code ${result.status}`
  );
}

// 3b. An APK for macOS turns the gate red.
{
  const manifest = completeManifest();
  manifest.releases[0].packages.push({
    ...manifest.releases[0].packages[0],
    platform: 'desktop-macos',
    file: 'phomu-desktop-0.1.0-alpha.1+0.9.0.macos.apk',
    format: 'apk',
    downloadUrl:
      'https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/phomu-desktop-0.1.0-alpha.1+0.9.0.macos.apk',
  });
  manifest.pending = [
    'tv-webos',
    'tv-tizen',
    'android',
    'desktop-linux',
    'desktop-windows',
  ];
  const result = runGate(manifest);
  assert(
    'An APK for macOS turns the gate red',
    result.status === 1 && result.output.includes('accepts app, dmg'),
    `exit code ${result.status}`
  );
}

// 3c. An AppImage for Windows turns the gate red.
{
  const manifest = completeManifest();
  manifest.releases[0].packages.push({
    ...manifest.releases[0].packages[0],
    platform: 'desktop-windows',
    file: 'phomu-desktop-0.1.0-alpha.1+0.9.0.windows.AppImage',
    format: 'appimage',
    downloadUrl:
      'https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/phomu-desktop-0.1.0-alpha.1+0.9.0.windows.AppImage',
  });
  manifest.pending = [
    'tv-webos',
    'tv-tizen',
    'android',
    'desktop-macos',
    'desktop-linux',
  ];
  const result = runGate(manifest);
  assert(
    'An AppImage for Windows turns the gate red',
    result.status === 1 && result.output.includes('accepts msix'),
    `exit code ${result.status}`
  );
}

// 4. A package without a checksum turns the gate red.
{
  const manifest = completeManifest();
  delete manifest.releases[0].packages[0].sha256;
  const result = runGate(manifest);
  assert(
    'A package without a checksum turns the gate red',
    result.status === 1 && result.output.includes('sha256'),
    `exit code ${result.status}`
  );
}

// 4b. A package that points at another release turns the gate red.
{
  const manifest = completeManifest();
  manifest.releases[0].packages[0].downloadUrl =
    'https://github.com/mazer666/Phomu/releases/download/android-v0.1.0-alpha.1/phomu-tv-0.1.0+0.9.0.tv.apk';
  const result = runGate(manifest);
  assert(
    'A package that points at another release turns the gate red',
    result.status === 1 &&
      result.output.includes(
        'does not point at the release "tv-v0.1.0-alpha.1"'
      ),
    `exit code ${result.status}`
  );
}

// 5. A platform that is neither published nor pending turns the gate red.
{
  const manifest = completeManifest();
  manifest.pending = [];
  const result = runGate(manifest);
  assert(
    'A platform that is neither published nor pending turns the gate red',
    result.status === 1 && result.output.includes('tv-webos'),
    `exit code ${result.status}`
  );
}

// 6. An installation anchor that does not exist turns the gate red.
{
  const manifest = completeManifest();
  manifest.releases[0].packages[0].installation =
    'docs/guides/INSTALL-SMART-TV.md#a-section-that-does-not-exist';
  const result = runGate(manifest);
  assert(
    'An installation anchor that does not exist turns the gate red',
    result.status === 1 && result.output.includes('does not exist'),
    `exit code ${result.status}`
  );
}

// 7. A percent-encoded download URL stays green.
{
  const manifest = completeManifest();
  manifest.releases[0].packages[0].downloadUrl =
    'https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/phomu-tv-0.1.0%2B0.9.0.tv.apk';
  const result = runGate(manifest);
  assert(
    'A percent-encoded download URL stays green',
    result.status === 0,
    `exit code ${result.status}`
  );
}

// 8. A download URL that names another file turns the gate red.
{
  const manifest = completeManifest();
  manifest.releases[0].packages[0].downloadUrl =
    'https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/phomu-tv-0.9.0+0.9.0.tv.apk';
  const result = runGate(manifest);
  assert(
    'A download URL that names another file turns the gate red',
    result.status === 1 &&
      result.output.includes('does not end with the file name'),
    `exit code ${result.status}`
  );
}

// The report.
let failed = 0;
console.log('Self-test of the download area gate');
console.log('='.repeat(72));
for (const result of results) {
  const mark = result.holds ? '✅' : '❌';
  console.log(`${mark} ${result.name} (${result.detail})`);
  if (!result.holds) failed += 1;
}
console.log('='.repeat(72));
if (failed === 0) {
  console.log(`✅ All ${results.length} assertions hold.`);
  process.exit(0);
}
console.error(`❌ ${failed} of ${results.length} assertions failed.`);
process.exit(1);
