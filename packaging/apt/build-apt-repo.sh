#!/usr/bin/env bash
# ==============================================================================
# Project        : Ugondu — Universal Deployment Intelligence Platform
# Module         : Signed APT Repository Metadata Generator (CH-03)
# Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
# Organization   : Air Roofers SASU
# ==============================================================================
set -euo pipefail

DEB_INPUT_DIR="${1:?Usage: build-apt-repo.sh <deb-input-dir> <apt-output-dir> [repo-base-url]}"
APT_OUT_DIR="${2:?Usage: build-apt-repo.sh <deb-input-dir> <apt-output-dir> [repo-base-url]}"
REPO_BASE_URL="${3:-https://packages.airroofers.eu/apt}"

mkdir -p "${APT_OUT_DIR}/pool/main/u/ugondu" \
         "${APT_OUT_DIR}/dists/stable/main/binary-amd64" \
         "${APT_OUT_DIR}/dists/stable/main/binary-arm64"

cp "${DEB_INPUT_DIR}"/ugondu_*_linux_*.deb "${APT_OUT_DIR}/pool/main/u/ugondu/"

(
  cd "${APT_OUT_DIR}"
  for arch in amd64 arm64; do
    BIN_DIR="dists/stable/main/binary-${arch}"
    dpkg-scanpackages --arch "${arch}" pool /dev/null > "${BIN_DIR}/Packages"
    gzip -9cn "${BIN_DIR}/Packages" > "${BIN_DIR}/Packages.gz"
  done

  if command -v apt-ftparchive >/dev/null 2>&1; then
    apt-ftparchive \
      -o APT::FTPArchive::Release::Origin="Air Roofers SASU" \
      -o APT::FTPArchive::Release::Label="Ugondu Official APT Repository" \
      -o APT::FTPArchive::Release::Suite="stable" \
      -o APT::FTPArchive::Release::Codename="stable" \
      -o APT::FTPArchive::Release::Architectures="amd64 arm64" \
      -o APT::FTPArchive::Release::Components="main" \
      -o APT::FTPArchive::Release::Description="Ugondu Universal Deployment Intelligence Platform CLI" \
      release dists/stable > dists/stable/Release
  fi

  if [ -n "${UGONDU_APT_GPG_KEY_ID:-}" ] && command -v gpg >/dev/null 2>&1; then
    gpg --batch --yes --default-key "${UGONDU_APT_GPG_KEY_ID}" -abs -o dists/stable/Release.gpg dists/stable/Release
    gpg --batch --yes --default-key "${UGONDU_APT_GPG_KEY_ID}" --clearsign -o dists/stable/InRelease dists/stable/Release
    gpg --batch --yes --export "${UGONDU_APT_GPG_KEY_ID}" > ugondu-archive-keyring.gpg
  fi
)

cat > "${APT_OUT_DIR}/ugondu.sources" <<EOF
Types: deb
URIs: ${REPO_BASE_URL}
Suites: stable
Components: main
Signed-By: /usr/share/keyrings/airroofers-ugondu-archive-keyring.gpg
EOF
