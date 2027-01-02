#!/usr/bin/env bash
# Regenerates the Swift bindings of the bridge.
#
# WHAT: `uniffi-bindgen` writes the Swift binding set of the core into
# `platform/phomu-ffi/bindings/swift`. The files are a generated artefact and
# are committed like the Kotlin bindings.
#
# WHY the bindings are committed: the shell of a track has to build without
# the toolchain of the base, and the gate of the bridge surface compares the
# exported surface with the committed bindings.
#
# WHY the script restores `Cargo.lock`: the build of the bridge touches the
# lock file of the workspace, and that file belongs to the worker of the
# Rust workspace.
#
# Usage:
#   apps/ios-ipados/scripts/generate-bindings.sh
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
OUT_DIR="$ROOT/platform/phomu-ffi/bindings/swift"

export PATH="$HOME/.cargo/bin:$PATH"

cd "$ROOT"

LOCK_SNAPSHOT="$(mktemp)"
trap 'rm -f "$LOCK_SNAPSHOT"' EXIT
cp Cargo.lock "$LOCK_SNAPSHOT"

echo "building the bridge …"
cargo build --package phomu-ffi --lib

echo "generating the Swift bindings …"
cargo run --quiet --package phomu-ffi --bin uniffi-bindgen -- generate \
    --library target/debug/libphomu_ffi.dylib \
    --language swift \
    --out-dir "$OUT_DIR" \
    --config "$OUT_DIR/uniffi.toml"

# WHY the snapshot: the build of the bridge rewrites the lock file of the
# workspace, and that file belongs to the worker of the Rust workspace. The
# snapshot restores exactly what this run changed — and nothing that was
# already in the file before the run.
if ! cmp --silent "$LOCK_SNAPSHOT" Cargo.lock; then
    echo "restoring Cargo.lock …"
    cp "$LOCK_SNAPSHOT" Cargo.lock
fi

echo "the Swift bindings are written into $OUT_DIR"
