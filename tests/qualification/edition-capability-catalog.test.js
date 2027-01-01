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
const API_SPEC = fs.readFileSync(path.join(ROOT, 'api/openapi.yaml'), 'utf8');
const MATRIX = JSON.parse(fs.readFileSync(path.join(WEB, 'capability-matrix.json'), 'utf8'));
const CEG = fs.readFileSync(path.join(ROOT, 'server/capabilities/src/edition-registry/CegCapabilityMatrix.ts'), 'utf8');

test('EDITION-CAT-001: canonical editions, explicit access and CEG alignment', () => {
  assert.deepEqual(CATALOG.canonicalEditions.map((e) => e.id), ['community', 'professional', 'business', 'enterprise', 'sovereign']);
  assert.deepEqual(CATALOG.canonicalEditions.find((e) => e.id === 'sovereign').eligibleLegalClasses, ['GOVERNMENT']);
  assert.equal(CATALOG.capabilityCount, CATALOG.capabilities.length);
  assert.equal(CATALOG.capabilityCount, 183);
  assert.equal(CATALOG.nativeCapabilityCount, 60);
  assert.equal(CATALOG.platformEntitlementCount, 18);
  assert.equal(new Set(CATALOG.capabilities.map((c) => c.id)).size, CATALOG.capabilities.length);
  const ranks = { community: 1, professional: 2, business: 3, enterprise: 4, sovereign: 5 };
  for (const capability of CATALOG.capabilities) {
    assert.ok(capability.id && capability.name && capability.description);
    assert.deepEqual(Object.keys(capability.editionAccess).sort(), ['business', 'community', 'enterprise', 'professional', 'sovereign']);
    if (capability.deliveryMode === 'AKPATI_CONNECTOR_SCOPE') {
      assert.equal(capability.minimumEdition, null, capability.id);
      assert.ok(Object.values(capability.editionAccess).every((included) => included === false), capability.id);
      assert.ok(!CEG.includes("'" + capability.id + "'"), 'Scaffold connector must not be edition-entitled: ' + capability.id);
      continue;
    }
    assert.ok(capability.minimumEdition);
    assert.equal(capability.editionAccess[capability.minimumEdition.toLowerCase()], true, capability.id);
    if (capability.deliveryMode === 'PLATFORM_ENTITLEMENT') {
      assert.equal(capability.implementationStatus, 'CENTRAL_ENTITLEMENT_DECLARED');
      assert.equal(capability.qualificationStatus, 'ENTITLEMENT_MAPPING_ONLY');
      assert.ok(capability.sourceRefs?.some((ref) => ref.includes('platform-core/blob/')), capability.id);
    } else {
      assert.ok(['NATIVE', 'AKPATI_INTEGRATION'].includes(capability.deliveryMode), capability.id);
      assert.ok(CEG.includes("'" + capability.id + "'"), 'Missing CEG capability: ' + capability.id);
    }
    for (const edition of CATALOG.canonicalEditions) {
      assert.equal(capability.editionAccess[edition.id], edition.rank >= ranks[capability.minimumEdition.toLowerCase()], capability.id);
    }
  }
});

test('EDITION-CAT-002: Akpati Media Manager capabilities are detailed and source-linked', () => {
  const akpati = CATALOG.capabilities.filter((c) => c.deliveryMode === 'AKPATI_INTEGRATION');
  assert.ok(akpati.length >= 80);
  assert.equal(CATALOG.akpatiIntegrationCount, akpati.length);
  assert.equal(akpati.length, 83);
  assert.ok(akpati.every((c) => c.owner === 'Akpati Media Manager'));
  assert.ok(akpati.every((c) => c.sourceRefs?.length > 0));
  assert.ok(akpati.every((c) => c.qualificationStatus === 'INDEPENDENT_AKPATI_RUNTIME_QUALIFICATION_REQUIRED'));
  for (const id of [
    'MEDIA_BINARY_ASSET_INGESTION',
    'MEDIA_TWO_PHASE_SIGNED_UPLOAD',
    'MEDIA_SHA256_DEDUPLICATION',
    'MEDIA_EXIF_IPTC_METADATA_PROVIDERS',
    'MEDIA_AI_CAPTIONING_TAGGING',
    'MEDIA_ASSET_KNOWLEDGE_GRAPH',
    'MEDIA_LEGAL_HOLD_RETENTION',
    'MEDIA_VISUAL_MEMORY_GRAPH',
    'MEDIA_SOVEREIGN_AIR_GAPPED_OPERATION',
  ]) assert.ok(akpati.some((c) => c.id === id), 'Missing Akpati media feature ' + id);
});

test('EDITION-CAT-003: Akpati extension and WordPress connector scope is truthful and not edition-entitled', () => {
  const connectorScope = CATALOG.capabilities.filter((c) => c.deliveryMode === 'AKPATI_CONNECTOR_SCOPE');
  assert.ok(connectorScope.length >= 20);
  assert.equal(CATALOG.akpatiConnectorScopeCount, connectorScope.length);
  assert.equal(connectorScope.length, 22);
  assert.ok(connectorScope.every((c) => c.sourceRefs?.length > 0));
  assert.ok(connectorScope.every((c) => Object.values(c.editionAccess).every((included) => included === false)));
  assert.equal(CATALOG.akpatiIntegrationStatus.wordpressConnector, 'SCAFFOLD');
  assert.equal(CATALOG.akpatiIntegrationStatus.wordpressProviderLifecycle, 'NO_OP_STUB');
  assert.equal(CATALOG.akpatiIntegrationStatus.extensionSignatureVerification, 'PRESENCE_ONLY_NOT_CRYPTOGRAPHIC');
  assert.ok(connectorScope.some((c) => c.id === 'AKPATI_WORDPRESS_PLUGIN_BOOTSTRAP' && c.implementationStatus === 'SCAFFOLD_ONLY'));
  assert.ok(connectorScope.some((c) => c.id === 'AKPATI_EXTENSION_SIGNATURE_PRESENCE_GATE' && c.implementationStatus === 'PRESENCE_ONLY_NOT_CRYPTOGRAPHIC'));
  assert.ok(connectorScope.some((c) => c.id === 'AKPATI_WORDPRESS_WEBHOOK_HMAC_VERIFICATION' && c.implementationStatus === 'SOURCE_IMPLEMENTED'));
  assert.equal(CATALOG.assuranceControls.length, 3);
  assert.equal(CATALOG.assurancePrograms.length, 6);
  assert.ok(CATALOG.sourceReferences.some((s) => String(s.path).includes('PRODUCT_BACKLOG.md')));
  assert.ok(!CATALOG.capabilities.some((c) => ['MEDIA_HSM_CUSTODY', 'MEDIA_OFFLINE_SOVEREIGN_ARCHIVE', 'AKPATI_PRIVATE_EXTENSION_REGISTRY'].includes(c.id)));
});

test('EDITION-CAT-004: public edition page is crawlable and covers every capability', () => {
  assert.match(PAGE, /<h1>Ugondu Editions &amp; Complete Capability Matrix<\/h1>/);
  assert.match(PAGE, /application\/ld\+json/);
  assert.match(PAGE, /rel="canonical" href="https:\/\/ugondu\.airroofers\.eu\/editions\//);
  assert.match(PAGE, /WordPress connector/i);
  assert.match(PAGE, /183 individual catalogue entries/i);
  assert.match(PAGE, /18 platform entitlements/i);
  for (const capability of CATALOG.capabilities) assert.ok(PAGE.includes('data-capability="' + capability.id + '"'), capability.id);
  const ldMatch = PAGE.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, 'Edition page must expose JSON-LD.');
  const ld = JSON.parse(ldMatch[1]);
  assert.equal(ld.operatingSystem, 'Windows, macOS, Linux');
  const editionMapped = CATALOG.capabilities.filter((c) => c.deliveryMode !== 'AKPATI_CONNECTOR_SCOPE');
  assert.equal(ld.featureList.length, editionMapped.length);
  for (const capability of editionMapped) assert.ok(ld.featureList.includes(capability.name), 'Missing SEO feature ' + capability.id);
  assert.ok(SITEMAP.includes('https://ugondu.airroofers.eu/editions/'));
  assert.equal(MATRIX.editionCapabilityCatalog.detailUrl, '/editions/');
});

test('EDITION-CAT-005: pricing has no local amount, interval, currency or checkout fallback', () => {
  assert.doesNotMatch(HOME, /priceEur|FALLBACK_EDITIONS|livePricesByEdition/);
  assert.doesNotMatch(HOME, /€\s*\d|EUR\s*[0-9]|priceMonthly\s*:\s*\d/);
  assert.match(HOME, /api\.ugondu\.airroofers\.eu\/v1\/catalog\?product=ugondu/);
  assert.ok(API_SPEC.includes('  /catalog:'));
  assert.ok(API_SPEC.includes('canonicalEdition:'));
  assert.ok(API_SPEC.includes('sovereign'));
  assert.ok(API_SPEC.includes('monthlyCents:'));
  assert.ok(API_SPEC.includes('annualCents:'));
  assert.match(HOME, /pricingLoadState = 'unavailable'/);
  assert.match(HOME, /No estimated or locally stored price is displayed/);
  assert.doesNotMatch(PAGE, /AggregateOffer|lowPrice|highPrice/);
  assert.match(CATALOG.commercialAuthority.pricingPolicy, /No local price fallback/);
  assert.equal(MATRIX.editionCapabilityCatalog.pricingAuthority, 'AeroBill');
});

test('EDITION-CAT-006: pricing, licensing and qualification authorities remain separated', () => {
  assert.equal(CATALOG.entitlementAuthority.licensing, 'Mandatag');
  assert.equal(CATALOG.commercialAuthority.billing, 'AeroBill');
  assert.match(CATALOG.qualificationPolicy, /not implementation or production qualification/i);
});

test('EDITION-CAT-007: per-capability source links use blob paths, accurate legal classes and live pricing fetch', () => {
  for (const capability of CATALOG.capabilities) {
    for (const ref of capability.sourceRefs || []) {
      assert.doesNotMatch(ref, /\/tree\/[0-9a-f]{40}\/.+\.[a-z0-9]+$/i, capability.id + ' uses /tree/ for file: ' + ref);
      assert.doesNotMatch(ref, /domains\/media\/src\/README\.md/, capability.id + ' uses broken Media README path');
      assert.doesNotMatch(ref, /domains\/media\/src\/(ingestion|lifecycle|events)\/index\.ts/, capability.id + ' uses missing index.ts');
    }
  }
  assert.doesNotMatch(PAGE, /\/tree\/[0-9a-f]{40}\/[^"']+\.[a-z0-9]+["']/i);
  assert.doesNotMatch(PAGE, /domains\/media\/src\/README\.md/);
  const allEligElements = PAGE.match(/<p class="edition-eligibility">[^<]+<\/p>/g) || [];
  assert.equal(allEligElements.length, 5, 'Expected five edition-eligibility labels');
  const govOnlyMatches = PAGE.match(/<p class="edition-eligibility">Government legal class only<\/p>/g) || [];
  assert.equal(govOnlyMatches.length, 1, 'Only Sovereign edition card may state Government legal class only');
  assert.match(PAGE, /api\.ugondu\.airroofers\.eu\/v1\/catalog\?product=ugondu/);
  assert.doesNotMatch(PAGE, /€\s*\d|EUR\s*[0-9]|priceMonthly\s*:\s*\d|priceEur|FALLBACK_EDITIONS/);
  assert.match(PAGE, /No estimated or locally stored price is displayed/);
  assert.match(PAGE, /\/assets\/airroofers-explainer\.js\?v=1\.1\.1/);
  assert.ok(CATALOG.akpatiReconciliationCommit, 'Expected reconciled Akpati commit reference');
});
