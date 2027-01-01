# Quality Goals — "Best in Class"

"Best in Class" here is **a measurement standard, not a marketing promise**. Every
goal names a target value, a measurement method and the current state. What was not
measured is marked as **"not measured"** — an estimated number would be worse than
no number.

**State of the measurements:** 2026-12-31 (baseline: see [`project/project.yaml`](../project/project.yaml) → `project.baseline_commit`).
All values below come from commands that run in the repository; the command is given
with every goal.

**The separation:** The _requirement_ (what the project aims for) is in
[`../REQUIREMENTS.md`](../REQUIREMENTS.md) and [`../QUALITY.md`](../QUALITY.md). The
_measurement_ (what is true today) is here. Both belong together and are maintained in
the same commit.

---

## 1. Start time

|                        |                                                                                                                                                                                                                                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Target value**       | First Contentful Paint ≤ 1.5 s on a mid-range smartphone over WLAN; Largest Contentful Paint ≤ 2.5 s                                                                                                                                                                                             |
| **Measurement method** | Playwright `PerformanceObserver` (`first-contentful-paint`, `largest-contentful-paint`) and `PerformanceNavigationTiming` (`domInteractive`, `loadEventEnd`) on fresh browser contexts for `/` and `/lobby` (`PHOMU_STRICT_PERF=1 npx @playwright/test test e2e/start-time.spec.ts --retries=0`) |
| **Current state**      | **`/`:** FCP `1392 ms` (`<= 1500 ms`), LCP `1436 ms` (`<= 2500 ms`), `domInteractive` `1252.5 ms`, `loadEventEnd` `1369.3 ms` -> **`PASS`**; **`/lobby`:** FCP `152 ms` (`<= 1500 ms`), LCP `196 ms` (`<= 2500 ms`), `domInteractive` `48 ms`, `loadEventEnd` `131.8 ms` -> **`PASS`**           |

**Measurement note:** Measured on 2026-12-31 in the main checkout of the repository at
commit `8ff9759` with
`PHOMU_STRICT_PERF=1 npx @playwright/test test e2e/start-time.spec.ts --retries=0`,
run against Playwright's Next.js server. This strict run supersedes the earlier
non-strict measurement (`/` FCP `816 ms`, LCP `860 ms`; `/lobby` FCP `176 ms`,
LCP `216 ms`); both budgets still pass, the headroom on `/` FCP is now `108 ms`
(`1500 ms` − `1392 ms`). Simulated mobile Lighthouse throttling against the static
export `out/` is not automated in CI yet.

---

## 2. Round transition latency

|                        |                                                                                                                                                                                                                                                                |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | The switch from "draw card" to "question visible" `<= 500 ms`; the switch from "reveal" to the next round `<= 300 ms`                                                                                                                                          |
| **Measurement method** | Timestamps in `performance.now()` around `advancePhase()`, median over 50 rounds of a test game with 6 players (survivor) (`PHOMU_STRICT_PERF=1 PHOMU_PERF_ROUNDS=50 npx @playwright/test test e2e/round-latency.spec.ts --retries=0`)                         |
| **Current state**      | **Draw -> Question (p50):** `<= 500 ms` \| **`351.98 ms` (`p95 365.96 ms`, `min 139.95 ms`, `max 366.66 ms`)** -> **`PASS`**; **Reveal -> Next Draw (p50):** `<= 300 ms` \| **`266.66 ms` (`p95 282.52 ms`, `min 253.74 ms`, `max 4127.13 ms`)** -> **`PASS`** |

**Measurement note:** Measured on 2026-12-31 in the main checkout of the repository at
commit `8ff9759` with
`PHOMU_STRICT_PERF=1 PHOMU_PERF_ROUNDS=50 npx @playwright/test test e2e/round-latency.spec.ts --retries=0`.
This run supersedes the earlier measurement (Draw -> Question `p50 354.22 ms`,
Reveal -> Next Draw `p50 273.88 ms`); both budgets still pass. The budget applies to
the median: the largest single Reveal -> Next Draw transition was `4127.13 ms`
(earlier run: `4155.57 ms`), so the maximum of that transition stays above `300 ms`
while median and `p95` (`282.52 ms`) remain within budget.

**How the budget was met:** Reducing `DRAW_TRANSITION_MS` (`600 -> 50 ms`) and
removing stagger delays in `src/components/game/DrawingPhase.tsx`, together with
tightening `PHASE_TRANSITION` (`300 -> 120 ms`) in
`src/components/game/GamePhaseArea.tsx`, brought both round latencies within budget.
The music player still stays mounted across the reveal transition (`display: none`
instead of unmount) so that the YouTube iframe does not restart.

---

## 3. Bundle size

|                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Target value**       | JavaScript total ≤ 1.5 MB unpacked **and** ≤ 600 KB gzipped; largest single chunk ≤ 800 KB unpacked; the shell of the app without the media ≤ 20 MiB; the payload of one round ≤ 150 KB per image                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| **Measurement method** | `npm run build`, then `node scripts/measure-bundle.mjs` (JS chunks in `out/_next/static/chunks`, plus `out/data/`, `out/wasm/`, and total `out/`). The shell without the media is the difference between the total of the export and `out/covers/` of the same run; the payload of one round is the size of one cover in `public/covers/`                                                                                                                                                                                                                                                                                                                                                                    |
| **Current state**      | **`jsUnpacked`:** `1.47 MiB` (`1,545,431 B`, `36` chunks) — `PASS` (≤ `1.50 MiB` / `1,572,864 B`); **`jsGzipped`:** `436.71 KiB` (`447,189 B`) — `PASS` (≤ `600.00 KiB` / `614,400 B`); **`largestChunk`:** `223.95 KiB` (`229,321 B`, `70.41 KiB` / `72,101 B` gzip, `out/_next/static/chunks/0pejd1q2ql850.js`) — `PASS` (≤ `800.00 KiB` / `819,200 B`); **the shell without the media:** `4.69 MiB` (`4,917,475 B`, `149,664,363 B` export − `144,746,888 B` `out/covers/` of the same run) — `PASS` (≤ `20.00 MiB` / `20,971,520 B`); **the payload of one round:** `0` of `1,650` covers are above `150 KB` (`153,600 B`), the largest one `149.91 KiB` (`153,503 B`) — **PASS** (≤ `150 KB` per image) |

**Fulfilled:** yes for the payload of one round. **All three JS budgets (`jsUnpacked`, `jsGzipped`, `largestChunk`) pass**, the **shell of the app without the media is inside its budget** (`4.69 MiB` of `20.00 MiB`), and **the payload of one round is met**: `0` of the `1,650` covers are above `150 KB` per image, the largest one `149.91 KiB` (`153,503 B`). The covers still live in the repository — their move out of it is still open.

**Why the budget is split:** The single budget `exportTotal ≤ 20 MB` measured the media, not the shell — `out/covers/` alone is `138.04 MiB` of the `142.73 MiB` export, so the budget could not say anything about the size of the app itself. The owner decided on 2027-01-01 that the export has two budgets: the shell without the media, and the payload of one round ([`cr/CR-0005-owner-decisions-scope-cleanup.md`](cr/CR-0005-owner-decisions-scope-cleanup.md), D5). The covers leave the repository and are delivered per round; that work is still open.

**Known cause:** Replacing `html5-qrcode` in `src/components/game/QRScannerModal.tsx`
with native `BarcodeDetector` + `getUserMedia` (following the earlier migration of
`src/app/admin/review/page.tsx` onto `useCatalogueRecords()` and lazy-loading
`QRScannerModal` via `next/dynamic`) brought **all three JS budgets (`jsUnpacked`,
`jsGzipped`, `largestChunk`) to PASS** (`-68.4%` unpacked JS overall from
`4.56 MiB` → `1.44 MiB` at that time; `1.47 MiB` at the re-measurement below),
leaving only `out/covers/` (`138.04 MiB` / `144,746,888 B`) in the total of the
export. That part of the export is the media, and it has its own budget now.

**Re-measurement (2026-12-31, commit `36a2d7e`):** the values in the table come from
`PATH="$HOME/.cargo/bin:$PATH" npm run build` (Next.js 16.5.3, Turbopack) followed by
`node scripts/measure-bundle.mjs` in a clean working tree. Against the previous
measurement of this section the JS grew by `33,057 B` unpacked
(`1,512,374 B` → `1,545,431 B`, `35` → `36` chunks) and by `13,443 B` gzipped
(`433,746 B` → `447,189 B`); `largestChunk` is unchanged at `229,321 B`. The export grew
by `295,721 B` (`149,368,642 B` → `149,664,363 B`), of which `131,090 B` come from the
rebuilt WASM module (`out/wasm/` `583,320 B` → `714,410 B`) and `164,048 B` from
`out/_next` (`2,278,743 B` → `2,442,791 B`). The JS budgets still pass, but the headroom
of `jsUnpacked` is now only `27,433 B` (`1,572,864 B` − `1,545,431 B`). Since the
decision of CR-0005 (D5), the export has two budgets: the shell without the media
(`149,664,363 B` − `144,746,888 B` = `4,917,475 B` = `4.69 MiB`) is inside `20 MiB`, and
the payload of one round (`150 KB` per image) is met.

**Re-encoding of the covers (2027-01-01, commit `mcode/catalog-polish`):** the `89` covers
that were above `150 KB` were re-encoded in place — the same file names, the same `.jpg`
extension, JPEG at quality 60–92 (mozjpeg, 4:4:4 chroma), the large images downscaled with
a Lanczos-3 kernel where the quality alone did not fit the budget. The measurement after
the change:

```bash
node -e "const fs=require('fs');const d='public/covers';const s=fs.readdirSync(d).map(f=>fs.statSync(d+'/'+f).size);console.log(s.length,s.filter(x=>x>153600).length,Math.max(...s))"
# 1650 0 153503
```

`0` of `1,650` covers are above `150 KB` (`153,600 B`), the largest one is `153,503 B`
(`149.91 KiB`) — **PASS**. The `89` files shrank from `18,928,185 B` to `12,572,517 B`
(`−6,355,668 B`, `−33.6 %`), the whole directory from `144,846,379 B` to `138,490,711 B`
(`132.08 MiB`), the average from `87.8 KB` to `82.0 KB` (`83,933.8 B`). The quality of the
re-encoding was measured against the originals with a PSNR comparison over all `89` files:
minimum `38.15 dB`, median `47.39 dB`, mean `46.81 dB` — visually clean. The export total
and the JS budgets were **not** re-measured in this change: the Turbopack build cannot run
in the worktree (see the measurement note above), so the shell figure above is still the
one of commit `36a2d7e`. The cover total of the export changes with the covers and moves
the export total by the same amount, so the shell without the media stays at its measured
value.

**Measurement note:** the build ran in the main checkout of the repository and not in
the git worktree, because Turbopack resolves `next/package.json` only inside its
workspace root and the worktree reaches its `node_modules` through a symlink
(`Error: Could not find the Next.js package (next/package.json)`). Both trees carry the
identical commit `36a2d7e` with a clean working tree, so the numbers describe the
branch. The webpack builder (`npx next build --webpack`) works inside the worktree but
produces a different chunk layout (`44` chunks, `1,665,668 B` unpacked) and is therefore
not comparable with the values above.

**Secondary finding:** the `1,650` cover images at `138,490,711 B` (`132.08 MiB`) give an average of `82.0 KB` per image (`138,490,711 B` / `1,650`). The average and the largest image (`149.91 KiB`) are both inside the budget of `150 KB` per image. For the first download of a pack it is the actual timing question.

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

|                        |                                                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | All visible texts and controls reach at least **WCAG 2.1 AA**: 4.5:1 for body text, 3:1 for large type and controls; every theme checked separately                                                                             |
| **Measurement method** | `axe-core` (browser extension or Playwright) across the routes `/Phomu`, `/Phomu/lobby`, `/Phomu/browse`, `/Phomu/game`, `/Phomu/projector`, each in the lightest and in the darkest theme (`jackbox`, `musicwall`)             |
| **Current state**      | **Web (`e2e/theme-contrast.spec.ts`): 24/24 green** across all routes and themes; **Android (`34abc90`):** WCAG 2.1 AA theme contrast and screen accessibility fixes landed. On-device TalkBack/keyboard traversal remains open |

**Note:** Automated Web contrast checks (`e2e/theme-contrast.spec.ts`) and
Android theme contrast fixes (`34abc90`) address the previously unmeasured
opacity/contrast spots; physical-device TalkBack verification remains open.

---

## 6. Keyboard operation

|                        |                                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Target value**       | Every game mechanic is operable without a mouse; visible focus on all controls; touch targets ≥ 44 px in height                                                                      |
| **Measurement method** | Manual traversal of every route with `Tab`/arrow keys/`Enter`; in addition `grep -rn "addEventListener('keydown'" src` and `grep -rho "min-h-\[44px\]" src --include=*.tsx \| wc -l` |
| **Current state**      | **Couch/projector keyboard shortcuts & interactive modes (`65e41eb`)** are implemented in addition to `TimelineMode.tsx` (1–n selection, arrow keys, `Enter`/`Space` confirmation)   |

**Fulfilled:** partly. Web keyboard shortcuts for couch/projector play and
interactive modes landed in `65e41eb`; physical-device Android keyboard/TalkBack
traversal remains open.

---

## 7. Error handling

|                        |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | Every error case has a visible, named message and no crash; **0** unhandled errors in normal operation; every hardening has a negative test                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Measurement method** | `grep -rc "catch" src --include=*.ts --include=*.tsx`; manual error cases (no network, broken song, missing token, blocked audio) against the checklist in [`guides/TROUBLESHOOTING.md`](guides/TROUBLESHOOTING.md); the error states of the player and the projector in the browser (`npx playwright test e2e/error-states.spec.ts e2e/projector.spec.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **Current state**      | **21 files with `catch` blocks** (`grep -rn "catch" src --include="*.ts" --include="*.tsx" -l \| wc -l`). The former admin API (`src/admin-api/`) was removed under `CR-0002` Option B (`docs/cr/CR-0002-admin-api-entscheidung.md`). In the game the following are named: "No songs available. Please check your song pack." (key `game.drawing.noSongsError`, `src/components/game/DrawingPhase.tsx`), "Video broken? Roll again" (key `game.question.reroll`, `src/components/game/QuestionPhase.tsx`), "The camera could not be initialized." (key `game.qr.cameraError`, `src/components/game/QRScannerModal.tsx`), and "Audio is blocked by your browser. Please tap play." (`errors.audioBlocked`, in both `src/i18n/locales/de.json:1564` and `src/i18n/locales/en.json:1564`). |

**Autoplay-blocker handling:** `errors.audioBlocked` is defined in both `de.json:1564` and `en.json:1564`. When browser autoplay is blocked on concealed playback, `src/components/game/MusicPlayer.tsx:364-366` renders `<TapToPlayOverlay onTap={handleTapToPlay} />` (`src/components/game/music/TapToPlayOverlay.tsx`) outside the `inert` `<dialog>` so the player can trigger playback inside a user gesture without revealing the song. `e2e/music-tap-to-play.spec.ts` verifies the overlay placement, `>= 44 px` touch target height, `playVideo()` trigger, and spoiler-free hiding.

**The error states in the browser:** `e2e/error-states.spec.ts` (178 lines) proves that a song which cannot be played shows the error state and that the skip brings the round back, and that a catalogue which cannot be read reaches the player as the banner of the game. `e2e/projector.spec.ts` (288 lines) proves that the projector of a running game shows the live scoreboard and never the song of the round. Both files were split out of the former `e2e/error-states.spec.ts` (660 lines, two unrelated promises) in `50db406` — one file, one promise — and the shared helpers moved into `e2e/support/`. **3 passed** (`npx playwright test e2e/error-states.spec.ts e2e/projector.spec.ts`, measured 2026-12-31 at commit `446e849`).

---

## 8. Catalog quality

|                        |                                                                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Target value**       | **0** schema errors, **0** forbidden duplicates, **0** missing years between 1950 and the current year, **0** spoilers in the hints; warnings only as a hint, not as an error                                                                                                                                                                                                                          |
| **Measurement method** | `npm run validate-catalog` (gate against the baseline) and `npm run validate-songs` (schema per file)                                                                                                                                                                                                                                                                                                  |
| **Current state**      | **1,615 songs** in 135 JSON files. **0** schema errors, **126** schema warnings, **0** duplicate groups, **4** allowed duplicates (allowlist), **0** ignored secondary duplicates, **0** missing years 1950–2026. In addition: `npm run validate-songs` checks by default **only `src/data/songs/A1.json`** (12 songs, valid) — the catalog gate is the only thing that checks the remaining 134 files |

**Open:** `npm run validate-catalog:report` regenerates `specifications/catalog_issues_report.json` with summary counts (`packs: 135`, `songs: 1615`, `schemaErrors: 0`, `schemaWarnings: 126`, `duplicateGroups: 0`, `allowedDuplicateGroups: 4`, `ignoredSecondaryDuplicateGroups: 0`, `missingYears: []`), but does not break down the 126 schema warnings by field rule. `npm run validate-songs` still defaults to `src/data/songs/A1.json` (12 / 12 valid).

---

## 9. Test coverage

|                        |                                                                                                                                                                                                                                                                                    |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Target value**       | ≥ 80 % line coverage across `src/`, **every** core logic (`song-picker`, `qr-intent`, `game-store`, `censor-utils`, `ai-task-queue`) with a unit test, an E2E test that checks the core journey **by content** (not only the URL)                                                  |
| **Measurement method** | `npm run test` (Vitest with v8 coverage); coverage threshold in `vitest.config.ts`                                                                                                                                                                                                 |
| **Current state**      | **Web:** `92.50 %` lines (`91.48 %` statements, `84.50 %` branches, `90.71 %` functions; `134` test files, `905` tests passed in `npm run test`); **Android:** `90.68 %` lines via JaCoCo (`81b6c73`); Rust core/FFI CI green — **`B-01 PASS`** (clearing the ≥ 80 % lines target) |

**Fulfilled:** **`B-01 PASS`** (`92.50 %` Web lines, `90.68 %` Android lines, Rust core/FFI CI green). Mode scoring and game-page transitions/overrides are tested in `src/app/game/page.test.ts`, `src/app/game/page-overrides.test.ts`, and `src/components/game/modes/*.test.ts`. `e2e/smoke.spec.ts` (`85cb886`, strengthened in `49a34a3`) runs against `NEXT_PUBLIC_BASE_PATH: ''` (`playwright.config.ts`) and verifies 11 static routes and the 6-route core flow with HTTP `< 400`, visible `h1`/`main`, zero horizontal overflow, and zero `pageerror`. Core gameplay is covered by `e2e/game-table.spec.ts`, `e2e/game-over.spec.ts`, `e2e/music-player.spec.ts`, and `e2e/music-tap-to-play.spec.ts`. The anti-spoiler promise is checked in the browser: `e2e/anti-spoiler.spec.ts` (**2/2 green**, `npx playwright test e2e/anti-spoiler.spec.ts`) proves that the question phase names neither the title, nor the artist, nor the year of the song — neither in the visible text nor in an accessible name nor in the state that survives a reload — and that the reveal names the song. The end-to-end specs of the error states and of the projector are two focused files — `e2e/error-states.spec.ts` (the error state of the player, the skip, the banner of the game) and `e2e/projector.spec.ts` (the live scoreboard, the song that must not appear on it) — split out of one file that had two promises (`50db406`); the shared helpers live in `e2e/support/`.

---

## 10. Other gates that are measurable today

| Goal                             | Target value                                      | Current state                                                                                                                                                                                                                                                                                                                               | Command                                        |
| -------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| TypeScript strict                | 0 errors                                          | **green** (`tsc --noEmit` exits 0)                                                                                                                                                                                                                                                                                                          | `npm run typecheck`                            |
| ESLint                           | 0 errors, 0 warnings                              | **0 errors, 0 warnings** (the run of `eslint .` reports nothing)                                                                                                                                                                                                                                                                            | `npm run lint`                                 |
| Formatting                       | Prettier without deviations                       | **blocking for the files of the commit** — the repository was never formatted in one go, and a blanket formatting would bury every real change under twenty thousand lines                                                                                                                                                                  | `npm run format:check`                         |
| Production build                 | Build runs through                                | **green** (static export to `out/`)                                                                                                                                                                                                                                                                                                         | `npm run build`                                |
| Dependency audit                 | 0 findings from "moderate" upwards                | part of `local-ci`                                                                                                                                                                                                                                                                                                                          | `npm audit --omit=dev --audit-level=moderate`  |
| File size of the source files    | ≤ 550 lines, soft limit 400                       | **Gate result: 0 errors, 0 warnings, 0 legacy exceptions**                                                                                                                                                                                                                                                                                  | `npm run check:file-size`                      |
| Scope of the source files        | —                                                 | **301 TypeScript and 152 Rust source files** are checked (3 generated files are skipped)                                                                                                                                                                                                                                                    | `npm run check:file-size`                      |
| Combined quality gate run        | 0 red gates                                       | **28/28 gates green** — the summary of the run lists every gate with `[PASS]`                                                                                                                                                                                                                                                               | `npm run check:all`                            |
| Negative self-tests of the gates | Every gate has a self-test that has been seen red | **the six self-tests of this wave are green** — i18n completeness **8/8** assertions, doc link check **5/5**, documentation language **4/4**, licence consistency **5/5**, configuration names **6/6**, conformance gate **8/8** (`npm run check:conformance:test`); each self-test runs directly after its gate inside `npm run check:all` | `npm run check:all`                            |
| Parity of the bridges            | Every declared session operation is exported      | **`phomu-ffi 28/28 declared` (43 exported), `phomu-wasm 28/28 declared` (38 exported)** — full parity                                                                                                                                                                                                                                       | `npm run check:bridge-surface`                 |
| Anti-spoiler in the browser      | The question phase names no song                  | **2/2 green** — the title, the artist and the year of the song are absent from the visible text, from the accessible names and from the state that survives a reload                                                                                                                                                                        | `npx playwright test e2e/anti-spoiler.spec.ts` |

---

## 11. What has to be measured next

By urgency, measured as the distance to the target value:

1. **The move of the covers out of the repository** (section 3) — the shell of the app without the media is inside its budget (`4.69 MiB` of `20.00 MiB`), and the payload of one round is met (`0` of `1,650` covers are above `150 KB` per image, the largest one `149.91 KiB`); the covers still live in the repository.
2. **Physical-device Android & TalkBack verification** (sections 5 and 6) — automated Web contrast (`e2e/theme-contrast.spec.ts`) and unit/game-page tests (`src/app/game/page.test.ts`) are in place; physical-device TalkBack/keyboard traversal remains open.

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
