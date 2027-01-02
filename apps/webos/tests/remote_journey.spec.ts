// @vitest-environment jsdom
/**
 * The journey of the webOS package with the remote.
 *
 * WHAT: the test mounts the real ten-foot shell with the real module of the
 * base and the real catalogue of the repository and plays the game with the
 * keys of the remote — without a single pointer event.
 *
 * WHY THE REAL BASE: a shell that is tested against a mock of the bridge
 * proves nothing about the game. The test therefore loads the module of the
 * base (`public/wasm/phomu_core_bg.wasm`) and the catalogue
 * (`public/data/catalogue.json.gz`) out of the repository.
 *
 * WHY THE NEGATIVE TESTS
 *   - the pointer test: the remote has to be *sufficient*. The shell carries
 *     no pointer handler, so a journey that uses only pointer events does not
 *     move (`PLAT-103`).
 *   - the spoiler test: before the reveal, the title, the artist, the year
 *     and the cover of the song must not be in the DOM
 *     (`CORE-106`, `docs/qa/QA-02-SPOILER-FREENESS.md`).
 *
 * EXAMPLE: `npx vitest run --config apps/webos/vitest.config.ts`.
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
 * Flattens the locale file into the dotted keys the shell looks up.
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

describe('the webOS package with the remote', () => {
  beforeEach(() => {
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

    await app.start();

    expect(app.state().phase).toBe('lobby');
    expect(app.focusPath()).toEqual(['start']);

    app.press(KEY_OK);
    expect(app.state().phase).toBe('question');

    // WHY the focus is linear: the focus order of the shell is a list, and
    // the arrow keys move inside it (`PLAT-103`).
    const path = app.focusPath();
    expect(path.length).toBeGreaterThan(1);
    expect(path[0]).toBe('choice-0');

    const before = container.querySelector('[data-tenfoot-id="choice-0"]');
    app.press(KEY_DOWN);
    const after = container.querySelector('[data-tenfoot-id="choice-1"]');
    expect(after?.getAttribute('data-focused')).toBe('true');
    expect(before?.getAttribute('data-focused')).toBe('false');

    // WHY the back key: it closes the round without an answer, with the
    // command of the base.
    app.press(KEY_BACK);
    expect(app.state().phase).toBe('reveal');

    playWithTheRemote(app);

    expect(app.state().phase).toBe('scores');
    app.press(KEY_OK);
    expect(app.state().phase).toBe('finished');
  });

  it('does not complete the journey when only pointer events are used', async () => {
    const { app, container } = mountShell();

    await app.start();

    const button = container.querySelector('[data-tenfoot-id="start"]');
    expect(button).not.toBeNull();
    button?.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    button?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    button?.dispatchEvent(new MouseEvent('mouseup', { bubbles: true }));
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));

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

    // WHY THE YEAR IS CHECKED WITH AN EXCEPTION: the shell may show the
    // years that are already on the timeline and the two ends of the scale
    // of the catalogue. A year that is one of them carries no information —
    // it is on the board — and the base has put it there. Every other year
    // must be absent from the DOM before the reveal.
    const shown = [
      ...questionPhase.choices,
      String(questionPhase.yearScale[0]),
      String(questionPhase.yearScale[questionPhase.yearScale.length - 1]),
    ].join(' ');
    if (year !== '' && !shown.includes(year)) {
      expect(questionText).not.toContain(year);
    }
  });

  it('moves the focus with the up key and keeps it inside the screen', async () => {
    const { app, container } = mountShell();

    await app.start();
    app.press(KEY_OK);
    expect(app.state().phase).toBe('question');

    const last = app.focusPath().at(-1);
    expect(last).toBeDefined();

    // The focus stays inside the list: the up key at the first element does
    // not leave the screen.
    app.press(KEY_UP);
    expect(
      container
        .querySelector('[data-focused="true"]')
        ?.getAttribute('data-tenfoot-id')
    ).toBe('choice-0');
  });
});
