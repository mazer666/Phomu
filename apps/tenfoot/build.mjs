#!/usr/bin/env node
/**
 * The build of the ten-foot shell.
 * -------------------------------------------------------------------------
 * WHAT IT DOES
 *   It writes the five artefacts a television package carries:
 *
 *     apps/tenfoot/dist/tenfoot.js          the shell as an ES module
 *     apps/tenfoot/dist/phomu_core_bg.wasm  the module of the base
 *     apps/tenfoot/dist/catalogue.json.gz   the catalogue of the base
 *     apps/tenfoot/dist/strings.de.json     the translation of the shell
 *     apps/tenfoot/dist/strings.en.json     the translation of the shell
 *
 * WHY
 *   The package of a television carries the shell, the module of the base,
 *   the catalogue and the translation — and nothing else. The shell is
 *   framework-free, so the bundle is one file, and the styles travel inside
 *   it (`apps/tenfoot/src/tenfoot-styles.ts`).
 *
 * WHY THE TRANSLATION IS FLATTENED HERE
 *   The locale files are nested; the shell looks the dotted keys up. The
 *   flattening happens in the build, so that the shell carries no knowledge
 *   about the shape of the locale files and no text of its own
 *   (`AGENTS.md` rule 11).
 *
 * WHY THE TARGET IS ES2017
 *   The oldest television of the tracks runs a browser of 2020. The bundle is
 *   therefore transpiled to a syntax that browser understands.
 *
 * USAGE
 *   node apps/tenfoot/build.mjs
 *
 * THE BUILD NEEDS NO NETWORK
 *   Every input is a file of the repository. The module of the base has to be
 *   built before (`npm run build:wasm`) and the catalogue before
 *   (`npm run build:catalogue`).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..');
const TENFOOT_DIR = SCRIPT_DIR;
const DIST_DIR = path.join(TENFOOT_DIR, 'dist');
const WASM_SOURCE = path.join(
  REPO_ROOT,
  'public',
  'wasm',
  'phomu_core_bg.wasm'
);
const CATALOGUE_SOURCE = path.join(
  REPO_ROOT,
  'public',
  'data',
  'catalogue.json.gz'
);
const LOCALE_DIR = path.join(REPO_ROOT, 'src', 'i18n', 'locales');
const LANGUAGES = ['de', 'en'];

/**
 * Stops the build when an input is missing.
 *
 * WHY the message names the command: the inputs are built by other commands
 * of the repository, and a missing file is a missing step — not a bug of the
 * build.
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

/**
 * Flattens a nested translation into the dotted keys the shell looks up.
 *
 * @param {object} value The nested translation.
 * @param {string} prefix The prefix of the keys.
 * @param {object} target The object the keys are written into.
 * @returns {object} The flattened translation.
 */
function flatten(value, prefix, target) {
  for (const [key, entry] of Object.entries(value)) {
    const keyPath = prefix === '' ? key : `${prefix}.${key}`;
    if (entry !== null && typeof entry === 'object') {
      flatten(entry, keyPath, target);
    } else {
      target[keyPath] = entry;
    }
  }
  return target;
}

/**
 * The size of a file, in bytes.
 *
 * @param {string} file The file.
 * @returns {number} The size of the file.
 */
function sizeOf(file) {
  return fs.statSync(file).size;
}

/**
 * The plugin that keeps the module of the base out of the bundle.
 *
 * WHY: the glue of the bridge names the module of the base as a fallback of
 * its initialisation. The bundler would read that name as an asset and
 * write the whole module into the bundle as a data URL — the package would
 * then carry the module twice. The shell hands the bytes of the module to
 * the bridge itself, so the fallback is never used; the name is therefore
 * rewritten to the file that travels next to the bundle.
 *
 * @returns {object} The plugin of the build.
 */
function externalWasmAsset() {
  return {
    name: 'tenfoot:external-wasm',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('phomu_wasm.js')) {
        return null;
      }
      return {
        code: code.replace(
          "new URL('phomu_wasm_bg.wasm', import.meta.url)",
          "'./phomu_core_bg.wasm'"
        ),
        map: null,
      };
    },
  };
}

requireFile(WASM_SOURCE, 'npm run build:wasm');
requireFile(CATALOGUE_SOURCE, 'npm run build:catalogue');

fs.mkdirSync(DIST_DIR, { recursive: true });

await build({
  configFile: false,
  envFile: false,
  root: TENFOOT_DIR,
  logLevel: 'warn',
  plugins: [externalWasmAsset()],
  define: {
    // WHY: the web shell reads the base path from the environment of the
    // build. The ten-foot shell is given the URL of the module and never
    // asks the environment.
    'process.env.NEXT_PUBLIC_BASE_PATH': 'undefined',
  },
  build: {
    outDir: DIST_DIR,
    emptyOutDir: true,
    target: 'es2017',
    minify: 'oxc',
    sourcemap: false,
    lib: {
      entry: 'src/index.ts',
      formats: ['es'],
      fileName: () => 'tenfoot.js',
    },
  },
});

// The classic variant of the shell.
//
// WHY the second bundle: the browser engines of the televisions are older
// than the module syntax — the web engine of Tizen 5.0 does not know an
// `import` statement. A package that ships only the module bundle would
// fail on exactly the oldest televisions the track claims to support
// (ADR-0011, § 4). The classic bundle is a plain script that puts the
// shell into the global `PhomuTenFoot`; the packages load it with a
// `<script>` tag, which every engine understands.
await build({
  configFile: false,
  envFile: false,
  root: TENFOOT_DIR,
  logLevel: 'warn',
  plugins: [externalWasmAsset()],
  define: {
    'process.env.NEXT_PUBLIC_BASE_PATH': 'undefined',
  },
  build: {
    outDir: DIST_DIR,
    emptyOutDir: false,
    target: 'es2017',
    minify: 'oxc',
    sourcemap: false,
    lib: {
      entry: 'src/index.ts',
      formats: ['iife'],
      name: 'PhomuTenFoot',
      fileName: () => 'tenfoot.classic.js',
    },
  },
});

fs.copyFileSync(WASM_SOURCE, path.join(DIST_DIR, 'phomu_core_bg.wasm'));
fs.copyFileSync(CATALOGUE_SOURCE, path.join(DIST_DIR, 'catalogue.json.gz'));

for (const language of LANGUAGES) {
  const source = path.join(LOCALE_DIR, `${language}.json`);
  requireFile(source, 'npm run check:i18n');
  const nested = JSON.parse(fs.readFileSync(source, 'utf8'));
  const flat = flatten(nested, '', {});
  const sorted = Object.fromEntries(
    Object.entries(flat).sort(([left], [right]) => (left < right ? -1 : 1))
  );
  const target = path.join(DIST_DIR, `strings.${language}.json`);
  fs.writeFileSync(target, `${JSON.stringify(sorted, null, 2)}\n`);
}

const artefacts = [
  'tenfoot.js',
  'tenfoot.classic.js',
  'phomu_core_bg.wasm',
  'catalogue.json.gz',
  ...LANGUAGES.map((language) => `strings.${language}.json`),
];

console.log('the ten-foot shell is built:');
let total = 0;
for (const artefact of artefacts) {
  const file = path.join(DIST_DIR, artefact);
  const size = sizeOf(file);
  total += size;
  console.log(`  ${artefact.padEnd(22)} ${String(size).padStart(9)} bytes`);
}
console.log(`  ${'total'.padEnd(22)} ${String(total).padStart(9)} bytes`);
