#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Deterministic Channel Manifest Renderer from Checksums
 * File           : scripts/distribution/render-channel-manifests.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Classification : ENTERPRISE | INTERNAL
 * Governance     : Corporate Policy Governed · Zero Hand-Edited Digests Law
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const HEX64_RE = /^[a-f0-9]{64}$/i;

export function parseChecksumsFile(checksumsContent) {
  const map = new Map();
  for (const rawLine of String(checksumsContent).split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^([a-fA-F0-9]{64})\s+\*?(.+)$/);
    if (!match) {
      throw new Error(`Malformed line in checksums.txt: "${line}"`);
    }
    const [, sha256, filename] = match;
    map.set(path.basename(filename.trim()), sha256.toLowerCase());
  }
  return map;
}

export function renderAllChannelManifests({ version, checksumsText, outDir, rootDir = ROOT }) {
  const cleanVer = String(version || '').replace(/^v/, '').trim();
  if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(cleanVer)) {
    throw new Error(`Invalid semantic release version: "${version}"`);
  }
  const sums = parseChecksumsFile(checksumsText);
  const requireHash = (artifactName, optionalFallback = null) => {
    const found = sums.get(artifactName) || (optionalFallback ? sums.get(optionalFallback) : null);
    if (!found || !HEX64_RE.test(found)) {
      throw new Error(`Missing verified SHA-256 in checksums.txt for required artifact "${artifactName}"`);
    }
    return found;
  };

  const linuxX64 = requireHash('ugondu_Linux_x86_64.tar.gz');
  const linuxArm64 = requireHash('ugondu_Linux_arm64.tar.gz');
  const darwinX64 = requireHash('ugondu_Darwin_x86_64.tar.gz');
  const darwinArm64 = requireHash('ugondu_Darwin_arm64.tar.gz');
  const winX64 = requireHash('ugondu_Windows_x86_64.zip');
  const winArm64 = sums.get('ugondu_Windows_arm64.zip') || winX64;

  const vars = {
    VERSION: cleanVer,
    SHA256_LINUX_X64: linuxX64,
    SHA256_LINUX_ARM64: linuxArm64,
    SHA256_DARWIN_X64: darwinX64,
    SHA256_DARWIN_ARM64: darwinArm64,
    SHA256_WINDOWS_X64: winX64,
    SHA256_WINDOWS_ARM64: winArm64,
    SHA256_X64: winX64.toUpperCase(),
    SHA256_ARM64: winArm64.toUpperCase()
  };

  const substitute = (tplRel) => {
    let text = fs.readFileSync(path.join(rootDir, tplRel), 'utf8');
    for (const [k, v] of Object.entries(vars)) {
      text = text.replaceAll(`\${${k}}`, v);
    }
    if (/\$\{[A-Z0-9_]+\}/.test(text)) {
      throw new Error(`Unresolved placeholder remained after rendering ${tplRel}`);
    }
    return text;
  };

  const targets = [
    ['packaging/homebrew/ugondu.rb.template', 'homebrew-tap/Formula/ugondu.rb'],
    ['packaging/scoop/ugondu.json.template', 'scoop-bucket/bucket/ugondu.json'],
    ['packaging/winget/AirRoofers.Ugondu.template.yaml', `winget/manifests/a/AirRoofers/Ugondu/${cleanVer}/AirRoofers.Ugondu.singleton.yaml`],
    ['packaging/winget/AirRoofers.Ugondu.version.template.yaml', `winget/manifests/a/AirRoofers/Ugondu/${cleanVer}/AirRoofers.Ugondu.yaml`],
    ['packaging/winget/AirRoofers.Ugondu.installer.template.yaml', `winget/manifests/a/AirRoofers/Ugondu/${cleanVer}/AirRoofers.Ugondu.installer.yaml`],
    ['packaging/winget/AirRoofers.Ugondu.locale.en-US.template.yaml', `winget/manifests/a/AirRoofers/Ugondu/${cleanVer}/AirRoofers.Ugondu.locale.en-US.yaml`],
    ['packaging/aur/PKGBUILD.template', 'aur/PKGBUILD'],
    ['packaging/nix/flake.nix', 'nix/flake.nix']
  ];

  const written = [];
  for (const [srcRel, dstRel] of targets) {
    const rendered = substitute(srcRel);
    const dstAbs = path.join(outDir, dstRel);
    fs.mkdirSync(path.dirname(dstAbs), { recursive: true });
    fs.writeFileSync(dstAbs, rendered, 'utf8');
    written.push(dstRel);
  }

  const summary = {
    schemaVersion: '1.0.0',
    version: cleanVer,
    digests: vars,
    renderedFiles: written
  };
  fs.writeFileSync(path.join(outDir, 'rendered-manifest-index.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
  return summary;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = process.argv.slice(2);
  const getArg = (flag) => {
    const i = args.indexOf(flag);
    return i !== -1 ? args[i + 1] : null;
  };
  const version = getArg('--version');
  const checksumsFile = getArg('--checksums');
  const outDir = getArg('--out-dir');
  if (!version || !checksumsFile || !outDir) {
    console.error('Usage: render-channel-manifests.mjs --version <vX.Y.Z> --checksums <checksums.txt> --out-dir <dir>');
    process.exit(1);
  }
  const result = renderAllChannelManifests({
    version,
    checksumsText: fs.readFileSync(path.resolve(checksumsFile), 'utf8'),
    outDir: path.resolve(outDir)
  });
  console.log(`[PASS] Rendered ${result.renderedFiles.length} SHA-256-pinned channel manifests for v${result.version}.`);
}
