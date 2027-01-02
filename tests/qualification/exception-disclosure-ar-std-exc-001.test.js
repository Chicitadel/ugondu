'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const SHARED = require(path.join(ROOT, 'server/shared/dist'));

const ENTRYPOINTS = [
  'server/engine-core/src/index.ts',
  'server/billing-gateway/src/index.ts',
  'server/plugin-manager/src/index.ts',
  'server/event-bus/src/index.ts',
  'server/repository-adapter/src/index.ts',
];

const COMPILED_SERVICES = [
  { name: 'engine-core', dist: 'server/engine-core/dist/index.js' },
  { name: 'billing-gateway', dist: 'server/billing-gateway/dist/index.js' },
  { name: 'plugin-manager', dist: 'server/plugin-manager/dist/index.js' },
  { name: 'event-bus', dist: 'server/event-bus/dist/index.js' },
  { name: 'repository-adapter', dist: 'server/repository-adapter/dist/index.js' },
];

const ROUTE_FILES = [
  'server/engine-core/src/index.ts',
  'server/engine-core/src/routes/commercial-catalog.ts',
  'server/engine-core/src/routes/deploy.ts',
  'server/engine-core/src/routes/deploy-preview.ts',
  'server/engine-core/src/routes/recovery.ts',
  'server/engine-core/src/routes/ai.ts',
  'server/engine-core/src/passport/api/execution-endpoints.ts',
  'server/engine-core/src/passport/api/passport-endpoints.ts',
  'server/plugin-manager/src/index.ts',
  'server/event-bus/src/index.ts',
  'server/repository-adapter/src/index.ts',
];

function sendHttp(port, method, urlPath, rawBody, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port,
        path: urlPath,
        method,
        headers: {
          ...(rawBody !== undefined
            ? {
                'Content-Type': 'application/json',
                'Content-Length': String(Buffer.byteLength(rawBody, 'utf8')),
              }
            : {}),
          ...headers,
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let json = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode || 0, headers: res.headers, raw, json });
        });
      }
    );
    req.on('error', reject);
    if (rawBody !== undefined) req.write(rawBody);
    req.end();
  });
}

test('EXC-001: every Ugondu Express service mounts both createPublicNotFoundHandler and createPublicExpressErrorHandler (AR-STD-EXC-001)', () => {
  for (const rel of ENTRYPOINTS) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.match(
      src,
      /createPublicNotFoundHandler\(/,
      rel + ' must mount createPublicNotFoundHandler'
    );
    assert.match(
      src,
      /createPublicExpressErrorHandler\(/,
      rel + ' must mount createPublicExpressErrorHandler'
    );
  }
});

test('EXC-002: no HTTP route serializes raw err.message, err.stack or internal_err(msg) to client responses', () => {
  for (const rel of ROUTE_FILES) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    assert.doesNotMatch(
      src,
      /res\.status\([^)]*\)\.json\(\{[^}]*\b(?:message:\s*(?:err|error)\??\.message|error:\s*(?:err|error)\??\.message|__t\('internal_err',\s*msg\)|__t\('plugin_sandbox_err',\s*err\.message\))/s,
      rel + ' must not serialize raw exception message into JSON response'
    );
    assert.doesNotMatch(
      src,
      /res\.status\([^)]*\)\.json\([^)]*\.stack\b/,
      rel + ' must never serialize stack traces'
    );
  }
});

test('EXC-003: runtime error boundary suppresses stack traces, paths, hostnames, SQL, secrets and client-supplied correlation headers', () => {
  const handler = SHARED.createPublicExpressErrorHandler('qualification-gate');
  const adversarialErrors = [
    new Error("FATAL postgres://admin:TopSecret123@10.0.4.19:5432/ugondu at /usr/src/app/server/engine-core/src/index.ts:88:5"),
    new Error("CORS blocked origin for internal upstream http://127.0.0.1:4002 with key ab_prod_secret998877"),
    Object.assign(new SyntaxError("Unexpected token / in JSON at /usr/src/app/payload.json"), {
      status: 400,
      body: '{bad}',
      type: 'entity.parse.failed',
    }),
    Object.assign(new Error("Payload exceeded buffer in D:\\ujomor-platform\\products\\ugondu\\upload.ts"), {
      status: 413,
      type: 'entity.too.large',
    }),
  ];
  const expectedStatuses = [500, 403, 400, 413];

  adversarialErrors.forEach((err, idx) => {
    let statusCode = 0;
    let payload = null;
    const headers = { 'x-correlation-id': 'ar-exc-test-' + idx, 'x-request-id': 'ar-req-test-' + idx };
    const req = {
      method: 'POST',
      path: '/v1/test',
      correlationId: 'ar-exc-test-' + idx,
      headers: { 'x-correlation-id': 'ar-exc-test-' + idx, 'x-request-id': 'ar-req-test-' + idx },
    };
    const res = {
      headersSent: false,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      removeHeader(k) { delete headers[k.toLowerCase()]; },
      status(c) { statusCode = c; return this; },
      json(b) { payload = b; return this; },
    };
    handler(err, req, res, () => {});

    assert.equal(statusCode, expectedStatuses[idx]);
    assert.ok(payload && typeof payload.error === 'string' && typeof payload.message === 'string');
    assert.equal(payload.correlationId, undefined, 'Public error payload must not expose client correlationId');
    assert.match(payload.reference, /^ERR-[0-9a-f]{32}$/, 'Public error reference must be server-generated 128-bit ERR-<hex>');
    assert.equal(headers['x-error-reference'], payload.reference);
    assert.equal(headers['x-correlation-id'], undefined, 'Client correlation header must not be reflected on public error responses');
    assert.equal(headers['x-request-id'], undefined, 'Client request header must not be reflected on public error responses');
    assert.equal(headers['cache-control'], 'no-store');
    assert.equal(headers['x-content-type-options'], 'nosniff');

    const raw = JSON.stringify(payload) + ' ' + JSON.stringify(headers);
    for (const needle of [
      'ar-exc-test-' + idx,
      'ar-req-test-' + idx,
      'TopSecret123',
      '10.0.4.19',
      '/usr/src/app',
      '127.0.0.1:4002',
      'ab_prod_',
      'payload.json',
      'D:\\ujomor-platform',
      'upload.ts',
      'Unexpected token',
    ]) {
      assert.ok(!raw.includes(needle), `Response leaked diagnostic/client substring "${needle}": ${raw}`);
    }
  });
});

test('EXC-004: all five compiled Express microservices emit server-generated ERR-<hex> references and never reflect client correlation headers on 404 or exception responses (UG-SEC-NEW-002)', async () => {
  const crypto = require('node:crypto');
  const prevAutoListen = process.env.UGONDU_DISABLE_AUTO_LISTEN;
  const prevRecipeKey = process.env.UGONDU_RECIPE_PRIVATE_KEY;
  process.env.UGONDU_DISABLE_AUTO_LISTEN = 'true';
  if (!process.env.UGONDU_RECIPE_PRIVATE_KEY) {
    const { privateKey } = crypto.generateKeyPairSync('ed25519', {
      privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
      publicKeyEncoding: { type: 'spki', format: 'pem' },
    });
    process.env.UGONDU_RECIPE_PRIVATE_KEY = privateKey;
  }

  try {
    for (const svc of COMPILED_SERVICES) {
      const mod = require(path.join(ROOT, svc.dist));
      assert.ok(mod && typeof mod.app === 'function', `${svc.name} must export Express app`);

      const server = await new Promise((resolve) => {
        const s = mod.app.listen(0, '127.0.0.1', () => resolve(s));
      });
      const port = server.address().port;

      try {
        const spoof404 = `spoof-404-${svc.name}-fixed`;
        const reqSpoof404 = `req-404-${svc.name}-fixed`;
        const r404a = await sendHttp(port, 'GET', '/__nonexistent_exc_004__/secret.env', undefined, {
          Accept: 'text/html',
          'X-Correlation-ID': spoof404,
          'X-Request-ID': reqSpoof404,
        });
        const r404b = await sendHttp(port, 'GET', '/__nonexistent_exc_004__/secret.env', undefined, {
          Accept: 'text/html',
          'X-Correlation-ID': spoof404,
          'X-Request-ID': reqSpoof404,
        });

        assert.equal(r404a.status, 404, `${svc.name} 404 status`);
        assert.ok(r404a.json, `${svc.name} 404 must be JSON`);
        assert.equal(r404a.json.error, 'NOT_FOUND', `${svc.name} 404 error code`);
        assert.equal(r404a.json.correlationId, undefined, `${svc.name} 404 must omit correlationId`);
        assert.match(r404a.json.reference, /^ERR-[0-9a-f]{32}$/, `${svc.name} 404 reference format`);
        assert.match(r404b.json.reference, /^ERR-[0-9a-f]{32}$/, `${svc.name} 404 repeat reference format`);
        assert.notEqual(r404a.json.reference, r404b.json.reference, `${svc.name} 404 references must be unpredictable`);
        assert.equal(r404a.headers['x-error-reference'], r404a.json.reference);
        assert.equal(r404a.headers['x-correlation-id'], undefined, `${svc.name} 404 must not reflect x-correlation-id header`);
        assert.ok(!r404a.raw.includes(spoof404) && !r404a.raw.includes('secret.env'), `${svc.name} 404 body leak check`);

        const spoof400 = `spoof-err-${svc.name}-fixed`;
        const r400 = await sendHttp(
          port,
          'POST',
          '/__malformed_json_exc_004__',
          '{"broken": /usr/src/app/secret.ts}',
          {
            'X-Correlation-ID': spoof400,
            'X-Request-ID': `req-err-${svc.name}-fixed`,
          }
        );

        assert.equal(r400.status, 400, `${svc.name} malformed JSON 400 status`);
        assert.ok(r400.json, `${svc.name} 400 must be JSON`);
        assert.equal(r400.json.error, 'INVALID_REQUEST_BODY', `${svc.name} 400 error code`);
        assert.equal(r400.json.correlationId, undefined, `${svc.name} 400 must omit correlationId`);
        assert.match(r400.json.reference, /^ERR-[0-9a-f]{32}$/, `${svc.name} 400 reference format`);
        assert.equal(r400.headers['x-error-reference'], r400.json.reference);
        assert.equal(r400.headers['x-correlation-id'], undefined, `${svc.name} 400 must not reflect x-correlation-id header`);
        assert.ok(!r400.raw.includes(spoof400) && !r400.raw.includes('secret.ts') && !r400.raw.includes('Unexpected token'));
      } finally {
        await new Promise((resolve) => server.close(resolve));
      }
    }
  } finally {
    if (prevAutoListen === undefined) delete process.env.UGONDU_DISABLE_AUTO_LISTEN;
    else process.env.UGONDU_DISABLE_AUTO_LISTEN = prevAutoListen;
    if (prevRecipeKey === undefined) delete process.env.UGONDU_RECIPE_PRIVATE_KEY;
    else process.env.UGONDU_RECIPE_PRIVATE_KEY = prevRecipeKey;
  }
});

test('EXC-005: public governance pricing, related-products, and web behavior-config never expose hardcoded prices or internal billing/licensing authorities (UG-SEC-NEW-003)', () => {
  const editions = SHARED.getCentralizedEditionPricingMatrix();
  const related = SHARED.getRelatedAirRoofersProducts();
  const behaviorConfig = fs.readFileSync(
    path.join(ROOT, 'web/ugondu.airroofers.eu/behavior-config.json'),
    'utf8'
  );
  const forbiddenRe = /billing\.airroofers\.eu|license\.airroofers\.eu|admin\.airroofers\.eu|aerobill|mandatag|referencePriceEur/i;

  assert.deepEqual(
    editions.map((e) => e.editionId),
    ['community', 'professional', 'business', 'enterprise', 'sovereign']
  );
  assert.doesNotMatch(JSON.stringify(editions), forbiddenRe, 'editions-pricing must not leak internal billing authorities or hardcoded prices');
  assert.doesNotMatch(JSON.stringify(related), forbiddenRe, 'related-products must not expose internal billing/licensing engines');
  assert.doesNotMatch(behaviorConfig, forbiddenRe, 'behavior-config.json must not expose internal admin/billing endpoints');
});
