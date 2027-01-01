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

function stripHtmlVisibleText(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<[^>]+>/g, ' ');
}

test('EDITION-CAT-001: five canonical Ugondu editions and 78 pure Ugondu capabilities', () => {
  assert.deepEqual(
    CATALOG.canonicalEditions.map((e) => e.id),
    ['community', 'professional', 'business', 'enterprise', 'sovereign']
  );
  assert.equal(CATALOG.canonicalEditions.find((e) => e.id === 'sovereign').governmentOnly, true);
  assert.equal(CATALOG.product, 'ugondu');
  assert.equal(CATALOG.capabilityCount, 78);
  assert.equal(CATALOG.capabilities.length, 78);
  assert.equal(new Set(CATALOG.capabilities.map((c) => c.slug)).size, 78);
  const ranks = { community: 1, professional: 2, business: 3, enterprise: 4, sovereign: 5 };
  for (const capability of CATALOG.capabilities) {
    assert.ok(capability.slug && capability.name && capability.description);
    assert.doesNotMatch(capability.slug, /_/, 'Public capability slug must be clean kebab-case: ' + capability.slug);
    assert.deepEqual(
      Object.keys(capability.editionAccess).sort(),
      ['business', 'community', 'enterprise', 'professional', 'sovereign']
    );
    assert.ok(ranks[capability.minimumEdition], capability.slug);
    for (const edition of CATALOG.canonicalEditions) {
      assert.equal(
        capability.editionAccess[edition.id],
        edition.rank >= ranks[capability.minimumEdition],
        capability.slug
      );
    }
  }
});

test('EDITION-CAT-002: zero Akpati or WordPress contamination in Ugondu capability matrix or CEG', () => {
  assert.doesNotMatch(CEG, /MEDIA_[A-Z_]+/);
  assert.doesNotMatch(PAGE, /Akpati Media Manager|WordPress connector|CAP-30[123]|Program [A-F] —/i);
  assert.doesNotMatch(HOME, /Akpati Media Manager|WordPress connector|183 catalogue/i);
  assert.doesNotMatch(JSON.stringify(CATALOG), /Akpati|WordPress|MEDIA_/i);
});

test('EDITION-CAT-003: zero proprietary repo links, internal billing names, exposed API URLs or raw snake_case tokens on public pages', () => {
  for (const [label, content] of [
    ['editions/index.html', PAGE],
    ['index.html', HOME],
    ['edition-capabilities.json', JSON.stringify(CATALOG)],
    ['capability-matrix.json', JSON.stringify(MATRIX)],
  ]) {
    assert.doesNotMatch(content, /AeroBill|Mandatag/i, label + ' must not expose internal billing/licensing code names');
    assert.doesNotMatch(content, /api\.ugondu\.airroofers\.eu/i, label + ' must not expose backend API URL');
    assert.doesNotMatch(content, /billing\.airroofers\.eu/i, label + ' must not expose direct billing hostname');
    assert.doesNotMatch(content, /github\.com\/Chicitadel\/(akpati|platform-core)/i, label + ' must not expose private repo blob links');
    assert.doesNotMatch(content, /Source and readiness/i, label + ' must not render proprietary Source and readiness column');
  }
  for (const [label, html] of [['editions/index.html', PAGE], ['index.html', HOME]]) {
    const visible = stripHtmlVisibleText(html);
    assert.doesNotMatch(
      visible,
      /\b[A-Z0-9]{2,}_[A-Z0-9]{2,}(?:_[A-Z0-9]+)*\b/,
      label + ' must not render unresolved SCREAMING_SNAKE_CASE tokens'
    );
  }
});

test('EDITION-CAT-004: public edition page is crawlable, covers all 78 Ugondu capabilities and provides Scroll-to-Top', () => {
  assert.match(PAGE, /<h1>Ugondu Editions &amp; Complete Capability Matrix<\/h1>/);
  assert.match(PAGE, /application\/ld\+json/);
  assert.match(PAGE, /rel="canonical" href="https:\/\/ugondu\.airroofers\.eu\/editions\//);
  assert.match(PAGE, /id="scroll-top-btn"/, 'Editions page must provide Scroll-to-Top button');
  assert.match(HOME, /id="scroll-top-btn"/, 'Home page must provide Scroll-to-Top button');
  for (const capability of CATALOG.capabilities) {
    assert.ok(PAGE.includes('data-capability="' + capability.slug + '"'), capability.slug);
  }
  const ldMatch = PAGE.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(ldMatch, 'Edition page must expose JSON-LD.');
  const ld = JSON.parse(ldMatch[1]);
  assert.equal(ld.operatingSystem, 'Windows, macOS, Linux');
  assert.equal(ld.featureList.length, 78);
  for (const capability of CATALOG.capabilities) {
    assert.ok(ld.featureList.includes(capability.name), 'Missing SEO feature ' + capability.slug);
  }
  assert.ok(SITEMAP.includes('https://ugondu.airroofers.eu/editions/'));
  assert.equal(MATRIX.editionCapabilityCatalog.detailUrl, '/editions/');
  assert.equal(MATRIX.editionCapabilityCatalog.capabilityCount, 78);
});

test('EDITION-CAT-005: live pricing uses same-origin /api/pricing.php with zero hardcoded price fallback', () => {
  assert.doesNotMatch(HOME, /priceEur|FALLBACK_EDITIONS|livePricesByEdition/);
  assert.doesNotMatch(HOME, /€\s*\d|EUR\s*[0-9]|priceMonthly\s*:\s*\d/);
  assert.doesNotMatch(PAGE, /€\s*\d|EUR\s*[0-9]|priceMonthly\s*:\s*\d|priceEur|FALLBACK_EDITIONS/);
  assert.doesNotMatch(PAGE, /AggregateOffer|lowPrice|highPrice/);
  assert.match(HOME, /fetch\('\/api\/pricing\.php'/);
  assert.match(PAGE, /fetch\('\/api\/pricing\.php'/);
  assert.ok(fs.existsSync(path.join(WEB, 'api/pricing.php')));
  assert.ok(fs.existsSync(path.join(WEB, 'api/checkout.php')));
  assert.ok(API_SPEC.includes('  /catalog:'));
  assert.match(HOME, /No estimated or locally stored price is displayed/);
  assert.match(PAGE, /No estimated or locally stored price is displayed/);
});

test('EDITION-CAT-006: accurate legal-class eligibility and centralized long-press explainer mounted', () => {
  const allEligElements = PAGE.match(/<p class="edition-eligibility">[^<]+<\/p>/g) || [];
  assert.equal(allEligElements.length, 5, 'Expected five edition-eligibility labels');
  const govOnlyMatches = PAGE.match(/<p class="edition-eligibility">Government legal class only<\/p>/g) || [];
  assert.equal(govOnlyMatches.length, 1, 'Only Sovereign edition card may state Government legal class only');
  assert.match(PAGE, /\/assets\/airroofers-explainer\.js\?v=1\.1\.1/);
  assert.match(HOME, /\/assets\/airroofers-explainer\.js\?v=1\.1\.1/);
});
