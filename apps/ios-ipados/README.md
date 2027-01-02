# The Swift shell of Phomu — iOS, iPadOS and macOS

This package is the **shell** of the Apple track: the SwiftUI application for
iPhone and iPad, and the shared part of the macOS application.

It contains **no rule of the game**. It renders what the core decides, forwards
the action of the player to the core and shows the result (`SHELL-114`).

## What is in here

| Path                                     | What it is                                                               |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| `Sources/PhomuShell`                     | The shell: the controller, the lobby, the screens, the texts, the themes |
| `Sources/PhomuApp`                       | The application entry point of the iOS/iPadOS track                      |
| `PhomuTests`                             | The journey test of the core journey (`completesOneRound`)               |
| `scripts/generate-bindings.sh`           | Regenerates the Swift bindings of the bridge                             |
| `scripts/generate-strings.mjs`           | Projects the translation of the product into the bundle of the shell     |
| `scripts/generate-config-projection.mjs` | Projects the game constants of the core into the shell                   |
| `scripts/generate-theme-tokens.mjs`      | Projects the theme tokens of the product into the shell                  |
| `scripts/build-catalogue.sh`             | Builds the catalogue artefact of the release                             |

The macOS application lives in [`apps/macos`](../macos) and uses this package as
its library — the two shells are one shell family (`SHELL-105`, `SHELL-106`).

## The rules the shell follows

- **No business rule** (`SHELL-114`). The core decides the song, the points
  and the end of the game. The shell forwards and renders.
- **No spoiler before the reveal** (`CORE-106`). The question screen shows the
  censored hints and the choices of the base — never the title, the artist,
  the cover or the year of the song. The journey test asserts this negatively.
- **One translation** (`SHELL-110`). Every visible text comes from the
  translation of the product (`src/i18n/locales/`). The shell has no text of
  its own; the projection is generated.
- **One catalogue artefact** (`SHELL-115`, `SHELL-116`). The shell reads the
  artefact of the release and hands the bytes to the core unchanged.

## The build

The build needs the Rust library of the core, because the shell links it
through the bridge:

```bash
# 1. the Rust library of the core (once per build)
cargo build --package phomu-ffi --lib

# 2. the shell
cd apps/ios-ipados
swift build
swift test
```

The directory of the Rust library can be pointed elsewhere with the variable
`PHOMU_RUST_LIBRARY_DIRECTORY` (a release build, a CI cache).

**The toolchain.** The build needs the toolchain of Xcode — the Command Line
Tools alone do not ship the `SwiftUIMacros` plugin that `@State` needs. On a
machine with Xcode installed:

```bash
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer swift build
```

## The iOS build

The iOS/iPadOS **application bundle** is built by Xcode (the package builds the
shell and the application entry point; the bundle, the signing and the archive
are Xcode's work). A compile of the shell for the iOS SDK looks like this:

```bash
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer \
  xcrun --sdk iphoneos swift build \
    --package-path apps/ios-ipados \
    -Xswiftc -target -Xswiftc arm64-apple-ios17.0 \
    -Xswiftc -sdk -Xswiftc "$(xcrun --sdk iphoneos --show-sdk-path)"
```

## The catalogue artefact

```bash
apps/ios-ipados/scripts/build-catalogue.sh
```

The artefact is build output — it is not committed.
