/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Qualification — Universal 13-Family Provider Execution Gate
 * File           : universal-provider-execution-fabric.test.js
 * Version        : 2.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_MATRIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/qualification/target-matrix.json'), 'utf8'));
const CAP_MATRIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/ugondu.airroofers.eu/capability-matrix.json'), 'utf8'));

const {
  AuthenticatedHttpApiTransportDriver,
  globalUniversalProviderEngine,
  UNIVERSAL_MANDATORY_FAMILIES,
  UNIVERSAL_LIFECYCLE_OPERATIONS,
  verifyOperationReceiptSignature,
} = require(path.join(ROOT, 'server/engine-core/dist/fabric/universal/universal-registry.js'));

const {
  deriveAuthoritativeSupportMatrix,
  CANONICAL_QUALIFICATION_STAGES,
} = require(path.join(ROOT, 'server/shared/dist/release-governance.js'));

const ARTIFACT_SHA = crypto.createHash('sha256').update('ugondu-cor-universal-gate-2027-01-01').digest('hex');

test('UNIV-FAB-001: target-matrix.json declares all 13 mandatory families as REQUIRED with truthful 5-stage governance', () => {
  assert.deepEqual(TARGET_MATRIX.qualificationStages, CANONICAL_QUALIFICATION_STAGES);
  assert.deepEqual(CAP_MATRIX.qualificationStages, CANONICAL_QUALIFICATION_STAGES);

  const matrixProviders = TARGET_MATRIX.targets.hostProviders.map((p) => p.provider).sort();
  assert.deepEqual(matrixProviders, [...UNIVERSAL_MANDATORY_FAMILIES].sort());

  for (const entry of TARGET_MATRIX.targets.hostProviders) {
    assert.equal(entry.productScope, 'REQUIRED', `${entry.provider} must be REQUIRED product scope`);
    assert.ok(CANONICAL_QUALIFICATION_STAGES.includes(entry.qualificationStage));
    if (entry.qualificationStage === 'ADAPTER_IMPLEMENTED') {
      assert.equal(entry.integrationTested, false, `${entry.provider} at Stage 2 must not claim integrationTested: true`);
    }
    for (const op of UNIVERSAL_LIFECYCLE_OPERATIONS) {
      assert.ok(
        ['tested', 'receipts_pending'].includes(entry.operations[op]),
        `${entry.provider}.${op} must have governed lifecycle state`
      );
    }
  }

  const prodHosts = TARGET_MATRIX.targets.hostProviders.filter((p) => p.qualificationStage === 'PRODUCTION_QUALIFIED');
  assert.deepEqual(prodHosts.map((p) => p.provider), ['aws']);
  assert.equal(prodHosts[0].physicalGateVerified, true);

  const stage3Hosts = TARGET_MATRIX.targets.hostProviders
    .filter((p) => p.qualificationStage === 'INTEGRATION_TESTED')
    .map((p) => p.provider)
    .sort();
  assert.deepEqual(stage3Hosts, ['directadmin', 'docker', 'linux', 'ssh-vps', 'windows']);

  const stage2Hosts = TARGET_MATRIX.targets.hostProviders
    .filter((p) => p.qualificationStage === 'ADAPTER_IMPLEMENTED')
    .map((p) => p.provider)
    .sort();
  assert.deepEqual(stage2Hosts, ['azure', 'control-panels', 'cpanel', 'gcp', 'kubernetes', 'macos', 'on-prem']);
});

test('UNIV-FAB-002: production execution engine fails closed without real authenticated transport or valid credentials', async () => {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
  const auth = {
    tenantId: 'tenant_cor_gate',
    passportId: 'pp_cor_gate_01',
    authorizedActor: 'governance-runner@airroofers.eu',
    mandatagEntitlementVerified: true,
    signingPrivateKey: privateKey,
    signingPublicKey: publicKey,
    keyId: 'cor_ed25519_01',
  };

  for (const family of ['aws', 'gcp', 'azure', 'kubernetes', 'linux', 'windows', 'cpanel', 'directadmin']) {
    await assert.rejects(
      () =>
        globalUniversalProviderEngine.executeTransactionalDeployment(family, {
          connection: {
            targetId: `cor-${family}`,
            host: `${family}.qual.airroofers.internal`,
            grantedPermissions: [`${family}:*`],
            credentialRef: {
              vaultKeyId: `vault://cor/${family}`,
              scope: 'cor-qualification',
              leastPrivilegeVerified: true,
            },
          },
          authorization: auth,
          artifactDigestSha256: ARTIFACT_SHA,
          releaseVersion: '1.0.1-rc.1',
        }),
      (err) => err && err.code === 'UGONDU_TRANSPORT_CREDENTIALS_REQUIRED'
    );
  }

  await assert.rejects(
    () =>
      globalUniversalProviderEngine.discoverCapabilities(
        'gcp',
        {
          targetId: 'cor-gcp-unreachable',
          host: '127.0.0.1',
          grantedPermissions: ['gcp:*'],
          credentialRef: { vaultKeyId: 'vault://cor/gcp', scope: 'cor', leastPrivilegeVerified: true },
          authMaterial: {
            kind: 'bearer-token',
            apiBaseUrl: 'http://127.0.0.1:1',
            bearerToken: 'tok_test',
            timeoutMs: 1200,
          },
        },
        new AuthenticatedHttpApiTransportDriver()
      ),
    (err) => err && err.code === 'UGONDU_TARGET_HOST_UNREACHABLE'
  );
});

test('UNIV-FAB-003: authenticated HTTP REST provider execution produces LIVE_PROVIDER_VERIFIED signed receipts and rejects 401', async () => {
  const validToken = `gate_tok_${crypto.randomUUID()}`;
  const server = http.createServer((req, res) => {
    const reqId = `req_${crypto.randomUUID().slice(0, 10)}`;
    res.setHeader('x-request-id', reqId);
    res.setHeader('content-type', 'application/json');
    if (req.headers.authorization !== `Bearer ${validToken}`) {
      res.statusCode = 401;
      res.end(JSON.stringify({ error: 'UNAUTHORIZED' }));
      return;
    }
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      const backupId = `bkp_${reqId}`;
      const bkpSha = crypto.createHash('sha256').update(backupId).digest('hex');
      res.statusCode = 200;
      res.end(
        JSON.stringify({
          id: `op_${reqId}`,
          state: 'READY',
          beforeState: '1.0.0',
          artifactDigestSha256: ARTIFACT_SHA,
          backup: {
            backupId,
            artifactDigestSha256: bkpSha,
            backupLocation: `provider-snapshot://gate/${backupId}`,
            byteSize: 128,
            verifiedRestorable: true,
          },
          restoredVerified: true,
        })
      );
    });
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    const auth = {
      tenantId: 'tenant_cor_gate',
      passportId: 'pp_cor_gate_02',
      authorizedActor: 'governance-runner@airroofers.eu',
      mandatagEntitlementVerified: true,
      signingPrivateKey: privateKey,
      signingPublicKey: publicKey,
      keyId: 'cor_ed25519_02',
    };

    await assert.rejects(
      () =>
        globalUniversalProviderEngine.executeOperation('gcp', 'preflight', {
          connection: {
            targetId: 'cor-gcp-bad-auth',
            host: '127.0.0.1',
            grantedPermissions: ['gcp:*'],
            credentialRef: { vaultKeyId: 'vault://cor/gcp', scope: 'cor', leastPrivilegeVerified: true },
            authMaterial: { kind: 'bearer-token', apiBaseUrl: baseUrl, bearerToken: 'invalid' },
          },
          authorization: auth,
          artifactDigestSha256: ARTIFACT_SHA,
          releaseVersion: '1.0.1-rc.1',
        }),
      (err) => err && err.code === 'UGONDU_PROVIDER_AUTH_REJECTED'
    );

    const outcome = await globalUniversalProviderEngine.executeTransactionalDeployment('gcp', {
      connection: {
        targetId: 'cor-gcp-live-http',
        host: '127.0.0.1',
        grantedPermissions: ['gcp:*'],
        credentialRef: { vaultKeyId: 'vault://cor/gcp', scope: 'cor', leastPrivilegeVerified: true },
        authMaterial: { kind: 'bearer-token', apiBaseUrl: baseUrl, bearerToken: validToken },
        metadata: { clientSecret: 'must-be-redacted-12345' },
      },
      authorization: auth,
      artifactDigestSha256: ARTIFACT_SHA,
      releaseVersion: '1.0.1-rc.1',
    });

    assert.equal(outcome.status, 'DEPLOYED_AND_VERIFIED');
    assert.equal(outcome.receipts.length, 6);
    assert.equal(outcome.backupSnapshot.verifiedRestorable, true);
    for (const r of outcome.receipts) {
      assert.equal(r.executionAuthenticity, 'LIVE_PROVIDER_VERIFIED');
      assert.ok(r.providerOperationIds.length > 0);
      assert.equal(verifyOperationReceiptSignature(r, { publicKey }), true);
      assert.equal(r.redactedMetadata.clientSecret, '[REDACTED_SECRET]');
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('UNIV-FAB-004: qualification stage guard blocks unverified Stage 3 / Stage 5 claims on Stage 2 ADAPTER_IMPLEMENTED providers', () => {
  const derived = deriveAuthoritativeSupportMatrix(ROOT);
  const gcpRecord = derived.stages.adapterImplemented.find((r) => r.id === 'gcp');
  assert.ok(gcpRecord);
  assert.equal(gcpRecord.qualificationStage, 'ADAPTER_IMPLEMENTED');

  assert.throws(
    () =>
      globalUniversalProviderEngine.assertQualificationStageAtLeast(
        gcpRecord.qualificationStage,
        'INTEGRATION_TESTED',
        'gcp'
      ),
    (err) => err.code === 'UGONDU_QUALIFICATION_STAGE_INSUFFICIENT'
  );

  const linuxRecord = derived.stages.integrationTested.find((r) => r.id === 'linux');
  assert.ok(linuxRecord);
  assert.equal(linuxRecord.qualificationStage, 'INTEGRATION_TESTED');
  assert.throws(
    () =>
      globalUniversalProviderEngine.assertQualificationStageAtLeast(
        linuxRecord.qualificationStage,
        'PRODUCTION_QUALIFIED',
        'linux'
      ),
    (err) => err.code === 'UGONDU_QUALIFICATION_STAGE_INSUFFICIENT'
  );
});
