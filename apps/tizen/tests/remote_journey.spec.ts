// @vitest-environment jsdom
/**
 * The journey of the Tizen package with the remote alone.
 *
 * WHAT: the test mounts the real ten-foot shell with the real module of the
 * base and the real catalogue of the repository and plays the game with the
 * keys of the remote — without a single pointer event. It proves that the
 * package is playable with the remote alone (PLAT-103), that the solution of
 * a round is not in the DOM before the reveal (CORE-106) and that the built
 * package is a readable archive with a correct manifest (SHELL-122,
 * SHELL-123).
 *
 * WHY THE REAL BASE
 *   A shell that is tested against a mock of the bridge proves nothing about
 *   the game. The test therefore loads the module of the base
 *   (`public/wasm/phomu_core_bg.wasm`) and the catalogue
 *   (`public/data/catalogue.json.gz`) out of the repository.
 *
 * WHY THE NEGATIVE TESTS
 *   - the pointer test: the remote has to be *sufficient*. The test counts
 *     the pointer events of the whole journey — the count has to be zero.
 *   - the spoiler test: before the reveal, the title, the artist, the year
 *     and the cover of the song must not be in the DOM
 *     (`CORE-106`, `docs/qa/QA-02-SPOILER-FREENESS.md`).
 *
 * EXAMPLE: `npx vitest run --config apps/tizen/vitest.config.ts`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  KEY_BACK,
  KEY_DOWN,
  KEY_OK,
  KEY_UP,
  mountTenFoot,
  type TenFootApp,
} from '../../tenfoot/src/index';
import { buildPackage, WGT_PATH } from '../scripts/build-wgt.mjs';
import { readZip } from '../../package-tools/zip.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..', '..');

const WASM_BYTES = fs.readFileSync(
  path.join(REPO_ROOT, 'public', 'wasm', 'phomu_core_bg.wasm')
);
const CATALOGUE_BYTES = fs.readFileSync(
  path.join(REPO_ROOT, 'public', 'data', 'catalogue.json.gz')
);
const STRINGS = flatten(
  JSON.parse(
    fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'i18n', 'locales', 'en.json'),
      'utf8'
    )
  )
);

/**
 * The pointer events of a browser. A television has no pointer — the count
 * of these events has to be zero during the journey.
 */
const POINTER_EVENTS = [
  'pointerdown',
  'pointerup',
  'mousedown',
  'mouseup',
  'click',
  'dblclick',
  'touchstart',
  'touchend',
  'contextmenu',
];

/**
 * Flattens the locale file into the dotted keys the shell looks up.
 *
 * WHY THE FLATTENING IS HERE: the shell receives the flat translation from
 * the package (`src/i18n/locales/` -> `strings.<language>.json`). The test
 * builds the same translation out of the locale file, so that the test does
 * not need the build of the shell.
 *
 * @param value The nested translation.
 * @param prefix The prefix of the keys.
 * @returns The flattened translation.
 */
function flatten(value: unknown, prefix = ''): Record<string, string> {
  const flat: Record<string, string> = {};
  for (const [key, entry] of Object.entries(value as Record<string, unknown>)) {
    const keyPath = prefix === '' ? key : `${prefix}.${key}`;
    if (entry !== null && typeof entry === 'object') {
      Object.assign(flat, flatten(entry, keyPath));
    } else {
      flat[keyPath] = String(entry);
    }
  }
  return flat;
}

/**
 * Mounts the shell with the real artefacts of the repository.
 *
 * @returns The shell and the element it renders into.
 */
function mountShell(): { app: TenFootApp; container: HTMLElement } {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const app = mountTenFoot({
    container,
    catalogueBytes: new Uint8Array(CATALOGUE_BYTES),
    language: 'en',
    strings: STRINGS,
    wasmUrl: './phomu_core_bg.wasm',
  });
  return { app, container };
}

/**
 * Plays the game with the remote until the base ends it.
 *
 * @param app The shell.
 */
function playWithTheRemote(app: TenFootApp): void {
  for (let step = 0; step < 200; step += 1) {
    const phase = app.state().phase;
    if (phase === 'scores' || phase === 'finished' || phase === 'error') {
      return;
    }
    app.press(KEY_OK);
  }
  throw new Error('the journey did not reach the end of the game');
}

describe('the Tizen package with the remote', () => {
  beforeEach(() => {
    // WHY THE STUB: the shell loads the module of the base from the URL that
    // the package hands over. In the test the URL points into the package,
    // and the bytes come from the repository — the same bytes the package
    // carries.
    globalThis.fetch = (async () => ({
      ok: true,
      arrayBuffer: async () =>
        WASM_BYTES.buffer.slice(
          WASM_BYTES.byteOffset,
          WASM_BYTES.byteOffset + WASM_BYTES.byteLength
        ),
    })) as unknown as typeof fetch;
  });

  it('completes the core journey with the remote alone', async () => {
    const { app, container } = mountShell();

    // WHY THE COUNTER: the journey has to work with the remote alone. Every
    // pointer event of the page is counted, and the count has to be zero.
    let pointerEvents = 0;
    const countPointer = (): void => {
      pointerEvents += 1;
    };
    for (const name of POINTER_EVENTS) {
      document.addEventListener(name, countPointer, true);
      container.addEventListener(name, countPointer, true);
    }

    await app.start();

    expect(app.state().phase).toBe('lobby');
    expect(app.focusPath()).toEqual(['start']);

    app.press(KEY_OK);
    expect(app.state().phase).toBe('question');

    // WHY THE FOCUS IS LINEAR: the focus order of the shell is a list, and
    // the arrow keys move inside it (`PLAT-103`).
    const focusPath = app.focusPath();
    expect(focusPath.length).toBeGreaterThan(1);
    expect(focusPath[0]).toBe('choice-0');

    const first = container.querySelector('[data-tenfoot-id="choice-0"]');
    app.press(KEY_DOWN);
    const second = container.querySelector('[data-tenfoot-id="choice-1"]');
    expect(second?.getAttribute('data-focused')).toBe('true');
    expect(first?.getAttribute('data-focused')).toBe('false');

    app.press(KEY_UP);
    expect(
      container
        .querySelector('[data-tenfoot-id="choice-0"]')
        ?.getAttribute('data-focused')
    ).toBe('true');

    // WHY THE BACK KEY: it closes the round without an answer, with the
    // command of the base.
    app.press(KEY_BACK);
    expect(app.state().phase).toBe('reveal');

    playWithTheRemote(app);
    expect(app.state().phase).toBe('scores');

    app.press(KEY_OK);
    expect(app.state().phase).toBe('finished');

    // WHY THE ASSERTION: no pointer event was needed for any step of the
    // journey — the remote was sufficient (`PLAT-103`).
    expect(pointerEvents).toBe(0);
  });

  it('does not start the game with a pointer', async () => {
    const { app, container } = mountShell();

    await app.start();

    // WHY THE ATTACK: a television has no pointer. A package that would
    // answer a click would be playable on a desktop and not on a television.
    // The shell therefore carries no pointer handler (`PLAT-103`).
    const button = container.querySelector('[data-tenfoot-id="start"]');
    expect(button).not.toBeNull();
    for (const name of ['pointerdown', 'mousedown', 'mouseup', 'click']) {
      button?.dispatchEvent(new MouseEvent(name, { bubbles: true }));
    }

    // WHY THE ASSERTION: the game did not move — the pointer is powerless.
    expect(app.state().phase).toBe('lobby');
    expect(app.focusPath()).toEqual(['start']);
  });

  it('keeps the solution out of the DOM before the reveal', async () => {
    const { app, container } = mountShell();

    await app.start();
    app.press(KEY_OK);
    expect(app.state().phase).toBe('question');

    const question = container.innerHTML;
    const questionText = container.textContent ?? '';
    const questionPhase = app.state();
    if (questionPhase.phase !== 'question') {
      throw new Error('the round is not a question');
    }

    app.press(KEY_OK);
    expect(app.state().phase).toBe('reveal');

    const phase = app.state();
    if (phase.phase !== 'reveal') {
      throw new Error('the round was not revealed');
    }

    // WHY THE YEAR IS READ FROM THE DOM: the phase of the shell carries the
    // title, the artist and the points — the year is on the screen of the
    // reveal and nowhere else.
    const year = container.querySelector('.tenfoot__meta')?.textContent ?? '';

    expect(question).not.toContain(phase.title);
    expect(questionText).not.toContain(phase.title);
    expect(question).not.toContain(phase.artist);
    expect(questionText).not.toContain(phase.artist);
    expect(question).not.toContain('youtube.com');
    expect(question).not.toContain('spotify.com');

    // WHY THE ELEMENTS ARE COUNTED: the shell renders the solution of a round
    // only in the reveal. Before the reveal there is no element of the title,
    // of the artist and of the year — the question is compared with the
    // markup that the question drew, not with the page after the reveal.
    expect(question).not.toContain('tenfoot__title');
    expect(question).not.toContain('tenfoot__artist');
    expect(question).not.toContain('tenfoot__meta');

    // WHY THE POSITIVE CONTROL: the elements exist after the reveal — the
    // negative assertion above would be meaningless without it.
    expect(container.querySelector('.tenfoot__title')).not.toBeNull();
    expect(container.querySelector('.tenfoot__artist')).not.toBeNull();
    expect(container.querySelector('.tenfoot__meta')).not.toBeNull();

    // WHY THE YEAR IS CHECKED WITH AN EXCEPTION: the shell shows the ends of
    // the scale of the years of the catalogue. A year that is one of them
    // carries no information — it is on the board — and the base has put it
    // there. Every other year must be absent from the DOM before the reveal.
    const shown = [
      ...questionPhase.choices,
      String(questionPhase.yearScale[0]),
      String(questionPhase.yearScale[questionPhase.yearScale.length - 1]),
    ].join(' ');
    if (year !== '' && !shown.includes(year)) {
      expect(questionText).not.toContain(year);
    }
  });

  it('builds a package that a television can install', () => {
    const { bytes } = buildPackage();
    const entries = readZip(bytes);

    // WHY THE ENTRIES: the platform reads the manifest and the entry page of
    // the package (SHELL-122).
    expect([...entries.keys()]).toContain('tizen-manifest.xml');
    expect([...entries.keys()]).toContain('index.html');

    // WHY THE ARTEFACTS: the television plays without a network — the module
    // of the base and the catalogue travel with the package (SHELL-116).
    expect([...entries.keys()]).toContain('phomu_core_bg.wasm');
    expect([...entries.keys()]).toContain('catalogue.json.gz');

    const manifest = entries.get('tizen-manifest.xml')?.toString('utf8') ?? '';
    expect(manifest).toContain('package="de.phomu.tizen"');
    expect(manifest).toContain('type="web"');
    expect(manifest).toContain('required_version="5.0"');
    expect(manifest).toContain('<name>Phomu</name>');
    expect(manifest).toContain('<content src="index.html" />');

    const entryPage = entries.get('index.html')?.toString('utf8') ?? '';
    expect(entryPage).toContain('boot.js');
    expect(entryPage).toContain('shell-loader.js');
  });

  it('wires the entry page to the artefacts of the package', () => {
    const entries = readZip(buildPackage().bytes);
    const boot = entries.get('boot.js')?.toString('utf8') ?? '';
    const loader = entries.get('shell-loader.js')?.toString('utf8') ?? '';
    const entryPage = entries.get('index.html')?.toString('utf8') ?? '';

    // WHY THE ARTEFACTS: the boot script names the files it loads — every
    // one of them has to be in the package, otherwise the television shows
    // nothing (SHELL-116).
    expect(boot).toContain('catalogue.json.gz');
    expect(boot).toContain('phomu_core_bg.wasm');
    expect(boot).toContain('strings.');
    expect(entries.has('strings.de.json')).toBe(true);
    expect(entries.has('strings.en.json')).toBe(true);

    // WHY THE ORDER: the loader has to be in place before the boot script
    // waits for it.
    expect(entryPage).toContain('<script src="shell-loader.js"></script>');
    expect(entryPage).toContain('<script src="boot.js"></script>');
    expect(entryPage.indexOf('shell-loader.js')).toBeLessThan(
      entryPage.indexOf('boot.js')
    );

    // WHY THE SYNTAX: a script that the engine of the television cannot
    // parse would start nothing. The check compiles the script without
    // running it.
    expect(() => new Function(boot)).not.toThrow();
    expect(() => new Function(loader)).not.toThrow();
  });

  it('writes the same package on every build', () => {
    const first = buildPackage().bytes;
    const second = buildPackage().bytes;

    // WHY THE ASSERTION: the checksum of the download entry has to be
    // reproducible (PERF-106, REL-119). The archive is therefore written with
    // sorted entries and a fixed timestamp.
    expect(second.equals(first)).toBe(true);

    // WHY THE FILE: the package that the build wrote on the disk is the
    // package that the build produces.
    if (fs.existsSync(WGT_PATH)) {
      expect(fs.readFileSync(WGT_PATH).equals(first)).toBe(true);
    }
  });
});
