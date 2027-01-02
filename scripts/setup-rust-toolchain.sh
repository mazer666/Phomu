#!/usr/bin/env bash
# Prepares the pinned Rust toolchain of the project on a build machine.
#
# WHY THIS EXISTS
#   The build machines of the project carry **two** Rust installations: a
#   package manager build (Homebrew) and a rustup build. Only the rustup
#   build knows the targets that the project needs — the WebAssembly target
#   of the web shell and the Android targets of the Android shell. The
#   package manager build answers a build for those targets with
#
#       error[E0463]: can't find crate for `core`
#       note: the `wasm32-unknown-unknown` target may not be installed
#
#   and it does that **silently**, because the command itself succeeds.
#   `scripts/build-wasm.mjs` resolves the right cargo for this reason; the
#   raw `cargo` invocations of the workflows did not, and the CI failed in
#   the step `cargo clippy --target wasm32-unknown-unknown`.
#
# WHY THE VERSION IS NOT WRITTEN HERE
#   The version lives in `rust-toolchain.toml` — one place, and the file is
#   the pin of the whole repository. This script reads it and installs that
#   toolchain, its components and its targets.
#
# WHY THE SCRIPT IS USED BY EVERY WORKFLOW
#   Nine places of the workflows need the same preparation. A copy of the
#   commands in nine places is nine places that can drift.
#
# Usage:
#   scripts/setup-rust-toolchain.sh [target …]
#
#   The arguments are the **additional** targets of the job; the WebAssembly
#   target is always added.
#
# Environment:
#   CARGO_HOME   the home of the rustup installation (default: $HOME/.cargo)
#   GITHUB_PATH  the file of the runner that collects the PATH of the next
#                steps — the rustup installation is put in front of it
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

CARGO_HOME_DIR="${CARGO_HOME:-$HOME/.cargo}"
RUSTUP="$CARGO_HOME_DIR/bin/rustup"

if [ ! -x "$RUSTUP" ]; then
  echo "no rustup at $RUSTUP — this machine has no rustup installation." >&2
  echo "install it with: curl --proto '=https' --tlsv1.2 -sSf https://sh.rustup.rs | sh" >&2
  exit 1
fi

# The pinned channel of the repository.
CHANNEL="$(sed -n 's/^channel = "\(.*\)"$/\1/p' rust-toolchain.toml)"
if [ -z "$CHANNEL" ]; then
  echo "rust-toolchain.toml names no channel — the pin of the version is broken." >&2
  exit 1
fi

# The WebAssembly target of the web shell and the additional targets of the
# job — the Android targets for the Android shell.
TARGETS="wasm32-unknown-unknown"
for target in "$@"; do
  TARGETS="$TARGETS $target"
done

echo "the rustup installation: $RUSTUP"
echo "the pinned toolchain:    $CHANNEL"
echo "the targets:            $TARGETS"

# WHY the installation happens explicitly: the file of the repository names
# the channel and the WebAssembly target, but a toolchain that was installed
# before the file existed carries neither the components nor the target.
"$RUSTUP" toolchain install --profile minimal "$CHANNEL"
"$RUSTUP" component add rustfmt clippy --toolchain "$CHANNEL"

# WHY the targets are added one by one: `rustup target add` takes one target
# per call.
for target in $TARGETS; do
  "$RUSTUP" target add "$target" --toolchain "$CHANNEL"
done

# WHY the PATH is changed here and not in the job: every step of a job is a
# new shell, and the PATH of the next steps comes from this file.
if [ -n "${GITHUB_PATH:-}" ]; then
  echo "$CARGO_HOME_DIR/bin" >> "$GITHUB_PATH"
fi

echo "the toolchain is ready:"
"$RUSTUP" run "$CHANNEL" rustc --version
