#!/usr/bin/env node
/**
 * Quality gate: the download area carries every published package
 * -------------------------------------------------------------------------
 * WHAT this gate checks:
 *   The television packages are offered for download next to the store
 *   channel (`SHELL-124`, `REL-120`). A download entry that carries no
 *   checksum, no version label or no source is worse than no entry at all:
 *   the user cannot tell a complete file from a truncated one, and the
 *   AGPL-3.0-or-later obligation of `CORE-002a` is not met.
 *
 *   The gate therefore checks the manifest of the download area:
 *
 *   1. The manifest exists and parses.
 *   2. Every package of the three television tracks is either published
 *      (with its file) or named as pending — a package that is neither is a
 *      silent gap.
 *   3. Every entry carries the file, the format, the version label, the
 *      size, the SHA-256 checksum, the download URL, the source URL, the
 *      signature and the installation instruction.
 *   4. The format matches the platform: an APK for webOS or for Tizen is
 *      refused, because neither platform accepts one.
 *   5. The download URL points at the release of the tag of the manifest and
 *      the source URL names the same tag.
 *   6. The installation instruction exists and the anchor of the entry
 *      exists in that file.
 *
 * WHY the empty state is not a violation: nothing is published yet, and a
 * manifest that says so is the truth. A manifest that claims a release
 * without a single package is not.
 *
 * Usage: npm run check:download-area
 *
 * Options:
 *   --root=<path>  check a different tree (default: the repository)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const rootArg = process.argv.slice(2).find((a) => a.startsWith('--root='));
const ROOT = rootArg
  ? path.resolve(rootArg.slice('--root='.length))
  : path.resolve(SCRIPT_DIR, '..');

/** The manifest of the download area. */
const MANIFEST = 'public/downloads/releases.json';

/** The installation instruction of the television packages. */
const INSTALLATION_GUIDE = 'docs/guides/INSTALL-SMART-TV.md';

/**
 * The three television tracks and the formats their platform accepts.
 *
 * WHY the mapping is written down here and not read from the manifest: the
 * rule is the content of the decision ADR-0011, and a gate that takes the
 * rule from the file it checks would check nothing.
 */
const PLATFORMS = {
  'tv-android': ['apk', 'aab'],
  'tv-webos': ['ipk'],
  'tv-tizen': ['tpk', 'wgt'],
};

/** The fields every published package has to carry. */
const REQUIRED_FIELDS = [
  'platform',
  'label',
  'file',
  'format',
  'versionLabel',
  'size',
  'sha256',
  'downloadUrl',
  'sourceUrl',
  'signature',
  'installation',
];

const findings = [];

/**
 * Records one finding.
 *
 * @param {string} where - Where the finding is.
 * @param {string} what - What is wrong.
 * @param {string} detail - The detail that makes it readable.
 */
function fail(where, what, detail) {
  findings.push({ where, what, detail });
}

/**
 * The headings of a Markdown file, as the anchors of the link checker
 * computes them.
 *
 * WHY the anchor is checked here and not only the file: an instruction that
 * names a section that does not exist sends the user to a page without the
 * answer.
 *
 * @param {string} content - The content of the file.
 * @returns {Set<string>} The anchors of the file.
 */
function anchorsOf(content) {
  const anchors = new Set();
  const lines = content.split(/\r?\n/);
  let fence = null;
  for (const line of lines) {
    const fenceMatch = line.match(/^\s{0,3}(`{3,}|~{3,})/);
    if (fenceMatch) {
      if (fence === null) fence = fenceMatch[1][0];
      else if (fenceMatch[1][0] === fence) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (!heading) continue;
    const slug = heading[2]
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/<[^>]*>/g, '')
      .replace(/\{#[^}]*\}/g, '')
      .replace(/[*`~]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[ -⁯⸀-⹿\\'!"#$%&()*+,./:;<=>?@[\]^`{|}~]/g, '')
      .replace(/\s/g, '-');
    if (slug) anchors.add(slug);
  }
  return anchors;
}

/**
 * Whether a download URL points at a file.
 *
 * WHY the comparison knows about percent-encoding:
 *   The name of an Android package carries the version code of the build
 *   (`name-version+code.tv.apk`), and a `+` is a legal character in a path
 *   but is written as `%2B` by every tool that builds a URL from a file
 *   name. Both spellings address the same file on the release server, and
 *   both answer with HTTP 200. The gate therefore accepts the raw name and
 *   the decoded name — and refuses everything else.
 *
 * @param {string} url - The download URL.
 * @param {string} file - The name of the file.
 * @returns {boolean} Whether the URL ends with the name of the file.
 */
function endsWithFileName(url, file) {
  if (url.endsWith(`/${file}`)) return true;
  let decoded;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    return false;
  }
  return decoded.endsWith(`/${file}`);
}

function checkManifest() {
  const manifestPath = path.join(ROOT, MANIFEST);
  if (!fs.existsSync(manifestPath)) {
    fail(
      MANIFEST,
      'missing',
      'The manifest of the download area does not exist.'
    );
    return;
  }

  let manifest;
  try {
    manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch (error) {
    fail(
      MANIFEST,
      'unreadable',
      `The manifest is not valid JSON: ${error.message}`
    );
    return;
  }

  const packages = Array.isArray(manifest.packages) ? manifest.packages : null;
  const pending = Array.isArray(manifest.pending) ? manifest.pending : null;
  if (packages === null || pending === null) {
    fail(
      MANIFEST,
      'incomplete',
      'The manifest needs the fields "packages" and "pending".'
    );
    return;
  }

  // The empty state: nothing is published yet, and the manifest says so.
  if (packages.length === 0) {
    if (manifest.version !== null || manifest.tag !== null) {
      fail(
        MANIFEST,
        'empty release',
        'The manifest names a release but carries no package; either publish the packages or clear the fields "version" and "tag".'
      );
    }
    for (const platform of Object.keys(PLATFORMS)) {
      if (!pending.includes(platform)) {
        fail(
          MANIFEST,
          'platform missing',
          `The platform "${platform}" is neither published nor named in "pending".`
        );
      }
    }
    return;
  }

  // A published release needs its name and its tag.
  if (!manifest.version || !manifest.tag) {
    fail(
      MANIFEST,
      'incomplete',
      'A published release needs the fields "version" and "tag".'
    );
  }
  if (!manifest.publishedAt) {
    fail(
      MANIFEST,
      'incomplete',
      'A published release needs the field "publishedAt".'
    );
  }

  const published = new Set();
  for (const entry of packages) {
    const where = `package ${entry?.file ?? '(without a file name)'}`;
    for (const field of REQUIRED_FIELDS) {
      const value = entry?.[field];
      if (value === undefined || value === null || value === '') {
        fail(
          where,
          'field missing',
          `The field "${field}" is missing or empty.`
        );
      }
    }
    if (!entry || typeof entry !== 'object') continue;

    const platform = entry.platform;
    const formats = PLATFORMS[platform];
    if (!formats) {
      fail(
        where,
        'unknown platform',
        `The platform "${platform}" is not a television track.`
      );
    } else if (!formats.includes(entry.format)) {
      fail(
        where,
        'wrong format',
        `The platform "${platform}" accepts ${formats.join(', ')} — not "${entry.format}".`
      );
    }
    published.add(platform);

    if (
      typeof entry.sha256 !== 'string' ||
      !/^[0-9a-f]{64}$/.test(entry.sha256)
    ) {
      fail(
        where,
        'wrong checksum',
        'The checksum is not a SHA-256 value in lower case.'
      );
    }
    if (!Number.isInteger(entry.size) || entry.size <= 0) {
      fail(where, 'wrong size', 'The size is not a positive integer of bytes.');
    }

    if (manifest.tag) {
      const expectedRelease = `/releases/download/${manifest.tag}/`;
      if (
        typeof entry.downloadUrl === 'string' &&
        !entry.downloadUrl.includes(expectedRelease)
      ) {
        fail(
          where,
          'wrong download URL',
          `The download URL does not point at the release "${manifest.tag}".`
        );
      }
      if (
        typeof entry.downloadUrl === 'string' &&
        !endsWithFileName(entry.downloadUrl, entry.file)
      ) {
        fail(
          where,
          'wrong download URL',
          'The download URL does not end with the file name.'
        );
      }
      if (
        typeof entry.sourceUrl === 'string' &&
        !entry.sourceUrl.includes(manifest.tag)
      ) {
        fail(
          where,
          'wrong source URL',
          `The source URL does not name the tag "${manifest.tag}".`
        );
      }
    }

    // The installation instruction has to exist, and the anchor of the entry
    // has to exist in it.
    if (
      typeof entry.installation === 'string' &&
      entry.installation.length > 0
    ) {
      const [file, anchor] = entry.installation.split('#');
      const guidePath = path.join(ROOT, file);
      if (!fs.existsSync(guidePath)) {
        fail(
          where,
          'missing instruction',
          `The instruction file "${file}" does not exist.`
        );
      } else if (anchor) {
        const anchors = anchorsOf(fs.readFileSync(guidePath, 'utf8'));
        if (!anchors.has(anchor.toLowerCase())) {
          fail(
            where,
            'missing instruction section',
            `The section "#${anchor}" does not exist in "${file}".`
          );
        }
      }
    }
  }

  for (const platform of Object.keys(PLATFORMS)) {
    if (!published.has(platform) && !pending.includes(platform)) {
      fail(
        MANIFEST,
        'platform missing',
        `The platform "${platform}" is neither published nor named in "pending".`
      );
    }
  }
  for (const platform of pending) {
    if (!PLATFORMS[platform]) {
      fail(
        MANIFEST,
        'unknown platform',
        `"${platform}" in "pending" is not a television track.`
      );
    }
    if (published.has(platform)) {
      fail(
        MANIFEST,
        'contradiction',
        `The platform "${platform}" is published and named in "pending" at the same time.`
      );
    }
  }
}

function report() {
  const repository = path.basename(ROOT);
  console.log(`Phomu quality gate: download area (${repository})`);
  if (findings.length === 0) {
    console.log('✅ The download area carries every published package.');
    process.exit(0);
  }
  console.error(`❌ ${findings.length} finding(s) in the download area:`);
  for (const finding of findings) {
    console.error(`   ${finding.where} — ${finding.what}: ${finding.detail}`);
  }
  process.exit(1);
}

checkManifest();
report();
