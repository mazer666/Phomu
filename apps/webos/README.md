# Phomu on LG webOS

The package of Phomu for an LG television with webOS 6.0 or newer.

The package carries the **shared ten-foot shell** (`apps/tenfoot`), the module
of the base, the catalogue and the two translations. It contains no rule of
the game: every decision comes from the base through the WebAssembly bridge
(`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-114`, `SHELL-121`).

## 1. What is in the package

| File inside the archive | What it is                                                             |
| ----------------------- | ---------------------------------------------------------------------- |
| `manifest.json`         | the manifest of the webOS application (`de.phomu.webos`)               |
| `index.html`            | the entry point: it loads the shell, the translation and the catalogue |
| `icons/icon.png`        | the icon of the launcher, 192 px                                       |
| `icons/largeIcon.png`   | the icon of the launcher, 512 px                                       |
| `tenfoot.js`            | the ten-foot shell as an ES module                                     |
| `phomu_core_bg.wasm`    | the module of the base (`platform/phomu-wasm`)                         |
| `catalogue.json.gz`     | the compressed catalogue of the base                                   |
| `strings.de.json`       | the German translation of the shell                                    |
| `strings.en.json`       | the English translation of the shell                                   |

The shell picks the language of the television (`navigator.language`) and
loads the matching translation. There is no network and no account: the
application is served out of the package.

The input model of the platform — the keys of the Magic Remote, the focus
behaviour, the back key and the way the application leaves the foreground —
is declared in [`INPUT-MODEL.md`](INPUT-MODEL.md) (`PLAT-124`).

## 2. How it is built

```bash
npm run build:wasm                 # the module of the base (once per commit)
npm run build:catalogue            # the catalogue of the base (once per commit)
node apps/tenfoot/build.mjs        # the shell, the module, the catalogue, the translations
node apps/webos/scripts/generate-icons.mjs   # the icons of the manifest
node apps/webos/scripts/build-ipk.mjs         # apps/webos/build/phomu-webos.ipk
```

The archive is written by `apps/webos/scripts/build-ipk.mjs`: the entries are
sorted, every entry carries the same fixed timestamp and the compression has a
fixed level. Two builds of the same inputs therefore produce the same bytes
and the same checksum.

The icons are written by `apps/webos/scripts/generate-icons.mjs` — real PNG
files with the signature, the chunks and the checksum of the format, not
renamed images.

## 3. How it is installed on a television

The installation runs over the **developer mode** of the television
(`docs/guides/INSTALL-SMART-TV.md` § 3):

1. Install the _Developer Mode_ application from the LG Apps store of the
   television and switch the developer mode on.
2. Install the webOS CLI on the computer and connect the television:

   ```bash
   ares-setup-device        # "add" → name, IP address, port 9922, user "prisoner"
   ares-novacom --device tv2 --getkey
   ares-device --system-info --device tv2
   ```

3. Install and start the package:

   ```bash
   ares-install --device tv2 apps/webos/build/phomu-webos.ipk
   ares-launch --device tv2 de.phomu.webos
   ```

## 4. The signature

The signature of the package belongs to the LG developer account of the
project and is not part of the repository (`docs/adr/ADR-0011-smart-tv-tracks-and-package-formats.md`,
rule 6). The build in this repository therefore writes an **unsigned**
package, and the release pipeline signs it with the vendor toolchain.

`apps/webos/scripts/verify-signature.sh` documents and checks that path:

```bash
apps/webos/scripts/verify-signature.sh apps/webos/build/phomu-webos.ipk
```

Without the webOS SDK the script stops with a clear message and a non-zero
exit code — it never prints a false _ok_.

## 5. What is **not** proven here

| Claim                                            | State on this machine                                                                                                                                                                                                                                                                      |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The journey of the game with the remote          | **proven** — `apps/webos/tests/remote_journey.spec.ts` runs the real shell against the real module of the base and the real catalogue                                                                                                                                                      |
| The solution is not in the DOM before the reveal | **proven** — the negative test of the same file                                                                                                                                                                                                                                            |
| The package is a valid zip container             | **proven** — the archive is read back by the reader of `apps/webos/scripts/lib/zip.mjs` and by `unzip`                                                                                                                                                                                     |
| The signature of the package                     | **NOT RUN** — the webOS SDK (`ares-package`, `ares-novacom`) is not installed on this machine                                                                                                                                                                                              |
| The installation on a television                 | **NOT RUN** — no LG television is available in this environment                                                                                                                                                                                                                            |
| The rendering on a television                    | **NOT RUN** — no television, no webOS browser; the shell is verified in jsdom                                                                                                                                                                                                              |
| The playback of the song                         | **NOT RUN** — the shell renders the question and the answers; the playback of the media is not part of the ten-foot shell                                                                                                                                                                  |
| The projector surface as a second screen         | **NOT BUILT** — the shared shell has no projector phase (its contract has none). Every screen of the shell carries no solution before the reveal, so a projector surface rendered by the shell is spoiler-free; a second window with its own session would be an extension of the contract |
| The back key of the Magic Remote (`popstate`)    | **NOT RUN** — no webOS browser is available in this environment                                                                                                                                                                                                                            |
