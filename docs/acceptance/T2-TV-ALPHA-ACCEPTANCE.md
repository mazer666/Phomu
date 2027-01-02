# Acceptance — T2 (Smart TV: Android TV, Google TV, Fire TV, LG webOS, Samsung Tizen)

**Requirement IDs:** SHELL-104, SHELL-114, SHELL-116, SHELL-121, SHELL-122,
SHELL-123, SHELL-124, PLAT-103, PLAT-124, REL-119, REL-120, REL-121, CORE-002,
CORE-002a, CORE-106, PERF-106, PERF-107
**Build / Commit:** working tree of `main`, the implementation of the television
tracks (the change set of the television programme, commit `22743e6`), the
published release `tv-v0.1.0-alpha.1` (tag on `22743e6`) and the manifest of
the download area on top of it.
**Testing roles:** the implementation of the ten-foot shell and of the two web
packages (ROLE-03, ROLE-04); the Android TV flavour (ROLE-03); the download
area and the release workflow (ROLE-06); the lead wrote the download gate, the
manifest writer and the release workflow.
**Date:** 2027-01-01, measurements between 02:00 and 02:40 CET; the publication
on 2027-01-02.
**Environment:** macOS 27.3.0 (arm64), Node v26.15.1, npm 10.9.3, cargo
1.101.0 (rustup toolchain), Temurin JDK 17.0.21.1 (Homebrew), Android SDK in
`~/Library/Android/sdk` with the NDK 27.3.13750724.

> **Evidence rule — binding.** Every statement below names a command, a test
> name or a file. What was not measured is entered as **NOT RUN** with the
> exact reason — never as passed. There is **no television in this
> environment**: the walkthrough on a device is the open point of this
> acceptance and it is named as such.

---

## 1. Functional

### 1.1 The journey with the remote alone

| Scenario                                                 | Expectation                                                                   | Result     | Evidence                                                                                       |
| -------------------------------------------------------- | ----------------------------------------------------------------------------- | ---------- | ---------------------------------------------------------------------------------------------- |
| The game is played with the remote alone — webOS package | lobby → question → reveal → rounds → standings → end, without a pointer event | **passed** | `apps/webos/tests/remote_journey.spec.ts` — the test counts the pointer events and asserts `0` |
| The game is played with the remote alone — Tizen package | the same                                                                      | **passed** | `apps/tizen/tests/remote_journey.spec.ts` — the pointer counter stays at `0`                   |
| The remote is **sufficient** — the negative test         | a journey that uses only pointer events does not move the shell               | **passed** | the same two files — the phase stays at `lobby`                                                |
| The shell starts a session against the **real** base     | the wasm module and the catalogue of the repository are loaded, not a mock    | **passed** | the two tests load `public/wasm/phomu_core_bg.wasm` and `public/data/catalogue.json.gz`        |

### 1.2 The spoiler guarantee

| Scenario                                              | Expectation                                                         | Result     | Evidence                                                                                                                             |
| ----------------------------------------------------- | ------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Before the reveal, no solution is in the interface    | no title, no artist, no year, no cover in the DOM before the reveal | **passed** | the negative spoiler test of `apps/webos/tests/remote_journey.spec.ts` and of `apps/tizen/tests/remote_journey.spec.ts` (`CORE-106`) |
| The ten-foot shell shows no hint in the Timeline mode | the year is the answer of that mode                                 | **passed** | `apps/tenfoot/src/hints.ts` — the hints of the Timeline mode are not rendered                                                        |

### 1.3 The installation on a television

| Scenario                                 | Expectation                                   | Result      | Evidence                                                                                                                                                        |
| ---------------------------------------- | --------------------------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The installation on an LG television     | the package installs over the developer mode  | **NOT RUN** | no LG television and no webOS SDK in this environment — [`../../docs/guides/INSTALL-SMART-TV.md`](../../docs/guides/INSTALL-SMART-TV.md) § 3 describes the path |
| The installation on a Samsung television | the package installs through the Tizen Studio | **NOT RUN** | no Samsung television and no Tizen Studio in this environment — the installation guide § 4 describes the path                                                   |
| The installation on a Fire TV            | the package installs over ADB                 | **NOT RUN** | no television in this environment — the installation guide § 2 describes the path                                                                               |

---

## 2. Technical

- **Architecture boundaries respected: yes.** The rules stay in the base; the
  shells render. Evidence: `apps/tenfoot/src/core-loader.ts` opens the
  session through the bridge (`src/core/phomu-core.ts`), the mode, the points
  and the answers come from the base — `SHELL-114`. The rules of the
  `apps/tenfoot/src/` directory: no mode list, no point table, no time limit.
- **The catalogue never reaches the presentation in the raw form: yes.** The
  package carries the compressed artefact of the catalogue (the base reads it),
  not the songs — `PERF-107`.
- **The dependency direction: yes.** The shells reach the core only through
  the bridge (`platform/phomu-ffi` for the Android shell, `platform/phomu-wasm`
  for the two web packages) — `docs/design/PLATFORM-ARCHITECTURE.md` § 3.
- **Tests green: yes.** `npm run test` → **140 test files / 937 tests
  passed**; the tests of the television packages join the suite of the
  repository (`vitest.config.ts` collects `apps/**/*.spec.ts`).
- **Typecheck and lint green: yes.** `npm run typecheck` → no output;
  `npm run lint` → no output.
- **The format gate green: yes.** `node scripts/check-format.mjs <the changed
files>` → "All matched files use Prettier code style!".
- **The file size gate green: yes.** `npm run check:file-size` → "✅ Gate
  passed — 0 errors, 0 warning(s)".

### 2.1 The packages

| Track               | Artefact                           |                Size | SHA-256                                                            |
| ------------------- | ---------------------------------- | ------------------: | ------------------------------------------------------------------ |
| `T2a` LG webOS      | `apps/webos/build/phomu-webos.ipk` | **1 161 550 bytes** | `de34c2174aa7093ff54de0e10231acb2f7b6c8c7e4f1e5a9d28e34e613ce2e01` |
| `T2b` Samsung Tizen | `apps/tizen/build/phomu-tizen.wgt` | **1 162 924 bytes** | `64978041b0a9ac54f0b54eb991d0e300e126122828674e13d8d88eb43e9458a7` |

Both builds are deterministic: two consecutive builds produce the identical
checksum — the test `apps/tizen/tests/remote_journey.spec.ts` asserts it.

The parts of the webOS package (`node apps/webos/scripts/build-ipk.mjs`):

| Part                          |   Bytes |
| ----------------------------- | ------: |
| `catalogue.json.gz`           | 863 151 |
| `phomu_core_bg.wasm`          | 692 744 |
| `tenfoot.classic.js`          |  19 310 |
| `strings.de.json`             |  86 684 |
| `strings.en.json`             |  84 693 |
| `icons/largeIcon.png`         |  10 593 |
| `icons/icon.png`              |   3 398 |
| `index.html`, `manifest.json` |   1 962 |

**The size budget of the track is not set** (`PERF-106` wants one per track):
the measured size is above.

### 2.2 The download area

| Check                                                                       | Result     | Evidence                                                                                                                  |
| --------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------- |
| The manifest of the download area exists and is checked                     | **passed** | `public/downloads/releases.json`, `npm run check:download-area` → "✅ The download area carries every published package." |
| The gate turns red when a package has no checksum                           | **passed** | `scripts/check-download-area.test.mjs` — "A package without a checksum turns the gate red (exit code 1)"                  |
| The gate turns red when a platform receives a format it does not accept     | **passed** | the same self-test — "An APK for webOS turns the gate red (exit code 1)"                                                  |
| The gate turns red when a platform is neither published nor pending         | **passed** | the same self-test — exit code 1                                                                                          |
| The gate turns red when the instruction names a section that does not exist | **passed** | the same self-test — exit code 1                                                                                          |
| The download page shows the manifest                                        | **passed** | `src/app/downloads/page.test.ts` — the packages with checksum and links, and the empty state without a download link      |

**The first published release: passed.** The release `tv-v0.1.0-alpha.1` is
public — <https://github.com/mazer666/Phomu/releases/tag/tv-v0.1.0-alpha.1>
(prerelease, published 2027-01-02, target `main`). It carries the three
packages and `checksums.txt`:

| Asset                                 |       Size | SHA-256                                                            | URL status |
| ------------------------------------- | ---------: | ------------------------------------------------------------------ | ---------- |
| `phomu-tv-0.1.0-alpha.1+0.9.0.tv.apk` | 10 672 573 | `0c6821fe86f7175e7c32226cf154d8b2cf80d9e1dacb3ba902a506dc06398831` | **200**    |
| `phomu-webos.ipk`                     |  1 161 550 | `de34c2174aa7093ff54de0e10231acb2f7b6c8c7e4f1e5a9d28e34e613ce2e01` | **200**    |
| `phomu-tizen.wgt`                     |  1 162 924 | `64978041b0a9ac54f0b54eb991d0e300e126122828674e13d8d88eb43e9458a7` | **200**    |

Evidence: `gh release view tv-v0.1.0-alpha.1 --json assets` → the four
uploaded assets with the sizes above; `curl -sL
https://github.com/mazer666/Phomu/releases/download/tv-v0.1.0-alpha.1/checksums.txt`
→ the three checksums of the table — they are the checksums of the manifest
`public/downloads/releases.json`; `curl -s -o /dev/null -w '%{http_code}' -L
<the download URL of every package>` → `200` for all three.

---

## 3. Security and privacy

| Check                                    | Result      | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No account, no advertising, no tracking  | **passed**  | the packages load every file from the package itself — `apps/tizen/tizen/boot.js`, `apps/webos/webos/index.html`; no network request outside the package                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| The signature of a package is verifiable | **partial** | `apps/webos/scripts/verify-signature.sh` and `apps/tizen/scripts/verify-signature.sh` exist and **fail with a comprehensible message** when the tool of the vendor is absent — they never report a success they did not measure. The actual signature of the `.ipk` and of the `.tpk` is **NOT RUN** (no SDK, no Tizen Studio)                                                                                                                                                                                                                                                                                                                                                                                |
| The signature of the `.apk`              | **passed**  | the package of the release is signed: `apksigner verify --print-certs /tmp/phomu-tv-release/phomu-tv-0.1.0-alpha.1+0.9.0.tv.apk` → "Signer #1 certificate DN: CN=Phomu TV Release, OU=Phomu, O=Phomu, L=Vienna, C=AT", "Signer #1 certificate SHA-256 digest: `e7a69d1ab07fd469d79d5550c01af41ea5e9145bf574f4675243ca551294330b`". The key itself lives outside the repository (`~/.phomu/keys/tv-release.keystore`) and is **not** in the commit; since 2027-01-02 it is also in the secrets of the repository (`PHOMU_RELEASE_KEYSTORE`, `PHOMU_RELEASE_KEYSTORE_PASSWORD`, `PHOMU_RELEASE_KEY_ALIAS`, `PHOMU_RELEASE_KEY_PASSWORD` — `gh secret list`), so that a later version carries the same signature |
| The download entry carries the checksum  | **passed**  | `scripts/write-download-manifest.mjs` measures the artefact itself                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| The source travels with the package      | **passed**  | the release publishes the source of the tag; the download entry carries the source URL — `CORE-002a`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

---

## 4. Usability and accessibility

| Check                                 | Result                              | Evidence                                                                                                                                                                                                      |
| ------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The type is legible at three metres   | **passed** (measured in the source) | `apps/tenfoot/src/tenfoot-styles.ts` — the base size of the body text is 28 px                                                                                                                                |
| The focus is visible                  | **passed**                          | the focus ring of 6 px in `apps/tenfoot/src/tenfoot-styles.ts`, the state `data-focused` in `apps/tenfoot/src/tenfoot-view.ts`                                                                                |
| The focus order is linear             | **passed**                          | `focusPath()` in `apps/tenfoot/src/tenfoot-app.ts`; the journey test walks it with the arrow keys                                                                                                             |
| Every text comes from the translation | **passed**                          | the shell receives the flattened translation (`strings.<language>.json`); the packages contain no literal text of the interface — `apps/tizen/tizen/boot.js` takes even its failure text from the translation |

---

## 5. The open points of this acceptance

| Point                                                      | State               | Reason                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------- | ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The walkthrough on a real television (all three platforms) | **NOT RUN**         | there is no television in this environment                                                                                                                                                                                                                     |
| The signature of the `.ipk` and of the `.tpk`              | **NOT RUN**         | the webOS SDK and the Tizen Studio are not installed; the scripts refuse to report a success                                                                                                                                                                   |
| The release key in the repository secret                   | **closed**          | the four secrets are set since 2027-01-02 (`gh secret list`); the encoding is verified — the base64 of the secret decodes byte-identically to `~/.phomu/keys/tv-release.keystore` (SHA-256 `210254bc8298e66212b8330a815a7a6851070f81553812e36b920bf511ac3fa0`) |
| The submission to Google Play                              | **NOT RUN**         | it needs the Play Console account of the owner — `docs/releases/PUBLISHING.md` § 5                                                                                                                                                                             |
| The size budget per track                                  | **not set**         | `PERF-106` wants one; the measured sizes are in § 2.1                                                                                                                                                                                                          |
| The projector as a second screen                           | **not implemented** | the contract of the ten-foot shell has no projector phase; a second window with the same session needs an extension of the contract                                                                                                                            |
| The year in the hints of the Timeline mode                 | **open**            | the base hands out the release year in 88 % of the hints; no shell shows them in that mode today — the change request [`../../docs/cr/CR-0007-timeline-year-hint-leak.md`](../../docs/cr/CR-0007-timeline-year-hint-leak.md) describes the fix                 |

---

## 6. The decision

**Partial acceptance.** The television tracks `T2a` and `T2b` are accepted for
the Alpha stage with the open points of § 5: the code, the packages, the tests
and the download channel exist and are measured; the walkthrough on a
television and the signatures of the two web packages are **not** proven.

The track `T2` (the Android-based televisions) is accepted with the same
restriction — see § 1.3.

The owner decides the release of the first television version; the
publication is prepared and described in
[`../../docs/releases/PUBLISHING.md`](../../docs/releases/PUBLISHING.md).

**The first television version is published** — the owner commissioned the
publication of the three packages, and the release `tv-v0.1.0-alpha.1` is
public since 2027-01-02 (§ 2.2). The publication is a **prerelease**: the
walkthrough on a television and the signatures of the two web packages are
still open (§ 5), and the owner decides about the release key in the
repository secret.
