#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Digest-Preserving Multi-Registry OCI Promoter (CH-13)
 * File           : scripts/distribution/promote-oci-digests.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Classification : ENTERPRISE
 * Governance     : Corporate Policy Governed · Zero-Rebuild OCI Promotion Law
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const digestsIdx = args.indexOf('--digests-file');
const digestsPath = digestsIdx !== -1
  ? path.resolve(args[digestsIdx + 1])
  : path.join(ROOT, 'oci-receipts', 'oci-published-digests.json');

const regConfig = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'packaging', 'oci', 'registries.json'), 'utf8')
);

if (!fs.existsSync(digestsPath)) {
  if (dryRun) {
    console.log('[PASS] OCI promotion dry-run verified registries.json contract (awaiting published digest map).');
    process.exit(0);
  }
  console.error(`[FAIL] Missing published OCI digest manifest: ${digestsPath}`);
  process.exit(1);
}

const digestMap = JSON.parse(fs.readFileSync(digestsPath, 'utf8'));
const version = digestMap.version;

for (const dest of regConfig.destinations) {
  const missingEnv = (dest.requiredEnv || []).filter((k) => !process.env[k]);
  if (missingEnv.length > 0 && !dryRun) {
    console.log(`[SKIP-BLOCKED] ${dest.id}: missing external credentials (${missingEnv.join(', ')})`);
    continue;
  }
  for (const img of regConfig.images) {
    const srcDigestRef = digestMap.images?.[img];
    if (!srcDigestRef || !srcDigestRef.includes('@sha256:')) {
      console.error(`[FAIL] Missing immutable @sha256 digest for ${img}`);
      process.exit(1);
    }
    const dstTagRef = `${dest.registry}/${dest.namespace}/${img}:${version}`;
    if (dryRun) {
      console.log(`[DRY-RUN] cosign copy ${srcDigestRef} ${dstTagRef}`);
    } else {
      execFileSync('cosign', ['copy', srcDigestRef, dstTagRef], { stdio: 'inherit' });
    }
  }
}
