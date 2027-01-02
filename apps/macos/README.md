# The macOS shell of Phomu

The desktop shell of Phomu for macOS (`SHELL-105`).

It is **the same shell** as the iOS/iPadOS application — the views, the
controller and the texts live in [`apps/ios-ipados`](../ios-ipados) and are
used as a library. This package adds what the desktop needs:

- the **keyboard operation** of the journey (`Sources/PhomuMac/GameKeyboard.swift`),
- the **window** of the application (`Sources/PhomuMacApp`).

The desktop shell contains no rule of the game (`SHELL-114`), keeps the
anti-spoiler rule of the core (`CORE-106`) and takes every visible text from
the translation of the product (`SHELL-110`).

## The keys

| Key       | What it does                                      |
| --------- | ------------------------------------------------- |
| `d`       | Draw the next card                                |
| `1` … `9` | Answer the question with the option at that index |
| `r`       | Reveal the answer of the round                    |
| `n`       | Start the next round                              |

Every action of the journey is reachable with the keyboard alone; the test
`PhomuMacTests/MacJourneyTests.swift` plays a complete round with the keys
only.

## The build

```bash
cargo build --package phomu-ffi --lib   # the Rust library of the core

cd apps/macos
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer swift build
DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer swift test
```

The directory of the Rust library can be pointed elsewhere with the variable
`PHOMU_RUST_LIBRARY_DIRECTORY`.

**The toolchain.** The Command Line Tools alone do not ship the
`SwiftUIMacros` plugin that `@State` needs — the build needs the toolchain of
Xcode.
