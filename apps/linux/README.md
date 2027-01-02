# Phomu on Linux

The desktop shell of Phomu for a Linux system with X11 or Wayland.

The shell is a thin egui window on the shared core: it draws the view model
of the base and hands it the choice of the player. It contains no rule of the
game — every decision comes from the core (`docs/spec/REQUIREMENTS-PLATFORM.md`,
`SHELL-114`, `SHELL-115`).

## 1. What is in the package

| File inside the AppImage               | What it is                                 |
| -------------------------------------- | ------------------------------------------ |
| `usr/bin/phomu-linux`                  | the program of the shell                   |
| `usr/bin/catalogue.json.gz`            | the compressed catalogue of the base       |
| `usr/bin/catalogue.manifest.json`      | the manifest with the hash of the artefact |
| `usr/share/applications/phomu.desktop` | the entry of the menu of the system        |
| `usr/share/icons/phomu/phomu.png`      | the icon of the application                |

The shell reads the catalogue artefact of the release, verifies its hash
against the manifest and hands the content to the bridge — the shell itself
never parses catalogue JSON (`SHELL-115`).

## 2. How it is built

```bash
# the catalogue of the base (once per commit)
npm run build:catalogue

# the program of the shell
cargo build --release -p phomu-linux

# the package — needs a Linux host and the AppImageKit
node apps/linux/scripts/build-appimage.mjs
```

The script stops with a message that names the tool when `appimagetool` is
missing or when the host is no Linux system; it writes no file in that case.

## 3. How it is started

```bash
cargo run -p phomu-linux -- --catalogue public/data --language de
```

The options are:

| Option        | What it does                                        |
| ------------- | --------------------------------------------------- |
| `--catalogue` | the directory that holds the catalogue artefact     |
| `--language`  | `de` or `en`; without it the language of the system |

Without `--catalogue` the shell reads the artefact from the directory of the
program — that is where the AppImage puts it.

## 4. The keyboard

The shell is fully operable with the keyboard (`PLAT-104`):

| Key               | What it does                     |
| ----------------- | -------------------------------- |
| `↑` / `↓`         | moves the focus over the options |
| `Enter` / `Space` | the action of the screen         |
| `1` … `9`         | picks the option directly        |
| `Esc`             | returns to the lobby             |

The journey of a round is: the lobby (`Enter` starts the game), the question
(the player picks an option), the reveal (`Enter` shows the points of the
round), the standings (`Enter` draws the next round).

## 5. The tests

```bash
cargo test -p phomu-linux
```

`tests/core_journey.rs::completes_one_round` plays one round against the
real core and the real catalogue of the repository and proves that the
question carries no title of the song (`CORE-106`, `SHELL-117`).
