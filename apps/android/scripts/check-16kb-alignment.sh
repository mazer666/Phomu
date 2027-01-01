#!/usr/bin/env bash
set -euo pipefail

# Verify that all native shared libraries (.so) for 64-bit ABIs (arm64-v8a,
# x86_64) inside an Android App Bundle (.aab) or APK (.apk) have ELF LOAD
# segment alignment >= 16384 bytes (0x4000), as required for Android 15+ 16 KB
# page-size devices.
#
# Usage:
#   apps/android/scripts/check-16kb-alignment.sh <path-to-aab-or-apk>
#   apps/android/scripts/check-16kb-alignment.sh --self-test
#
# The self-test feeds the program headers of a shared library through the two
# readers of this script and proves that a library with an alignment of 16 KB
# passes and a library with an alignment of 4 KB fails. It needs nothing but
# awk and therefore runs on every machine of the pipeline.

readonly MIN_ALIGN=16384

usage() {
  echo "Usage: $0 <path-to-aab-or-apk>" >&2
  echo "       $0 --self-test" >&2
  exit 2
}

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

# The smallest LOAD alignment of the program headers that `llvm-objdump -p`
# writes to the standard input. The exit code tells the caller what the
# alignment means: 0 = at least the minimum, 1 = below the minimum,
# 2 = no LOAD segment at all.
alignment_from_objdump() {
  awk -v min="$MIN_ALIGN" '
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
            # WHY the exponent is cut out with `sub` and not with `split`:
            # `split(tok, parts, "**")` compiles the string "**" as a regular
            # expression, and the awk of macOS (BWK awk) rejects a regular
            # expression that starts with `*` with "illegal primary in
            # regular expression". The runner of the project is a macOS
            # machine, and there `readelf` is not in the PATH, so the check
            # runs with the `llvm-objdump` of the NDK and reaches this line.
            exponent = tok
            sub(/^2\*\*/, "", exponent)
            align_val = 2 ^ (exponent + 0)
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

check_so_with_objdump() {
  local elf_tool="$1"
  local so_file="$2"
  "$elf_tool" -p "$so_file" | alignment_from_objdump
}

# The smallest LOAD alignment of the program headers that `readelf -lW`
# writes to the standard input. The exit codes are the ones of
# `alignment_from_objdump`.
alignment_from_readelf() {
  awk -v min="$MIN_ALIGN" '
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

check_so_with_readelf() {
  local elf_tool="$1"
  local so_file="$2"
  "$elf_tool" -lW "$so_file" | alignment_from_readelf
}

# ─── The self-test ───────────────────────────────────────────────────────────

# The program headers that `llvm-objdump -p` writes for a library with an
# alignment of 16 KB, and the same headers with an alignment of 4 KB. The
# second variant is the negative case: a library that is aligned to 4 KB
# does not run on a device with 16 KB memory pages and has to be rejected.
readonly OBJDUMP_HEADERS_16KB='Program Header:
    PHDR off    0x0000000000000040 vaddr 0x0000000000000040 paddr 0x0000000000000040 align 2**3
         filesz 0x0000000000000230 memsz 0x0000000000000230 flags r--
    LOAD off    0x0000000000000000 vaddr 0x0000000000000000 paddr 0x0000000000000000 align 2**14
         filesz 0x00000000000f5418 memsz 0x00000000000f5418 flags r--'

readonly OBJDUMP_HEADERS_4KB='Program Header:
    PHDR off    0x0000000000000040 vaddr 0x0000000000000040 paddr 0x0000000000000040 align 2**3
         filesz 0x0000000000000230 memsz 0x0000000000000230 flags r--
    LOAD off    0x0000000000000000 vaddr 0x0000000000000000 paddr 0x0000000000000000 align 2**12
         filesz 0x00000000000f5418 memsz 0x00000000000f5418 flags r--'

readonly OBJDUMP_HEADERS_WITHOUT_LOAD='Program Header:
    PHDR off    0x0000000000000040 vaddr 0x0000000000000040 paddr 0x0000000000000040 align 2**3
         filesz 0x0000000000000230 memsz 0x0000000000000230 flags r--'

# The program headers that `readelf -lW` writes for the same two libraries.
readonly READELF_HEADERS_16KB='  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x00000000000f5418 0x00000000000f5418 R   0x4000'

readonly READELF_HEADERS_4KB='  LOAD           0x000000 0x0000000000000000 0x0000000000000000 0x00000000000f5418 0x00000000000f5418 R   0x1000'

# The number of assertions the self-test has made and the number of them
# that failed.
SELF_TEST_ASSERTIONS=0
SELF_TEST_FAILURES=0

# Reads the program headers with the given reader and compares the outcome
# with the expectation.
#
# WHY the reader is called with the headers on the standard input: the
# readers are the part of this script that decides, and they have to be
# provable without a shared library and without a tool of the NDK.
assert_alignment() {
  local reader="$1"
  local name="$2"
  local headers="$3"
  local expected_status="$4"
  local expected_value="$5"

  local status value
  set +e
  value=$(printf '%s\n' "$headers" | "$reader")
  status=$?
  set -e

  SELF_TEST_ASSERTIONS=$((SELF_TEST_ASSERTIONS + 1))
  if [[ "$status" -ne "$expected_status" ]]; then
    echo "  [FAIL] $name: expected the exit code $expected_status, got $status" >&2
    SELF_TEST_FAILURES=$((SELF_TEST_FAILURES + 1))
    return 0
  fi
  if [[ "$expected_value" != "-" && "$value" != "$expected_value" ]]; then
    echo "  [FAIL] $name: expected the alignment $expected_value, got ${value:-none}" >&2
    SELF_TEST_FAILURES=$((SELF_TEST_FAILURES + 1))
    return 0
  fi
  echo "  [PASS] $name"
}

run_self_test() {
  echo "Self-test of the 16 KB alignment check"

  # 1. A library with an alignment of 16 KB passes.
  assert_alignment alignment_from_objdump \
    "the reader of llvm-objdump accepts an alignment of 16 KB" \
    "$OBJDUMP_HEADERS_16KB" 0 "16384"

  # 2. NEGATIVE: a library with an alignment of 4 KB is rejected.
  assert_alignment alignment_from_objdump \
    "the reader of llvm-objdump rejects an alignment of 4 KB" \
    "$OBJDUMP_HEADERS_4KB" 1 "4096"

  # 3. A library without a LOAD segment is reported as such.
  assert_alignment alignment_from_objdump \
    "the reader of llvm-objdump reports a library without a LOAD segment" \
    "$OBJDUMP_HEADERS_WITHOUT_LOAD" 2 "-"

  # 4. A library with an alignment of 16 KB passes with the second reader.
  assert_alignment alignment_from_readelf \
    "the reader of readelf accepts an alignment of 16 KB" \
    "$READELF_HEADERS_16KB" 0 "16384"

  # 5. NEGATIVE: a library with an alignment of 4 KB is rejected by the
  #    second reader as well.
  assert_alignment alignment_from_readelf \
    "the reader of readelf rejects an alignment of 4 KB" \
    "$READELF_HEADERS_4KB" 1 "4096"

  if [[ "$SELF_TEST_FAILURES" -ne 0 ]]; then
    echo "❌ $SELF_TEST_FAILURES of $SELF_TEST_ASSERTIONS assertions failed." >&2
    exit 1
  fi
  echo "✅ All $SELF_TEST_ASSERTIONS assertions passed."
}

# ─── The run against an archive ──────────────────────────────────────────────

run_against_archive() {
  local archive_path="$1"

  case "$archive_path" in
    *.aab|*.apk) ;;
    *)
      echo "ERROR: Expected .aab or .apk archive, got: $archive_path" >&2
      exit 2
      ;;
  esac

  if ! command -v unzip >/dev/null 2>&1; then
    echo "ERROR: 'unzip' is required but not found in PATH." >&2
    exit 1
  fi

  local elf_tool
  elf_tool=$(find_elf_tool || true)
  if [[ -z "$elf_tool" ]]; then
    echo "ERROR: None of llvm-objdump, llvm-readelf, or readelf found in PATH or ANDROID_NDK_HOME." >&2
    exit 1
  fi

  # WHY the directory is a global and not a local: the trap that removes it
  # runs when the script ends, and a local variable of this function does
  # not exist any more at that moment.
  TMP_DIR=$(mktemp -d)
  trap 'rm -rf "$TMP_DIR"' EXIT

  # Extract only arm64-v8a and x86_64 .so files from .aab (base/lib/...) or .apk (lib/...)
  local so_entries
  so_entries=$(unzip -Z1 "$archive_path" | grep -E '(^|.*/)lib/(arm64-v8a|x86_64)/[^/]+\.so$' || true)
  if [[ -z "$so_entries" ]]; then
    echo "ERROR: No arm64-v8a or x86_64 .so libraries found in $archive_path" >&2
    exit 1
  fi

  local entry
  while IFS= read -r entry; do
    unzip -q "$archive_path" "$entry" -d "$TMP_DIR"
  done <<< "$so_entries"

  local failed=0
  local checked=0
  local so_path min_align status

  while IFS= read -r entry; do
    so_path="$TMP_DIR/$entry"
    checked=$((checked + 1))

    if [[ "$(basename "$elf_tool")" == llvm-objdump* ]]; then
      set +e
      min_align=$(check_so_with_objdump "$elf_tool" "$so_path")
      status=$?
      set -e
    else
      set +e
      min_align=$(check_so_with_readelf "$elf_tool" "$so_path")
      status=$?
      set -e
    fi

    if [[ $status -eq 0 ]]; then
      echo "PASS: $entry (min LOAD align: ${min_align} bytes)"
    elif [[ $status -eq 2 ]]; then
      echo "FAIL: $entry (no LOAD segments found)" >&2
      failed=1
    else
      echo "FAIL: $entry (min LOAD align: ${min_align:-unknown} < ${MIN_ALIGN} bytes)" >&2
      failed=1
    fi
  done <<< "$so_entries"

  echo "Checked $checked native libraries using $(basename "$elf_tool")."
  if [[ $failed -ne 0 ]]; then
    echo "ERROR: One or more native libraries failed the 16 KB ELF alignment check." >&2
    exit 1
  fi
}

if [[ "${1:-}" == "--self-test" ]]; then
  run_self_test
  exit $?
fi

if [[ $# -ne 1 ]]; then
  usage
fi

if [[ ! -f "$1" ]]; then
  echo "ERROR: File not found: $1" >&2
  exit 1
fi

run_against_archive "$1"
