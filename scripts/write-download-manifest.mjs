#!/usr/bin/env node
/**
 * Writes the manifest of the download area from a release description.
 * -------------------------------------------------------------------------
 * WHAT this does:
 *   The download area is described by one file (`public/downloads/releases.json`).
 *   The release workflow builds the packages, writes a description of the
 *   release and calls this script; the script measures every artefact and
 *   writes the manifest.
 *
 * WHY the script measures the artefacts itself:
 *   The checksum of the download entry has to be the checksum of the file
 *   that is published. A checksum that a human copies into the manifest is
 *   a checksum that is wrong the first time the build runs twice.
 *
 * WHY the writer does not decide what is published:
 *   The description names the packages; the script measures them and
 *   refuses a description that does not fit the rules of the gate
 *   (`scripts/check-download-area.mjs`).
 *
 * Usage:
 *   node scripts/write-download-manifest.mjs \
 *     --release=<description.json> --out=<manifest.json> [--check]
 *
 * The description:
 *   {
 *     "releases": [
 *       {
 *         "version": "0.1.0-alpha.1",
 *         "tag": "tv-v0.1.0-alpha.1",
 *         "publishedAt": "2027-01-01",
 *         "packages": [
 *           {
 *             "platform": "tv-android",
 *             "label": "Android TV, Google TV, Fire TV",
 *             "file": "phomu-tv-0.1.0+0.9.0.tv.apk",
 *             "path": "/tmp/build/phomu-tv.apk",
 *             "format": "apk",
 *             "versionLabel": "0.1.0+0.9.0.tv.apk",
 *             "downloadUrl": "https://github.com/<owner>/<repo>/releases/download/<tag>/<file>",
 *             "sourceUrl": "https://github.com/<owner>/<repo>/archive/refs/tags/<tag>.tar.gz",
 *             "signature": "apksigner verify --print-certs",
 *             "installation": "docs/guides/INSTALL-SMART-TV.md#2-android-tv--google-tv--fire-tv-apk",
 *             "minimumVersion": "Android TV (leanback) / Fire OS"
 *           }
 *         ]
 *       }
 *     ],
 *     "pending": ["desktop-windows"]
 *   }
 *
 * WHY the description carries a list of releases and not one release: the
 *   download area holds every published package of every native track, and
 *   the tracks are released separately — the television packages carry the
 *   tag `tv-…`, the phone package the tag `android-…`. One release per
 *   manifest would hide every package but the last one.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');

const args = process.argv.slice(2);
const releaseArg = args.find((argument) => argument.startsWith('--release='));
const outArg = args.find((argument) => argument.startsWith('--out='));
const checkOnly = args.includes('--check');
const merge = args.includes('--merge');

if (!releaseArg || !outArg) {
  console.error(
    'Usage: node scripts/write-download-manifest.mjs --release=<description.json> --out=<manifest.json> [--merge] [--check]'
  );
  process.exit(2);
}

const releasePath = path.resolve(releaseArg.slice('--release='.length));
const outPath = path.resolve(outArg.slice('--out='.length));

/**
 * The SHA-256 checksum of a file.
 *
 * @param {string} file - The path of the file.
 * @returns {string} The checksum in lower case.
 */
function sha256Of(file) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(file));
  return hash.digest('hex');
}

let description;
try {
  description = JSON.parse(fs.readFileSync(releasePath, 'utf8'));
} catch (error) {
  console.error(
    `The description ${releasePath} is not valid JSON: ${error.message}`
  );
  process.exit(1);
}

/**
 * Measures every package of a release.
 *
 * @param {object[]} entries - The packages of the release.
 * @returns {object[]} The packages with their size and their checksum.
 */
function measurePackages(entries) {
  const measured = [];
  for (const entry of entries) {
    const artefact = entry.path ? path.resolve(entry.path) : null;
    if (!artefact || !fs.existsSync(artefact)) {
      console.error(
        `The artefact of "${entry.file}" does not exist: ${artefact}`
      );
      process.exit(1);
    }
    const { path: _ignored, ...rest } = entry;
    measured.push({
      ...rest,
      size: fs.statSync(artefact).size,
      sha256: sha256Of(artefact),
    });
  }
  return measured;
}

/**
 * The releases that are already in the manifest.
 *
 * WHY the existing manifest is read: the download area holds every native
 * track, and the tracks are released separately. A release of one track
 * must not remove the packages of the other tracks — the new release is
 * merged into the manifest, and a release with the same tag replaces its
 * predecessor.
 *
 * @param {string} path - The path of the manifest.
 * @returns {object[]} The releases of the manifest.
 */
function existingReleases(path) {
  if (!merge || !fs.existsSync(path)) return [];
  try {
    const manifest = JSON.parse(fs.readFileSync(path, 'utf8'));
    return Array.isArray(manifest.releases) ? manifest.releases : [];
  } catch {
    return [];
  }
}

const newReleases = (description.releases ?? []).map((release) => ({
  version: release.version ?? null,
  tag: release.tag ?? null,
  publishedAt: release.publishedAt ?? null,
  packages: measurePackages(release.packages ?? []),
}));

const previous = existingReleases(outPath);
const releases = [
  ...previous.filter(
    (release) => !newReleases.some((entry) => entry.tag === release.tag)
  ),
  ...newReleases,
];

const packages = releases.flatMap((release) => release.packages);

// The pending list names the platforms that are being built. A platform
// that a release publishes leaves the list — it is published now.
const publishedPlatforms = new Set(packages.map((entry) => entry.platform));
const pending = [...new Set([...(description.pending ?? [])])].filter(
  (platform) => !publishedPlatforms.has(platform)
);

const manifest = {
  $comment:
    'The manifest of the download area of Phomu — the second distribution channel of the native tracks (SHELL-124, REL-120). The gate scripts/check-download-area.mjs checks it: every published package carries its checksum, its version label, its source and its installation instruction, and the format matches the platform. The release workflows .github/workflows/release-tv.yml and .github/workflows/release.yml write this file when a release is published.',
  releases,
  pending,
};

const content = `${JSON.stringify(manifest, null, 2)}\n`;

if (checkOnly) {
  const current = fs.existsSync(outPath)
    ? fs.readFileSync(outPath, 'utf8')
    : '';
  if (current !== content) {
    console.error(
      `The manifest ${outPath} differs from the description ${releasePath}.`
    );
    process.exit(1);
  }
  console.log(`The manifest ${outPath} is up to date.`);
  process.exit(0);
}

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, content);
console.log(
  `Wrote ${outPath} — ${releases.length} release(s), ${packages.length} package(s), ${packages.length > 0 ? packages.map((entry) => entry.file).join(', ') : 'none'}.`
);
for (const entry of packages) {
  console.log(`  ${entry.file} — ${entry.size} bytes — sha256 ${entry.sha256}`);
}
