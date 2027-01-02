#!/usr/bin/env bash
#
# The verification of the signature of a Tizen package.
# -------------------------------------------------------------------------
# WHAT IT DOES
#   It verifies the signature of a Tizen package with the signing tool of the
#   Tizen Studio and exits 0 only when the tool confirms the signature.
#
# WHY IT FAILS WHEN THE TOOL IS MISSING
#   A script that answers "ok" without a verification is worse than no
#   script: the release record would carry a green check that nobody
#   measured. The tool is part of the Tizen Studio; where it is not
#   installed, the script says so and exits with a non-zero code
#   (REL-119, REL-120).
#
# WHY THE PACKAGE IS NAMED BY THE CALLER
#   The release pipeline verifies the published artefact, not a file that the
#   script builds itself. The package is therefore the first argument.
#
# THE CONTRACT OF THE TOOL
#   The script calls the signing tool of the Tizen Studio with the argument
#   `--verify`. When the installed version expects other arguments, the
#   change belongs in the call below and nowhere else.
#
# USAGE
#   apps/tizen/scripts/verify-signature.sh apps/tizen/build/phomu-tizen.tpk
#
# THE EXIT CODE
#   0 — the tool confirmed the signature.
#   1 — the tool is missing, the package is missing, or the signature could
#       not be verified. The message names the cause.

set -euo pipefail

TOOL="${PHOMU_TIZEN_SIGNING:-tizen-signing}"
PACKAGE="${1:-apps/tizen/build/phomu-tizen.tpk}"

if ! command -v "$TOOL" >/dev/null 2>&1; then
  cat >&2 <<'MESSAGE'
The signature of the package could not be verified.

The signing tool "tizen-signing" of the Tizen Studio is not on the PATH.
It is part of the Tizen Studio (Tools -> Signing Tool) and it verifies the
author certificate and the distributor certificate of the Samsung account
against the package.

What to do:
  1. Install the Tizen Studio.
  2. Put the tool on the PATH or name it:
       export PHOMU_TIZEN_SIGNING=/path/to/tizen-signing
  3. Run the verification again:
       apps/tizen/scripts/verify-signature.sh <package.tpk>

No package was verified. The verification did not succeed.
MESSAGE
  exit 1
fi

if [ ! -f "$PACKAGE" ]; then
  echo "the package $PACKAGE does not exist — there is nothing to verify." >&2
  exit 1
fi

# WHY THE FUNCTION: the requirement names the check of this script
# (`REL-119`: `apps/tizen/scripts/verify-signature.sh::tpk_signature_verifies`).
tpk_signature_verifies() {
  echo "verifying the signature of $PACKAGE with $TOOL ..."

  if ! "$TOOL" --verify "$PACKAGE"; then
    echo "" >&2
    echo "the signature of $PACKAGE could not be verified." >&2
    echo "The usual cause is a package that was signed with a foreign certificate" >&2
    echo "or a package that carries no signature at all." >&2
    return 1
  fi

  echo "the signature of $PACKAGE is verified."
}

tpk_signature_verifies
