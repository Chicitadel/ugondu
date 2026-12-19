#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : npm Thin-Client SHA-256 Verified Binary Resolver (CH-20)
 * File           : packaging/npm-cli/install.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Classification : ENTERPRISE | PUBLIC
 * Governance     : Corporate Policy Governed · Thin-Client Exclusivity Law
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PLATFORM_MAP = {
  linux: { title: 'Linux', ext: 'tar.gz' },
  darwin: { title: 'Darwin', ext: 'tar.gz' },
  win32: { title: 'Windows', ext: 'zip' }
};
const ARCH_MAP = {
  x64: 'x86_64',
  arm64: 'arm64'
};

export function resolveReleaseArchiveName(platform = process.platform, arch = process.arch) {
  const p = PLATFORM_MAP[platform];
  const a = ARCH_MAP[arch];
  if (!p || !a) {
    throw new Error(`Unsupported platform/architecture for @airroofers/ugondu-cli: ${platform}/${arch}`);
  }
  return `ugondu_${p.title}_${a}.${p.ext}`;
}

export function verifyArchiveDigest(buffer, expectedHexSha256) {
  const observed = crypto.createHash('sha256').update(buffer).digest('hex');
  if (observed.toLowerCase() !== String(expectedHexSha256).trim().toLowerCase()) {
    throw new Error(`SHA-256 mismatch for Ugondu release archive: expected ${expectedHexSha256}, observed ${observed}`);
  }
  return observed;
}

if (process.argv.includes('--self-check')) {
  const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf8'));
  const archive = resolveReleaseArchiveName();
  console.log(`[PASS] @airroofers/ugondu-cli@${pkg.version} resolved ${archive}`);
}
