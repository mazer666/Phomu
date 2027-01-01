# Security Policy

**Project:** Phomu — hybrid music party game
**Repository:** <https://github.com/mazer666/Phomu>
**As of:** 2026-10-25
**Applies to:** the state on branch `main` (baseline: see [`project/project.yaml`](project/project.yaml) → `project.baseline_commit`)

This document describes **what Phomu actually secures** and **what it does not
secure**. Every statement under "What is already secured" is backed by a file and
line in the repository. What could not be backed is listed under "What is not
secured" — that is not a flaw, that is the statement.

**About the line references:** They refer to the repository state of 2026-10-25. In
files that are being edited in parallel
(`src/components/game/**`, `src/components/browse/**`, `src/app/**`), the symbol
(variable name, function name, URL) is therefore given as well, so that the location
remains findable even after a line shift.

---

## 1. What Phomu is

Phomu is a pure browser game: a Next.js app that is deployed as a static export
(`output: 'export'`, `next.config.ts:64`) on GitHub Pages under the path `/Phomu`.
There is **no Phomu server**, no accounts, no synchronisation between devices. The
game logic, the catalog and the game state run entirely in the browser.

The most important sentence of this document follows from this architecture:

> Phomu is a **client application without an authority server**. Every boundary
> that is drawn only in the browser is a boundary that a user with developer
> tools can remove.

There is **no Phomu server**, no accounts, no synchronisation between devices. The
game logic, the catalog and the game state run entirely in the browser.

The former server-side admin API (`src/admin-api/**`) and `scripts/generate-admin-token.js` were removed under
[`docs/cr/CR-0002-admin-api-entscheidung.md`](docs/cr/CR-0002-admin-api-entscheidung.md) (Option B), as Phomu is a static export (`output: 'export'`, ADR-0010).

---

## 2. Trust boundaries

| #        | Boundary                                        | What lies on one side                  | What lies on the other side                                |
| -------- | ----------------------------------------------- | -------------------------------------- | ---------------------------------------------------------- |
| **TB-1** | Client against a manipulated localStorage state | The browser of the user                | `localStorage`: game state, score, players, configuration  |
| **TB-2** | Foreign URLs as a tracking vector               | The browser                            | YouTube, Spotify, Amazon Music, `p.scdn.co`                |
| **TB-3** | QR scan input                                   | The scanner (`src/utils/qr-intent.ts`) | The content of any QR code that someone prints on a poster |

### TB-1 — Client against a manipulated localStorage state

The game state lives in `localStorage` under the key `phomu-game-state`
(`src/stores/game-store.ts:619`). Anyone who edits this value edits score, player
names and game rules. That is a deliberate design decision (see section 5, item 2).

### TB-2 — Foreign URLs as a tracking vector

There are two different accesses to third parties:

1. **The browser loads the media embeds.** YouTube (iframe API script and embed
   frame), Spotify (embed frame, preview audio), Amazon Music (embed frame). The
   provider sees IP address and cookies. Phomu has no influence on this and does not
   collect this data itself either.
2. **The user reports a missing link.** The user triggers this themselves; the
   payload goes to GitHub, not to Phomu (see `PRIVACY.md`, section 4).

### TB-3 — QR scan input

`parseQrIntent` (`src/utils/qr-intent.ts`) reads arbitrary strings from the camera.
Four formats are recognised: `@Name`, `?session=…`, `?pack=…` and `?id=…` (the
last one explicitly as _not supported_).

---

## 3. Threat model

| Attack surface                                     | Attacker                                                        | Entry point                                                                                    | Damage potential                                                      | Countermeasure                                                                                                                                                                | Status                                                                    |
| -------------------------------------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Browser: XSS via catalog or player data (**F-12**) | Attacker who gets data into the catalog or into the local state | Song titles, player names, hints                                                               | Execution of scripts in the context of the user                       | React escapes all text output; `object-src 'none'` in the CSP; no `dangerouslySetInnerHTML` in the project (`grep -rn "dangerouslySetInnerHTML" src` → 0 hits)                | **partially secured** (see section 4)                                     |
| Browser: manipulated game state (**F-15**)         | Participant of a party session                                  | `localStorage["phomu-game-state"]`                                                             | Manipulate score, players, game mode, XP                              | None. The server does not know the game state.                                                                                                                                | **not secured (design)**                                                  |
| Browser: QR code of an attacker                    | Anyone with access to the camera                                | `parseQrIntent`                                                                                | Arbitrarily long strings in the user interface; pack selection        | No length limit in `parseQrIntent`                                                                                                                                            | **not secured** (finding **F-06**)                                        |
| Browser: data trail at third parties               | YouTube, Spotify, Amazon                                        | Media embeds                                                                                   | IP address, cookies, playback behaviour at the provider               | None. Phomu has no influence on the embeds.                                                                                                                                   | **not secured (external)**                                                |
| Privacy: device fingerprint in the error report    | User who clicks "Report missing" (`game.music.reportMissing`)   | `src/components/game/MusicPlayer.tsx` (key `DEVICE_KEY`, `REPORT_KEY`, payload `issuePayload`) | Device ID, time zone, locale and region leave the device (via GitHub) | None. The user triggers the procedure themselves.                                                                                                                             | **not secured** (finding **F-07**)                                        |
| Supply chain: GitHub Actions                       | Compromised maintainer access or manipulated dependency         | `.github/workflows/deploy.yml`                                                                 | Execution of arbitrary code in the build                              | `permissions` are reduced to `contents: read`, `concurrency` prevents parallel deploys                                                                                        | **partially secured** (actions are not pinned by SHA, finding **F-08**)   |
| Dependencies                                       | Attacker via a transitive dependency                            | `npm install`                                                                                  | Execution in the build or in the browser                              | `npm audit --omit=dev --audit-level=moderate` → **0 vulnerabilities** (measured 2026-10-25). With dev dependencies: 14 reports (9 high), all in `vite`/`launch-editor`/`zod`. | **partially secured** (finding **F-09**)                                  |
| Delivery: missing security headers (**F-05**)      | Attacker who finds a vulnerability in the app                   | HTTP headers of the delivered files                                                            | Missing hardening against clickjacking, MIME sniffing, referrer leaks | The headers are defined once in `config/security-headers.mjs` and delivered by Cloudflare Pages through the generated `public/_headers`; the CI compares the two              | **effective on Cloudflare Pages**, not on GitHub Pages (finding **F-05**) |

### 3.1 Overview of the findings

The complete description with attack path, damage potential, fix and test name is
part of the handover to the owner. Only the assignment is listed here:

| ID       | Short title                                                                               | Severity | State                                                                                                                                                                      |
| -------- | ----------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **F-01** | Admin API was not reachable (no effective token protection)                               | High     | **closed by removal** — `src/admin-api/` removed under `docs/cr/CR-0002-admin-api-entscheidung.md` (Option B)                                                              |
| **F-02** | SSRF via redirect during the cover download                                               | Medium   | **closed by removal** (Option B)                                                                                                                                           |
| **F-03** | DoS through an unthrottled download body                                                  | Medium   | **closed by removal** (Option B)                                                                                                                                           |
| **F-04** | No rate limiting on the admin API                                                         | Medium   | **closed by removal** (Option B)                                                                                                                                           |
| **F-05** | Security headers are not delivered with the static export                                 | Medium   | **solved for the primary host**: Cloudflare Pages delivers them through the generated `public/_headers` (ADR-0010). GitHub Pages still cannot — it stays the fallback host |
| **F-06** | QR input without a length or format limit                                                 | Low      | open, file outside the workspace                                                                                                                                           |
| **F-07** | Device ID, time zone and locale in the error report                                       | Low      | open, file outside the workspace                                                                                                                                           |
| **F-08** | GitHub Actions not pinned by SHA                                                          | Low      | open                                                                                                                                                                       |
| **F-09** | 14 vulnerabilities in the dev dependencies                                                | Low      | open (production is clean)                                                                                                                                                 |
| **F-10** | Internal error details in the API response                                                | Low      | **closed by removal** (Option B)                                                                                                                                           |
| **F-11** | Orphaned lock file blocks all cover saves                                                 | Low      | **closed by removal** (Option B)                                                                                                                                           |
| **F-12** | No hard limits in the song validators                                                     | Low      | **fixed**                                                                                                                                                                  |
| **F-13** | CI runs no security checks                                                                | Medium   | open                                                                                                                                                                       |
| **F-14** | Admin token is written to stdout when generated                                           | Info     | **closed by removal** (`scripts/generate-admin-token.js` removed)                                                                                                          |
| **F-15** | Game state is manipulable by the user                                                     | Info     | design decision                                                                                                                                                            |
| **F-16** | Outdated catalog audit report (`specifications/catalog_issues_report.json`)               | Info     | open, file outside the workspace                                                                                                                                           |
| **F-17** | The request body of the cover save route was read without a size limit (`request.json()`) | Medium   | **closed by removal** (Option B)                                                                                                                                           |
| **F-18** | The fields of the third-party answer were handed back without a length limit              | Low      | **closed by removal** (Option B)                                                                                                                                           |
| **F-19** | The two misconfigurations of the server answered with different texts                     | Low      | **closed by removal** (Option B)                                                                                                                                           |

---

## 4. What is already secured

All statements with file and line. The negative tests can be found in
`src/config/security-headers.test.ts` and `src/utils/validate-song-limits.test.ts`.
(The former `src/admin-api/` module and its tests were removed under `CR-0002` Option B.)

### 4.1–4.3 Admin API (removed under CR-0002 Option B)

The former `src/admin-api/` endpoints, token gate, rate limiter, and cover fetch
validators were removed because Phomu is a static export (`output: 'export'`, ADR-0010).
See [`docs/cr/CR-0002-admin-api-entscheidung.md`](docs/cr/CR-0002-admin-api-entscheidung.md).

### 4.4 Hard limits in the song catalog

The catalog is not trustworthy input: it is maintained, imported and edited via the
admin interface. `src/utils/validate-song-limits.ts` defines hard upper limits per
field; `src/utils/validate-song-data.ts:107-112` feeds them into the result as
**errors** (not as warnings).

| Measure                                                                                | Location                                      | Negative test                                                                                                                |
| -------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `id` ≤ 120, `title` ≤ 200, `artist` ≤ 200, `genre` ≤ 80 characters                     | `src/utils/validate-song-limits.ts:29-48`     | `src/utils/validate-song-limits.test.ts` → `reports a field that is too long`, `reports an id that is too long`              |
| `mood` ≤ 20 entries, each ≤ 60 characters; `packs` ≤ 50 entries, each ≤ 100 characters | `src/utils/validate-song-limits.ts:35-38`     | `src/utils/validate-song-limits.test.ts` → `reports too many entries in an array`, `reports an array entry that is too long` |
| `hints` each ≤ 600, `hintEvidence` each ≤ 500 characters                               | `src/utils/validate-song-limits.ts:136, :143` | `src/utils/validate-song-limits.test.ts` → `reports a hint that is too long`                                                 |
| Lyrics lines each ≤ 200, fake lyrics ≤ 200 characters                                  | `src/utils/validate-song-limits.ts:153, :156` | `src/utils/validate-song-limits.test.ts` → `reports a lyric line that is too long`                                           |
| Links ≤ 500 characters, `youtubeAlternatives` ≤ 10 entries                             | `src/utils/validate-song-limits.ts:163, :167` | `src/utils/validate-song-limits.test.ts` → `reports a link that is too long`                                                 |
| `supportedModes`: only known modes, ≤ 20 entries                                       | `src/utils/validate-song-limits.ts:175-186`   | `src/utils/validate-song-limits.test.ts` → `reports an unknown game mode`                                                    |
| A violation is an **error**, not a warning — the validator does not fail open          | `src/utils/validate-song-data.ts:107-112`     | `src/utils/validate-song-limits.test.ts` → `reports a violation as an error, not as a warning`                               |
| The existing catalog (1 615 songs) remains valid under these limits                    | —                                             | `src/utils/validate-song-limits.test.ts` → `keeps the current catalog valid` (checked across all 135 packs)                  |

Counter-check: `npm run validate-catalog` reports **0 schema errors**, 0 duplicate
groups, 0 missing years.

### 4.5 Security headers (configuration present — see the limitation in 4.6)

In `next.config.ts:24-59` the following are defined:

`Content-Security-Policy`, `X-Content-Type-Options: nosniff`,
`Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY`,
`Permissions-Policy` (camera only for the own origin),
`Strict-Transport-Security`, `Cross-Origin-Opener-Policy`,
`X-DNS-Prefetch-Control`.

The CSP allows exactly the origins that the code uses (derivation in section 6).
Checked in `src/config/security-headers.test.ts`: `sets the minimum header baseline`,
`sets a CSP with all expected directives`, `allows exactly the media origins
documented in the code`, `contains no wildcard and no unsafe object-src`.

### 4.6 What the security headers do **not** achieve (important)

The project state is a **static export** (`next.config.ts:64` `output: 'export'`)
that is hosted on GitHub Pages. Next.js does not apply `headers()` in this mode.
That is not an assumption but a warning from Next.js itself. The build
(`npx next build`, Next.js 16.4.3) provides the evidence twice:

```
▲ Next.js 16.4.3 (Turbopack)
⚠ Specified "headers" will not automatically work with "output: export".
  See more info here: https://nextjs.org/docs/messages/export-no-custom-routes
...
  Finalizing page optimization ...
⚠ rewrites, redirects, and headers are not applied when exporting your
  application, detected (headers).
  See more info here: https://nextjs.org/docs/messages/export-no-custom-routes
```

The source of the installed version contains the same warning:

```
node_modules/next/dist/server/config.js:477
_log.warn('Specified "headers" will not automatically work with "output: export".
  See more info here: https://nextjs.org/docs/messages/export-no-custom-routes');
```

**Consequence:** On **GitHub Pages** the headers are **not effective** and
never will be — the host has no configuration surface for response headers.
The effective protection there is the code itself (token gate, allowlist,
validation) — not the HTTP header.

**On Cloudflare Pages they are delivered.** The decision is
[`docs/adr/ADR-0010-hosting-on-cloudflare-pages.md`](docs/adr/ADR-0010-hosting-on-cloudflare-pages.md);
the runbook is
[`docs/deployment/CLOUDFLARE.md`](docs/deployment/CLOUDFLARE.md). The list of
headers has **one** source, `config/security-headers.mjs`:

- the Next.js server reads it (`next.config.ts`),
- `scripts/generate-cloudflare-headers.mjs` writes it into `public/_headers`,
  which Cloudflare Pages reads from the static directory,
- `npm run check:cloudflare-headers` compares the two and is a gate in the CI,
  so the two hosts cannot drift apart.

**One directive exists only because of the shared base:** the
Content-Security-Policy contains `'wasm-unsafe-eval'`. Without it the browser
refuses to compile the WebAssembly module of the Rust core and the game does
not start. It is the only relaxation, and it applies to the module that the
shell loads — nothing else is executed from it.

---

## 5. What is **not** secured

This list is the honest other side of section 4.

1. **No server-side admin API (F-01 closed by removal).** The former `src/admin-api/**` module was removed under [`docs/cr/CR-0002-admin-api-entscheidung.md`](docs/cr/CR-0002-admin-api-entscheidung.md) (Option B). Anyone who changes the catalog does so via files in the repository.

2. **The headers are not delivered (F-05).** See 4.6.

3. **The game state is manipulable by the user (F-15).** `localStorage` belongs to
   the user. Score, player names, XP, game mode and round number can be set
   freely. A server that validates the state does not exist — that would be a
   server and therefore a different product.
   _Not persisted_ on the other hand are `currentSong`, `currentAnswers` and
   `roundHistory` (see `partialize` in `src/stores/game-store.ts:620-637`), so the
   anti-spoiler protection **cannot** be circumvented via a restart.

4. **The QR input is not limited (F-06).** `parseQrIntent` passes session code,
   pack ID and player names on unfiltered; there is no length limit and no format
   check for `?session=` and `?pack=`.
   _Deliberately not fixed:_ The file `src/utils/qr-intent.ts` was outside the
   approved scope in this work order. The fix is small (length limits in
   `parseQrIntent`), but it belongs in the same commit as the change that calls
   the scanner.

5. **The report function transmits device data (F-07).** "Report missing link"
   writes a random device ID (`phomu-device-id`) into `localStorage` and builds a
   payload from song ID, title, artist, pack, provider, time zone, locale, region
   and device ID (`src/components/game/MusicPlayer.tsx`, key `DEVICE_KEY` and
   `REPORT_KEY`, payload `issuePayload`). This payload goes to GitHub (issue
   form), not to a Phomu server. It is a transfer triggered by the user, but it
   contains more than the "technical metadata" named in the privacy notice. The
   privacy notice was therefore adjusted accordingly.

6. **The dependencies of the development environment are not clean (F-09).**
   `npm audit --omit=dev` reports 0 vulnerabilities — the delivered app is
   therefore clean. With dev dependencies `npm audit` reports 14 findings
   (9 high) in `vite`, `launch-editor` and `zod`. These tools only run on the
   developer's machine, not in the delivered app.

7. **The CI does not check the security boundaries (F-13).** `.github/workflows/deploy.yml`
   builds and deploys, but runs neither `npm test`, `npm run lint`,
   `npm run typecheck` nor `npm audit`. An earlier version of this document
   named "CI mandatory checks: `npm audit`, secret scanning, SAST" — that was
   **not** covered by the repository at the time of measurement and has therefore
   been removed here.

8. **There is no authentication, no authorization and no multi-tenancy** — for a
   local party game without a server that is not needed either.

9. **The headers are not bound to a gate.** The test
   `src/config/security-headers.test.ts` proves the _configuration_, not the
   _delivery_. Only when the operation switches to a Next server or to a host
   that supports headers does this become an effective measure.

---

## 6. Derived CSP origins

The list is **derived from the code**, not from memory. Every line names the
location.

| Origin                      | Purpose                                                  | Location                                                                                                                        |
| --------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `https://www.youtube.com`   | Iframe API script (`https://www.youtube.com/iframe_api`) | `src/components/game/MusicPlayer.tsx`, `loadApi()` (`tag.src`)                                                                  |
| `https://www.youtube.com`   | Embed frame in the browse list                           | `src/components/browse/SongCard.tsx`, `src={`https://www.youtube.com/embed/${song.links.youtube}…`}`                            |
| `https://www.youtube.com`   | Player frame created by the iframe API                   | `src/components/game/MusicPlayer.tsx`, `new window.YT.Player(…, { playerVars: { host: … } })`                                   |
| `https://music.youtube.com` | alternative player domain (switch "Music")               | `src/components/game/MusicPlayer.tsx`, state `activeDomain` + `toggleDomain()`                                                  |
| `https://open.spotify.com`  | Spotify embed frame                                      | `src/components/game/MusicPlayer.tsx`, `src={`https://open.spotify.com/embed/track/${spotifyTrackId}…`}`                        |
| `https://music.amazon.com`  | Amazon Music embed frame                                 | `src/components/game/music/ProviderPlayers.tsx`, `src={`https://music.amazon.com/embed/${amazonTrackId}/?marketplaceId=A1PA6795UKMFR9&musicTerritory=DE`}`              |
| `https://p.scdn.co`         | Spotify preview audio (`<audio src=…>`)                  | `src/components/game/MusicPlayer.tsx`, `<audio src={spotifyFreePreview}>`; host from the catalog, e.g. `src/data/songs/E4.json` |
| `https://music.amazon.com`  | Amazon Prime preview audio (`<audio src=…>`)             | `src/components/game/MusicPlayer.tsx`, `<audio src={amazonPrimePreview}>`                                                       |

**Deliberately not included:**

- `https://music.apple.com` — Apple Music is only a **link** in the catalog
  (`links.appleMusic`, e.g. `src/data/songs/*.json`), there is no Apple embed in
  the code (`src/config/game-config.ts:26` lists `'apple-music'` as "future"). The
  origin is therefore not needed for `frame-src`. If the Apple embed is added
  later, the CSP **must** be extended.
- `https://github.com` — only as the target of the user-triggered report and issue
  links (`src/components/game/MusicPlayer.tsx`, `window.open(issueUrl…)`), not a
  request of the page itself.
- `'unsafe-eval'` — is not needed anywhere.
- `*` — nowhere.

**Why `script-src 'unsafe-inline'`:** Next.js injects inline scripts for the RSC
payload during the static export (`out/*.html`, `<script id="_R_">`). A static
export cannot deliver per-request nonces. The inline part of the CSP can
therefore not be avoided. The protection against XSS in this app is **React** (all
text output is escaped), not the CSP. That is an honest classification, not a
whitewash.

---

## 7. Reporting a vulnerability

Please do **not** publish exploit details in a public issue. Two ways are possible:

1. **Private message to the owner** via the repository
   (<https://github.com/mazer666/Phomu>) — for vulnerabilities that are supposed to
   be fixed before publication.
2. **Issue in the repository**
   (<https://github.com/mazer666/Phomu/issues>) — for everything that is not
   confidential: errors in the validation, gaps in the documentation, suggestions
   for improvement. Issues are public.

A meaningful report contains:

- the affected route or component (with file and line),
- reproducible steps,
- which trust boundary is violated (see section 2),
- the impact,
- a mitigation proposal, if available.

For privacy requests see `PRIVACY.md`, section 8.

---

## 8. Supported versions and patch policy

Phomu is at version state `0.1.0` (`package.json`) and has not been released yet.

| State                          | Status             |
| ------------------------------ | ------------------ |
| `main` / current release state | Maintained         |
| Older states, branches, forks  | **Not** maintained |

**Patch policy**

- **Security vulnerabilities with an impact on delivered data** (catalog, game
  state) are fixed before feature work.
- **Documentation gaps** (this document, `PRIVACY.md`) are corrected with the
  next release.
- There is **no** LTS commitment and **no** public support contract — the project
  is an open source prototype without an operator SLA.

**Dependencies**

`npm audit --omit=dev --audit-level=moderate` is part of
`scripts/local-ci.sh` (step 8) and was green on 2026-10-25 (0 findings).
The CI in `.github/workflows/deploy.yml` does **not** run the audit — that is an
open gap (section 5, item 7).

---

## 9. Hard limits of the hardening — what a gate does **not** prove

| Gate                                 | What it does **not** prove                                                                                                  |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Security headers in `next.config.ts` | That the headers are **delivered**. With `output: 'export'` they are not. See section 4.6.                                  |
| Hard limits in the validator         | No check of the **contentual** correctness of a song (title, lyrics, links). The validator checks form and size, not truth. |
| `npm audit --omit=dev`               | No statement about the dev dependencies (there are 14 findings there).                                                      |

---

## 10. Further documents

- `PRIVACY.md` — which data flows, where it is stored, how to delete it.
- `src/app/privacy/page.tsx`, `src/app/terms/page.tsx` — the version that the user
  reads in the browser.
- `ARCHITECTURE.md` §6.1 — the admin API boundary and its (missing) reachability.
- [`docs/cr/CR-0002-admin-api-entscheidung.md`](docs/cr/CR-0002-admin-api-entscheidung.md) — the decision template for the fate of the admin API (wire it up or remove it) and the condition under which the decision falls.
- `REQUIREMENTS.md`, gap **GAP-030** — the same state in the requirement catalogue.
- `specifications/archive/full_audit_2026-04-02_archivstand_2026-10-25.md` §5 —
  the security audit the open points come from.
