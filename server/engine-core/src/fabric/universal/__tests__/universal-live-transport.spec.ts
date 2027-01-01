/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Live Transport & Fail-Closed Guard Spec
 * File           : universal-live-transport.spec.ts
 * Version        : 2.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { createHash, generateKeyPairSync, randomUUID } from 'crypto';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import {
  AuthenticatedHttpApiTransportDriver,
  UniversalProviderExecutionEngine,
  verifyOperationReceiptSignature,
  type UniversalConnectionContext,
  type UniversalSecurityAuthorization,
} from '../universal-registry';
import { SimulatedContractTransportDriver } from './test-simulation-transport';

const ARTIFACT_V1_UTF8 = 'ugondu-verified-release-v1.0.0-payload';
const ARTIFACT_V1_SHA = createHash('sha256').update(ARTIFACT_V1_UTF8, 'utf8').digest('hex');
const ARTIFACT_V2_UTF8 = 'ugondu-verified-release-v1.0.1-rc.1-payload';
const ARTIFACT_V2_SHA = createHash('sha256').update(ARTIFACT_V2_UTF8, 'utf8').digest('hex');

function makeAuth(useEd25519 = false): {
  auth: UniversalSecurityAuthorization;
  verifyKey?: ReturnType<typeof generateKeyPairSync>['publicKey'];
} {
  if (useEd25519) {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    return {
      auth: {
        tenantId: 'tenant_airroofers',
        passportId: 'pp_universal_ed25519',
        authorizedActor: 'operator@airroofers.eu',
        mandatagEntitlementVerified: true,
        signingPrivateKey: privateKey,
        signingPublicKey: publicKey,
        keyId: 'ed25519_test_key_01',
      },
      verifyKey: publicKey,
    };
  }
  return {
    auth: {
      tenantId: 'tenant_airroofers',
      passportId: 'pp_universal_hmac',
      authorizedActor: 'operator@airroofers.eu',
      mandatagEntitlementVerified: true,
      hmacSecret: 'isolated-test-hmac-signing-key-2027',
      keyId: 'hmac_test_key_01',
    },
  };
}

function makeConnection(family: string, extra?: Partial<UniversalConnectionContext>): UniversalConnectionContext {
  return {
    targetId: `target-${family}-01`,
    host: `${family}.staging.airroofers.internal`,
    grantedPermissions: [`${family}:*`],
    credentialRef: {
      vaultKeyId: `vault://ugondu/${family}/least-priv-cred`,
      scope: 'deployment-least-privilege',
      leastPrivilegeVerified: true,
    },
    metadata: { apiToken: 'Bearer secret-live-bearer-should-never-leak' },
    ...extra,
  };
}

interface StatefulApiServerHandle {
  baseUrl: string;
  validToken: string;
  setNextStatusOverride(statusCode: number | null): void;
  close(): Promise<void>;
}

async function startStatefulProviderHttpServer(): Promise<StatefulApiServerHandle> {
  const validToken = `tok_${randomUUID()}`;
  const activeState = new Map<string, { releaseVersion: string; digest: string }>();
  const snapshots = new Map<string, { releaseVersion: string; digest: string }>();
  let nextStatusOverride: number | null = null;

  const server = http.createServer((req, res) => {
    const reqId = `req_${randomUUID().slice(0, 12)}`;
    res.setHeader('x-request-id', reqId);
    res.setHeader('content-type', 'application/json');

    const authHeader = String(req.headers['authorization'] || '');
    const apiKeyHeader = String(req.headers['x-api-key'] || '');
    const basicOk =
      authHeader.startsWith('Basic ') &&
      Buffer.from(authHeader.slice(6), 'base64').toString('utf8').endsWith(`:${validToken}`);

    if (
      authHeader !== `Bearer ${validToken}` &&
      authHeader !== `cpanel ugondu_user:${validToken}` &&
      apiKeyHeader !== validToken &&
      !basicOk
    ) {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: 'UNAUTHORIZED_CREDENTIALS', requestId: reqId }));
      return;
    }
    if (nextStatusOverride !== null) {
      const code = nextStatusOverride;
      nextStatusOverride = null;
      res.statusCode = code;
      res.end(JSON.stringify({ error: `HTTP_${code}`, requestId: reqId }));
      return;
    }

    const chunks: Buffer[] = [];
    req.on('data', (c: Buffer) => chunks.push(c));
    req.on('end', () => {
      const rawBody = Buffer.concat(chunks).toString('utf8');
      let parsed: Record<string, any> = {};
      if (rawBody.trim().startsWith('{')) {
        try {
          parsed = JSON.parse(rawBody);
        } catch {
          parsed = {};
        }
      }
      const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
      const targetKey = String(parsed.targetId || urlObj.pathname) || 'default-target';
      const prev = activeState.get(targetKey);
      const incomingDigest = String(parsed.artifactDigestSha256 || prev?.digest || ARTIFACT_V1_SHA);
      const incomingVersion = String(parsed.releaseVersion || prev?.releaseVersion || '1.0.0');
      const method = req.method || 'GET';
      const isRollback = Boolean(parsed.backupId) || urlObj.pathname.includes('rollback') || urlObj.search.includes('restore');

      let backupPayload: Record<string, unknown> | undefined;
      let restoredVerified = false;

      if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
        if (isRollback) {
          const bkpId = String(parsed.backupId || Array.from(snapshots.keys()).pop() || '');
          const snap = snapshots.get(bkpId);
          if (!snap) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'SNAPSHOT_NOT_FOUND' }));
            return;
          }
          activeState.set(targetKey, { releaseVersion: snap.releaseVersion, digest: snap.digest });
          restoredVerified = true;
        } else {
          const snapSource = prev ?? { releaseVersion: 'initial-empty', digest: incomingDigest };
          const snapBytes = Buffer.from(JSON.stringify({ targetKey, ...snapSource }), 'utf8');
          const snapSha = createHash('sha256').update(snapBytes).digest('hex');
          const backupId = `snap_${createHash('sha256').update(`${targetKey}:${reqId}`).digest('hex').slice(0, 14)}`;
          snapshots.set(backupId, { releaseVersion: snapSource.releaseVersion, digest: snapSource.digest });
          backupPayload = {
            backupId,
            artifactDigestSha256: snapSha,
            backupLocation: `provider-snapshot://${targetKey}/${backupId}`,
            byteSize: snapBytes.byteLength,
            verifiedRestorable: true,
          };
          activeState.set(targetKey, { releaseVersion: incomingVersion, digest: incomingDigest });
        }
      }

      const current = activeState.get(targetKey) ?? { releaseVersion: incomingVersion, digest: incomingDigest };
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          id: `op_${reqId}`,
          state: 'READY',
          beforeState: prev ? `${prev.releaseVersion}:${prev.digest.slice(0, 12)}` : 'uninitialized',
          artifactDigestSha256: current.digest,
          ...(backupPayload ? { backup: backupPayload } : {}),
          ...(restoredVerified ? { restoredVerified: true } : {}),
        })
      );
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    validToken,
    setNextStatusOverride: (code: number | null) => {
      nextStatusOverride = code;
    },
    close: () => new Promise<void>((resolve) => server.close(() => resolve())),
  };
}

describe('Suite 1 — Production-Mode Fail-Closed Transport Guards (Zero Simulation Default)', () => {
  it('fails closed in production mode when credentials are missing or simulated driver is injected without test flag', async () => {
    const prodEngine = new UniversalProviderExecutionEngine();
    const { auth } = makeAuth(false);

    await expect(prodEngine.discoverCapabilities('gcp', makeConnection('gcp'))).rejects.toMatchObject({
      code: 'UGONDU_TRANSPORT_CREDENTIALS_REQUIRED',
    });

    await expect(
      prodEngine.executeTransactionalDeployment('linux', {
        connection: makeConnection('linux'),
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V1_SHA,
        releaseVersion: '1.0.0',
      })
    ).rejects.toMatchObject({ code: 'UGONDU_TRANSPORT_CREDENTIALS_REQUIRED' });

    await expect(
      prodEngine.executeOperation('gcp', 'discover', {
        connection: makeConnection('gcp'),
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V1_SHA,
        releaseVersion: '1.0.0',
        transportDriver: new SimulatedContractTransportDriver(),
      })
    ).rejects.toMatchObject({ code: 'UGONDU_SIMULATED_TRANSPORT_PROHIBITED_IN_PRODUCTION' });
  });

  it('fails closed on unreachable endpoints, 401/403 rejected credentials, 429 rate limits, 500 provider errors, and unverified backups', async () => {
    const apiServer = await startStatefulProviderHttpServer();
    try {
      const prodEngine = new UniversalProviderExecutionEngine();
      const httpDriver = new AuthenticatedHttpApiTransportDriver();
      const { auth } = makeAuth(false);

      await expect(
        prodEngine.discoverCapabilities(
          'gcp',
          makeConnection('gcp', {
            host: '127.0.0.1',
            authMaterial: { kind: 'bearer-token', apiBaseUrl: 'http://127.0.0.1:1', bearerToken: apiServer.validToken, timeoutMs: 1500 },
          }),
          httpDriver
        )
      ).rejects.toMatchObject({ code: 'UGONDU_TARGET_HOST_UNREACHABLE' });

      await expect(
        prodEngine.executeOperation('gcp', 'preflight', {
          connection: makeConnection('gcp', {
            host: '127.0.0.1',
            authMaterial: { kind: 'bearer-token', apiBaseUrl: apiServer.baseUrl, bearerToken: 'wrong-token' },
          }),
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V1_SHA,
          releaseVersion: '1.0.0',
        })
      ).rejects.toMatchObject({ code: 'UGONDU_PROVIDER_AUTH_REJECTED' });

      apiServer.setNextStatusOverride(429);
      await expect(
        prodEngine.executeOperation('kubernetes', 'discover', {
          connection: makeConnection('kubernetes', {
            host: '127.0.0.1',
            authMaterial: { kind: 'bearer-token', apiBaseUrl: apiServer.baseUrl, bearerToken: apiServer.validToken },
          }),
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V1_SHA,
          releaseVersion: '1.0.0',
        })
      ).rejects.toMatchObject({ code: 'UGONDU_PROVIDER_RATE_LIMITED' });

      apiServer.setNextStatusOverride(500);
      await expect(
        prodEngine.executeOperation('azure', 'provision', {
          connection: makeConnection('azure', {
            host: '127.0.0.1',
            authMaterial: { kind: 'bearer-token', apiBaseUrl: apiServer.baseUrl, bearerToken: apiServer.validToken },
          }),
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V1_SHA,
          releaseVersion: '1.0.0',
        })
      ).rejects.toMatchObject({ code: 'UGONDU_PROVIDER_API_ERROR' });

      await expect(
        prodEngine.executeOperation('gcp', 'rollback', {
          connection: makeConnection('gcp', {
            host: '127.0.0.1',
            authMaterial: { kind: 'bearer-token', apiBaseUrl: apiServer.baseUrl, bearerToken: apiServer.validToken },
          }),
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V1_SHA,
          releaseVersion: '1.0.0',
        })
      ).rejects.toMatchObject({ code: 'UGONDU_VERIFIED_BACKUP_REQUIRED_FOR_ROLLBACK' });
    } finally {
      await apiServer.close();
    }
  });
});

describe('Suite 2 — Live Authenticated Transport & Real Backup/Restore Verification (LIVE_PROVIDER_VERIFIED)', () => {
  it('executes real HTTP REST lifecycle, backup snapshot creation, and rollback across cloud, K8s, and panel adapters', async () => {
    const apiServer = await startStatefulProviderHttpServer();
    try {
      const prodEngine = new UniversalProviderExecutionEngine();
      const { auth, verifyKey } = makeAuth(true);
      const apiFamilies: Array<{ family: string; subProvider?: string; authMaterial: UniversalConnectionContext['authMaterial'] }> = [
        { family: 'gcp', subProvider: 'cloud-run', authMaterial: { kind: 'bearer-token', apiBaseUrl: apiServer.baseUrl, bearerToken: apiServer.validToken } },
        { family: 'azure', subProvider: 'app-service', authMaterial: { kind: 'bearer-token', apiBaseUrl: apiServer.baseUrl, bearerToken: apiServer.validToken } },
        { family: 'kubernetes', subProvider: 'kubernetes', authMaterial: { kind: 'bearer-token', apiBaseUrl: apiServer.baseUrl, bearerToken: apiServer.validToken } },
        { family: 'cpanel', subProvider: 'cpanel', authMaterial: { kind: 'cpanel-uapi-token', apiBaseUrl: apiServer.baseUrl, username: 'ugondu_user', secretOrPassword: apiServer.validToken } },
        { family: 'directadmin', subProvider: 'directadmin', authMaterial: { kind: 'directadmin-login-key', apiBaseUrl: apiServer.baseUrl, username: 'ugondu_user', secretOrPassword: apiServer.validToken } },
        { family: 'control-panels', subProvider: 'plesk', authMaterial: { kind: 'api-key-header', apiBaseUrl: apiServer.baseUrl, secretOrPassword: apiServer.validToken } },
      ];

      for (const item of apiFamilies) {
        const conn = makeConnection(item.family, { host: '127.0.0.1', subProvider: item.subProvider, authMaterial: item.authMaterial });
        const outcome = await prodEngine.executeTransactionalDeployment(item.family, {
          connection: conn,
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V1_SHA,
          releaseVersion: '1.0.0',
        });
        expect(outcome.status).toBe('DEPLOYED_AND_VERIFIED');
        expect(outcome.backupSnapshot.verifiedRestorable).toBe(true);
        for (const r of outcome.receipts) {
          expect(r.executionAuthenticity).toBe('LIVE_PROVIDER_VERIFIED');
          expect(r.providerOperationIds.length).toBeGreaterThan(0);
          expect(verifyOperationReceiptSignature(r, { publicKey: verifyKey })).toBe(true);
        }

        const rollbackReceipt = await prodEngine.executeOperation(item.family, 'rollback', {
          connection: conn,
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V1_SHA,
          releaseVersion: '1.0.0',
          existingBackup: outcome.backupSnapshot,
        });
        expect(rollbackReceipt.outcome).toBe('ROLLED_BACK');
        expect(rollbackReceipt.executionAuthenticity).toBe('LIVE_PROVIDER_VERIFIED');
      }
    } finally {
      await apiServer.close();
    }
  });

  const winIt = process.platform === 'win32' ? it : it.skip;
  winIt('executes all 8 lifecycle operations, real .tar.gz backup/restore, and tamper rejection on disposable Windows NTFS storage', async () => {
    const prodEngine = new UniversalProviderExecutionEngine();
    const { auth, verifyKey } = makeAuth(true);
    const sandboxRoot = path.join(os.tmpdir(), `ugondu-win-live-${randomUUID()}`);

    try {
      const baseConn = makeConnection('windows', {
        host: 'localhost',
        authMaterial: { kind: 'local-host' },
        targetLayout: { baseRootPath: sandboxRoot, artifactContentUtf8: ARTIFACT_V1_UTF8 },
      });

      const deployV1 = await prodEngine.executeTransactionalDeployment('windows', {
        connection: baseConn,
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V1_SHA,
        releaseVersion: '1.0.0',
      });
      expect(deployV1.status).toBe('DEPLOYED_AND_VERIFIED');
      for (const r of deployV1.receipts) {
        expect(r.executionAuthenticity).toBe('LIVE_PROVIDER_VERIFIED');
        expect(verifyOperationReceiptSignature(r, { publicKey: verifyKey })).toBe(true);
      }

      const activeArtifactPath = path.join(sandboxRoot, 'current', 'artifact.payload');
      expect(fs.readFileSync(activeArtifactPath, 'utf8')).toBe(ARTIFACT_V1_UTF8);

      const rolledBackV2 = await prodEngine.executeTransactionalDeployment('windows', {
        connection: { ...baseConn, targetLayout: { baseRootPath: sandboxRoot, artifactContentUtf8: ARTIFACT_V2_UTF8 } },
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V2_SHA,
        releaseVersion: '1.0.1-rc.1',
        simulateFailureAtOperation: 'verify',
      });
      expect(rolledBackV2.status).toBe('ROLLED_BACK_AND_RECOVERED');
      expect(rolledBackV2.backupSnapshot.verifiedRestorable).toBe(true);
      expect(rolledBackV2.backupSnapshot.restoreDrillVerified).toBe(true);
      expect(fs.readFileSync(activeArtifactPath, 'utf8')).toBe(ARTIFACT_V1_UTF8);

      const repairReceipt = await prodEngine.executeOperation('windows', 'repair', {
        connection: baseConn,
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V1_SHA,
        releaseVersion: '1.0.0',
      });
      expect(repairReceipt.outcome).toBe('COMPLETED');

      fs.appendFileSync(rolledBackV2.backupSnapshot.backupLocation, Buffer.from('tamper', 'utf8'));
      await expect(
        prodEngine.executeOperation('windows', 'rollback', {
          connection: baseConn,
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V1_SHA,
          releaseVersion: '1.0.0',
          existingBackup: rolledBackV2.backupSnapshot,
        })
      ).rejects.toMatchObject({ code: 'UGONDU_BACKUP_DIGEST_TAMPERED' });

      const cleanupReceipt = await prodEngine.executeOperation('windows', 'cleanup', {
        connection: { ...baseConn, metadata: { ...baseConn.metadata, cleanupDisposableRoot: true } },
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V1_SHA,
        releaseVersion: '1.0.0',
      });
      expect(cleanupReceipt.outcome).toBe('COMPLETED');
      expect(fs.existsSync(sandboxRoot)).toBe(false);
    } finally {
      if (fs.existsSync(sandboxRoot)) fs.rmSync(sandboxRoot, { recursive: true, force: true });
    }
  });
});
