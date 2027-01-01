/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Qualification — Universal 13-Family Provider Execution Gate
 * File           : universal-provider-execution-fabric.test.js
 * Version        : 1.0.0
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
const path = require('node:path');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_MATRIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'config/qualification/target-matrix.json'), 'utf8'));
const CAP_MATRIX = JSON.parse(fs.readFileSync(path.join(ROOT, 'web/ugondu.airroofers.eu/capability-matrix.json'), 'utf8'));

const {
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

test('UNIV-FAB-001: target-matrix.json declares all 13 mandatory families as REQUIRED with 5-stage governance', () => {
  assert.deepEqual(TARGET_MATRIX.qualificationStages, CANONICAL_QUALIFICATION_STAGES);
  assert.deepEqual(CAP_MATRIX.qualificationStages, CANONICAL_QUALIFICATION_STAGES);

  const matrixProviders = TARGET_MATRIX.targets.hostProviders.map((p) => p.provider).sort();
  assert.deepEqual(matrixProviders, [...UNIVERSAL_MANDATORY_FAMILIES].sort());

  for (const entry of TARGET_MATRIX.targets.hostProviders) {
    assert.equal(entry.productScope, 'REQUIRED', `${entry.provider} must be REQUIRED product scope`);
    assert.ok(CANONICAL_QUALIFICATION_STAGES.includes(entry.qualificationStage));
    for (const op of UNIVERSAL_LIFECYCLE_OPERATIONS) {
      assert.ok(
        ['tested', 'receipts_pending'].includes(entry.operations[op]),
        `${entry.provider}.${op} must have working integration path`
      );
    }
  }

  // Only physically gate-verified AWS is advertised as PRODUCTION_QUALIFIED among host providers
  const prodHosts = TARGET_MATRIX.targets.hostProviders.filter((p) => p.qualificationStage === 'PRODUCTION_QUALIFIED');
  assert.deepEqual(prodHosts.map((p) => p.provider), ['aws']);
  assert.equal(prodHosts[0].physicalGateVerified, true);
});

test('UNIV-FAB-002: all 13 families execute discover -> preflight -> provision -> deploy -> verify -> repair -> rollback -> cleanup', async () => {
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

  for (const family of UNIVERSAL_MANDATORY_FAMILIES) {
    const conn = {
      targetId: `cor-${family}`,
      host: `${family}.qual.airroofers.internal`,
      grantedPermissions: [`${family}:*`],
      credentialRef: {
        vaultKeyId: `vault://cor/${family}`,
        scope: 'cor-qualification',
        leastPrivilegeVerified: true,
      },
      metadata: { clientSecret: 'must-be-redacted-12345' },
    };

    const result = await globalUniversalProviderEngine.executeTransactionalDeployment(family, {
      connection: conn,
      authorization: auth,
      artifactDigestSha256: ARTIFACT_SHA,
      releaseVersion: '1.0.1-rc.1',
    });

    assert.equal(result.status, 'DEPLOYED_AND_VERIFIED');
    assert.equal(result.receipts.length, 6);
    for (const r of result.receipts) {
      assert.equal(verifyOperationReceiptSignature(r, { publicKey }), true);
      assert.equal(r.redactedMetadata.clientSecret, '[REDACTED_SECRET]');
    }
  }
});

test('UNIV-FAB-003: qualification stage guard blocks unverified PRODUCTION_QUALIFIED claims on INTEGRATION_TESTED providers', () => {
  const derived = deriveAuthoritativeSupportMatrix(ROOT);
  const gcpRecord = derived.stages.integrationTested.find((r) => r.id === 'gcp');
  assert.ok(gcpRecord);
  assert.equal(gcpRecord.qualificationStage, 'INTEGRATION_TESTED');

  assert.throws(
    () => globalUniversalProviderEngine.assertQualificationStageAtLeast(
      gcpRecord.qualificationStage,
      'PRODUCTION_QUALIFIED',
      'gcp'
    ),
    (err) => err.code === 'UGONDU_QUALIFICATION_STAGE_INSUFFICIENT'
  );
});
