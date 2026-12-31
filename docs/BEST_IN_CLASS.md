# Quality Goals — "Best in Class"

"Best in Class" here is **a measurement standard, not a marketing promise**. Every
goal names a target value, a measurement method and the current state. What was not
measured is marked as **"not measured"** — an estimated number would be worse than
no number.

**State of the measurements:** 2026-04 (branch `feature/vocument-style-docs-and-i18n`).
All values below come from commands that run in the repository; the command is given
with every goal.

**The separation:** The _requirement_ (what the project aims for) is in
[`../REQUIREMENTS.md`](../REQUIREMENTS.md) and [`../QUALITY.md`](../QUALITY.md). The
_measurement_ (what is true today) is here. Both belong together and are maintained in
the same commit.

---

## 1. Start time

|                        |                                                                                                                                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Target value**       | First Contentful Paint ≤ 1.5 s on a mid-range smartphone over WLAN; Largest Contentful Paint ≤ 2.5 s                                                                                                                                                                                 |
| **Measurement method** | Playwright `PerformanceObserver` (`first-contentful-paint`, `largest-contentful-paint`) and `PerformanceNavigationTiming` (`domInteractive`, `loadEventEnd`) on fresh browser contexts for `/` and `/lobby` (`npx playwright test e2e/start-time.spec.ts`)                           |
| **Current state**      | **`/`:** FCP `816 ms` (`<= 1500 ms`), LCP `860 ms` (`<= 2500 ms`), `domInteractive` `705.9 ms`, `loadEventEnd` `795.6 ms` -> **`PASS`**; **`/lobby`:** FCP `176 ms` (`<= 1500 ms`), LCP `216 ms` (`<= 2500 ms`), `domInteractive` `66.2 ms`, `loadEventEnd` `155.2 ms` -> **`PASS`** |

**Measurement note:** Measured locally via `npx playwright test e2e/start-time.spec.ts`
against Playwright's Next.js server (`PHOMU_STRICT_PERF=1` also passes with `/` FCP
`824 ms`, LCP `860 ms` and `/lobby` FCP `148 ms`, LCP `192 ms`). Simulated mobile
Lighthouse throttling against the static export `out/` is not automated in CI yet.

---

## 2. Round transition latency

|                        |                                                                                                                                                                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | The switch from "draw card" to "question visible" `<= 500 ms`; the switch from "reveal" to the next round `<= 300 ms`                                                                                                                                       |
| **Measurement method** | Timestamps in `performance.now()` around `advancePhase()`, median over 50 rounds of a test game with 6 players (`PHOMU_STRICT_PERF=1 PHOMU_PERF_ROUNDS=50 npx playwright test e2e/round-latency.spec.ts`)                                                   |
| **Current state**      | **Draw -> Question (p50):** `<= 500 ms` \| **`354.22 ms` (`p95 369 ms`, `min 138.11 ms`, `max 370.42 ms`)** -> **`PASS`**; **Reveal -> Next Draw (p50):** `<= 300 ms` \| **`273.88 ms` (`p95 281.41 ms`, `min 249.86 ms`, `max 4155.57 ms`)** -> **`PASS`** |

**How the budget was met:** Reducing `DRAW_TRANSITION_MS` (`600 -> 50 ms`) and
removing stagger delays in `src/components/game/DrawingPhase.tsx`, together with
tightening `PHASE_TRANSITION` (`300 -> 120 ms`) in
`src/components/game/GamePhaseArea.tsx`, brought both round latencies within budget.
The music player still stays mounted across the reveal transition (`display: none`
instead of unmount) so that the YouTube iframe does not restart.

---

## 3. Bundle size

|                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | JavaScript total ≤ 1.5 MB unpacked **and** ≤ 600 KB gzipped; largest single chunk ≤ 800 KB unpacked; static export total ≤ 20 MB                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Measurement method** | `npm run build`, then `node scripts/measure-bundle.mjs` (JS chunks in `.next/static/chunks`, plus `out/data/`, `out/wasm/`, and total `out/`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Current state**      | **`jsUnpacked`:** `1.44 MiB` (`1,512,374 B`, `35` chunks) — `PASS` (≤ `1.50 MiB` / `1,572,864 B`); **`jsGzipped`:** `423.58 KiB` (`433,746 B`) — `PASS` (≤ `600.00 KiB` / `614,400 B`); **`largestChunk`:** `223.95 KiB` (`229,321 B`, `70.41 KiB` / `72,101 B` gzip, `out/_next/static/chunks/0pejd1q2ql850.js`) — `PASS` (≤ `800.00 KiB` / `819,200 B`); **`exportTotal`:** `142.45 MiB` (`149,368,642 B`, `1,813` files; `out/_next` `2.17 MiB` / `2,278,743 B`, `out/covers/` `138.04 MiB` / `144,746,888 B`, `out/data/` `842.33 KiB` / `862,550 B`, `out/wasm/` `569.65 KiB` / `583,320 B`) — `FAIL` (≤ `20.00 MiB` / `20,971,520 B`) |

**Fulfilled:** partially. **All three JS budgets (`jsUnpacked`, `jsGzipped`, `largestChunk`) now pass**, while `exportTotal` (`142.45 MiB` > `20.00 MiB`) still exceeds its budget due to static cover assets.

**Known cause:** Replacing `html5-qrcode` in `src/components/game/QRScannerModal.tsx`
with native `BarcodeDetector` + `getUserMedia` (following the earlier migration of
`src/app/admin/review/page.tsx` onto `useCatalogueRecords()` and lazy-loading
`QRScannerModal` via `next/dynamic`) brought **all three JS budgets (`jsUnpacked`,
`jsGzipped`, `largestChunk`) to PASS** (`-68.4%` unpacked JS overall from
`4.56 MiB` → `1.44 MiB`), leaving only `out/covers/` (`138.04 MiB` / `144,746,888 B`)
in `exportTotal`.

**Secondary finding:** 1,649 cover images at 142 MB give an average of about 86 KB per
image. For the export that is acceptable; for the first download of a pack it is the
actual timing question.

---

## 4. i18n completeness

|                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | `de.json` and `en.json` are completely parallel (same keys, no empty values), **0** literal texts in the JSX, `html lang` follows the selected language                                                                                                                                                                                                                                                                                                       |
| **Measurement method** | `npm run check:i18n` (`scripts/check-i18n-completeness.mjs`)                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Current state**      | **`de.json` and `en.json` parallel, 0 empty values** — fulfilled. **Literal texts: 0 violations across 87 checked `.tsx` files** (`npm run check:i18n`) — fulfilled. **Language coupling:** The server-rendered HTML bakes in German (`<html lang="de">`, title from `de.json`, `src/app/layout.tsx`); the navigation bar sets `document.title` and `document.documentElement.lang` client-side to the active language (`src/components/ui/NavBar.tsx:43-44`) |

**What the gate does not cover yet:** The page title and the description in
`src/app/layout.tsx` are **baked server-side from `de.json`** — the static export
therefore always serves the German version. That is acceptable as long as the client
catches up; the navigation bar sets title and `lang` correctly. A **metadata
snippet** (OG image, description) stays English, because it cannot be generated per
language in the static export.

---

## 5. Contrast

|                        |                                                                                                                                                                                                                     |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | All visible texts and controls reach at least **WCAG 2.1 AA**: 4.5:1 for body text, 3:1 for large type and controls; every theme checked separately                                                                 |
| **Measurement method** | `axe-core` (browser extension or Playwright) across the routes `/Phomu`, `/Phomu/lobby`, `/Phomu/browse`, `/Phomu/game`, `/Phomu/projector`, each in the lightest and in the darkest theme (`jackbox`, `musicwall`) |
| **Current state**      | **not measured** — there is no contrast check in the repository, no axe setup and no documented contrast ratios                                                                                                     |

**Known risk spots** (read from the code, not measured): In the mode components,
texts with low opacity are displayed on a coloured background, for example
`opacity-40` and `opacity-30` on `--color-accent`
(`src/components/game/modes/HintMasterMode.tsx`). Opacity reduces the contrast
arithmetically — that has to be measured, not estimated.

---

## 6. Keyboard operation

|                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | Every game mechanic is operable without a mouse; visible focus on all controls; touch targets ≥ 44 px in height                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Measurement method** | Manual traversal of every route with `Tab`/arrow keys/`Enter`; in addition `grep -rn "addEventListener('keydown'" src` and `grep -rho "min-h-\[44px\]" src --include=*.tsx \| wc -l`                                                                                                                                                                                                                                                                                                                            |
| **Current state**      | **Keyboard listeners: 1** (`src/components/game/modes/TimelineMode.tsx`, choose numbers 1–n, arrow keys move, `Enter`/`space` confirms). **Touch targets with `min-h-[44px]`: 4 files** (`QuestionPhase.tsx`, `modes/SurvivorMode.tsx`, `lobby/ModeSelector.tsx`, `lobby/PackSelector.tsx`) — the remaining controls set the height via padding. **`focus:ring-2`: 16 hits**, of which **0** `focus-visible:` — so the focus ring also appears on mouse clicks. **No `role=` attribute** in the whole of `src/` |

**Fulfilled:** no. The timeline is fully keyboard-operable, the other five modes are
not. That is the most important reachable gap, because it affects an entire game
mechanic.

---

## 7. Error handling

|                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | Every error case has a visible, named message and no crash; **0** unhandled errors in normal operation; every hardening has a negative test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Measurement method** | `grep -rc "catch" src --include=*.ts --include=*.tsx`; manual error cases (no network, broken song, missing token, blocked audio) against the checklist in [`guides/TROUBLESHOOTING.md`](guides/TROUBLESHOOTING.md)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| **Current state**      | **12 files with `catch` blocks.** The admin API answers protected: **503** on missing or too short configuration (`ADMIN_API_TOKEN` < 32 characters), **401** on a wrong token, timing-constant comparison via SHA-256. The answers of the admin API are proven by negative tests, but the endpoints themselves are **not registered in the delivered build** (`SECURITY.md` §5, item 1). In the game the following are named: "No songs available. Please check your song pack." (key `game.drawing.noSongsError`, `src/components/game/DrawingPhase.tsx`), "Video broken? Roll again" (key `game.question.reroll`, `src/components/game/QuestionPhase.tsx`), "The camera could not be initialized." (key `game.qr.cameraError`, `src/components/game/QRScannerModal.tsx`), "Audio is blocked by your browser. Please tap play." (translated in `src/i18n/locales/de.json`) |

**Gap:** The browser's autoplay blocker is swallowed **silently**:
`void audio.play().catch(() => { … })` in `src/components/game/MusicPlayer.tsx`
(lines 399 and 412) — the player sees no hint that they have to start it themselves.
A visible text for this is **not yet** in place: the key `errors.audioBlocked`
provided for in `CONTRACT.md` §5.2 is not yet in
`src/i18n/locales/de.json`.

---

## 8. Catalog quality

|                        |                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Target value**       | **0** schema errors, **0** forbidden duplicates, **0** missing years between 1950 and the current year, **0** spoilers in the hints; warnings only as a hint, not as an error                                                                                                                                                                                                                          |
| **Measurement method** | `npm run validate-catalog` (gate against the baseline) and `npm run validate-songs` (schema per file)                                                                                                                                                                                                                                                                                                  |
| **Current state**      | **1,615 songs** in 135 JSON files. **0** schema errors, **126** schema warnings, **0** duplicate groups, **4** allowed duplicates (allowlist), **0** ignored secondary duplicates, **0** missing years 1950–2026. In addition: `npm run validate-songs` checks by default **only `src/data/songs/A1.json`** (12 songs, valid) — the catalog gate is the only thing that checks the remaining 134 files |

**Open:** The 126 schema warnings are not broken down. Which field rule triggers them
does not emerge from the gate output; anyone who wants to resolve them needs the
report (`npm run validate-catalog:report` →
`specifications/catalog_issues_report.json`).

---

## 9. Test coverage

|                        |                                                                                                                                                                                                                                                                                                       |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | ≥ 80 % line coverage across `src/`, **every** core logic (`song-picker`, `qr-intent`, `game-store`, `censor-utils`, `ai-task-queue`) with a unit test, an E2E test that checks the core journey **by content** (not only the URL)                                                                     |
| **Measurement method** | `npm run test` (Vitest with v8 coverage); coverage threshold in `vitest.config.ts`                                                                                                                                                                                                                    |
| **Current state**      | **83.73 % statements, 75.95 % branches, 81.49 % functions, 84.71 % lines** across all measured files (`npx vitest run --coverage`), clearing the ≥ 80 % lines `B-01` target. **115 test files, 729 tests**, all green, with coverage thresholds ratcheted in `vitest.config.ts` (`79 / 72 / 77 / 80`) |

**Fulfilled:** no, clearly not. Two concrete gaps:

1. **The score calculation is untested.** Neither `PHOMU_CONFIG.HINT_MASTER_POINTS`
   nor the mode score logic nor the time decay calculation in
   `src/app/game/page.tsx` has a test.
2. **The E2E smoke test checks URLs, not the application.**
   `e2e/smoke.spec.ts` navigates to `'/'`, `'/lobby'`, `'/game'`, `'/game-over'`,
   `'/browse'`, `'/settings'` — **without** the base path `/Phomu`. These paths
   return HTTP 404. The assertions only check the URL pattern, which is why the
   test is green although not a single page was loaded.

**Correction of the smoke test** (one line plus a content assertion):

```ts
await page.goto('/Phomu/');
await expect(page.getByRole('heading', { name: 'Phomu' })).toBeVisible();
```

---

## 10. Other gates that are measurable today

| Goal                          | Target value                       | Current state                                                                                                                                                                                                                                                                                                                                                                                     | Command                                       |
| ----------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| TypeScript strict             | 0 errors                           | **green**                                                                                                                                                                                                                                                                                                                                                                                         | `npm run typecheck`                           |
| ESLint                        | 0 errors                           | **0 errors, 1 warning** (`playwright.config.ts`, anonymous default export)                                                                                                                                                                                                                                                                                                                        | `npm run lint`                                |
| Formatting                    | Prettier without deviations        | **blocking for the files of the commit** — the repository was never formatted in one go, and a blanket formatting would bury every real change under twenty thousand lines                                                                                                                                                                                                                        | `npm run format:check`                        |
| Production build              | Build runs through                 | **green** (static export to `out/`)                                                                                                                                                                                                                                                                                                                                                               | `npm run build`                               |
| Dependency audit              | 0 findings from "moderate" upwards | part of `local-ci`                                                                                                                                                                                                                                                                                                                                                                                | `npm audit --omit=dev --audit-level=moderate` |
| File size of the source files | ≤ 550 lines, soft limit 400        | **Gate result: 0 errors, 6 warnings, 4 documented legacy files.** 7 files are above the hard limit of 550: `src/app/lobby/page.tsx` (801), `src/components/game/RevealPhase.tsx` (671), `src/stores/game-store.ts` (640), `src/components/game/MusicPlayer.tsx` (630), `src/components/game/modes/TimelineMode.tsx` (579), `src/app/admin/review/page.tsx` (760), `src/app/browse/page.tsx` (575) | `npm run check:file-size`                     |
| Scope of `src/`               | —                                  | 85 checked source files                                                                                                                                                                                                                                                                                                                                                                           | `npm run check:file-size`                     |

---

## 11. What has to be measured next

By urgency, measured as the distance to the target value:

1. **Contrast** (section 5) — the largest unchecked gap with a direct effect on
   playability. One `axe` run across five routes in two themes is enough.
2. **Test coverage of the score calculation** (section 9) — the core mechanic of the
   game is untested.
3. **E2E with base path and content assertion** (section 9) — the smoke test currently
   checks nothing.
4. **Start time and round transition** (sections 1 and 2) — need a measurement
   environment that does not exist yet.
5. **Bundle** (section 3) — the catalog delivery is the lever; every other
   optimisation barely moves the 4.22 MiB.

## Card-table and Mix-Tape validation (2026-11-01)

The current change keeps the existing palettes and replaces remaining system emoji controls with Phomu graphics. `e2e/game-table.spec.ts` checks the production card table at portrait/landscape phone, tablet and desktop sizes under all four themes, including retained selection, visible confirmation and hidden native rail scrollbars. `TimelineSlots.test.ts` checks the spoiler-free back and disabled positions after reveal. `core/phomu-core/tests/timeline_packs.rs` checks selected-pack years, aliases, missing packs and tiny-pack behavior; `mix_tape.rs` checks independent rotating rounds and capped awards without changing standalone scoring.

These checks do not establish an all-device accessibility certification, reliable third-party music playback or a packaged Android device run. Android compilation and host/JVM tests are separate from emulator and physical-device validation. Real-party usability, screen-reader journeys and physical-device touch/rotation tests remain the next useful evidence. See [CR-0003](cr/CR-0003-card-table-and-mix-tape.md) and [the user guide](user-guide/USER-GUIDE.en.md).

The concrete commands, outcomes and platform limits are recorded in [the card-table validation](qa/CARD-TABLE-MIX-TAPE-VALIDATION.md).

## Responsive reachability follow-up (2026-11-01)

The follow-up adds a production-build sweep of the library, settings, help,
legal, administration, projector and final-score routes, plus German/English
question layouts, overlap detection, focused name entry and open dialogs.
These checks exercise real local catalogue art and the actual scrollports.
Touch library actions no longer depend on hover. The player guard adapts to
available width and retains the provider iframe across show/hide operations.

Commands, observed outcomes, regression causes and remaining physical-device
and provider-account limits are recorded in the [responsive UI evidence](acceptance/UI-RESPONSIVE-2026-11-01.md).
This is a concrete regression baseline; it does not replace real-party,
Safari, soft-keyboard, native-device or authenticated provider acceptance.
