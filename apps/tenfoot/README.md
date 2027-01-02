# The ten-foot shell

The shared shell of Phomu for the television platforms: a framework-free
TypeScript shell that plays the game through the WebAssembly bridge and is
driven by the remote of the television.

The webOS package (`apps/webos`) and the Tizen package (`apps/tizen`) carry
the same shell. The packages decide where the artefacts live and which
language the shell speaks; the shell decides nothing about the game
(`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-114`).

## 1. The contract

```ts
import { mountTenFoot, KEY_OK } from './tenfoot/src/index';

const app = mountTenFoot({
  container: document.getElementById('tenfoot')!,
  catalogueBytes: new Uint8Array(
    await (await fetch('./catalogue.json.gz')).arrayBuffer()
  ),
  language: 'de',
  strings: await (await fetch('./strings.de.json')).json(),
  wasmUrl: './phomu_core_bg.wasm',
});

await app.start();
app.press(KEY_OK);
```

| Member        | What it does                                                                                    |
| ------------- | ----------------------------------------------------------------------------------------------- |
| `start()`     | loads the module of the base, opens the catalogue, starts the game                              |
| `press(key)`  | handles a key of the remote (`keys.ts`)                                                         |
| `focusPath()` | the ids of the focusable elements, in focus order                                               |
| `state()`     | the phase of the shell: `loading`, `lobby`, `question`, `reveal`, `scores`, `finished`, `error` |
| `destroy()`   | removes the shell from the page                                                                 |

The keys are the codes of the DOM: `KEY_UP` (38), `KEY_DOWN` (40),
`KEY_LEFT` (37), `KEY_RIGHT` (39), `KEY_OK` (13), `KEY_BACK` (8). The arrow
keys move the focus, `KEY_OK` activates and `KEY_BACK` closes the round
without an answer.

## 2. The rules of the shell

1. **The remote is enough.** The focus order is linear, the focus is visible
   as a thick ring, and every action is a key. The shell carries no pointer
   handler — a television has no pointer (`PLAT-103`).
2. **No rule of the game.** The modes, the rounds, the points and the answers
   come from the base. The shell hands over an empty configuration, so that
   the base applies its own defaults, and it answers with the kind of answer
   the bridge reads for the mode of the round (`platform/phomu-wasm/src/answer.rs`).
3. **No spoiler.** The question of the base carries no title, no artist and no
   year, and the shell renders what it receives (`CORE-106`).
4. **No text of its own.** Every visible text comes from the flattened
   translation that the build writes (`AGENTS.md` rule 11).
5. **No network and no account.** The module of the base and the catalogue
   travel with the package.

## 3. The build

```bash
node apps/tenfoot/build.mjs
```

It writes `apps/tenfoot/dist/`:

| Artefact             | What it is                                                |
| -------------------- | --------------------------------------------------------- |
| `tenfoot.js`         | the shell as an ES module (the styles travel inside it)   |
| `phomu_core_bg.wasm` | the module of the base, copied from `public/wasm/`        |
| `catalogue.json.gz`  | the catalogue of the base, copied from `public/data/`     |
| `strings.de.json`    | the German translation, flattened out of the locale file  |
| `strings.en.json`    | the English translation, flattened out of the locale file |

The bundle is transpiled to ES2017 — the browser of the oldest television of
the tracks understands it.

## 4. The tests

```bash
npx vitest run --config apps/tenfoot/vitest.config.ts   # the pure parts of the shell
npx vitest run --config apps/webos/vitest.config.ts     # the journey with the remote
```

The configuration of the repository collects the tests of `src/**` and
`tools/**`; the tests of the television packages live next to their package
and carry a configuration of their own.

## 5. What the shell does **not** do

- It does not play the song. The links of the media are part of the question
  of the base; the playback is the job of the platform shell.
- It does not answer the modes that need an answer of their own (the
  Hint-Master and the Survivor). Such a round is closed with the command of
  the base for a round that nobody answered.
- It does not keep a scoreboard of its own — the standings come from the
  snapshot of the base.
