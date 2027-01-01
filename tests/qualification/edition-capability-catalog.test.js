'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '../..');
const WEB = path.join(ROOT, 'web/ugondu.airroofers.eu');
const CATALOG = JSON.parse(fs.readFileSync(path.join(WEB, 'edition-capabilities.json'), 'utf8'));
const PAGE = fs.readFileSync(path.join(WEB, 'editions/index.html'), 'utf8');
const HOME = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8');
const SITEMAP = fs.readFileSync(path.join(WEB, 'sitemap.xml'), 'utf8');
const MATRIX = JSON.parse(fs.readFileSync(path.join(WEB, 'capability-matrix.json'), 'utf8'));
const CEG = fs.readFileSync(path.join(ROOT, 'server/capabilities/src/edition-registry/CegCapabilityMatrix.ts'), 'utf8');

test('EDITION-CAT-001: five canonical editions and explicit access on every capability', () => {
  assert.deepEqual(CATALOG.canonicalEditions.map((e) => e.id), ['community', 'professional', 'business', 'enterprise', 'sovereign']);
  assert.deepEqual(CATALOG.canonicalEditions.find((e) => e.id === 'sovereign').eligibleLegalClasses, ['GOVERNMENT']);
  assert.equal(new Set(CATALOG.capabilities.map((c) => c.id)).size, CATALOG.capabilities.length);
  for (const capability of CATALOG.capabilities) {
    assert.ok(capability.id && capability.name && capability.description && capability.minimumEdition);
    assert.deepEqual(Object.keys(capability.editionAccess).sort(), ['business', 'community', 'enterprise', 'professional', 'sovereign']);
    assert.equal(capability.editionAccess[capability.minimumEdition.toLowerCase()], true, capability.id);
    assert.ok(CEG.includes(`'${capability.id}'`), `Missing CEG capability: ${capability.id}`);
    const ranks = { community: 1, professional: 2, business: 3, enterprise: 4, sovereign: 5 };
    for (const edition of CATALOG.canonicalEditions) assert.equal(capability.editionAccess[edition.id], edition.rank >= ranks[capability.minimumEdition.toLowerCase()]);
  }
});

test('EDITION-CAT-002: Akpati Extension and Media Manager are individually catalogued integration-owned features', () => {
  const akpati = CATALOG.capabilities.filter((c) => c.deliveryMode === 'AKPATI_INTEGRATION');
  assert.ok(akpati.length >= 40);
  assert.ok(akpati.every((c) => c.owner.startsWith('Akpati')));
  assert.ok(akpati.every((c) => /independent release qualification/i.test(c.qualificationNote)));
  assert.ok(akpati.some((c) => c.id === 'AKPATI_PUBLICATION_CONTROLS'));
  assert.ok(akpati.some((c) => c.id === 'MEDIA_SHA256_DEDUPLICATION'));
  assert.ok(akpati.some((c) => c.id === 'MEDIA_LEGAL_HOLD_RETENTION'));
});

test('EDITION-CAT-003: public edition page is crawlable and covers every capability', () => {
  assert.match(PAGE, /<h1>Ugondu Editions & Complete Capability Matrix<\/h1>/);
  assert.match(PAGE, /application\/ld\+json/);
  assert.match(PAGE, /rel="canonical" href="https:\/\/ugondu\.airroofers\.eu\/editions\//);
  for (const capability of CATALOG.capabilities) assert.ok(PAGE.includes(`data-capability="${capability.id}"`), capability.id);
  assert.ok(SITEMAP.includes('https://ugondu.airroofers.eu/editions/'));
  assert.equal(MATRIX.editionCapabilityCatalog.detailUrl, '/editions/');
});

test('EDITION-CAT-004: public pricing has no local amount, interval, currency or checkout fallback', () => {
  assert.doesNotMatch(HOME, /priceEur|FALLBACK_EDITIONS|livePricesByEdition/);
  assert.doesNotMatch(HOME, /€\s*\d|EUR\s*[0-9]|priceMonthly\s*:\s*\d/);
  assert.match(HOME, /api\.ugondu\.airroofers\.eu\/v1\/catalog\?product=ugondu/);
  assert.match(HOME, /pricingLoadState = 'unavailable'/);
  assert.match(HOME, /No estimated or locally stored price is displayed/);
  assert.match(CATALOG.commercialAuthority.pricingPolicy, /No local price fallback/);
});

test('EDITION-CAT-005: pricing, licensing and qualification authorities are separated', () => {
  assert.equal(CATALOG.entitlementAuthority.licensing, 'Mandatag');
  assert.equal(CATALOG.commercialAuthority.billing, 'AeroBill');
  assert.match(CATALOG.qualificationPolicy, /not implementation or production qualification/i);
  assert.match(PAGE, /independently qualified Akpati integration/i);
});
