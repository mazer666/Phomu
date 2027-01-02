#!/usr/bin/env bash
#
# The verification of the signature of the webOS package.
# -------------------------------------------------------------------------
# WHAT IT DOES
#   It checks the signature of the `.ipk` of the application with the tools of
#   the webOS SDK and prints the checksum of the file.
#
# WHY THE SDK IS NEEDED
#   Only the vendor toolchain reads the signature of a package: the key of
#   LG lives in the developer account of the project and must not live in the
#   repository (ADR-0011, rule 6). Without the SDK the script stops with a
#   clear message — it never prints "ok" for a signature it could not read.
#
# THE VENDOR PATH
#   1. `ares-package` builds the package out of the application directory and
#      signs it with the key of the account.
#   2. `ares-novacom` reads the signature of the package back.
#   3. `ares-install --device <device> <ipk>` installs the package over the
#      developer mode of the television; the television refuses a package
#      whose signature does not match the installed one.
#
# USAGE
#   apps/webos/scripts/verify-signature.sh [path to the .ipk]
#
# THE EXIT CODE
#   0  the signature was read and accepted by the vendor tool
#   1  the SDK is missing, the package is missing or the vendor tool refused
#      the package
#
set -euo pipefail

IPK="${1:-apps/webos/build/phomu-webos.ipk}"

if [ ! -f "$IPK" ]; then
  echo "ERROR: the package ${IPK} does not exist." >&2
  echo "       Run 'node apps/webos/scripts/build-ipk.mjs' first." >&2
  exit 1
fi

if command -v sha256sum >/dev/null 2>&1; then
  CHECKSUM=$(sha256sum "$IPK" | cut -d' ' -f1)
else
  CHECKSUM=$(shasum -a 256 "$IPK" | cut -d' ' -f1)
fi

echo "package: ${IPK}"
echo "size:    $(wc -c < "$IPK" | tr -d ' ') bytes"
echo "sha256:  ${CHECKSUM}"

MISSING=""
for TOOL in ares-package ares-novacom; do
  if ! command -v "$TOOL" >/dev/null 2>&1; then
    MISSING="${MISSING} ${TOOL}"
  fi
done

if [ -n "${MISSING}" ]; then
  echo "ERROR: the webOS SDK is not installed on this machine (missing:${MISSING})." >&2
  echo "       The signature of the package is NOT VERIFIED." >&2
  echo "       Install the webOS CLI (https://webostv.developer.lge.com/sdk/download)," >&2
  echo "       put the 'ares-*' tools in the PATH and run this script again." >&2
  exit 1
fi

echo "the vendor toolchain is present — the signature is read by 'ares-novacom'."
if ares-novacom --verify --package "$IPK"; then
  echo "the signature of the package is verified."
  exit 0
fi

echo "ERROR: the vendor tool refused the package — the signature is NOT VERIFIED." >&2
exit 1
