#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Branding / Consumer Inventory, OCI & Zero-Pollution Auditor
 * File           : audit-logo-usage.mjs
 * Version        : 2.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-10-20
 * Last Modified  : 2026-12-19
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001 / SOC 2 / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '../..');
const DEFAULT_INVENTORY_REL = 'config/brand/consumer-inventory.json';
const MANIFEST_REL = 'assets/brand/manifest.json';

function collectManifestAssets(obj, acc = new Set()) {
  if (typeof obj === 'string') {
    acc.add(obj.replace(/\\/g, '/'));
  } else if (obj && typeof obj === 'object') {
    for (const val of Object.values(obj)) {
      collectManifestAssets(val, acc);
    }
  }
  return acc;
}

export function auditLogoUsage(options = {}) {
  const rootDir = options.rootDir ? path.resolve(options.rootDir) : ROOT;
  const inventoryPath = options.inventoryPath
    ? path.resolve(options.inventoryPath)
    : path.join(rootDir, DEFAULT_INVENTORY_REL);
  const manifestPath = path.join(rootDir, MANIFEST_REL);

  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing authoritative brand manifest: ${MANIFEST_REL}`);
  }
  if (!fs.existsSync(inventoryPath)) {
    throw new Error(`Missing brand consumer inventory: ${path.relative(rootDir, inventoryPath)}`);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const inventory = JSON.parse(fs.readFileSync(inventoryPath, 'utf8'));

  if (inventory.soleAssetAuthority !== MANIFEST_REL) {
    throw new Error(`Consumer inventory must bind to soleAssetAuthority "${MANIFEST_REL}"`);
  }

  const primaryHex = String(manifest.approvedColors?.primaryBlue?.hex || '').toLowerCase();
  const accentHex = String(manifest.approvedColors?.goldenYellow?.hex || '').toLowerCase();
  if (primaryHex !== '#02438d' || accentHex !== '#f5ae04') {
    throw new Error(`Brand manifest approved colors drifted (${primaryHex}, ${accentHex})`);
  }
  if (
    String(inventory.approvedColors?.primaryBlue || '').toLowerCase() !== primaryHex ||
    String(inventory.approvedColors?.goldenYellow || '').toLowerCase() !== accentHex
  ) {
    throw new Error('Consumer inventory approvedColors do not match assets/brand/manifest.json');
  }

  const approvedAssets = collectManifestAssets(manifest.assets);
  const consumers = Array.isArray(inventory.consumers) ? inventory.consumers : [];
  if (consumers.length === 0) {
    throw new Error('Brand consumer inventory contains zero consumer surfaces');
  }

  const seenIds = new Set();
  for (const consumer of consumers) {
    if (!consumer.id || seenIds.has(consumer.id)) {
      throw new Error(`Duplicate or missing consumer ID: ${consumer.id}`);
    }
    seenIds.add(consumer.id);

    const targetAbs = path.resolve(rootDir, consumer.targetPath || '');
    if (!consumer.targetPath || !targetAbs.startsWith(rootDir + path.sep) || !fs.existsSync(targetAbs)) {
      throw new Error(`Consumer ${consumer.id} target file missing or outside repository: ${consumer.targetPath}`);
    }

    for (const ref of consumer.assetRefs || []) {
      const normalizedRef = String(ref).replace(/\\/g, '/');
      if (!approvedAssets.has(normalizedRef)) {
        throw new Error(`Consumer ${consumer.id} references unapproved asset "${normalizedRef}" not in ${MANIFEST_REL}`);
      }
      const assetAbs = path.join(rootDir, 'assets/brand', normalizedRef);
      if (!fs.existsSync(assetAbs)) {
        throw new Error(`Consumer ${consumer.id} asset missing on disk: assets/brand/${normalizedRef}`);
      }
    }

    const content = fs.readFileSync(targetAbs, 'utf8');

    if (Array.isArray(consumer.requiredAnySubstrings) && consumer.requiredAnySubstrings.length > 0) {
      const matched = consumer.requiredAnySubstrings.some((needle) => content.includes(needle));
      if (!matched) {
        throw new Error(
          `Consumer ${consumer.id} (${consumer.targetPath}) missing required reference (one of: ${consumer.requiredAnySubstrings.join(', ')})`
        );
      }
    }

    for (const needle of consumer.requiredSubstrings || []) {
      if (!content.includes(needle)) {
        throw new Error(`Consumer ${consumer.id} (${consumer.targetPath}) missing required token: ${needle}`);
      }
    }

    for (const banned of consumer.prohibitedSubstrings || []) {
      if (content.includes(banned)) {
        throw new Error(`Consumer ${consumer.id} (${consumer.targetPath}) contains prohibited token: ${banned}`);
      }
    }

    if (consumer.requireOciBrandLabels) {
      const requiredOciLabels = [
        'eu.airroofers.brand.logo="assets/brand/web/ugondu-logo.svg"',
        'eu.airroofers.brand.symbol="assets/brand/web/ugondu-symbol.svg"',
        `eu.airroofers.brand.primary_color="${primaryHex}"`,
        `eu.airroofers.brand.accent_color="${accentHex}"`
      ];
      for (const label of requiredOciLabels) {
        if (!content.toLowerCase().includes(label.toLowerCase())) {
          throw new Error(`OCI consumer ${consumer.id} (${consumer.targetPath}) missing canonical brand label: ${label}`);
        }
      }
    }
  }

  console.log(
    `[PASS] Logo usage audit: ${consumers.length} consumer surfaces verified against sole authority ${MANIFEST_REL}.`
  );
  return { status: 'PASS', consumerCount: consumers.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  try {
    auditLogoUsage();
  } catch (err) {
    console.error(`[FAIL] Logo Usage Audit Error: ${err.message}`);
    process.exit(1);
  }
}
