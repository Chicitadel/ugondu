#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : All-Inclusive 21-Channel Distribution & Store Validator
 * File           : scripts/distribution/validate-distribution-channels.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Classification : ENTERPRISE | INTERNAL
 * Governance     : Corporate Policy Governed · Thin-Client & Honesty Gates
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');

const ALLOWED_STATES = new Set([
  'NOT_STARTED',
  'SCAFFOLDED',
  'IMPLEMENTED',
  'CI_VERIFIED',
  'CANDIDATE_PUBLISHED',
  'PUBLISHED',
  'BLOCKED',
  'NOT_APPLICABLE'
]);

const EXPECTED_CHANNEL_IDS = Array.from({ length: 21 }, (_, i) => `CH-${String(i).padStart(2, '0')}`);

export function validateDistributionChannels(rootDir = ROOT) {
  const regPath = path.join(rootDir, 'distribution', 'channels.json');
  const brandInvPath = path.join(rootDir, 'config', 'brand', 'consumer-inventory.json');

  if (!fs.existsSync(regPath)) {
    throw new Error('Missing canonical channel registry: distribution/channels.json');
  }
  if (!fs.existsSync(brandInvPath)) {
    throw new Error('Missing brand consumer inventory: config/brand/consumer-inventory.json');
  }

  const registry = JSON.parse(fs.readFileSync(regPath, 'utf8'));
  const brandInv = JSON.parse(fs.readFileSync(brandInvPath, 'utf8'));
  const validBrandIds = new Set((brandInv.consumers || []).map((c) => c.id));

  if (registry.publisher !== 'Air Roofers SASU') {
    throw new Error(`Channel registry publisher must equal "Air Roofers SASU" (got "${registry.publisher}")`);
  }
  if (registry.brandAuthority !== 'assets/brand/manifest.json') {
    throw new Error('Channel registry must bind to sole brandAuthority "assets/brand/manifest.json"');
  }

  const channels = Array.isArray(registry.channels) ? registry.channels : [];
  const seenIds = new Set();

  for (const ch of channels) {
    if (!ch.id || seenIds.has(ch.id)) {
      throw new Error(`Duplicate or missing channel ID: ${ch.id}`);
    }
    seenIds.add(ch.id);

    if (!ALLOWED_STATES.has(ch.publicationState) || !ALLOWED_STATES.has(ch.targetReleaseState)) {
      throw new Error(`Channel ${ch.id} declares invalid state (${ch.publicationState} / ${ch.targetReleaseState})`);
    }

    if (!Array.isArray(ch.manifestPaths) || ch.manifestPaths.length === 0) {
      throw new Error(`Channel ${ch.id} must declare at least one manifestPath`);
    }

    for (const rel of ch.manifestPaths) {
      const abs = path.resolve(rootDir, rel);
      if (!abs.startsWith(rootDir + path.sep) || !fs.existsSync(abs)) {
        throw new Error(`Channel ${ch.id} manifest missing on disk: ${rel}`);
      }
      const txt = fs.readFileSync(abs, 'utf8');
      if (ch.deliverableScope && ch.deliverableScope.startsWith('thin-client') && rel !== '.goreleaser.yml' && rel !== '.github/workflows/release.yml') {
        if (/server\/engine-core\/src|UGONDU_PRIVATE_KEY|AEROBILL_API_KEY|MANDATAG_API_KEY/.test(txt)) {
          throw new Error(`Thin-client exclusivity violation in ${ch.id} (${rel}): server source or secret referenced`);
        }
      }
    }

    if (!Array.isArray(ch.brandSurfaceIds) || ch.brandSurfaceIds.length === 0) {
      throw new Error(`Channel ${ch.id} must reference at least one brandSurfaceId`);
    }
    for (const bId of ch.brandSurfaceIds) {
      if (!validBrandIds.has(bId)) {
        throw new Error(`Channel ${ch.id} references unknown brandSurfaceId "${bId}"`);
      }
    }

    if (ch.applicableToCurrentFormFactor === false) {
      if (ch.publicationState !== 'NOT_APPLICABLE') {
        throw new Error(`Form-factor-gated channel ${ch.id} must remain publicationState="NOT_APPLICABLE"`);
      }
      if (!ch.blockingDependency) {
        throw new Error(`Form-factor-gated channel ${ch.id} must document blockingDependency`);
      }
    }
  }

  for (const expectedId of EXPECTED_CHANNEL_IDS) {
    if (!seenIds.has(expectedId)) {
      throw new Error(`Distribution channel registry omitted required channel ${expectedId}`);
    }
  }

  console.log(`[PASS] Distribution channel audit: ${channels.length} channels (CH-00..CH-20) verified with full brand and thin-client conformity.`);
  return { status: 'PASS', channelCount: channels.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  try {
    validateDistributionChannels();
  } catch (err) {
    console.error(`[FAIL] Distribution Channel Audit Error: ${err.message}`);
    process.exit(1);
  }
}
