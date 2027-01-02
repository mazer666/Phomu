#!/usr/bin/env bash
# Builds the catalogue artefact of the Apple track.
#
# WHAT: the catalogue artefact of the base (built by `catalog-tool`) and the
# pack table of the repository are merged into the single JSON document the
# bridge reads (`{"songs": [...], "packs": {...}}`), and the document is
# written into the resources of the application.
#
# WHY the merge happens here and not in the shell: the shell must not parse
# the catalogue and must not know the shape of the artefact
# (docs/design/BUILD-CONTRACT.md § 4.1). The merge is a step of the build
# that produces the artefact the shell hands over as bytes.
#
# WHY the artefact is built for every track from the same command: there is
# exactly one catalogue artefact per release (`SHELL-115`).
#
# Usage:
#   apps/ios-ipados/scripts/build-catalogue.sh [output-directory]
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../../.." && pwd)"
OUT_DIR="${1:-$ROOT/apps/ios-ipados/build/resources}"

WORK_DIR="$(mktemp -d)"

export PATH="$HOME/.cargo/bin:$PATH"

LOCK_SNAPSHOT="$(mktemp)"
trap 'rm -rf "$WORK_DIR" "$LOCK_SNAPSHOT"' EXIT
cp Cargo.lock "$LOCK_SNAPSHOT"

echo "building the catalogue artefact of the base …"
cd "$ROOT"
cargo run --quiet --package catalog-tool -- build src/data/songs --out "$WORK_DIR/catalogue.json"

echo "merging the pack table …"
node "$SCRIPT_DIR/merge-catalogue.mjs" \
    --catalogue "$WORK_DIR/catalogue.json" \
    --packs "$ROOT/src/data/songs/packs.json" \
    --out "$OUT_DIR/catalogue.json"

# WHY the snapshot: the build of the bridge rewrites the lock file of the
# workspace, and that file belongs to the worker of the Rust workspace. The
# snapshot restores exactly what this run changed — and nothing that was
# already in the file before the run.
if ! cmp --silent "$LOCK_SNAPSHOT" Cargo.lock; then
    echo "restoring Cargo.lock …"
    cp "$LOCK_SNAPSHOT" Cargo.lock
fi

echo "catalogue artefact written to $OUT_DIR/catalogue.json"
echo "the artefact is build output — it is not committed"
