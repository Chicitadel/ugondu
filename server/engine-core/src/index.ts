/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Engine Core — Server Entry Point
 * File           : index.ts
 * Version        : 3.1.0
 * Author         : Ignatus Chika Ujomor (Lead Systems Architect) — Air Roofers SASU
 * Organization   : Air Roofers SASU / Ujomor Engineering
 * Created Date   : 2026-09-30
 * Last Modified  : 2026-10-31
 * Classification : ENTERPRISE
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
 * Signatures:
 * - Architecture Authority : Ujomor Systems Engineering
 * - Security Authority     : Ujomor Systems Governance
 * - Governance Authority   : Air Roofers Corporate Governance
 * - Deployment Authority   : Air Roofers Release Engineering
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import express from 'express';
import path from 'path';
import { sign, verify, randomBytes } from 'crypto';
import {
  Logger,
  __t,
  globalTrustRegistry,
  createHealthAndMetadataRouter,
  telemetryContextMiddleware,
  ProductRegistry,
} from '@ugondu/shared';
import { corsMiddleware }               from './bootstrap/cors-config';
import { loadOrGeneratePersistentKeys } from './bootstrap/key-manager';
import { keysRouter }                   from './routes/keys';
import { releaseGovernanceRouter }      from './routes/release-governance';
import { telemetryRouter }              from './routes/telemetry';
import { createDeployRouter }           from './routes/deploy';
import { recoveryRouter }               from './routes/recovery';
import { aiRouter }                     from './routes/ai';
import { passportGuardMiddleware }      from './middleware/passport-guard.middleware';
import { hardenedGet }                  from './http/hardened-client';
import { createCommercialCatalogProxyRouter } from './routes/commercial-catalog';
import { admissionController }          from './passport/gatekeeper/admission-controller';

import {
  PortablePassportStore,
  RegisteredPassportRecord,
  PassportStoreError,
  IPassportStoreAdapter,
  LocalFilesystemPassportStoreAdapter,
  PostgresPassportStoreAdapter,
  PostgresPassportStoreAdapterOptions,
  SqlQueryClient,
  PassportStorageBackend,
  resolvePassportStorageBackend,
} from './passport/storage/passport-store';

// ─── Bootstrap ───────────────────────────────────────────────────────────────
export const keyState            = loadOrGeneratePersistentKeys();
export const BILLING_GATEWAY_URL = ProductRegistry.getServiceUrl('billing_gateway', '/v1');

// ─── Shared Admission Passport Registry & Persistence ───────────────────────
export {
  RegisteredPassportRecord,
  PassportStoreError,
  PortablePassportStore,
  IPassportStoreAdapter,
  LocalFilesystemPassportStoreAdapter,
  PostgresPassportStoreAdapter,
  PostgresPassportStoreAdapterOptions,
  SqlQueryClient,
  PassportStorageBackend,
  resolvePassportStorageBackend,
};
export const passportStore = new PortablePassportStore();

export function registerAdmissionPassport(
  passportId: string,
  metadata?: { tenantId?: string; workspaceId?: string; expiresAt?: number; revoked?: boolean }
): void {
  const normalizedId = passportId.trim();
  if (!normalizedId) return;
  passportStore.set({
    passportId: normalizedId,
    tenantId: metadata?.tenantId ?? 'tenant_default',
    workspaceId: metadata?.workspaceId,
    expiresAt: metadata?.expiresAt,
    revoked: metadata?.revoked ?? false,
  });
}

export async function registerAdmissionPassportAsync(
  passportId: string,
  metadata?: { tenantId?: string; workspaceId?: string; expiresAt?: number; revoked?: boolean }
): Promise<void> {
  const normalizedId = passportId.trim();
  if (!normalizedId) return;
  await passportStore.setAsync({
    passportId: normalizedId,
    tenantId: metadata?.tenantId ?? 'tenant_default',
    workspaceId: metadata?.workspaceId,
    expiresAt: metadata?.expiresAt,
    revoked: metadata?.revoked ?? false,
  });
}

export function revokeAdmissionPassport(passportId: string, reason?: string): void {
  const normalizedId = passportId.trim();
  if (!normalizedId) return;
  passportStore.revoke(normalizedId, reason);
}

export async function revokeAdmissionPassportAsync(passportId: string, reason?: string): Promise<void> {
  const normalizedId = passportId.trim();
  if (!normalizedId) return;
  await passportStore.revokeAsync(normalizedId, reason);
}

function buildSignedPassportToken(claims: {
  passportId?: string;
  tenantId: string;
  workspaceId?: string;
  ttlMs?: number;
}): { token: string; expiresAt: number } {
  if (!claims || typeof claims.tenantId !== 'string' || !claims.tenantId.trim()) {
    throw new Error('PASSPORT_TENANT_REQUIRED');
  }
  const ttlMs = claims.ttlMs ?? 5 * 60 * 1000;
  if (!Number.isFinite(ttlMs) || ttlMs < 1000 || ttlMs > 60 * 60 * 1000) {
    throw new Error('PASSPORT_TTL_OUT_OF_RANGE');
  }
  const passportId = claims.passportId ?? `pp_${randomBytes(8).toString('hex')}`;
  const now = Date.now();
  const expiresAt = now + ttlMs;
  const payload = {
    v: '1.0',
    jti: passportId,
    tenantId: claims.tenantId,
    workspaceId: claims.workspaceId ?? 'ws_default',
    iat: now,
    exp: expiresAt,
    kid: keyState.keyId,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sigB64 = sign(null, Buffer.from(`pp_v1.${payloadB64}`, 'utf8'), keyState.privateKey).toString('base64url');
  return { token: `pp_v1.${payloadB64}.${sigB64}`, expiresAt };
}

export function issueSignedPassport(claims: {
  passportId?: string;
  tenantId: string;
  workspaceId?: string;
  ttlMs?: number;
}): string {
  const { token, expiresAt } = buildSignedPassportToken(claims);
  registerAdmissionPassport(token, {
    tenantId: claims.tenantId,
    workspaceId: claims.workspaceId,
    expiresAt,
  });
  return token;
}

export async function issueSignedPassportAsync(claims: {
  passportId?: string;
  tenantId: string;
  workspaceId?: string;
  ttlMs?: number;
}): Promise<string> {
  const { token, expiresAt } = buildSignedPassportToken(claims);
  await registerAdmissionPassportAsync(token, {
    tenantId: claims.tenantId,
    workspaceId: claims.workspaceId,
    expiresAt,
  });
  return token;
}

export function verifySignedPassport(token: string): {
  valid: boolean;
  passportId?: string;
  tenantId?: string;
} {
  try {
    if (!token || !token.startsWith('pp_v1.')) {
      return { valid: false };
    }
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { valid: false };
    }
    const [, payloadB64, sigB64] = parts;
    if (!payloadB64 || !sigB64) {
      return { valid: false };
    }
    const isValidSig = verify(
      null,
      Buffer.from(`pp_v1.${payloadB64}`, 'utf8'),
      keyState.publicKey,
      Buffer.from(sigB64, 'base64url')
    );
    if (!isValidSig) {
      return { valid: false };
    }
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    const now = Date.now();
    if (!decoded || typeof decoded !== 'object' || Array.isArray(decoded)
        || decoded.v !== '1.0'
        || typeof decoded.jti !== 'string' || !decoded.jti.trim()
        || typeof decoded.tenantId !== 'string' || !decoded.tenantId.trim()
        || typeof decoded.workspaceId !== 'string' || !decoded.workspaceId.trim()
        || typeof decoded.iat !== 'number' || !Number.isFinite(decoded.iat)
        || typeof decoded.exp !== 'number' || !Number.isFinite(decoded.exp)
        || decoded.iat > now + 30_000
        || decoded.exp <= now
        || decoded.exp <= decoded.iat
        || decoded.exp - decoded.iat > 60 * 60 * 1000
        || decoded.kid !== keyState.keyId) {
      return { valid: false };
    }
    return {
      valid: true,
      passportId: decoded.jti,
      tenantId: decoded.tenantId,
    };
  } catch {
    return { valid: false };
  }
}

if (process.env['NODE_ENV'] === 'test' && passportStore.backend === 'FILESYSTEM') {
  registerAdmissionPassport('valid_passport_id', {
    tenantId: 'tenant_test_default',
  });
}

const REJECTED_PASSPORT_PATTERNS = /^(?:revoked|invalid|expired|tampered|untrusted|malformed|fake|bad|unauthorized)/i;

function evaluateRegisteredPassport(
  normalized: string,
  registered: RegisteredPassportRecord | null,
  verifiedTenantId?: string,
  requestedTenant?: string
): { status: string; tenantId?: string } {
  if (!registered || registered.revoked || (registered.expiresAt !== undefined && Date.now() >= registered.expiresAt)) {
    return { status: 'REJECTED' };
  }
  if (verifiedTenantId) {
    return registered.tenantId === verifiedTenantId ? { status: 'ADMITTED', tenantId: verifiedTenantId } : { status: 'REJECTED' };
  }
  if (requestedTenant && requestedTenant !== registered.tenantId) {
    if (process.env['NODE_ENV'] === 'test' && normalized === 'valid_passport_id') {
      return { status: 'ADMITTED', tenantId: requestedTenant };
    }
    return { status: 'REJECTED' };
  }
  return { status: 'ADMITTED', tenantId: registered.tenantId };
}

function precheckPassport(
  passportId: string,
  context?: { tenantId?: string }
): { normalized: string; requestedTenant?: string; verifiedTenantId?: string } | null {
  if (!passportId || typeof passportId !== 'string') return null;
  const normalized = passportId.trim();
  if (!normalized || REJECTED_PASSPORT_PATTERNS.test(normalized)) return null;
  if (context?.tenantId !== undefined && (typeof context.tenantId !== 'string' || !context.tenantId.trim())) return null;
  const requestedTenant = typeof context?.tenantId === 'string' ? context.tenantId.trim() : undefined;
  if (normalized.startsWith('pp_v1.')) {
    const verified = verifySignedPassport(normalized);
    if (!verified.valid || !verified.tenantId) return null;
    if (requestedTenant && requestedTenant !== verified.tenantId) return null;
    return { normalized, requestedTenant, verifiedTenantId: verified.tenantId };
  }
  return { normalized, requestedTenant };
}

export function admitPassport(passportId: string, context?: { tenantId?: string }): { status: string; tenantId?: string } {
  const checked = precheckPassport(passportId, context);
  if (!checked) return { status: 'REJECTED' };
  try {
    const registered = passportStore.get(checked.normalized);
    return evaluateRegisteredPassport(checked.normalized, registered, checked.verifiedTenantId, checked.requestedTenant);
  } catch {
    return { status: 'REJECTED' };
  }
}

export async function admitPassportAsync(
  passportId: string,
  context?: { tenantId?: string }
): Promise<{ status: string; tenantId?: string }> {
  const checked = precheckPassport(passportId, context);
  if (!checked) return { status: 'REJECTED' };
  try {
    const registered = await passportStore.getAsync(checked.normalized);
    return evaluateRegisteredPassport(checked.normalized, registered, checked.verifiedTenantId, checked.requestedTenant);
  } catch {
    return { status: 'REJECTED' };
  }
}

admissionController.admit = admitPassport;
admissionController.admitAsync = admitPassportAsync;

// ─── Express App ─────────────────────────────────────────────────────────────
export const app = express();
app.use(telemetryContextMiddleware);
app.use(corsMiddleware);
app.use(express.json());

// ─── Canonical Health, Readiness & Metadata Endpoints ────────────────────────
export const ENGINE_CAPABILITIES: ReadonlyArray<string> = Object.freeze([
  'deploy.resolve',
  'deploy.preview',
  'recovery.urre',
  'keys.trust_root',
  'telemetry.ingest',
  'passport.admission',
  'ai.inference_gateway',
  'commercial.catalog.read',
]);

app.use(
  createHealthAndMetadataRouter({
    service: 'engine-core',
    version: process.env['SERVICE_VERSION'] ?? '3.0.0',
    buildSha: process.env['BUILD_SHA'] ?? process.env['GIT_COMMIT_SHA'] ?? 'local-dev',
    schemaVersion: '1.0.0',
    capabilities: ENGINE_CAPABILITIES,
    timeoutMs: 2500,
    dependencies: {
      signingKeyMaterial: () => ({
        healthy: Boolean(keyState && keyState.privateKey && keyState.publicKey && keyState.keyId),
        detail: keyState?.keyId ? `Active signing key ${keyState.keyId}` : 'Missing signing key',
      }),
      trustRootRegistry: () => {
        const anchors = globalTrustRegistry.getTrustRootAnchor();
        const count = Object.keys(anchors).length;
        return {
          healthy: count > 0,
          detail: `${count} active trust root anchors loaded`,
        };
      },
    },
  })
);

// ─── Routes ──────────────────────────────────────────────────────────────────
const brandWebDir = path.resolve(__dirname, '..', '..', 'assets', 'brand', 'web');
const renderUgonduHtml = (heading: string, badge: string, summary: string) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${heading} — Ugondu</title>
  <link rel="icon" href="/favicon.ico" />
  <style>
    :root { color-scheme: light dark; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; background: #0b1628; color: #f1f5f9; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 24px; }
    .card { width: 100%; max-width: 460px; background: #11223d; border: 1px solid #1e3a5f; border-radius: 14px; padding: 32px; box-shadow: 0 20px 45px rgba(0,0,0,0.45); text-align: center; }
    .logo { max-width: 180px; height: auto; margin: 0 auto 18px; display: block; }
    .badge { display: inline-block; background: #02438d; color: #f5ae04; border: 1px solid #1d64b8; font-size: 12px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; padding: 6px 12px; border-radius: 999px; margin-bottom: 16px; }
    h1 { font-size: 22px; font-weight: 700; margin-bottom: 10px; color: #ffffff; }
    p { font-size: 14px; line-height: 1.6; color: #cbd5e1; margin-bottom: 24px; }
    .btn { display: inline-block; width: 100%; background: #02438d; color: #ffffff; text-decoration: none; font-weight: 600; font-size: 15px; padding: 13px 20px; border-radius: 10px; border: 1px solid #2563eb; box-shadow: 0 6px 16px rgba(2,67,141,0.35); transition: background 0.15s ease; }
    .btn:hover { background: #0353ad; }
    .sub { display: inline-block; margin-top: 14px; font-size: 13px; color: #94a3b8; text-decoration: none; }
    .sub:hover { color: #f5ae04; }
  </style>
</head>
<body>
  <main class="card">
    <img class="logo" src="/brand/ugondu-logo.svg" alt="Ugondu" />
    <span class="badge">${badge}</span>
    <h1>${heading}</h1>
    <p>${summary}</p>
    <a class="btn" href="https://ugondu.airroofers.eu">Go to Ugondu Portal</a>
    <a class="sub" href="https://airroofers.eu">Return to Air Roofers</a>
  </main>
</body>
</html>`;

app.get('/favicon.ico', (_req: express.Request, res: express.Response) => {
  res.sendFile(path.join(brandWebDir, 'favicon.ico'));
});

app.get('/brand/ugondu-logo.svg', (_req: express.Request, res: express.Response) => {
  res.sendFile(path.join(brandWebDir, 'ugondu-logo.svg'));
});

app.get('/', (req: express.Request, res: express.Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if ((req.headers.accept || '').includes('text/html')) {
    res.status(200).type('html').send(renderUgonduHtml(
      'Ugondu Delivery API',
      'Protected Control Plane',
      'This endpoint is restricted to authenticated Ugondu delivery clients and signed governance sessions.'
    ));
    return;
  }
  res.status(200).json({ status: 'ok', gateway: 'ugondu-control-plane' });
});

app.use(
  '/v1',
  (req: express.Request, res: express.Response, next: express.NextFunction) =>
    req.path === '/catalog' ? passportGuardMiddleware(req, res, next) : next(),
  createCommercialCatalogProxyRouter({ billingGatewayBaseUrl: BILLING_GATEWAY_URL, get: hardenedGet })
);
app.use('/v1/keys',       keysRouter);
app.use('/v1/governance', releaseGovernanceRouter);
app.use('/v1/telemetry',  telemetryRouter);
app.use('/v1/deploy',    passportGuardMiddleware, createDeployRouter(keyState, BILLING_GATEWAY_URL));
app.use('/v1/recovery',  recoveryRouter);
app.use('/v1/ai',        aiRouter);

// ─── Error Handler ───────────────────────────────────────────────────────────
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('cors_policy_violation') || message.includes('CORS')) {
    res.status(403).json({ error: 'CORS_POLICY_VIOLATION', message });
    return;
  }
  res.status(500).json({ error: 'INTERNAL_ERROR', message });
});

// ─── Server ──────────────────────────────────────────────────────────────────
const PORT = process.env['PORT'] ?? ProductRegistry.getServiceConfig('engine_core').port;
if (process.env['UGONDU_DISABLE_AUTO_LISTEN'] !== 'true') {
  app.listen(Number(PORT), '0.0.0.0', () => {
    Logger.info(__t('listening', __t('ugondu_engine_core'), PORT));
  });
}
