/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Tests / Contract — Commercial Federation (AeroBill & Mandatag)
 * File           : commercial-federation-contract.test.js
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor
 * Organization   : Air Roofers SASU / Enterprise Governance
 * Created Date   : 2026-11-14
 * Last Modified  : 2026-11-14
 * Classification : COMMERCIAL | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createHmac, generateKeyPairSync, sign } = require('node:crypto');
const { test, describe, before, after } = require('node:test');

const { signServiceIdentity, globalTrustRegistry } = require('../server/shared/dist/identity');
const {
  app,
  clearReplayCache,
  usageLedger,
  UsageMeterLedger,
  tenantLifecycleOverrides,
} = require('../server/billing-gateway/dist/index');

const svcKeys = generateKeyPairSync('ed25519');
const svcPriv = svcKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const svcPub = svcKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const SVC_KEY_ID = 'key_fed_svc_test_v1';

const mandatagRotKeys = generateKeyPairSync('ed25519');
const mandatagRotPriv = mandatagRotKeys.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
const mandatagRotPub = mandatagRotKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString();
const MANDATAG_ROT_KEY_ID = 'key_mandatag_rot_v2';

globalTrustRegistry.registerKey({
  keyId: SVC_KEY_ID,
  algorithm: 'ed25519',
  status: 'ACTIVE',
  purpose: 'service-identity',
  publicKey: svcPub,
});

function signMandatagJwt(payloadClaims, keyId = MANDATAG_ROT_KEY_ID, privPem = mandatagRotPriv) {
  const headerB64 = Buffer.from(JSON.stringify({ alg: 'EdDSA', typ: 'JWT', kid: keyId })).toString('base64url');
  const payloadB64 = Buffer.from(JSON.stringify(payloadClaims)).toString('base64url');
  const sigB64 = sign(null, Buffer.from(`${headerB64}.${payloadB64}`), privPem).toString('base64url');
  return `${headerB64}.${payloadB64}.${sigB64}`;
}

function signAeroBillWebhook(payload, secret) {
  return 'sha256=' + createHmac('sha256', secret).update(JSON.stringify(payload), 'utf8').digest('hex');
}

function httpJson(port, method, reqPath, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const data = body !== undefined ? JSON.stringify(body) : null;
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
        let raw = '';
        res.on('data', (chunk) => { raw += chunk; });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, headers: res.headers, body: raw ? JSON.parse(raw) : {} });
          } catch {
            resolve({ status: res.statusCode, headers: res.headers, body: raw });
          }
        });
      }
    );
    req.on('error', reject);
    if (data) req.write(data);
    req.end();
  });
}

function svcAuthHeader() {
  const tok = signServiceIdentity('engine-core', 'billing-gateway', 'execute', svcPriv, SVC_KEY_ID);
  return { Authorization: `Bearer ${tok}` };
}

function readJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch { resolve({}); }
    });
  });
}

describe('UG-COR-COMMERCIAL-FEDERATION-001: AeroBill & Mandatag Commercial Lifecycle', () => {
  let gatewayServer;
  let aeroServer;
  let mandatagServer;
  let gatewayPort;
  let aeroPort;
  let mandatagPort;

  const state = {
    aerobillDown: false,
    checkoutCalls: 0,
    upgradeCalls: 0,
    meterEvents: [],
    refreshCalls: 0,
    revokeCalls: 0,
    verifyCalls: 0,
    verifyStatus: 'active',
    verifyValid: true,
    verifyUnavailable: false,
    verifyTenantIdOverride: undefined,
    lastIssuedToken: '',
  };

  const savedEnv = {
    NODE_ENV: process.env.NODE_ENV,
    AEROBILL_URL: process.env.AEROBILL_URL,
    MANDATAG_AUTHORITY_URL: process.env.MANDATAG_AUTHORITY_URL,
    AEROBILL_WEBHOOK_SECRET: process.env.AEROBILL_WEBHOOK_SECRET,
  };

  before(async () => {
    aeroServer = http.createServer(async (req, res) => {
      if (state.aerobillDown) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'AEROBILL_UNAVAILABLE' }));
        return;
      }
      const body = await readJsonBody(req);
      if (req.method === 'POST' && req.url === '/api/v1/checkout/sessions') {
        state.checkoutCalls++;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          sessionId: `cs_live_${state.checkoutCalls}`,
          checkoutUrl: `http://127.0.0.1:${aeroPort}/pay/cs_live_${state.checkoutCalls}`,
          edition: body.edition,
          status: 'open',
        }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/v1/subscriptions/upgrade') {
        state.upgradeCalls++;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          sessionId: `upg_live_${state.upgradeCalls}`,
          upgradeUrl: `http://127.0.0.1:${aeroPort}/upgrade/upg_live_${state.upgradeCalls}`,
          targetEdition: body.targetEdition,
          status: 'pending_confirmation',
        }));
        return;
      }
      if (req.method === 'GET' && req.url.startsWith('/api/v1/subscriptions/')) {
        const tenantId = decodeURIComponent(req.url.split('/').pop());
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ tenantId, subscriptionId: 'sub_live_001', status: 'active', edition: 'enterprise' }));
        return;
      }
      if (req.method === 'GET' && req.url.startsWith('/api/v1/invoices')) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ invoices: [{ invoiceId: 'inv_live_001', status: 'paid', amountCents: 19900 }] }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/v1/metering/usage') {
        state.meterEvents.push(body);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ accepted: true, eventId: body.eventId }));
        return;
      }
      res.writeHead(404).end();
    });

    mandatagServer = http.createServer(async (req, res) => {
      const body = await readJsonBody(req);
      if (req.method === 'POST' && req.url === '/api/v1/verify') {
        state.verifyCalls++;
        if (state.verifyUnavailable) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'MANDATAG_UNAVAILABLE' }));
          return;
        }
        let claims = {};
        try {
          claims = JSON.parse(Buffer.from(String(body.token || '').split('.')[1] || '', 'base64url').toString('utf8'));
        } catch { /* malformed tokens are rejected by the authority response below */ }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          valid: state.verifyValid,
          tenantId: state.verifyTenantIdOverride || claims.sub || claims.tenantId,
          subscriptionTier: claims.edition || claims.tier || 'enterprise',
          status: state.verifyStatus,
          ...(claims.exp ? { expiresAt: new Date(claims.exp * 1000).toISOString() } : {}),
        }));
        return;
      }
      if (req.method === 'GET' && req.url === '/api/v1/keys/jwks') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          keys: [{ keyId: MANDATAG_ROT_KEY_ID, algorithm: 'ed25519', status: 'ACTIVE', purpose: 'service-identity', publicKey: mandatagRotPub }],
        }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/v1/entitlements/refresh') {
        state.refreshCalls++;
        const now = Math.floor(Date.now() / 1000);
        const token = signMandatagJwt({
          iss: 'https://license.airroofers.eu',
          sub: body.tenantId,
          edition: body.edition || 'enterprise',
          status: 'active',
          iat: now,
          exp: now + 3600,
        });
        state.lastIssuedToken = token;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ tenantId: body.tenantId, edition: body.edition || 'enterprise', status: 'active', token }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/v1/entitlements/revoke') {
        state.revokeCalls++;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ tenantId: body.tenantId, revoked: true, reason: body.reason }));
        return;
      }
      res.writeHead(404).end();
    });

    await new Promise((r) => aeroServer.listen(0, '127.0.0.1', r));
    await new Promise((r) => mandatagServer.listen(0, '127.0.0.1', r));
    aeroPort = aeroServer.address().port;
    mandatagPort = mandatagServer.address().port;

    process.env.NODE_ENV = 'test';
    process.env.AEROBILL_URL = `http://127.0.0.1:${aeroPort}`;
    process.env.MANDATAG_AUTHORITY_URL = `http://127.0.0.1:${mandatagPort}/api/v1`;
    process.env.AEROBILL_WEBHOOK_SECRET = 'whsec_test_federation_secret';

    clearReplayCache();
    usageLedger.clear();
    tenantLifecycleOverrides.clear();

    await new Promise((r) => {
      gatewayServer = app.listen(0, '127.0.0.1', r);
    });
    gatewayPort = gatewayServer.address().port;
  });

  after(async () => {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    usageLedger.clear();
    tenantLifecycleOverrides.clear();
    await new Promise((r) => (gatewayServer ? gatewayServer.close(r) : r()));
    await new Promise((r) => (aeroServer ? aeroServer.close(r) : r()));
    await new Promise((r) => (mandatagServer ? mandatagServer.close(r) : r()));
  });

  test('FED-001: Mandatag JWKS key discovery registers rotated Ed25519 verification key', async () => {
    const syncRes = await httpJson(gatewayPort, 'POST', '/v1/keys/mandatag/sync', {}, svcAuthHeader());
    assert.equal(syncRes.status, 200);
    assert.equal(syncRes.body.synced, true);
    assert.equal(syncRes.body.registeredKeys, 1);

    const now = Math.floor(Date.now() / 1000);
    const rotatedJwt = signMandatagJwt({
      iss: 'https://license.airroofers.eu',
      sub: 'tenant_fed_rot_01',
      edition: 'enterprise',
      status: 'active',
      iat: now,
      exp: now + 3600,
    });
    const authRes = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token: rotatedJwt }, svcAuthHeader());
    assert.equal(authRes.status, 200);
    assert.equal(authRes.body.tenantId, 'tenant_fed_rot_01');
    assert.equal(authRes.body.edition, 'enterprise');
  });

  test('FED-002: AeroBill checkout session, upgrade, subscription & invoice APIs execute real HTTP transactions and fail closed', async () => {
    const csRes = await httpJson(
      gatewayPort,
      'POST',
      '/v1/checkout/session',
      { tenantId: 'tenant_fed_01', edition: 'enterprise' },
      { ...svcAuthHeader(), 'Idempotency-Key': 'cs-idemp-001' }
    );
    assert.equal(csRes.status, 200);
    assert.equal(csRes.body.delegatedTo, 'AeroBill APR');
    assert.equal(csRes.body.sessionId, 'cs_live_1');
    assert.equal(state.checkoutCalls, 1);

    const upgRes = await httpJson(
      gatewayPort,
      'POST',
      '/v1/upgrade/session',
      { tenantId: 'tenant_fed_01', targetEdition: 'enterprise', subscriptionId: 'sub_live_001' },
      svcAuthHeader()
    );
    assert.equal(upgRes.status, 200);
    assert.equal(upgRes.body.sessionId, 'upg_live_1');

    const subRes = await httpJson(gatewayPort, 'GET', '/v1/subscriptions/tenant_fed_01', undefined, svcAuthHeader());
    assert.equal(subRes.status, 200);
    assert.equal(subRes.body.subscriptionId, 'sub_live_001');

    const invRes = await httpJson(gatewayPort, 'GET', '/v1/invoices/tenant_fed_01', undefined, svcAuthHeader());
    assert.equal(invRes.status, 200);
    assert.equal(invRes.body.invoices[0].invoiceId, 'inv_live_001');

    state.aerobillDown = true;
    try {
      const failRes = await httpJson(gatewayPort, 'POST', '/v1/checkout/session', { edition: 'enterprise' }, svcAuthHeader());
      assert.equal(failRes.status, 503);
      assert.equal(failRes.body.code, 'UPSTREAM_UNAVAILABLE');
    } finally {
      state.aerobillDown = false;
    }
  });

  test('FED-003: AeroBill payment.succeeded webhook triggers Mandatag refresh and activates entitlement', async () => {
    const payload = {
      eventId: 'evt_pay_ok_001',
      eventType: 'payment.succeeded',
      tenantId: 'tenant_fed_01',
      invoiceId: 'inv_live_001',
      subscriptionId: 'sub_live_001',
      edition: 'enterprise',
    };
    const whRes = await httpJson(gatewayPort, 'POST', '/v1/webhooks/aerobill', payload, {
      'x-aerobill-signature': signAeroBillWebhook(payload, process.env.AEROBILL_WEBHOOK_SECRET),
      'x-aerobill-timestamp': String(Date.now()),
    });
    assert.equal(whRes.status, 200);
    assert.equal(whRes.body.processed, true);
    assert.equal(whRes.body.synced, true);
    assert.equal(state.refreshCalls, 1);
    assert.ok(whRes.body.entitlementToken.startsWith('eyJ'));

    const authRes = await httpJson(
      gatewayPort,
      'POST',
      '/v1/authorize',
      { token: whRes.body.entitlementToken, requiredCapability: 'allowRollback' },
      svcAuthHeader()
    );
    assert.equal(authRes.status, 200);
    assert.equal(authRes.body.edition, 'enterprise');
    assert.equal(authRes.body.capabilities.allowRollback, true);
  });

  test('FED-004: Webhook rejects forged signatures, stale timestamps, and deduplicates replays', async () => {
    const payload = {
      eventId: 'evt_pay_ok_001',
      eventType: 'payment.succeeded',
      tenantId: 'tenant_fed_01',
      invoiceId: 'inv_live_001',
    };

    const badSig = await httpJson(gatewayPort, 'POST', '/v1/webhooks/aerobill', payload, {
      'x-aerobill-signature': 'sha256=deadbeef',
      'x-aerobill-timestamp': String(Date.now()),
    });
    assert.equal(badSig.status, 401);

    const staleTs = await httpJson(gatewayPort, 'POST', '/v1/webhooks/aerobill', payload, {
      'x-aerobill-signature': signAeroBillWebhook(payload, process.env.AEROBILL_WEBHOOK_SECRET),
      'x-aerobill-timestamp': String(Date.now() - 10 * 60 * 1000),
    });
    assert.equal(staleTs.status, 401);

    const dupRes = await httpJson(gatewayPort, 'POST', '/v1/webhooks/aerobill', payload, {
      'x-aerobill-signature': signAeroBillWebhook(payload, process.env.AEROBILL_WEBHOOK_SECRET),
      'x-aerobill-timestamp': String(Date.now()),
    });
    assert.equal(dupRes.status, 200);
    assert.equal(dupRes.body.deduplicated, true);
    assert.equal(state.refreshCalls, 1);
  });

  test('FED-005: Refund/cancellation revokes Mandatag entitlement and blocks authorization immediately', async () => {
    const refundPayload = {
      eventId: 'evt_refund_001',
      eventType: 'charge.refunded',
      tenantId: 'tenant_fed_01',
      invoiceId: 'inv_live_001',
      reason: 'customer_refund',
    };
    const whRes = await httpJson(gatewayPort, 'POST', '/v1/webhooks/aerobill', refundPayload, {
      'x-aerobill-signature': signAeroBillWebhook(refundPayload, process.env.AEROBILL_WEBHOOK_SECRET),
      'x-aerobill-timestamp': String(Date.now()),
    });
    assert.equal(whRes.status, 200);
    assert.equal(whRes.body.status, 'revoked');
    assert.equal(state.revokeCalls, 1);

    const denied = await httpJson(
      gatewayPort,
      'POST',
      '/v1/authorize',
      { token: state.lastIssuedToken },
      svcAuthHeader()
    );
    assert.equal(denied.status, 403);
    assert.equal(denied.body.code, 'LICENSE_REVOKED');

    const nowIso = new Date().toISOString();
    const restoreEvent = {
      eventId: 'evt_mandatag_restore_01',
      eventType: 'ENTITLEMENT_RESTORED',
      tenantId: 'tenant_fed_01',
      subjectId: 'sub_live_001',
      entitlementVersion: 2,
      sequence: 1,
      effectiveAt: nowIso,
      issuedAt: nowIso,
      payload: { reason: 'dispute_resolved' },
    };
    const restoreSig = sign(null, Buffer.from(JSON.stringify(restoreEvent), 'utf8'), mandatagRotPriv).toString('base64url');
    const mRes = await httpJson(gatewayPort, 'POST', '/v1/webhooks/mandatag', {
      ...restoreEvent,
      signature: restoreSig,
      signatureKeyId: MANDATAG_ROT_KEY_ID,
    });
    assert.equal(mRes.status, 200);
    assert.equal(mRes.body.processed, true);

    const restored = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token: state.lastIssuedToken }, svcAuthHeader());
    assert.equal(restored.status, 200);
  });

  test('FED-008: Production authorization revalidates signed tokens with Mandatag and fails closed after local state loss', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousStatus = state.verifyStatus;
    const previousValid = state.verifyValid;
    const previousUnavailable = state.verifyUnavailable;
    const previousTenantOverride = state.verifyTenantIdOverride;
    const previousCalls = state.verifyCalls;
    const token = state.lastIssuedToken;
    assert.ok(token, 'FED-003 must issue a signed Mandatag entitlement token');

    tenantLifecycleOverrides.clear();
    process.env.NODE_ENV = 'production';
    state.verifyStatus = 'revoked';
    state.verifyUnavailable = false;
    state.verifyTenantIdOverride = undefined;
    try {
      const revoked = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token }, svcAuthHeader());
      assert.equal(revoked.status, 403);
      assert.equal(revoked.body.code, 'LICENSE_REVOKED');
      assert.equal(state.verifyCalls, previousCalls + 1, 'production must consult Mandatag even for a locally valid JWT');

      state.verifyStatus = 'active';
      state.verifyValid = false;
      const rejectedValidity = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token }, svcAuthHeader());
      assert.equal(rejectedValidity.status, 402);
      assert.equal(rejectedValidity.body.code, 'LICENSE_INVALID');

      state.verifyValid = true;
      state.verifyUnavailable = true;
      const unavailable = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token }, svcAuthHeader());
      assert.equal(unavailable.status, 503);
      assert.equal(unavailable.body.code, 'UPSTREAM_UNAVAILABLE');

      state.verifyUnavailable = false;
      state.verifyStatus = 'pending';
      const unknownStatus = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token }, svcAuthHeader());
      assert.equal(unknownStatus.status, 402);
      assert.equal(unknownStatus.body.code, 'LICENSE_INVALID');

      state.verifyStatus = undefined;
      const missingStatus = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token }, svcAuthHeader());
      assert.equal(missingStatus.status, 402);
      assert.equal(missingStatus.body.code, 'LICENSE_INVALID');

      state.verifyStatus = 'active';
      state.verifyTenantIdOverride = 'tenant_other_999';
      const mismatch = await httpJson(gatewayPort, 'POST', '/v1/authorize', { token }, svcAuthHeader());
      assert.equal(mismatch.status, 402);
      assert.equal(mismatch.body.code, 'LICENSE_INVALID');
    } finally {
      process.env.NODE_ENV = previousNodeEnv;
      state.verifyStatus = previousStatus;
      state.verifyValid = previousValid;
      state.verifyUnavailable = previousUnavailable;
      state.verifyTenantIdOverride = previousTenantOverride;
      tenantLifecycleOverrides.clear();
    }
  });

  test('FED-009: Usage outbox requires explicit production storage and persists retries before dispatch', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousDataDir = process.env.DATA_DIR;
    const tempDirs = [];
    process.env.NODE_ENV = 'production';
    delete process.env.DATA_DIR;
    try {
      const unconfigured = new UsageMeterLedger();
      assert.equal(unconfigured.isReady(), false);
      let unconfiguredDispatches = 0;
      await assert.rejects(
        unconfigured.recordAndDispatch(
          { eventId: 'evt_no_data_dir', tenantId: 'tenant_outbox', metric: 'jobs', quantity: 1, timestamp: new Date().toISOString() },
          { reportUsageMeter: async () => { unconfiguredDispatches++; } }
        ),
        /USAGE_LEDGER_DATA_DIR_REQUIRED/
      );
      assert.equal(unconfiguredDispatches, 0, 'must not dispatch an event without a recoverable outbox');

      const durableDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-meter-outbox-'));
      tempDirs.push(durableDir);
      const ledger = new UsageMeterLedger(durableDir);
      assert.equal(ledger.isReady(), true);
      const queued = await ledger.recordAndDispatch(
        { eventId: 'evt_retry_persisted', tenantId: 'tenant_outbox', metric: 'jobs', quantity: 2, timestamp: new Date().toISOString() },
        { reportUsageMeter: async () => { throw new Error('AEROBILL_UNAVAILABLE'); } }
      );
      assert.equal(queued.outcome, 'QUEUED_RETRY');
      const persisted = JSON.parse(fs.readFileSync(path.join(durableDir, 'usage-ledger.json'), 'utf8'));
      assert.equal(persisted[0].eventId, 'evt_retry_persisted');
      assert.equal(persisted[0].status, 'QUEUED_RETRY');

      const corruptDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-meter-corrupt-'));
      tempDirs.push(corruptDir);
      fs.writeFileSync(path.join(corruptDir, 'usage-ledger.json'), '{corrupt');
      const corrupt = new UsageMeterLedger(corruptDir);
      assert.equal(corrupt.isReady(), false);
      await assert.rejects(
        corrupt.recordAndDispatch(
          { eventId: 'evt_corrupt_store', tenantId: 'tenant_outbox', metric: 'jobs', quantity: 1, timestamp: new Date().toISOString() },
          { reportUsageMeter: async () => { throw new Error('must not dispatch'); } }
        ),
        /USAGE_LEDGER_INVALID_DATA/
      );

      const writeFailDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-meter-writefail-'));
      tempDirs.push(writeFailDir);
      const writeFailLedger = new UsageMeterLedger(writeFailDir);
      assert.equal(writeFailLedger.isReady(), true);
      fs.mkdirSync(path.join(writeFailDir, 'usage-ledger.json'));
      let writeFailDispatches = 0;
      await assert.rejects(
        writeFailLedger.recordAndDispatch(
          { eventId: 'evt_write_fail', tenantId: 'tenant_outbox', metric: 'jobs', quantity: 1, timestamp: new Date().toISOString() },
          { reportUsageMeter: async () => { writeFailDispatches++; } }
        ),
        /USAGE_LEDGER_PERSISTENCE_FAILED/
      );
      assert.equal(writeFailDispatches, 0);
      assert.equal(writeFailLedger.isReady(), false);
      assert.equal(writeFailLedger.getEntry('evt_write_fail'), undefined, 'failed initial persistence must roll back in-memory entry');
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousDataDir === undefined) delete process.env.DATA_DIR;
      else process.env.DATA_DIR = previousDataDir;
      for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('FED-006: Durable tenant-bound usage metering reconciles to AeroBill and queues retries on outage', async () => {
    const ts = new Date().toISOString();
    const meter1 = await httpJson(
      gatewayPort,
      'POST',
      '/v1/metering/usage',
      { eventId: 'meter_evt_001', tenantId: 'tenant_fed_01', metric: 'deployments', quantity: 3, timestamp: ts },
      svcAuthHeader()
    );
    assert.equal(meter1.status, 200);
    assert.equal(meter1.body.outcome, 'RECONCILED');
    assert.equal(state.meterEvents.length, 1);

    const replaySame = await httpJson(
      gatewayPort,
      'POST',
      '/v1/metering/usage',
      { eventId: 'meter_evt_001', tenantId: 'tenant_fed_01', metric: 'deployments', quantity: 3, timestamp: ts },
      svcAuthHeader()
    );
    assert.equal(replaySame.status, 200);
    assert.equal(replaySame.body.outcome, 'IDEMPOTENT_REPLAY');
    assert.equal(state.meterEvents.length, 1);

    const conflict = await httpJson(
      gatewayPort,
      'POST',
      '/v1/metering/usage',
      { eventId: 'meter_evt_001', tenantId: 'tenant_fed_01', metric: 'deployments', quantity: 99, timestamp: ts },
      svcAuthHeader()
    );
    assert.equal(conflict.status, 409);
    assert.equal(conflict.body.code, 'REPLAY_DETECTED');

    state.aerobillDown = true;
    const queued = await httpJson(
      gatewayPort,
      'POST',
      '/v1/metering/usage',
      { eventId: 'meter_evt_002', tenantId: 'tenant_fed_01', metric: 'deployments', quantity: 5, timestamp: ts },
      svcAuthHeader()
    );
    assert.equal(queued.status, 202);
    assert.equal(queued.body.outcome, 'QUEUED_RETRY');

    state.aerobillDown = false;
    const flushRes = await httpJson(gatewayPort, 'POST', '/v1/metering/flush', {}, svcAuthHeader());
    assert.equal(flushRes.status, 200);
    assert.equal(flushRes.body.reconciled, 1);
    assert.equal(flushRes.body.remaining, 0);
    assert.equal(state.meterEvents.length, 2);
  });

  test('FED-010: Production readiness requires both AeroBill and Mandatag authorities', async () => {
    const previousNodeEnv = process.env.NODE_ENV;
    const previousAeroBill = process.env.AEROBILL_URL;
    const previousMandatag = process.env.MANDATAG_AUTHORITY_URL;
    const previousBilling = process.env.BILLING_AUTHORITY_URL;
    const previousIdentity = process.env.IDENTITY_AUTHORITY_URL;
    process.env.NODE_ENV = 'production';
    try {
      process.env.MANDATAG_AUTHORITY_URL = `http://127.0.0.1:${mandatagPort}/api/v1`;
      delete process.env.AEROBILL_URL;
      delete process.env.BILLING_AUTHORITY_URL;
      delete process.env.IDENTITY_AUTHORITY_URL;
      const noAeroBill = await httpJson(gatewayPort, 'GET', '/health/ready');
      assert.equal(noAeroBill.status, 503);

      process.env.AEROBILL_URL = `http://127.0.0.1:${aeroPort}`;
      delete process.env.MANDATAG_AUTHORITY_URL;
      const noMandatag = await httpJson(gatewayPort, 'GET', '/health/ready');
      assert.equal(noMandatag.status, 503);

      delete process.env.AEROBILL_URL;
      process.env.BILLING_AUTHORITY_URL = `http://127.0.0.1:${aeroPort}/api/v1`;
      delete process.env.IDENTITY_AUTHORITY_URL;
      const billingOnly = await httpJson(gatewayPort, 'GET', '/health/ready');
      assert.equal(billingOnly.status, 503, 'BILLING_AUTHORITY_URL alone must not satisfy Mandatag readiness');

      delete process.env.BILLING_AUTHORITY_URL;
      process.env.IDENTITY_AUTHORITY_URL = `http://127.0.0.1:${mandatagPort}/api/v1`;
      const identityOnly = await httpJson(gatewayPort, 'GET', '/health/ready');
      assert.equal(identityOnly.status, 503, 'IDENTITY_AUTHORITY_URL alone must not satisfy AeroBill readiness');

      process.env.BILLING_AUTHORITY_URL = `http://127.0.0.1:${aeroPort}/api/v1`;
      const bothReady = await httpJson(gatewayPort, 'GET', '/health/ready');
      assert.equal(bothReady.status, 200);
      assert.equal(bothReady.body.status, 'ready');

      const csViaBillingUrl = await httpJson(
        gatewayPort,
        'POST',
        '/v1/checkout/session',
        { tenantId: 'tenant_fed_baseurl', edition: 'professional' },
        svcAuthHeader(),
      );
      assert.equal(csViaBillingUrl.status, 200, 'BILLING_AUTHORITY_URL with /api/v1 suffix must not double-append /api/v1');
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = previousNodeEnv;
      if (previousAeroBill === undefined) delete process.env.AEROBILL_URL;
      else process.env.AEROBILL_URL = previousAeroBill;
      if (previousMandatag === undefined) delete process.env.MANDATAG_AUTHORITY_URL;
      else process.env.MANDATAG_AUTHORITY_URL = previousMandatag;
      if (previousBilling === undefined) delete process.env.BILLING_AUTHORITY_URL;
      else process.env.BILLING_AUTHORITY_URL = previousBilling;
      if (previousIdentity === undefined) delete process.env.IDENTITY_AUTHORITY_URL;
      else process.env.IDENTITY_AUTHORITY_URL = previousIdentity;
    }
  });

  test('FED-007A: Mandatag JWKS discovery falls back from an empty well-known alias to the populated API keyset', async () => {
    const server = http.createServer((req, res) => {
      res.setHeader('Content-Type', 'application/json');
      if (req.url === '/.well-known/jwks.json') {
        res.writeHead(200);
        res.end(JSON.stringify({ keys: [] }));
        return;
      }
      if (req.url === '/api/v1/keys/jwks') {
        res.writeHead(200);
        res.end(JSON.stringify({ keys: [{ kid: 'mandatag-test-key', kty: 'OKP', crv: 'Ed25519', x: 'dGVzdA' }] }));
        return;
      }
      res.writeHead(404).end();
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    try {
      const { fetchMandatagJwks, hasUsableJwks } = require('./commercial-federation-live-staging.test.js');
      const result = await fetchMandatagJwks(`http://127.0.0.1:${server.address().port}`);
      assert.equal(result.source, 'api-v1');
      assert.equal(result.ok, true);
      assert.equal(hasUsableJwks(result), true);
      assert.equal(result.body.keys[0].kid, 'mandatag-test-key');
    } finally {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  test('FED-007: Live staging federation acceptance gate (fails closed when UGONDU_REQUIRE_LIVE_FEDERATION=true)', async (t) => {
    const { runLiveStagingFederationAcceptance } = require('./commercial-federation-live-staging.test.js');
    await runLiveStagingFederationAcceptance(t);
  });
});
