# Phomu on Samsung Tizen

The Tizen package of Phomu: a **web application** (`type="web"`) that runs on
a Samsung television with Tizen 5.0 or newer.

The package carries the ten-foot shell, the WebAssembly module of the rules of
the game, the catalogue and the translations. **Everything is inside the
package** — the television plays the game without an internet connection
(`SHELL-116`, `PERF-107`).

## The requirement

| ID          | What it means here                                                       |
| ----------- | ------------------------------------------------------------------------ |
| `SHELL-122` | The Tizen shell: a web application with the D-pad of the remote.         |
| `SHELL-123` | A signed package in the native format of the platform (`.tpk` / `.wgt`). |
| `SHELL-116` | The shell works without a network.                                       |
| `PLAT-103`  | The game is operable with the remote alone.                              |
| `CORE-106`  | No title, artist, year or cover is in the DOM before the reveal.         |
| `REL-119`   | One signing profile per platform; the key never enters the repository.   |
| `REL-120`   | The signature is verified before the publication.                        |
| `PERF-106`  | The size of the artefact is measured and reported.                       |

Sources: [`../../docs/spec/REQUIREMENTS-PLATFORM.md`](../../docs/spec/REQUIREMENTS-PLATFORM.md),
[`../../docs/adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../../docs/adr/ADR-0011-smart-tv-tracks-and-package-formats.md),
[`../../docs/guides/INSTALL-SMART-TV.md`](../../docs/guides/INSTALL-SMART-TV.md).

## The files

| Path                              | What it is                                                                                          |
| --------------------------------- | --------------------------------------------------------------------------------------------------- |
| `tizen/tizen-manifest.xml`        | The manifest: id `de.phomu.tizen`, version `1.0.0`, type `web`, minimum Tizen `5.0`.                |
| `tizen/index.html`                | The entry page. It loads three scripts and mounts the shell.                                        |
| `tizen/boot.js`                   | The start of the game: it loads the shell, the catalogue and the translations and mounts the shell. |
| `tizen/icons/icon.png`            | 117 × 117 px — the icon in the application list of the television.                                  |
| `tizen/icons/largeIcon.png`       | 512 × 512 px — the icon of the store listing.                                                       |
| `scripts/generate-icons.mjs`      | Writes both icons as real PNG files.                                                                |
| `scripts/build-wgt.mjs`           | Writes the unsigned web application `build/phomu-tizen.wgt`.                                        |
| `scripts/build-tpk.mjs`           | Writes the signed package `build/phomu-tizen.tpk` — needs the signing tool.                         |
| `scripts/verify-signature.sh`     | Verifies the signature of a package with the signing tool.                                          |
| `scripts/lib/zip.mjs`             | The deterministic zip container of the package formats.                                             |
| `scripts/lib/package-content.mjs` | The content of the package and where every file comes from.                                         |
| `tests/remote_journey.spec.ts`    | The journey with the remote alone, the spoiler negative test and the packaging test.                |

The shell itself is **not** part of this directory: it lives in
[`../tenfoot/`](../tenfoot/) and is built by
[`../tenfoot/build.mjs`](../tenfoot/build.mjs). The build of the package calls
that build, when the shell is not built yet.

## The build

```bash
cd apps/tizen
node scripts/build-wgt.mjs   # → build/phomu-tizen.wgt
node scripts/build-tpk.mjs   # → build/phomu-tizen.tpk (needs the signing tool)
```

The `.wgt` is written **deterministically**: the entries are sorted, every
entry carries the same timestamp and the compression is fixed. Two builds of
the same sources produce the same bytes and therefore the same SHA-256
checksum. The script prints the path, the size and the checksum.

The `.tpk` needs the signing tool of the Tizen Studio (`tizen-signing`) and
the certificate profile of a Samsung account — the author certificate and the
distributor certificate. **Without the tool the script stops and writes no
file**: a file called `.tpk` that carries no signature cannot be installed
and would be a broken promise.

```bash
export PHOMU_TIZEN_SIGNING=/path/to/tizen-signing   # the tool of the Tizen Studio
export PHOMU_TIZEN_PROFILE=/path/to/profile.p7s       # the profile of the Samsung account
node scripts/build-tpk.mjs
```

## The installation on a television

The complete guide is
[`../../docs/guides/INSTALL-SMART-TV.md`](../../docs/guides/INSTALL-SMART-TV.md)
§ 4. In short:

1. Switch the television into **developer mode**
   (Settings → Support → Software Management → Developer Mode, or the code
   `12345` in the "Apps" panel).
2. Connect the television and the computer with a network; find the address
   of the television in the "Apps" panel → Settings → Network.
3. Install the package with the Tizen Studio ("Run on device") or with the
   debugging tool of the platform:

   ```bash
   sdb install build/phomu-tizen.tpk
   ```

4. Start the application from the application list of the television.

## The verification of the signature

```bash
apps/tizen/scripts/verify-signature.sh apps/tizen/build/phomu-tizen.tpk
```

The script verifies with the signing tool of the vendor. **When the tool is
not installed, the script fails with a message that names the tool** — it
never answers "ok" without a verification.

## What is **not** proven here

| Point                                    | State                                                                                                                                                              |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The installation on a Samsung television | **NOT RUN** — there is no television in this environment.                                                                                                          |
| The signed `.tpk`                        | **NOT RUN** — the signing tool of the Tizen Studio is not installed here.                                                                                          |
| The verification of a signature          | **NOT RUN** — the same reason.                                                                                                                                     |
| The game on the television               | **NOT RUN** — the journey is proven in the test with the real shell, the real base and the real catalogue, on the desktop.                                         |
| The size budget of the track             | **NOT SET** — `PERF-106` wants a budget per track; the accepted documents name none for Tizen. The measured size is in the table below.                            |
| The web engine of Tizen 5.0              | **OPEN** — the shell is built as an ES module (`apps/tenfoot/build.mjs`), and the web engine of Tizen 5.0 predates the module syntax. See "The open points" below. |

The measured size of the artefact (the command is in
[`../../docs/releases/RELEASE-SMART-TV.md`](../../docs/releases/RELEASE-SMART-TV.md)):

| Artefact                | Size            | SHA-256                                                            |
| ----------------------- | --------------- | ------------------------------------------------------------------ |
| `build/phomu-tizen.wgt` | 1,163,464 bytes | `58ebddba64ba0ea08bac4976d25a19dcc36d8cbcce3235d9f2832b65301c1d32` |

Measured on 2027-01-01 with `node apps/tizen/scripts/build-wgt.mjs`. The build
prints the current values; the checksum changes when the shell, the module of
the base or the catalogue changes.

## The open points

1. **The minimum version of the platform.** The manifest declares
   `required_version="5.0"`, because the track `T2b` starts at Tizen 5.0
   ([`../../docs/adr/ADR-0011-smart-tv-tracks-and-package-formats.md`](../../docs/adr/ADR-0011-smart-tv-tracks-and-package-formats.md))
   and the module of the base needs WebAssembly. The shared shell is built as
   an **ES module** (`apps/tenfoot/build.mjs`), and the web engine of Tizen 5.0
   knows no module syntax — it is based on a browser generation that predates
   it. Either the shell also ships a bundle for the older engines, or the
   minimum version of the track moves to Tizen 5.5. The package of this
   directory follows the shell as it is built.
2. **The budget of the track.** `PERF-106` wants a budget for the artefact of
   every track before the artefact exists. The accepted documents name none for
   Tizen; the measured size above is the input for that decision.
3. **The arguments of the signing tool.** The script calls the tool of the
   Tizen Studio as
   `tizen-signing --profile <profile.p7s> --output <package.tpk> <app.wgt>`.
   The arguments differ between the versions of the Tizen Studio; the call
   lives in one place (`scripts/build-tpk.mjs`, `signingArguments()`), and it
   has to be checked against the installed version before the first release.

## The rules this package follows

- **No network.** Every file is inside the package (SHELL-116).
- **No text of the interface in the code.** The texts come from
  `src/i18n/locales/`, flattened by the build of the shell into
  `strings.<language>.json`.
- **No rule of the game in the shell.** The rules come from the
  WebAssembly module of the base.
- **No secret in the repository.** The certificate profile and the private key
  stay in the secret store of the release manager (REL-119).
- **No new dependency.** The zip container is written by
  `scripts/lib/zip.mjs`.
