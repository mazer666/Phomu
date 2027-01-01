# Remediation status

This document tracks the state of the remediation backlog produced by the
independent QA assessment in [`docs/qa/`](../qa/). The backlog itself is the
plan; this file is the **execution record**: what is done, what is in flight,
what is still open, and what the owner has to decide.

**Source of truth:** [`docs/qa/QA-09-REMEDIATION-BACKLOG.md`](../qa/QA-09-REMEDIATION-BACKLOG.md)
— 28 items, 50 findings, estimated 18–26 working days.

**Last updated:** 2026-12-31

---

## How to read the columns

| Column       | Meaning                                          |
| ------------ | ------------------------------------------------ |
| **Item**     | The number in the QA backlog                     |
| **Finding**  | The QA finding it closes                         |
| **State**    | `done` · `in flight` · `open` · `owner decision` |
| **Evidence** | Where the proof is                               |

`done` means: the change is in the repository, the acceptance criterion from
the backlog is met, and the measurement is reproducible. Not "looks right".

---

## Stage 0 — Recover

| Item | Finding    | State    | Evidence                                                                                                                                     |
| ---- | ---------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| 0.1  | QA-REL-001 | **done** | Tags `recovery/0903997` and `recovery/2026-10-25-platform-wave` on the remote                                                                |
| 0.2  | QA-REL-001 | **done** | `main` is linear: the catalogue base `38319b3` plus the consolidated platform wave `89b7c50`. No force push was needed for the consolidation |
| 0.3  | QA-REL-002 | **done** | `youtube-search-without-api-key` removed — the pinned tarball no longer exists in the registry. `npm ci` exits 0                             |

---

## Stage 1 — Close the release blockers

| Item | Finding    | State                                           | Evidence                                                                                                                                                                                                                                                                                                                       |
| ---- | ---------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.1  | QA-SPO-001 | **done**                                        | The web shell consumes the question view of the Rust core over WebAssembly; the solution no longer reaches the client. Screenshots in `/workspace/workers/orientation-screenshots/` show the layout                                                                                                                            |
| 1.2  | QA-SPO-007 | **done**                                        | The fake lyric line is selected in the base, never in the client                                                                                                                                                                                                                                                               |
| 1.3  | QA-SPO-002 | **done**                                        | The cover names become opaque, derived from the song id                                                                                                                                                                                                                                                                        |
| 1.4  | QA-SPO-003 | **done**                                        | `src/utils/censor-utils.test.ts` with the invariant test                                                                                                                                                                                                                                                                       |
| 1.5  | QA-SEC-001 | **done for the primary host**                   | The decision is made: **Cloudflare Pages** (ADR-0010). The headers have one source, `config/security-headers.mjs`; the generated `public/_headers` delivers them, and `npm run check:cloudflare-headers` is a gate in the CI. The runbook is `docs/deployment/CLOUDFLARE.md`                                                   |
| 1.6  | QA-SEC-002 | **done (closed by removal — CR-0002 Option B)** | `src/admin-api/` (12 files) and `scripts/generate-admin-token.js` removed under `ADR-0010` static export (`output: 'export'`); `security-headers.test.ts` preserved at `src/config/security-headers.test.ts`; documentation updated per [`docs/cr/CR-0002-admin-api-entscheidung.md`](../cr/CR-0002-admin-api-entscheidung.md) |
| 1.7  | QA-TST-001 | **done**                                        | The coverage denominator covers `src/**`, the thresholds sit below the measured value                                                                                                                                                                                                                                          |
| 1.8  | QA-TST-002 | **done**                                        | The CI gains the jobs e2e, format and dependency-audit                                                                                                                                                                                                                                                                         |

---

## Stage 2 — Best-in-class core

| Item | Finding                            | State                                  | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---- | ---------------------------------- | -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2.1  | QA-ARC-001                         | **done**                               | The file-size gate gets three channels: new file over the soft limit is an error, a legacy file that grew is an error, a legacy file that shrank updates the recorded state                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2.2  | QA-ARC-002                         | **done**                               | All legacy file-size exceptions are resolved (`npm run check:file-size`: 0 errors, 0 warnings, 0 legacy exceptions)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 2.3  | QA-UX-001, QA-UX-002               | **partly**                             | Web keyboard shortcuts (`65e41eb` couch/projector shortcuts and interactive modes), focus management, live regions, and WCAG 2.1 AA theme contrast (`e2e/theme-contrast.spec.ts`: 24/24 green; Android `34abc90` a11y/contrast fixes) are in place; on-device TalkBack/keyboard traversal remains open                                                                                                                                                                                                                                                                                                                                                             |
| 2.4  | QA-ARC-005, QA-ARC-006             | **done**                               | The boundary check covers the raw catalogue and the config/utils/store edges                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2.5  | QA-UX-004, QA-SPO-004b             | **open**                               | The catalogue content becomes localised: `hints: { de, en }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2.6  | QA-SEC-001, QA-SEC-002, QA-SPO-001 | **decided, partly executed**           | The hosting model is **Cloudflare Pages** (ADR-0010, runbook in `docs/deployment/CLOUDFLARE.md`). QA-SEC-001 is closed, QA-SEC-002 is closed by removal (`CR-0002` Option B, static export `output: 'export'`), and QA-SPO-001 is closed via the WebAssembly Rust core (`1.1`). Only the three owner deployment steps — account, token, repository secrets — remain in the runbook                                                                                                                                                                                                                                                                                 |
| 2.7  | QA-PERF-001                        | **decided (CR-0005, D5), payload met** | The export budget is split into two budgets ([`docs/cr/CR-0005-owner-decisions-scope-cleanup.md`](../cr/CR-0005-owner-decisions-scope-cleanup.md), D5): **the shell of the app without the media** stays at or below `20 MiB` — measured `4.69 MiB` (`4,917,475 B`, the difference between the export and `out/covers/` of the same run), **PASS**; **the payload of one round** stays at or below `150 KB` per image — `0` of `1,650` covers are above that (`153,600 B`), the largest one `149.91 KiB` (`153,503 B`), **PASS** (the `89` oversized covers were re-encoded in place). The covers still live in the repository; their move out of it is still open |
| 2.8  | QA-DOC-001                         | **done**                               | The project is under **AGPL-3.0-or-later**, GitHub reports `spdx_id: AGPL-3.0`. The licence consistency gate (`npm run check:license`) keeps it that way                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.9  | QA-ARC-007                         | **done**                               | The file-size gate covers `.rs` files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2.10 | QA scope gap                       | **done**                               | `docs/qa/QA-11-RUST-BASE.md` audits the Rust base with real cargo output                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.11 | QA-RST-001, QA-RST-002, QA-RST-003 | **done**                               | The three P1 findings of the Rust base are closed — the bridge surface is declared and gated ([`docs/qa/QA-12-BRIDGE-SURFACE.md`](../qa/QA-12-BRIDGE-SURFACE.md))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

---

## Stage 3 — Excellence

| Item     | Finding                                          | State      | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| -------- | ------------------------------------------------ | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 3.1      | QA-DOC-003                                       | **done**   | `scripts/generate-gate-evidence.mjs` generates and verifies the 8-gate table between `<!-- BEGIN:GATE-EVIDENCE -->` and `<!-- END:GATE-EVIDENCE -->` in `REQUIREMENTS.md`; wired into `package.json` (`generate:gate-evidence`, `check:gate-evidence`, `check:gate-evidence:test`) and `scripts/check-all.mjs` (`npm run check:gate-evidence:test`: 19/19 assertions passed; `npm run check:gate-evidence`: 8/8 gates matched)                                                                                                                                                                                                                                            |
| 3.2      | QA-DOC-002                                       | **done**   | `project/project.yaml` defines `project.baseline_commit` (`8f3cbb317c2040550737f9c633c190032f74e1a8`); stale `feature/vocument-style-docs-and-i18n` baseline pointers in `ARCHITECTURE.md`, `REQUIREMENTS.md`, `ROADMAP.md`, `SECURITY.md`, `docs/BEST_IN_CLASS.md`, `docs/acceptance/M0-ACCEPTANCE.md`, `docs/design/PLATFORM-ARCHITECTURE.md`, and `docs/cr/CR-0001-dokumentations-und-agentenstruktur-reform.md` replaced; `scripts/check-doc-refs.mjs` wired into `package.json` (`check:doc-refs`, `check:doc-refs:test`) and `scripts/check-all.mjs` (`npm run check:doc-refs`: 69 files, 0 stale references; `npm run check:doc-refs:test`: 5/5 assertions passed) |
| 3.3      | QA-TST-003                                       | **partly** | `npm run validate-catalog` validates all 135 packs / 1,615 songs (0 schema errors, 126 warnings), while `npm run validate-songs` still defaults to `src/data/songs/A1.json` (12 / 12 valid) and `.github/workflows/ci.yml:185` runs `npm run validate-songs` without `--strict`                                                                                                                                                                                                                                                                                                                                                                                           |
| 3.4      | QA-TST-004                                       | **done**   | `src/utils/song-picker.test.ts` (`song-picker.ts` 100 % lines), `src/utils/check-covers.test.ts` (`check-covers.ts` 95 % lines), `src/utils/last-round-messages.test.ts` (100 % lines), `src/utils/feedback-messages.test.ts` (`feedback-messages.ts` 100 % lines), `src/utils/game-audio-cues.test.ts` (`game-audio-cues.ts` 100 % lines), and `src/hooks/useGameAudioCues.test.ts` (`useGameAudioCues.ts` 100 % lines) all pass in `npm run test` (`134` test files, `905` tests passed)                                                                                                                                                                                |
| 3.5, 3.7 | E2E depth, coverage, contrast, responsive checks | **partly** | Web Vitest `92.50 %` lines (`91.48 %` stmts, `84.50 %` branches, `90.71 %` funcs; `134` test files, `905` tests passed in `npm run test`), Android JaCoCo `90.68 %` lines (`81b6c73`), `e2e/theme-contrast.spec.ts` (24/24 green), `e2e/game-table.spec.ts`, `e2e/anti-spoiler.spec.ts` (2/2 green), `e2e/error-states.spec.ts` and `e2e/projector.spec.ts` (3/3 green) and `npm run check:all` (28/28 gates) are green; on-device Android E2E remains open                                                                                                                                                                                                               |
| 3.6      | QA-UX-003                                        | **done**   | Global `@media (prefers-reduced-motion: reduce)` (`src/styles/game-layout.css:90`) plus `useReducedMotion()` in `src/app/page.tsx:25`, `src/app/game-over/page.tsx:32`, `src/components/lobby/ModeSelector.tsx:19`, `src/components/game/DiceAnimation.tsx:23`, `src/components/game/RevealPhase.tsx:92`, `src/components/game/FeedbackOverlay.tsx:51`, and `src/components/game/GameHeader.tsx:75` (commit `0705d04`), verified by unit tests in `RevealPhase.test.tsx:250` and `DiceAnimation.test.ts:147`                                                                                                                                                              |

---

## The latest wave — 2026-12-31

The wave that landed after the last update is recorded with the command that
proves it. Every number below comes from a run in this repository.

| What                                                   | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Command                                                              |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| The combined gate run                                  | **28/28 gates green** — the summary of `npm run check:all` lists every gate with `[PASS]`                                                                                                                                                                                                                                                                                                                                                                 | `npm run check:all`                                                  |
| Every gate has a negative self-test                    | The six self-tests of this wave are green: i18n completeness **8/8** assertions, doc link check **5/5**, documentation language **4/4**, licence consistency **5/5**, configuration names **6/6**, conformance gate **8/8** (`npm run check:conformance:test`, `c5e0914`). Every self-test runs directly after its gate inside `npm run check:all`, so a gate that has never been seen red cannot be forgotten                                            | `npm run check:all`                                                  |
| The end-to-end specs carry one promise each            | `e2e/error-states.spec.ts` (178 lines) proves the error state of the player, the skip that brings the round back and the banner of the game; `e2e/projector.spec.ts` (288 lines) proves the scoreboard of the running game and that the song of the round never appears on it — **3 passed**. Both were split out of the former `e2e/error-states.spec.ts` (660 lines, two unrelated promises) in `50db406`; the shared helpers moved into `e2e/support/` | `npx playwright test e2e/error-states.spec.ts e2e/projector.spec.ts` |
| The bridge reaches the full parity                     | `phomu-ffi 28/28 declared (43 exported)`, `phomu-wasm 28/28 declared (38 exported)`                                                                                                                                                                                                                                                                                                                                                                       | `npm run check:bridge-surface`                                       |
| The WebAssembly bridge answers the timeline on its own | `phomu_session_context` is declared in the surface of the module (`platform/phomu-wasm/src/surface.rs:66`) and exported (`platform/phomu-wasm/src/exports_session.rs:359`); the ABI version of the base is `1.6.0` (`core/phomu-core/src/abi.rs:21-27`)                                                                                                                                                                                                   | `npm run check:bridge-surface`                                       |
| The web shell restores its session                     | The state of the base is written into the storage of the browser after every command of the round and read back when the game starts again (`src/core/session-*.ts`)                                                                                                                                                                                                                                                                                      | `npm run test`                                                       |
| The round recovers from a failed session of the core   | The flag of the failed session decides only which failure the player sees — the failure of the core, and not the symptom of a draw that the missing session caused (`src/hooks/useCoreSession.ts`); the regression test `src/hooks/useCoreSession-session.test.ts` proves it                                                                                                                                                                              | `npm run test`                                                       |
| Every workflow runs on the self-hosted runners         | The workflow gate turns red on a GitHub-hosted runner, also when the label comes out of a matrix; the self-test proves the channel with **8/8 assertions**                                                                                                                                                                                                                                                                                                | `npm run check:workflows:test`                                       |
| The anti-spoiler promise holds in the browser          | `e2e/anti-spoiler.spec.ts`: **2/2 green** — the question phase names neither the title, nor the artist, nor the year of the song, neither in the visible text nor in an accessible name                                                                                                                                                                                                                                                                   | `npx playwright test e2e/anti-spoiler.spec.ts`                       |
| The provider link of the music dialog is guarded       | A `javascript:`, `data:`, `http:` or relative link of the catalogue produces no anchor in the DOM (SEC-005)                                                                                                                                                                                                                                                                                                                                               | `npm run test`                                                       |
| The lint and the types                                 | **0 errors, 0 warnings** in ESLint; `tsc --noEmit` exits 0                                                                                                                                                                                                                                                                                                                                                                                                | `npm run lint`, `npm run typecheck`                                  |
| The file size of the source files                      | **0 errors, 0 warnings, 0 known legacy files**; 301 TypeScript and 152 Rust files are checked                                                                                                                                                                                                                                                                                                                                                             | `npm run check:file-size`                                            |

---

## The three P1 findings of the Rust base are closed

The audit of the Rust base ([`docs/qa/QA-11-RUST-BASE.md`](../qa/QA-11-RUST-BASE.md)) raised three findings of severity **P1**. All three are closed, and the evidence for each is reproducible with one command.

| Finding                                                                                                       | State    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                     | Command                        |
| ------------------------------------------------------------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| **QA-RST-001** — the WebAssembly bridge exported three functions, so a shell could not play a game through it | **done** | The WebAssembly bridge exports 38 symbols, the game loop among them; the declared surface (`platform/phomu-wasm/src/surface.rs`) is compared with the export section of the built module by `platform/phomu-wasm/tests/export_surface.rs`. The bridge reaches the full parity: `npm run check:bridge-surface` reports `phomu-ffi 28/28 declared (43 exported)` and `phomu-wasm 28/28 declared (38 exported)` | `npm run check:bridge-surface` |
| **QA-RST-002** — an unanswered round could not be closed through the exported surface                         | **done** | `Session::force_reveal` is exported as `phomu_session_timeout` (`platform/phomu-wasm/src/exports_session.rs:200`); the transition table is tested against the dead ends of the automaton in `core/phomu-core/tests/phase_escape.rs`                                                                                                                                                                          | `cargo test -p phomu-core`     |
| **QA-RST-003** — 20 of the public operations of the session were unreachable from every shell                 | **done** | Every public operation of the session is declared in `platform/bridge-surface.json` with a bridge symbol or with a written exemption; the gate `scripts/check-bridge-surface.mjs` fails when an operation has neither, and its negative self-test has been seen red                                                                                                                                          | `npm run check:bridge-surface` |

The gate is part of the 28 gates of `npm run check:all`, and its negative self-test is `npm run check:bridge-surface:test`. The report is [`docs/qa/QA-12-BRIDGE-SURFACE.md`](../qa/QA-12-BRIDGE-SURFACE.md).

**What stays open.** `Session::from_state` / `phomu_session_from_state` is now exported in ABI 1.6.0 (`platform/phomu-ffi/src/session_persist.rs`), closing the former `OPEN-BS-01` persistence gap. Alongside P1 `QA-RST-001..003`, `QA-RST-004`, `QA-RST-005`, `QA-RST-007`, `QA-RST-008`, and `QA-RST-010` are now fixed (`40427db`), `QA-RST-009` is covered by the constant-parity test in `src/utils/mode-rules.test.ts`, and `QA-RST-011` (`Session::new` `now_ms` ABI rationale) is documented in `core/phomu-core/src/session/state.rs`.

---

## The decisions that belong to the owner

Two items cannot be decided by an agent, because they change what the product
**is** and not only how it is built:

### 2.6 — The hosting model — **decided**

The decision is **Cloudflare Pages**
([`../adr/ADR-0010-hosting-on-cloudflare-pages.md`](../adr/ADR-0010-hosting-on-cloudflare-pages.md)),
the runbook is
[`../deployment/CLOUDFLARE.md`](../deployment/CLOUDFLARE.md). The reasons and the
rejected alternatives are in the ADR.

What that decision closes today:

- **QA-SEC-001** — the security headers reach the browser. The list has one
  source (`config/security-headers.mjs`), Cloudflare gets it through the
  generated `public/_headers`, and the CI compares the two.
- The **hosting model** itself: the pipeline, the base path and the header
  delivery are prepared in the repository.

What still needs the owner, and what still needs work:

- Three steps with the account: the Pages project, an API token with the
  permission _Cloudflare Pages: Edit_, and the two repository secrets.
- **QA-SEC-002** is closed by removal (`CR-0002` Option B — static export
  `output: 'export'`, no admin API or R2 bucket needed).
- **QA-SPO-001** is closed via the WebAssembly Rust core (`1.1`), so no
  server-side round API is required.

**What the platform wave changes here:** the native shells need no server at
all — the game rules are in the shared Rust core and run on the device. The
hosting decision therefore affects the **web shell** and the admin API, not the
native shells.

### 1.5 — Delivering the security headers

Follows from 2.6. The headers are written in `next.config.ts`; with a static
export they are inert. The decision is which host carries them.

### 1.6 — The fate of the admin API — **closed by removal (CR-0002 Option B)**

Closed by executing **Option B** of
[`docs/cr/CR-0002-admin-api-entscheidung.md`](../cr/CR-0002-admin-api-entscheidung.md)
under `ADR-0010` static export (`output: 'export'`):

- Deleted the 12 admin-API source and test files under `src/admin-api/` and `scripts/generate-admin-token.js` (plus `security:rotate-admin-token` in `package.json`).
- Preserved `security-headers.test.ts` at `src/config/security-headers.test.ts`.
- Updated `scripts/check-phase1-acceptance.js` and all documentation (`SECURITY.md`, `REQUIREMENTS.md` including `GAP-030` / `GAP-005`, `ARCHITECTURE.md`, `WHERE_TO_CHANGE.md`, `README.md`, `PRIVACY.md`, `GLOSSARY.md`, `docs/GETTING-STARTED.md`, `docs/design/PLATFORM-ARCHITECTURE.md`, `project/project.yaml`).

### 2.7 — The export budget — **decided**

The owner decided on 2027-01-01 that the single budget `exportTotal ≤ 20 MB`
splits into two budgets
([`../cr/CR-0005-owner-decisions-scope-cleanup.md`](../cr/CR-0005-owner-decisions-scope-cleanup.md),
D5):

| Budget                             | Target value                   | Current state                                                                                                   |
| ---------------------------------- | ------------------------------ | --------------------------------------------------------------------------------------------------------------- |
| The shell of the app without media | at or below `20 MiB`           | `4.69 MiB` (`4,917,475 B`) — **PASS**                                                                           |
| The payload of one round           | at or below `150 KB` per image | `0` of `1,650` covers are above that limit (`153,600 B`), the largest one `149.91 KiB` (`153,503 B`) — **PASS** |

The two commands that produce the numbers:

```bash
node scripts/measure-bundle.mjs
node -e "const fs=require('fs');const d='public/covers';const s=fs.readdirSync(d).map(f=>fs.statSync(d+'/'+f).size);console.log(s.length,s.filter(x=>x>153600).length,Math.max(...s))"
```

The first command prints the total of the export and the total of `out/covers/`;
the difference is the shell without the media (`149,664,363 B` − `144,746,888 B`
= `4,917,475 B` in the Turbopack build of commit `36a2d7e`). The second command
prints the number of covers, the number of covers above `150 KB` and the largest
cover.

What that decision closes today: the shell of the app is inside its budget, the
measurement says what it measures — the shell, not the media — and the payload of
one round is inside its budget (`0` of `1,650` covers above `150 KB`, the largest
one `149.91 KiB`; the `89` oversized covers were re-encoded in place).

What still needs work: the covers move out of the repository. That is open.

---

## What the QA assessment already found fixed

Some findings were raised against a baseline that has since moved. They are
closed by the platform wave, not by the remediation:

| Finding                                                     | Closed by                                                       |
| ----------------------------------------------------------- | --------------------------------------------------------------- |
| QA-DOC-001 (the licence was inconsistent across four files) | The move to AGPL-3.0-or-later plus the licence consistency gate |
| QA-REL-002 (`npm ci` failed)                                | The removal of the withdrawn package                            |
| The scope gap (the Rust base was not audited)               | `docs/qa/QA-11-RUST-BASE.md`                                    |

---

## The rule for this document

A line moves to `done` only with:

1. the change in the repository,
2. the acceptance criterion from the backlog met,
3. the measurement that proves it, reproducible with one command.

Everything else stays open. A backlog item that "looks finished" is still open
until the third point holds.
