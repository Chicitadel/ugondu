'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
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

test('EXC-001: every Ugondu Express service mounts createPublicExpressErrorHandler (AR-STD-EXC-001)', () => {
  for (const rel of ENTRYPOINTS) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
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

test('EXC-003: runtime error boundary suppresses stack traces, paths, hostnames, SQL and secrets across error classes', () => {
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
    const headers = {};
    const req = { method: 'POST', path: '/v1/test', headers: { 'x-correlation-id': 'ar-exc-test-' + idx } };
    const res = {
      headersSent: false,
      setHeader(k, v) { headers[k.toLowerCase()] = v; },
      status(c) { statusCode = c; return this; },
      json(b) { payload = b; return this; },
    };
    handler(err, req, res, () => {});

    assert.equal(statusCode, expectedStatuses[idx]);
    assert.ok(payload && typeof payload.error === 'string' && typeof payload.message === 'string');
    assert.equal(headers['cache-control'], 'no-store');
    assert.equal(headers['x-content-type-options'], 'nosniff');

    const raw = JSON.stringify(payload);
    for (const needle of [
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
      assert.ok(!raw.includes(needle), `Response leaked diagnostic substring "${needle}": ${raw}`);
    }
  });
});
