'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const http = require('node:http');
const { signServiceIdentity, globalTrustRegistry } = require('../server/shared/dist/identity');

const serviceKeys = crypto.generateKeyPairSync('ed25519');
const servicePrivateKey = serviceKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const servicePublicKey = serviceKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const SERVICE_KEY_ID = 'key_fed_live_staging_v1';

globalTrustRegistry.registerKey({
  keyId: SERVICE_KEY_ID,
  algorithm: 'ed25519',
  status: 'ACTIVE',
  purpose: 'service-identity',
  publicKey: servicePublicKey,
});

function svcAuthHeader() {
  const token = signServiceIdentity('engine-core', 'billing-gateway', 'execute', servicePrivateKey, SERVICE_KEY_ID);
  return { Authorization: `Bearer ${token}` };
}

function httpJson(port, method, reqPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: reqPath,
        method,
        headers: {
          ...(data ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) } : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let parsed = null;
          try {
            parsed = raw ? JSON.parse(raw) : null;
          } catch {
            parsed = raw;
          }
          resolve({ status: res.statusCode, body: parsed });
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function redactValue(value) {
  if (typeof value !== 'string') return value;
  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/https?:\/\/\S+/gi, '[URL_REDACTED]')
    .replace(/\b(?:ab|mnd|air|sk|pk)_[A-Za-z0-9_]{8,}\b/g, '[TOKEN_REDACTED]');
}

function formatRedactedHttpDiagnostic(res) {
  const status = res?.status ?? 'unknown';
  const body = res?.body;
  if (!body || typeof body !== 'object') {
    const raw = typeof body === 'string' ? redactValue(body.slice(0, 240)) : '';
    return raw ? `status=${status} detail=${raw}` : `status=${status}`;
  }
  const picked = {};
  for (const key of ['error', 'code', 'message', 'reason', 'detail', 'correlationId', 'requestId']) {
    if (body[key] !== undefined && body[key] !== null) {
      picked[key] = redactValue(String(body[key]).slice(0, 200));
    }
  }
  return Object.keys(picked).length > 0
    ? `status=${status} ${JSON.stringify(picked)}`
    : `status=${status} keys=${Object.keys(body).slice(0, 8).join(',')}`;
}

async function fetchJson(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { ok: res.ok, status: res.status, body: json };
}

function hasUsableJwks(response) {
  return response?.ok === true &&
    Array.isArray(response.body?.keys) &&
    response.body.keys.length > 0;
}

async function fetchMandatagJwks(baseUrl) {
  const wellKnown = await fetchJson(`${baseUrl}/.well-known/jwks.json`);
  if (hasUsableJwks(wellKnown)) return { ...wellKnown, source: 'well-known' };

  // Some Mandatag deployments expose the API JWKS route while the
  // well-known alias is present but empty during key publication/rotation.
  // An empty 200 response is not a usable trust set; try the canonical API
  // route, then fail closed unless it contains at least one key.
  if (wellKnown.status === 404 || (wellKnown.ok && !hasUsableJwks(wellKnown))) {
    const api = await fetchJson(`${baseUrl}/api/v1/keys/jwks`);
    if (hasUsableJwks(api)) return { ...api, source: 'api-v1' };
    return {
      ...api,
      source: 'api-v1',
      discoveryError: `No usable Mandatag JWKS: well-known status=${wellKnown.status}, api status=${api.status}, api key count=${Array.isArray(api.body?.keys) ? api.body.keys.length : 0}`,
    };
  }
  return {
    ...wellKnown,
    discoveryError: `Mandatag well-known JWKS unavailable or invalid (status=${wellKnown.status})`,
  };
}

function signAeroBillWebhook(payload, secret) {
  const hex = crypto.createHmac('sha256', secret).update(JSON.stringify(payload), 'utf8').digest('hex');
  return `sha256=${hex}`;
}

async function runLiveStagingFederationAcceptance(t) {
  const requireLive = process.env.UGONDU_REQUIRE_LIVE_FEDERATION === 'true';
  const aeroStage = (process.env.AEROBILL_STAGING_URL || '').trim().replace(/\/+$/, '');
  const mandatagStage = (process.env.MANDATAG_STAGING_URL || '').trim().replace(/\/+$/, '');
  const aeroKey = (process.env.AEROBILL_API_KEY || '').trim();
  const mandatagKey = (process.env.MANDATAG_API_KEY || '').trim();
  const webhookSecret = (process.env.AEROBILL_WEBHOOK_SECRET || '').trim();

  if (!aeroStage || !mandatagStage || !aeroKey || !mandatagKey || !webhookSecret) {
    const reason =
      'Live authorized AeroBill/Mandatag staging credentials not configured (AEROBILL_STAGING_URL, MANDATAG_STAGING_URL, AEROBILL_API_KEY, MANDATAG_API_KEY, AEROBILL_WEBHOOK_SECRET)';
    if (requireLive) assert.fail(`[FED-LIVE-FAIL-CLOSED] ${reason}`);
    t.skip(reason);
    return;
  }

  const runId = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
  const tenantA = `tenant_cor_staging_${runId}`;
  const tenantB = `tenant_cor_iso_${runId}`;
  const aeroHeaders = { 'Content-Type': 'application/json', Authorization: `Bearer ${aeroKey}` };
  // 1. Authority health & JWKS
  const aeroHealth = await fetchJson(`${aeroStage}/health`);
  assert.equal(aeroHealth.ok, true, `AeroBill health failed: ${aeroHealth.status}`);
  const mndJwks = await fetchMandatagJwks(mandatagStage);
  assert.equal(mndJwks.ok, true, `Mandatag JWKS failed: ${mndJwks.status}`);
  assert.ok(
    hasUsableJwks(mndJwks),
    mndJwks.discoveryError || 'Mandatag JWKS must expose at least one usable verification key'
  );

  // 2. Fail-closed invalid credentials on both authorities
  const badAero = await fetchJson(`${aeroStage}/api/v1/subscriptions/${encodeURIComponent(tenantA)}`, {
    headers: { Authorization: 'Bearer ab_prod_invalid_0000' },
  });
  assert.equal(badAero.status, 401, 'AeroBill must reject invalid Bearer key with 401');

  const badMnd = await fetchJson(`${mandatagStage}/api/v1/entitlements/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer mnd_prod_invalid_0000' },
    body: JSON.stringify({ tenantId: tenantA, edition: 'enterprise' }),
  });
  assert.equal(badMnd.status, 401, 'Mandatag must reject invalid Bearer key with 401');

  // 3. Non-charging checkout session + idempotency + conflict
  const checkoutIdemp = `chk_live_${runId}`;
  const chk1 = await fetchJson(`${aeroStage}/api/v1/checkout/sessions`, {
    method: 'POST',
    headers: { ...aeroHeaders, 'Idempotency-Key': checkoutIdemp },
    body: JSON.stringify({ tenantId: tenantA, edition: 'professional' }),
  });
  assert.ok(chk1.status === 200 || chk1.status === 201, `Checkout failed (${formatRedactedHttpDiagnostic(chk1)})`);
  assert.ok(chk1.body?.sessionId && chk1.body?.checkoutUrl, 'Checkout must return sessionId and checkoutUrl');
  assert.equal(chk1.body?.status, 'open', 'Non-charging staging checkout must remain open (unpaid)');

  const chkReplay = await fetchJson(`${aeroStage}/api/v1/checkout/sessions`, {
    method: 'POST',
    headers: { ...aeroHeaders, 'Idempotency-Key': checkoutIdemp },
    body: JSON.stringify({ tenantId: tenantA, edition: 'professional' }),
  });
  assert.equal(chkReplay.status, 200);
  assert.equal(chkReplay.body?.sessionId, chk1.body.sessionId);

  const chkConflict = await fetchJson(`${aeroStage}/api/v1/checkout/sessions`, {
    method: 'POST',
    headers: { ...aeroHeaders, 'Idempotency-Key': checkoutIdemp },
    body: JSON.stringify({ tenantId: tenantA, edition: 'enterprise' }),
  });
  assert.equal(chkConflict.status, 409, 'Idempotency-Key payload mismatch must return 409');

  // 4. Upgrade, subscription read, tenant isolation & invoices
  const upg = await fetchJson(`${aeroStage}/api/v1/subscriptions/upgrade`, {
    method: 'POST',
    headers: { ...aeroHeaders, 'Idempotency-Key': `upg_live_${runId}` },
    body: JSON.stringify({ tenantId: tenantA, targetEdition: 'enterprise' }),
  });
  assert.equal(upg.status, 200);
  assert.ok(upg.body?.sessionId && upg.body?.upgradeUrl);

  const subA = await fetchJson(`${aeroStage}/api/v1/subscriptions/${encodeURIComponent(tenantA)}`, { headers: aeroHeaders });
  assert.equal(subA.status, 200);
  assert.equal(subA.body?.edition, 'enterprise');

  const subB = await fetchJson(`${aeroStage}/api/v1/subscriptions/${encodeURIComponent(tenantB)}`, { headers: aeroHeaders });
  assert.equal(subB.status, 200);
  assert.equal(subB.body?.status, 'none', 'Unrelated tenant must remain isolated');

  const invA = await fetchJson(`${aeroStage}/api/v1/invoices?tenantId=${encodeURIComponent(tenantA)}`, { headers: aeroHeaders });
  assert.equal(invA.status, 200);
  assert.ok(Array.isArray(invA.body?.invoices));

  // 5. Usage metering + idempotency + conflict
  const meterEvt = `meter_live_${runId}`;
  const meterTimestamp = new Date().toISOString();
  const m1 = await fetchJson(`${aeroStage}/api/v1/metering/usage`, {
    method: 'POST',
    headers: aeroHeaders,
    body: JSON.stringify({ eventId: meterEvt, tenantId: tenantA, metric: 'deployments', quantity: 1, timestamp: meterTimestamp }),
  });
  assert.ok(m1.status === 200 || m1.status === 202);
  const mDup = await fetchJson(`${aeroStage}/api/v1/metering/usage`, {
    method: 'POST',
    headers: aeroHeaders,
    body: JSON.stringify({ eventId: meterEvt, tenantId: tenantA, metric: 'deployments', quantity: 1, timestamp: meterTimestamp }),
  });
  assert.equal(mDup.status, 200);
  const mConflict = await fetchJson(`${aeroStage}/api/v1/metering/usage`, {
    method: 'POST',
    headers: aeroHeaders,
    body: JSON.stringify({ eventId: meterEvt, tenantId: tenantA, metric: 'deployments', quantity: 99, timestamp: meterTimestamp }),
  });
  assert.equal(mConflict.status, 409);

  // 6. End-to-end Ugondu gateway: JWKS sync -> signed payment webhook -> Mandatag refresh -> authorize -> refund revoke -> blocked
  const prevEnv = {
    NODE_ENV: process.env.NODE_ENV,
    AEROBILL_URL: process.env.AEROBILL_URL,
    MANDATAG_AUTHORITY_URL: process.env.MANDATAG_AUTHORITY_URL,
  };
  process.env.NODE_ENV = 'test';
  process.env.AEROBILL_URL = aeroStage;
  process.env.MANDATAG_AUTHORITY_URL = `${mandatagStage}/api/v1`;

  const gw = require('../server/billing-gateway/dist/index.js');
  gw.clearReplayCache();
  gw.tenantLifecycleOverrides.clear();

  const server = await new Promise((resolve) => {
    const s = gw.app.listen(0, '127.0.0.1', () => resolve(s));
  });
  const gwPort = server.address().port;

  try {
    const syncRes = await httpJson(gwPort, 'POST', '/v1/keys/mandatag/sync', {}, svcAuthHeader());
    assert.equal(syncRes.status, 200);
    assert.ok(syncRes.body.registeredKeys >= 1);

    const payEvt = {
      eventId: `evt_pay_live_${runId}`,
      eventType: 'payment.succeeded',
      tenantId: tenantA,
      invoiceId: `inv_live_${runId}`,
      edition: 'enterprise',
      timestamp: new Date().toISOString(),
    };
    const payRes = await httpJson(gwPort, 'POST', '/v1/webhooks/aerobill', payEvt, {
      'x-aerobill-signature': signAeroBillWebhook(payEvt, webhookSecret),
      'x-aerobill-timestamp': String(Math.floor(Date.now() / 1000)),
    });
    // Step 3 intentionally created a non-charging (unpaid) checkout on AeroBill, so live
    // Mandatag MUST fail closed (403 AEROBILL_SUBSCRIPTION_REQUIRED) when refreshing entitlements.
    assert.equal(
      payRes.status,
      403,
      `Live Mandatag must reject unpaid subscription entitlement refresh with 403 (got ${payRes.status})`
    );

    const unpaidAuth = await httpJson(
      gwPort,
      'POST',
      '/v1/authorize',
      { tenantId: tenantA, requiredEdition: 'enterprise' },
      svcAuthHeader()
    );
    assert.ok(unpaidAuth.status === 401 || unpaidAuth.status === 403, 'Unpaid tenant without token must be rejected');

    const paidTenantId = (process.env.UGONDU_LIVE_PAID_TENANT_ID || '').trim();
    if (paidTenantId) {
      const paidSubId = (process.env.UGONDU_LIVE_PAID_SUBSCRIPTION_ID || '').trim() || undefined;
      const paidEdition = (process.env.UGONDU_LIVE_PAID_EDITION || 'enterprise').trim();
      const paidEvt = {
        eventId: `evt_paid_live_${runId}`,
        eventType: 'payment.succeeded',
        tenantId: paidTenantId,
        subscriptionId: paidSubId,
        invoiceId: `inv_paid_live_${runId}`,
        edition: paidEdition,
        timestamp: new Date().toISOString(),
      };
      const paidRes = await httpJson(gwPort, 'POST', '/v1/webhooks/aerobill', paidEvt, {
        'x-aerobill-signature': signAeroBillWebhook(paidEvt, webhookSecret),
        'x-aerobill-timestamp': String(Math.floor(Date.now() / 1000)),
      });
      assert.equal(paidRes.status, 200);
      assert.equal(paidRes.body.synced, true);
      assert.ok(typeof paidRes.body.entitlementToken === 'string' && paidRes.body.entitlementToken.split('.').length === 3);

      const authOk = await httpJson(
        gwPort,
        'POST',
        '/v1/authorize',
        { token: paidRes.body.entitlementToken, requiredEdition: paidEdition },
        svcAuthHeader()
      );
      assert.equal(authOk.status, 200);
      assert.equal(authOk.body.outcome, 'authorized');
      assert.equal(authOk.body.tenantId, paidTenantId);

      const refEvt = {
        eventId: `evt_ref_live_${runId}`,
        eventType: 'charge.refunded',
        tenantId: paidTenantId,
        invoiceId: `inv_paid_live_${runId}`,
        reason: 'staging_acceptance_refund',
        timestamp: new Date().toISOString(),
      };
      const refRes = await httpJson(gwPort, 'POST', '/v1/webhooks/aerobill', refEvt, {
        'x-aerobill-signature': signAeroBillWebhook(refEvt, webhookSecret),
        'x-aerobill-timestamp': String(Math.floor(Date.now() / 1000)),
      });
      assert.equal(refRes.status, 200);
      assert.equal(refRes.body.processed, true);
      assert.equal(refRes.body.status, 'revoked');

      const authBlocked = await httpJson(
        gwPort,
        'POST',
        '/v1/authorize',
        { token: paidRes.body.entitlementToken, requiredEdition: paidEdition },
        svcAuthHeader()
      );
      assert.equal(authBlocked.status, 403);
      assert.equal(authBlocked.body.code, 'LICENSE_REVOKED');
      assert.equal(authBlocked.body.outcome, 'revoked');
    }
  } finally {
    await new Promise((r) => server.close(r));
    for (const [k, v] of Object.entries(prevEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

if (require.main === module) {
  test('FED-007: Live staging commercial federation acceptance suite (non-charging)', runLiveStagingFederationAcceptance);
}

module.exports = { runLiveStagingFederationAcceptance, fetchMandatagJwks, hasUsableJwks };
