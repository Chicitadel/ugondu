#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Qualification — Live Disposable-Host 8-Operation Drill Runner
 * File           : run-disposable-host-lifecycle-drills.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '../..');

const {
  UniversalProviderExecutionEngine,
  verifyOperationReceiptSignature,
} = require(path.join(ROOT, 'server/engine-core/dist/fabric/universal/universal-registry.js'));

const SSH_HOST = process.env.UGONDU_DRILL_SSH_HOST || '';
const SSH_USER = process.env.UGONDU_DRILL_SSH_USER || '';
const SSH_PORT = Number(process.env.UGONDU_DRILL_SSH_PORT || '22');
const EVIDENCE_OUT = path.join(ROOT, 'docs/security/evidence/disposable_host_lifecycle_receipts_2027-01-01.json');

const RUN_ID = crypto.randomUUID().slice(0, 12);
const PAYLOAD_V1_UTF8 = `ugondu-cor-disposable-drill-v1.0.0-${RUN_ID}\n`;
const SHA_V1 = crypto.createHash('sha256').update(PAYLOAD_V1_UTF8, 'utf8').digest('hex');
const PAYLOAD_V2_UTF8 = `ugondu-cor-disposable-drill-v1.0.1-rc.1-${RUN_ID}\n`;
const SHA_V2 = crypto.createHash('sha256').update(PAYLOAD_V2_UTF8, 'utf8').digest('hex');

const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();

const authorization = {
  tenantId: 'tenant_airroofers_cor',
  passportId: `pp_disposable_drill_${RUN_ID}`,
  authorizedActor: 'governance-drill@airroofers.eu',
  mandatagEntitlementVerified: true,
  signingPrivateKey: privateKey,
  signingPublicKey: publicKey,
  keyId: `cor_drill_ed25519_${RUN_ID}`,
};

function redactHostPaths(val) {
  if (typeof val !== 'string') return val;
  let out = val;
  if (SSH_USER) {
    out = out.split(`/home/${SSH_USER}`).join('/home/[REDACTED_USER]');
  }
  return out.replace(/\/home\/[A-Za-z0-9._-]+/g, '/home/[REDACTED_USER]');
}

function sanitizeReceipt(r, hostAlias) {
  return {
    receiptId: r.receiptId,
    executionId: r.executionId,
    providerFamily: r.providerFamily,
    subProvider: r.subProvider,
    targetId: r.targetId,
    hostRedacted: hostAlias,
    operation: r.operation,
    negotiatedMode: r.negotiatedMode,
    transportUsed: r.transportUsed,
    transportDriverId: r.transportDriverId,
    executionAuthenticity: r.executionAuthenticity,
    providerOperationIds: r.providerOperationIds,
    observedBeforeState: redactHostPaths(r.observedBeforeState),
    observedAfterState: redactHostPaths(r.observedAfterState),
    observedArtifactDigestSha256: r.observedArtifactDigestSha256,
    outcome: r.outcome,
    backupId: r.backupSnapshot?.backupId,
    backupDigestSha256: r.backupSnapshot?.artifactDigestSha256,
    issuedAt: r.issuedAt,
    signatureAlgorithm: r.signatureAlgorithm,
    keyId: r.keyId,
    signatureVerified: verifyOperationReceiptSignature(r, { publicKey }),
  };
}

async function runFullLifecycleOnTarget({
  engine,
  family,
  subProvider,
  baseConnection,
  baseRootPath,
  hostAlias,
}) {
  process.stdout.write(`[DRILL] Starting 8-operation lifecycle on ${family} (${hostAlias})...\n`);
  const connV1 = {
    ...baseConnection,
    targetLayout: {
      baseRootPath,
      artifactContentUtf8: PAYLOAD_V1_UTF8,
    },
  };

  // 1. Deploy v1.0.0 (discover -> preflight -> provision -> deploy -> verify -> cleanup staging)
  const v1Outcome = await engine.executeTransactionalDeployment(family, {
    connection: connV1,
    authorization,
    artifactDigestSha256: SHA_V1,
    releaseVersion: '1.0.0',
  });
  assert.equal(v1Outcome.status, 'DEPLOYED_AND_VERIFIED', `${family} v1 deploy failed`);
  for (const r of v1Outcome.receipts) {
    assert.equal(r.executionAuthenticity, 'LIVE_PROVIDER_VERIFIED');
    assert.equal(verifyOperationReceiptSignature(r, { publicKey }), true);
  }

  // 2. Deploy v1.0.1-rc.1 with real pre-cutover tar.gz backup + simulated post-cutover verify fault -> real tar.gz rollback to v1.0.0 + post-rollback verify
  const connV2 = {
    ...baseConnection,
    targetLayout: {
      baseRootPath,
      artifactContentUtf8: PAYLOAD_V2_UTF8,
    },
  };
  const v2RollbackOutcome = await engine.executeTransactionalDeployment(family, {
    connection: connV2,
    authorization,
    artifactDigestSha256: SHA_V2,
    releaseVersion: '1.0.1-rc.1',
    simulateFailureAtOperation: 'verify',
  });
  assert.equal(v2RollbackOutcome.status, 'ROLLED_BACK_AND_RECOVERED', `${family} v2 rollback recovery failed`);
  assert.equal(v2RollbackOutcome.backupSnapshot?.verifiedRestorable, true);
  assert.equal(v2RollbackOutcome.backupSnapshot?.restoreDrillVerified, true);

  // 3. Execute repair on restored v1.0.0 target
  const repairReceipt = await engine.executeOperation(family, 'repair', {
    connection: connV1,
    authorization,
    artifactDigestSha256: SHA_V1,
    releaseVersion: '1.0.0',
  });
  assert.equal(repairReceipt.outcome, 'COMPLETED');
  assert.equal(repairReceipt.executionAuthenticity, 'LIVE_PROVIDER_VERIFIED');

  // 4. Re-verify restored v1.0.0 digest matches SHA_V1 on target
  const postRepairVerify = await engine.executeOperation(family, 'verify', {
    connection: connV1,
    authorization,
    artifactDigestSha256: SHA_V1,
    releaseVersion: '1.0.0',
  });
  assert.equal(postRepairVerify.outcome, 'COMPLETED');
  assert.equal(postRepairVerify.observedArtifactDigestSha256, SHA_V1);

  // 5. Disposable cleanup removing entire isolated drill directory
  const cleanupReceipt = await engine.executeOperation(family, 'cleanup', {
    connection: {
      ...connV1,
      metadata: { ...(connV1.metadata || {}), cleanupDisposableRoot: true },
    },
    authorization,
    artifactDigestSha256: SHA_V1,
    releaseVersion: '1.0.0',
  });
  assert.equal(cleanupReceipt.outcome, 'COMPLETED');

  const allReceipts = [
    ...v1Outcome.receipts,
    ...v2RollbackOutcome.receipts,
    repairReceipt,
    postRepairVerify,
    cleanupReceipt,
  ];

  const coveredOps = Array.from(new Set(allReceipts.map((r) => r.operation))).sort();
  assert.deepEqual(coveredOps, [
    'cleanup',
    'deploy',
    'discover',
    'preflight',
    'provision',
    'repair',
    'rollback',
    'verify',
  ]);

  process.stdout.write(`[DRILL] Completed ${family} (${allReceipts.length} signed LIVE_PROVIDER_VERIFIED receipts).\n`);
  return {
    providerFamily: family,
    subProvider: subProvider || family,
    hostRedacted: hostAlias,
    qualificationStageSupported: 'INTEGRATION_TESTED',
    operationsVerified: coveredOps,
    backupVerification: {
      backupId: v2RollbackOutcome.backupSnapshot.backupId,
      backupArchiveDigestSha256: v2RollbackOutcome.backupSnapshot.artifactDigestSha256,
      byteSize: v2RollbackOutcome.backupSnapshot.byteSize,
      verifiedRestorable: v2RollbackOutcome.backupSnapshot.verifiedRestorable,
      restoreDrillVerified: v2RollbackOutcome.backupSnapshot.restoreDrillVerified,
      restoredArtifactDigestSha256: postRepairVerify.observedArtifactDigestSha256,
    },
    receiptCount: allReceipts.length,
    receipts: allReceipts.map((r) => sanitizeReceipt(r, hostAlias)),
  };
}

async function main() {
  const engine = new UniversalProviderExecutionEngine();
  const drillResults = [];
  const negativeChecks = [];

  // Negative check 1: Unauthenticated production call fails closed
  try {
    await engine.discoverCapabilities('linux', {
      targetId: 'neg-no-creds',
      host: 'localhost',
      grantedPermissions: ['linux:*'],
      credentialRef: { vaultKeyId: 'vault://cor/neg', scope: 'cor', leastPrivilegeVerified: true },
    });
    assert.fail('Expected UGONDU_TRANSPORT_CREDENTIALS_REQUIRED');
  } catch (err) {
    assert.equal(err.code, 'UGONDU_TRANSPORT_CREDENTIALS_REQUIRED');
    negativeChecks.push({
      checkId: 'NEG-001',
      scenario: 'Missing real transport credentials in production mode',
      observedErrorCode: err.code,
      passed: true,
    });
  }

  // Target 1: Local Windows NTFS Disposable Target
  if (process.platform === 'win32') {
    const winRoot = path.join(os.tmpdir(), `ugondu_cor_win_drill_${RUN_ID}`);
    try {
      const winResult = await runFullLifecycleOnTarget({
        engine,
        family: 'windows',
        subProvider: 'windows-ntfs-junction',
        hostAlias: 'windows-local-disposable-ntfs',
        baseRootPath: winRoot,
        baseConnection: {
          targetId: `drill-win-${RUN_ID}`,
          host: 'localhost',
          grantedPermissions: ['windows:*'],
          credentialRef: { vaultKeyId: 'vault://cor/windows', scope: 'cor-drill', leastPrivilegeVerified: true },
          authMaterial: { kind: 'local-host' },
        },
      });
      assert.equal(fs.existsSync(winRoot), false, 'Windows disposable root must be removed by cleanup');
      drillResults.push(winResult);
    } finally {
      if (fs.existsSync(winRoot)) fs.rmSync(winRoot, { recursive: true, force: true });
    }
  }

  // Target 2..4: Live Remote SSH POSIX Host (Linux, SSH-VPS, and Restricted DirectAdmin Shared-Hosting Fallback)
  const sshBinary =
    process.platform === 'win32' && fs.existsSync('C:\\Windows\\System32\\OpenSSH\\ssh.exe')
      ? 'C:\\Windows\\System32\\OpenSSH\\ssh.exe'
      : 'ssh';

  if (!SSH_HOST || !SSH_USER) {
    throw new Error('UGONDU_DRILL_SSH_HOST_AND_USER_ENV_REQUIRED');
  }
  const remoteBase = `/home/${SSH_USER}/ugondu_cor_disposable_drill_${RUN_ID}`;
  try {
    // Negative check 2: Restricted DirectAdmin shared-hosting without fallback consent fails closed
    try {
      await engine.executeOperation('directadmin', 'deploy', {
        connection: {
          targetId: `neg-da-noconsent-${RUN_ID}`,
          host: SSH_HOST,
          subProvider: 'directadmin',
          grantedPermissions: ['directadmin:*'],
          restrictedAutomationOperations: ['provision', 'deploy', 'repair', 'rollback'],
          allowNegotiatedSecureFallback: false,
          credentialRef: { vaultKeyId: 'vault://cor/directadmin', scope: 'cor-drill', leastPrivilegeVerified: true },
          authMaterial: { kind: 'ssh-key', username: SSH_USER, port: SSH_PORT },
          targetLayout: { baseRootPath: `${remoteBase}/neg_da`, artifactContentUtf8: PAYLOAD_V1_UTF8 },
        },
        authorization,
        artifactDigestSha256: SHA_V1,
        releaseVersion: '1.0.0',
      });
      assert.fail('Expected UGONDU_CAPABILITY_NEGOTIATION_REJECTED');
    } catch (err) {
      assert.equal(err.code, 'UGONDU_CAPABILITY_NEGOTIATION_REJECTED');
      negativeChecks.push({
        checkId: 'NEG-002',
        scenario: 'Restricted DirectAdmin shared-hosting automation without fallback consent',
        observedErrorCode: err.code,
        passed: true,
      });
    }

    // 2a. Linux host drill over live OpenSSH
    const linuxResult = await runFullLifecycleOnTarget({
      engine,
      family: 'linux',
      subProvider: 'linux-posix-ssh',
      hostAlias: 'ny210-linux-ssh-disposable',
      baseRootPath: `${remoteBase}/linux_target`,
      baseConnection: {
        targetId: `drill-linux-${RUN_ID}`,
        host: SSH_HOST,
        grantedPermissions: ['linux:*'],
        credentialRef: { vaultKeyId: 'vault://cor/linux', scope: 'cor-drill', leastPrivilegeVerified: true },
        authMaterial: { kind: 'ssh-key', username: SSH_USER, port: SSH_PORT },
      },
    });
    drillResults.push(linuxResult);

    // 2b. SSH-VPS host drill over live OpenSSH
    const vpsResult = await runFullLifecycleOnTarget({
      engine,
      family: 'ssh-vps',
      subProvider: 'vps-ssh',
      hostAlias: 'ny210-ssh-vps-disposable',
      baseRootPath: `${remoteBase}/vps_target`,
      baseConnection: {
        targetId: `drill-vps-${RUN_ID}`,
        host: SSH_HOST,
        grantedPermissions: ['ssh-vps:*'],
        credentialRef: { vaultKeyId: 'vault://cor/ssh-vps', scope: 'cor-drill', leastPrivilegeVerified: true },
        authMaterial: { kind: 'ssh-key', username: SSH_USER, port: SSH_PORT },
      },
    });
    drillResults.push(vpsResult);

    // 2c. DirectAdmin Restricted Shared-Hosting Negotiated SECURE_FALLBACK drill over live OpenSSH
    const daResult = await runFullLifecycleOnTarget({
      engine,
      family: 'directadmin',
      subProvider: 'directadmin-shared-hosting-ssh-fallback',
      hostAlias: 'ny210-directadmin-restricted-ssh-disposable',
      baseRootPath: `${remoteBase}/directadmin_target`,
      baseConnection: {
        targetId: `drill-da-${RUN_ID}`,
        host: SSH_HOST,
        subProvider: 'directadmin',
        grantedPermissions: ['directadmin:*'],
        restrictedAutomationOperations: [
          'discover',
          'preflight',
          'provision',
          'deploy',
          'verify',
          'repair',
          'rollback',
          'cleanup',
        ],
        allowNegotiatedSecureFallback: true,
        credentialRef: { vaultKeyId: 'vault://cor/directadmin', scope: 'cor-drill', leastPrivilegeVerified: true },
        authMaterial: { kind: 'ssh-key', username: SSH_USER, port: SSH_PORT },
      },
    });
    daResult.qualificationScopeNote =
      'Restricted shared-hosting user-level SSH/signed-archive SECURE_FALLBACK verified across all 8 operations; unrestricted DirectAdmin CMD_API domain/database provisioning remains receipts_pending.';
    drillResults.push(daResult);

    await execFileAsync(sshBinary, [
      '-n',
      '-T',
      '-o',
      'BatchMode=yes',
      '-p',
      String(SSH_PORT),
      `${SSH_USER}@${SSH_HOST}`,
      `rm -rf ${remoteBase} && test ! -e ${remoteBase} && echo CLEAN_OK`,
    ], { timeout: 15000, windowsHide: true });
  } finally {
    await execFileAsync(sshBinary, [
      '-n',
      '-T',
      '-o',
      'BatchMode=yes',
      '-p',
      String(SSH_PORT),
      `${SSH_USER}@${SSH_HOST}`,
      `rm -rf ${remoteBase}`,
    ], { timeout: 15000, windowsHide: true }).catch(() => {});
  }

  const evidenceReport = {
    schemaVersion: '1.0.0',
    reportId: `UGONDU-DISPOSABLE-LIFECYCLE-${RUN_ID}`,
    generatedAt: new Date().toISOString(),
    authority: 'Ujomor Systems Engineering & Governance Authority',
    organization: 'Air Roofers SASU',
    executionAuthenticity: 'LIVE_PROVIDER_VERIFIED',
    verificationPublicKeyPem: publicKeyPem,
    artifacts: {
      v1Sha256: SHA_V1,
      v2CandidateSha256: SHA_V2,
    },
    negativeFailClosedChecks: negativeChecks,
    verifiedTargets: drillResults,
  };

  fs.mkdirSync(path.dirname(EVIDENCE_OUT), { recursive: true });
  fs.writeFileSync(EVIDENCE_OUT, JSON.stringify(evidenceReport, null, 2) + '\n', 'utf8');
  process.stdout.write(
    `DISPOSABLE_DRILL_PASS runId=${RUN_ID} targets=${drillResults.map((d) => d.providerFamily).join(',')} evidence=${EVIDENCE_OUT}\n`
  );
}

main().catch((err) => {
  process.stderr.write(
    `DISPOSABLE_DRILL_FAIL code=${err?.code || 'ERR'} message=${err?.message || err} details=${JSON.stringify(err?.details || {})}\n`
  );
  process.exit(1);
});
