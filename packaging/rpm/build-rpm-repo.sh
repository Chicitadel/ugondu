#!/usr/bin/env bash
# ==============================================================================
# Project        : Ugondu — Universal Deployment Intelligence Platform
# Module         : Signed RPM / DNF Repository Metadata Generator (CH-04)
# Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
# Organization   : Air Roofers SASU
# ==============================================================================
set -euo pipefail

RPM_INPUT_DIR="${1:?Usage: build-rpm-repo.sh <rpm-input-dir> <rpm-output-dir>}"
RPM_OUT_DIR="${2:?Usage: build-rpm-repo.sh <rpm-input-dir> <rpm-output-dir>}"

mkdir -p "${RPM_OUT_DIR}/x86_64" "${RPM_OUT_DIR}/aarch64"

for f in "${RPM_INPUT_DIR}"/ugondu_*_linux_*.rpm; do
  [ -e "$f" ] || continue
  case "$f" in
    *amd64.rpm|*x86_64.rpm) cp "$f" "${RPM_OUT_DIR}/x86_64/" ;;
    *arm64.rpm|*aarch64.rpm) cp "$f" "${RPM_OUT_DIR}/aarch64/" ;;
  esac
done

if command -v createrepo_c >/dev/null 2>&1; then
  for arch in x86_64 aarch64; do
    createrepo_c --update "${RPM_OUT_DIR}/${arch}"
    if [ -n "${UGONDU_RPM_GPG_KEY_ID:-}" ] && command -v gpg >/dev/null 2>&1; then
      gpg --batch --yes --default-key "${UGONDU_RPM_GPG_KEY_ID}" --detach-sign --armor "${RPM_OUT_DIR}/${arch}/repodata/repomd.xml"
    fi
  done
fi
