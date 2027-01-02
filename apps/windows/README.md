# Phomu on Windows

The desktop shell of Phomu for a Windows system — the separate deliverable of
track 5 (`docs/spec/REQUIREMENTS-PLATFORM.md`, `SHELL-107`).

The shell is the same shell as the Linux one: an egui window on the shared
core. It draws the view model of the base and hands it the choice of the
player; it contains no rule of the game (`SHELL-114`).

## 1. The source of the shell

The code of the shell lives in the Linux crate and is included by this crate
through the attribute `#[path]` (`apps/windows/src/lib.rs`). The share creates
no Cargo dependency between the two shells — a shell must not depend on
another shell (`docs/design/BUILD-CONTRACT.md` § 1.1) — and the boundary gate
knows only the Cargo edges of the workspace.

## 2. What is in the package

| File inside the MSIX      | What it is                                 |
| ------------------------- | ------------------------------------------ |
| `Phomu.exe`               | the program of the shell                   |
| `AppxManifest.xml`        | the manifest of the application            |
| `Assets/*.png`            | the icons of the application               |
| `catalogue.json.gz`       | the compressed catalogue of the base       |
| `catalogue.manifest.json` | the manifest with the hash of the artefact |

The shell reads the catalogue artefact of the release, verifies its hash
against the manifest and hands the content to the bridge — the shell itself
never parses catalogue JSON (`SHELL-115`).

## 3. How it is built

```bash
# the catalogue of the base (once per commit)
npm run build:catalogue

# the program of the shell
cargo build --release -p phomu-windows

# the package — needs a Windows system with the Windows SDK
node apps/windows/scripts/build-msix.mjs
```

The script stops with a message that names the tool when `makeappx.exe` or
`signtool.exe` is missing or when the host is no Windows system; it writes no
file in that case.

The signature of the package needs the code-signing certificate of the
publisher. The certificate belongs to the owner of the product and it is not
part of the repository; the script names it with the environment variable
`PHOMU_MSIX_CERTIFICATE` and reads the password of the certificate from
`PHOMU_MSIX_CERTIFICATE_PASSWORD`. The script stops with a message when the
certificate is missing — a package without a signature is not a package.

## 4. How it is started

```bash
cargo run -p phomu-windows -- --catalogue public/data --language en
```

The options are:

| Option        | What it does                                        |
| ------------- | --------------------------------------------------- |
| `--catalogue` | the directory that holds the catalogue artefact     |
| `--language`  | `de` or `en`; without it the language of the system |

## 5. The keyboard

The shell is fully operable with the keyboard (`PLAT-104`): `↑` and `↓` move
the focus, `Enter` and `Space` act, the number keys pick an option directly
and `Esc` returns to the lobby.

## 6. The tests

```bash
cargo test -p phomu-windows
```

`tests/core_journey.rs::completes_one_round` plays one round against the real
core and the real catalogue of the repository and proves that the question
carries no title of the song (`CORE-106`, `SHELL-117`).
