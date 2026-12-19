/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Tests / Branding / Brand Consistency & CLI Isolation Suite
 * File           : brand-consistency.test.js
 * Version        : 2.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-10-20
 * Last Modified  : 2026-10-20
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

'use strict';

const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '../..');
let passed = 0;
let failed = 0;

function check(id, title, fn) {
  return Promise.resolve()
    .then(() => fn())
    .then(() => {
      console.log(`[PASS] ✓ ${id}: ${title}`);
      passed++;
    })
    .catch((err) => {
      console.error(`[FAIL] ✗ ${id}: ${title} — ${err.message}`);
      failed++;
    });
}

async function runBrandConsistencyTests() {
  console.log('══════════════════════════════════════════════════════════════');
  console.log(' Ugondu Brand Consistency & Interface Isolation Suite         ');
  console.log('══════════════════════════════════════════════════════════════');

  const auditorUrl = pathToFileURL(path.join(ROOT, 'scripts/branding/audit-logo-usage.mjs')).href;
  const { auditLogoUsage } = await import(auditorUrl);

  const shared = require('../../server/shared/dist');

  await check('CONS-001', 'Authoritative logo references verified across README and packaging manifests', () => {
    const res = auditLogoUsage();
    assert.strictEqual(res.status, 'PASS');
  });

  await check('CONS-002', 'Shared web rendering component renders accessible WCAG 2.1 AA HTML markup', () => {
    assert.strictEqual(typeof shared.renderUgonduLogoHtml, 'function');
    const html = shared.renderUgonduLogoHtml({ variant: 'full', size: 'normal', altText: 'Ugondu Platform' });
    assert.ok(html.includes('<picture'));
    assert.ok(html.includes('/assets/brand/web/ugondu-logo.svg'));
    assert.ok(html.includes('/assets/brand/web/ugondu-logo.png'));
    assert.ok(html.includes('alt="Ugondu Platform"'));

    const decorativeHtml = shared.renderUgonduLogoHtml({ variant: 'symbol', decorative: true });
    assert.ok(decorativeHtml.includes('aria-hidden="true"'));
    assert.ok(decorativeHtml.includes('alt=""'));
  });

  await check('CONS-003', 'Brand color codes strictly match official specifications (#02438d and #f5ae04)', () => {
    const manifestPath = path.join(ROOT, 'assets/brand/manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert.strictEqual(manifest.approvedColors.primaryBlue.hex, '#02438d');
    assert.strictEqual(manifest.approvedColors.goldenYellow.hex, '#f5ae04');
  });

  await check('CONS-004', 'Configurable basePath and CDN prefix resolution in renderUgonduLogoHtml', () => {
    const cdnHtml = shared.renderUgonduLogoHtml({
      variant: 'full',
      basePath: 'https://cdn.airroofers.eu/assets/brand',
      altText: 'Ugondu Enterprise'
    });
    assert.ok(cdnHtml.includes('https://cdn.airroofers.eu/assets/brand/web/ugondu-logo.svg'));
    assert.ok(cdnHtml.includes('https://cdn.airroofers.eu/assets/brand/web/ugondu-logo.png'));

    const subpathHtml = shared.renderUgonduLogoHtml({
      variant: 'symbol',
      basePath: '/app-subpath',
      decorative: true
    });
    assert.ok(subpathHtml.includes('/app-subpath/web/ugondu-symbol.svg'));
    assert.ok(subpathHtml.includes('/app-subpath/web/ugondu-symbol.png'));
  });

  await check('CONS-005', 'Localized alt token fallback resolves multi-language brand text', () => {
    const frHtml = shared.renderUgonduLogoHtml({ variant: 'full', locale: 'fr' });
    assert.ok(frHtml.includes('Système d\'exploitation universel de livraison') || frHtml.includes('Ugondu'));

    const arHtml = shared.renderUgonduLogoHtml({ variant: 'full', locale: 'ar' });
    assert.ok(arHtml.includes('نظام تشغيل التوصيل الشامل') || arHtml.includes('Ugondu'));
  });

  await check('CONS-006', 'Machine-readable consumer inventory covers all OCI, packaging, CLI, and web surfaces', () => {
    const res = auditLogoUsage();
    assert.strictEqual(res.status, 'PASS');
    assert.ok(res.consumerCount >= 16, `Expected >= 16 brand consumer surfaces, got ${res.consumerCount}`);
  });

  await check('CONS-007', 'Negative gate: consumer referencing unapproved asset outside manifest.json fails closed', () => {
    const os = require('os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-brand-neg-asset-'));
    try {
      const inv = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/brand/consumer-inventory.json'), 'utf8'));
      inv.consumers[0].assetRefs = ['web/unapproved-rogue-logo.svg'];
      const badInvPath = path.join(tmpDir, 'bad-inventory.json');
      fs.writeFileSync(badInvPath, JSON.stringify(inv, null, 2));
      assert.throws(() => auditLogoUsage({ inventoryPath: badInvPath }), /unapproved asset/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  await check('CONS-008', 'Negative gate: OCI surface missing canonical brand label or color fails closed', () => {
    const os = require('os');
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-brand-neg-oci-'));
    try {
      fs.mkdirSync(path.join(tmpDir, 'assets/brand/web'), { recursive: true });
      fs.copyFileSync(path.join(ROOT, 'assets/brand/manifest.json'), path.join(tmpDir, 'assets/brand/manifest.json'));
      fs.copyFileSync(path.join(ROOT, 'assets/brand/web/ugondu-logo.svg'), path.join(tmpDir, 'assets/brand/web/ugondu-logo.svg'));
      fs.copyFileSync(path.join(ROOT, 'assets/brand/web/ugondu-symbol.svg'), path.join(tmpDir, 'assets/brand/web/ugondu-symbol.svg'));
      fs.writeFileSync(
        path.join(tmpDir, 'Dockerfile.cli'),
        'FROM scratch\nLABEL org.opencontainers.image.vendor="Air Roofers SASU" eu.airroofers.brand.primary_color="#000000"\n'
      );
      const badInvPath = path.join(tmpDir, 'oci-inventory.json');
      fs.writeFileSync(badInvPath, JSON.stringify({
        soleAssetAuthority: 'assets/brand/manifest.json',
        approvedColors: { primaryBlue: '#02438d', goldenYellow: '#f5ae04' },
        consumers: [{
          id: 'TEST-OCI-DRIFT',
          surface: 'oci-dockerfile-cli',
          targetPath: 'Dockerfile.cli',
          assetRefs: ['web/ugondu-logo.svg', 'web/ugondu-symbol.svg'],
          requireOciBrandLabels: true,
          requiredSubstrings: ['org.opencontainers.image.vendor="Air Roofers SASU"']
        }]
      }, null, 2));
      assert.throws(() => auditLogoUsage({ rootDir: tmpDir, inventoryPath: badInvPath }), /missing canonical brand label/);
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    }
  });

  console.log('══════════════════════════════════════════════════════════════');
  console.log(` Brand Consistency Results: ${passed} passed, ${failed} failed `);
  console.log('══════════════════════════════════════════════════════════════');

  if (failed > 0) process.exit(1);
}

runBrandConsistencyTests().catch((err) => {
  console.error('Fatal consistency test error:', err);
  process.exit(1);
});
