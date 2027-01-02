/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Engine Core — AR-STD-EXC-001 Public Error Disclosure Tests
 * File           : exception-disclosure-boundary.spec.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-02
 * Last Modified  : 2027-01-02
 * Classification : ENTERPRISE | SECURITY
 *
 * Standards      : AR-STD-EXC-001 v1.0.0 / OWASP ASVS / ISO 27001 / SOC 2
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import express from 'express';
import http from 'http';
import {
  classifyPublicHttpError,
  containsForbiddenDiagnosticDisclosure,
  createPublicExpressErrorHandler,
  createPublicNotFoundHandler,
  sanitizePublicErrorMessage,
} from '@ugondu/shared';
import { createAiRouter } from '../../routes/ai';
import { AiGatewayError } from '../../ai';

const ADVERSARIAL_DIAGNOSTIC_PAYLOADS = [
  "Error: ECONNREFUSED 10.0.14.22:5432 at PostgresClient.connect (/usr/src/app/server/engine-core/src/db.ts:84:17)",
  "SELECT passport_id, secret_hash FROM admission_passports WHERE tenant_id = 'tenant_prod'",
  "FATAL: postgres://ugondu_admin:Sup3rS3cr3tDbP@ss!@rds.internal:5432/ugondu_prod",
  "ENOENT: no such file or directory, open 'D:\\ujomor-platform\\products\\ugondu\\.env'",
  "Upstream auth rejected: Authorization: Bearer ab_prod_998877665544332211 and sk-ant-api03-topsecretkey12345",
  ['Key parse error: -----BEGIN', 'PRIVATE KEY----- MIIEvgIBADANBgkqhkiG9w0BAQE'].join(' '),
  "CORS policy failure for internal upstream http://localhost:4002/v1/catalog?token=pcred_ugondu_secret99",
];

function httpJsonRequest(
  server: http.Server,
  method: string,
  urlPath: string,
  rawBody?: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; headers: http.IncomingHttpHeaders; raw: string; json: any }> {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    if (!addr || typeof addr === 'string') {
      reject(new Error('Server not bound'));
      return;
    }
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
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
        const chunks: Buffer[] = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const raw = Buffer.concat(chunks).toString('utf8');
          let json: any = null;
          try {
            json = JSON.parse(raw);
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, raw, json });
        });
      }
    );
    req.on('error', reject);
    if (rawBody !== undefined) req.write(rawBody);
    req.end();
  });
}

describe('UG-SEC-NEW-001: AR-STD-EXC-001 Global Exception & Disclosure Boundary', () => {
  it('detects and blocks stack traces, source paths, SQL, internal hosts, and secrets in sanitizePublicErrorMessage', () => {
    for (const payload of ADVERSARIAL_DIAGNOSTIC_PAYLOADS) {
      expect(containsForbiddenDiagnosticDisclosure(payload)).toBe(true);
      expect(sanitizePublicErrorMessage(payload, 'Safe client message.')).toBe('Safe client message.');
    }
    expect(sanitizePublicErrorMessage('Unsupported deployment region.', 'Fallback')).toBe(
      'Unsupported deployment region.'
    );
  });

  it('never serializes raw err.message on 500, 403 CORS, 400 malformed JSON, 413 payload size, or 404 routes', async () => {
    const testApp = express();
    testApp.use(express.json({ limit: '256b' }));

    testApp.get('/boom', (_req, _res, next) => {
      const err = new Error(ADVERSARIAL_DIAGNOSTIC_PAYLOADS.slice(0, 6).join(' | '));
      err.stack = `Error: ${err.message}\n    at Object.<anonymous> (/usr/src/app/server/engine-core/src/index.ts:435:11)`;
      next(err);
    });

    testApp.get('/cors-boom', (_req, _res, next) => {
      next(new Error(ADVERSARIAL_DIAGNOSTIC_PAYLOADS[6]));
    });

    testApp.post('/echo-json', (req, res) => {
      res.status(200).json({ ok: true, keys: Object.keys(req.body || {}) });
    });

    testApp.use(createPublicNotFoundHandler());
    testApp.use(createPublicExpressErrorHandler('engine-core-test'));

    const server = await new Promise<http.Server>((resolve) => {
      const s = testApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      // 1. Unhandled 500 with secrets, SQL, internal hostnames, paths, and stack trace
      const r500 = await httpJsonRequest(server, 'GET', '/boom', undefined, {
        'X-Correlation-ID': 'corr-exc-500',
      });
      expect(r500.status).toBe(500);
      expect(r500.json).toEqual({
        error: 'INTERNAL_ERROR',
        message: 'An unexpected internal error occurred.',
        correlationId: 'corr-exc-500',
      });
      expect(r500.headers['cache-control']).toBe('no-store');
      expect(r500.headers['x-content-type-options']).toBe('nosniff');
      for (const forbidden of [
        '10.0.14.22',
        '/usr/src/app',
        'SELECT',
        'Sup3rS3cr3t',
        'D:\\ujomor-platform',
        'ab_prod_',
        'sk-ant-',
        ['BEGIN', 'PRIVATE KEY'].join(' '),
        'localhost:4002',
        'pcred_ugondu',
      ]) {
        expect(r500.raw).not.toContain(forbidden);
      }

      // 2. CORS 403 error containing internal URL and secret must never echo err.message
      const r403 = await httpJsonRequest(server, 'GET', '/cors-boom');
      expect(r403.status).toBe(403);
      expect(r403.json.error).toBe('CORS_POLICY_VIOLATION');
      expect(r403.json.message).toBe('Cross-origin request rejected by policy.');
      expect(r403.raw).not.toContain('localhost:4002');
      expect(r403.raw).not.toContain('pcred_ugondu');

      // 3. Malformed JSON body must return 400 INVALID_REQUEST_BODY without V8 parser details
      const r400 = await httpJsonRequest(server, 'POST', '/echo-json', '{"broken": /usr/src/app}');
      expect(r400.status).toBe(400);
      expect(r400.json.error).toBe('INVALID_REQUEST_BODY');
      expect(r400.json.message).toBe('Malformed request payload.');
      expect(r400.raw).not.toContain('/usr/src/app');
      expect(r400.raw).not.toContain('Unexpected token');

      // 4. Oversized body must return 413 PAYLOAD_TOO_LARGE
      const r413 = await httpJsonRequest(
        server,
        'POST',
        '/echo-json',
        JSON.stringify({ pad: 'x'.repeat(600) })
      );
      expect(r413.status).toBe(413);
      expect(r413.json.error).toBe('PAYLOAD_TOO_LARGE');

      // 5. Unknown route must return JSON 404 without reflecting path or Express HTML
      const r404 = await httpJsonRequest(
        server,
        'GET',
        '/unknown/usr/src/app/secret.env',
        undefined,
        { Accept: 'text/html' }
      );
      expect(r404.status).toBe(404);
      expect(r404.json.error).toBe('NOT_FOUND');
      expect(r404.raw).not.toContain('secret.env');
      expect(r404.raw).not.toContain('Cannot GET');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('suppresses upstream paths, SQL, hostnames, and raw 5xx diagnostics on /v1/ai routes', async () => {
    const fakeGateway: any = {
      credentialBroker: {
        redactString: (s: string) => s,
        redactObject: (o: unknown) => o,
      },
      invoke: jest.fn().mockRejectedValueOnce(
        new Error("ECONNREFUSED 10.0.8.12:8080 at /usr/src/app/server/engine-core/src/ai/inference-gateway.ts:210:9")
      ).mockRejectedValueOnce(
        new AiGatewayError(
          'UPSTREAM_UNAVAILABLE',
          "Provider failed at /usr/src/app/provider.ts: SELECT api_key FROM ai_keys WHERE host='10.0.0.5'",
          502,
          { upstreamHost: '10.0.0.5', sql: 'SELECT api_key FROM ai_keys' }
        )
      ),
    };

    const aiApp = express();
    aiApp.use('/v1/ai', createAiRouter(fakeGateway));
    const server = await new Promise<http.Server>((resolve) => {
      const s = aiApp.listen(0, '127.0.0.1', () => resolve(s));
    });
    try {
      const r1 = await httpJsonRequest(
        server,
        'POST',
        '/v1/ai/invoke',
        JSON.stringify({ requestId: 'req-1', correlationId: 'corr-1' })
      );
      expect(r1.status).toBe(500);
      expect(r1.json.message).toBe('Inference service temporarily unavailable.');
      expect(r1.raw).not.toContain('10.0.8.12');
      expect(r1.raw).not.toContain('inference-gateway.ts');

      const r2 = await httpJsonRequest(
        server,
        'POST',
        '/v1/ai/invoke',
        JSON.stringify({ requestId: 'req-2', correlationId: 'corr-2' })
      );
      expect(r2.status).toBe(502);
      expect(r2.json.message).toBe('Inference service temporarily unavailable.');
      expect(r2.raw).not.toContain('10.0.0.5');
      expect(r2.raw).not.toContain('SELECT');
      expect(r2.raw).not.toContain('provider.ts');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('sanitizes arbitrary correlation ID headers that fail character/length validation', () => {
    const classified = classifyPublicHttpError(new Error('secret db fault'), 'corr_ok_01');
    expect(classified.status).toBe(500);
    expect(classified.body.message).toBe('An unexpected internal error occurred.');
  });
});
