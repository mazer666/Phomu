#!/usr/bin/env bash
set -euo pipefail

# Verify that all native shared libraries (.so) for 64-bit ABIs (arm64-v8a,
# x86_64) inside an Android App Bundle (.aab) or APK (.apk) have ELF LOAD
# segment alignment >= 16384 bytes (0x4000), as required for Android 15+ 16 KB
# page-size devices.

readonly MIN_ALIGN=16384

usage() {
  echo "Usage: $0 <path-to-aab-or-apk>" >&2
  exit 2
}

if [[ $# -ne 1 ]]; then
  usage
fi

readonly ARCHIVE_PATH="$1"
if [[ ! -f "$ARCHIVE_PATH" ]]; then
  echo "ERROR: File not found: $ARCHIVE_PATH" >&2
  exit 1
fi

case "$ARCHIVE_PATH" in
  *.aab|*.apk) ;;
  *)
    echo "ERROR: Expected .aab or .apk archive, got: $ARCHIVE_PATH" >&2
    exit 2
    ;;
esac

if ! command -v unzip >/dev/null 2>&1; then
  echo "ERROR: 'unzip' is required but not found in PATH." >&2
  exit 1
fi

find_elf_tool() {
  local tool
  for tool in llvm-objdump llvm-readelf readelf; do
    if command -v "$tool" >/dev/null 2>&1; then
      echo "$tool"
      return 0
    fi
  done

  if [[ -n "${ANDROID_NDK_HOME:-}" ]]; then
    for tool in llvm-objdump llvm-readelf; do
      local candidate
      candidate=$(find "$ANDROID_NDK_HOME/toolchains/llvm/prebuilt" -maxdepth 3 -type f -name "$tool" 2>/dev/null | head -n 1 || true)
      if [[ -n "$candidate" && -x "$candidate" ]]; then
        echo "$candidate"
        return 0
      fi
    done
  fi

  return 1
}

ELF_TOOL=$(find_elf_tool || true)
if [[ -z "$ELF_TOOL" ]]; then
  echo "ERROR: None of llvm-objdump, llvm-readelf, or readelf found in PATH or ANDROID_NDK_HOME." >&2
  exit 1
fi

TMP_DIR=$(mktemp -d)
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT

# Extract only arm64-v8a and x86_64 .so files from .aab (base/lib/...) or .apk (lib/...)
SO_ENTRIES=$(unzip -Z1 "$ARCHIVE_PATH" | grep -E '(^|.*/)lib/(arm64-v8a|x86_64)/[^/]+\.so$' || true)
if [[ -z "$SO_ENTRIES" ]]; then
  echo "ERROR: No arm64-v8a or x86_64 .so libraries found in $ARCHIVE_PATH" >&2
  exit 1
fi

while IFS= read -r entry; do
  unzip -q "$ARCHIVE_PATH" "$entry" -d "$TMP_DIR"
done <<< "$SO_ENTRIES"

check_so_with_objdump() {
  local so_file="$1"
  "$ELF_TOOL" -p "$so_file" | awk -v min="$MIN_ALIGN" '
    function hex2dec(h,    i, c, n, d) {
      h = tolower(h)
      sub(/^0x/, "", h)
      n = 0
      for (i = 1; i <= length(h); i++) {
        c = substr(h, i, 1)
        d = index("0123456789abcdef", c) - 1
        n = n * 16 + d
      }
      return n
    }
    /^[[:space:]]*LOAD[[:space:]]/ {
      found = 1
      align_val = -1
      for (i = 1; i <= NF; i++) {
        if ($i == "align" && (i + 1) <= NF) {
          tok = $(i + 1)
          if (tok ~ /^2\*\*[0-9]+$/) {
            split(tok, parts, "**")
            pow2 = parts[2] + 0
            align_val = 1
            for (p = 0; p < pow2; p++) align_val *= 2
          } else if (tok ~ /^0[xX][0-9a-fA-F]+$/) {
            align_val = hex2dec(tok)
          } else if (tok ~ /^[0-9]+$/) {
            align_val = tok + 0
          }
        }
      }
      if (align_val < 0 || align_val < min) {
        bad = 1
      }
      if (min_seen == 0 || align_val < min_seen) {
        min_seen = align_val
      }
    }
    END {
      if (!found) exit 2
      print min_seen
      if (bad) exit 1
    }
  '
}

check_so_with_readelf() {
  local so_file="$1"
  "$ELF_TOOL" -lW "$so_file" | awk -v min="$MIN_ALIGN" '
    function hex2dec(h,    i, c, n, d) {
      h = tolower(h)
      sub(/^0x/, "", h)
      n = 0
      for (i = 1; i <= length(h); i++) {
        c = substr(h, i, 1)
        d = index("0123456789abcdef", c) - 1
        n = n * 16 + d
      }
      return n
    }
    $1 == "LOAD" {
      found = 1
      tok = $NF
      if (tok ~ /^0[xX][0-9a-fA-F]+$/) {
        align_val = hex2dec(tok)
      } else if (tok ~ /^[0-9]+$/) {
        align_val = tok + 0
      } else {
        align_val = -1
      }
      if (align_val < 0 || align_val < min) {
        bad = 1
      }
      if (min_seen == 0 || align_val < min_seen) {
        min_seen = align_val
      }
    }
    END {
      if (!found) exit 2
      print min_seen
      if (bad) exit 1
    }
  '
}

FAILED=0
CHECKED=0

while IFS= read -r entry; do
  so_path="$TMP_DIR/$entry"
  CHECKED=$((CHECKED + 1))

  if [[ "$(basename "$ELF_TOOL")" == llvm-objdump* ]]; then
    set +e
    min_align=$(check_so_with_objdump "$so_path")
    status=$?
    set -e
  else
    set +e
    min_align=$(check_so_with_readelf "$so_path")
    status=$?
    set -e
  fi

  if [[ $status -eq 0 ]]; then
    echo "PASS: $entry (min LOAD align: ${min_align} bytes)"
  elif [[ $status -eq 2 ]]; then
    echo "FAIL: $entry (no LOAD segments found)" >&2
    FAILED=1
  else
    echo "FAIL: $entry (min LOAD align: ${min_align:-unknown} < ${MIN_ALIGN} bytes)" >&2
    FAILED=1
  fi
done <<< "$SO_ENTRIES"

echo "Checked $CHECKED native libraries using $(basename "$ELF_TOOL")."
if [[ $FAILED -ne 0 ]]; then
  echo "ERROR: One or more native libraries failed the 16 KB ELF alignment check." >&2
  exit 1
fi
