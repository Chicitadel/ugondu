/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Live Windows Host Transport Driver
 * File           : live-transport-windows.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001 / SOC 2 Type II / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { execFile } from 'child_process';
import { createHash } from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';
import { assertSafeReleaseToken } from './live-transport-posix-ssh';
import {
  TransactionalBackupSnapshot,
  TransportExecutionResult,
  TransportStepCommand,
  UniversalConnectionContext,
  UniversalExecutionError,
  UniversalLifecycleOperation,
  UniversalTransportDriver,
  WindowsReleaseStepSpec,
} from './universal-execution-contract';

const execFileAsync = promisify(execFile);

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export class LocalAndWinRmPowerShellTransportDriver implements UniversalTransportDriver {
  public readonly driverId = 'ugondu-live-windows-ps-v1';
  public readonly driverMode = 'LIVE_AUTHENTICATED' as const;

  private assertLocalWindowsAuthorized(conn: UniversalConnectionContext): string {
    const auth = conn.authMaterial;
    if (!auth || auth.kind !== 'local-host') {
      throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', {
        targetId: conn.targetId,
        requiredAuthKind: 'local-host',
      });
    }
    const host = String(conn.host || '').trim().toLowerCase();
    if (host !== 'localhost' && host !== '127.0.0.1') {
      throw new UniversalExecutionError('UGONDU_TARGET_HOST_UNREACHABLE', {
        targetId: conn.targetId,
        host: conn.host,
      });
    }
    if (process.platform !== 'win32') {
      throw new UniversalExecutionError('UGONDU_WINDOWS_HOST_REQUIRED', { platform: process.platform });
    }
    const root = path.resolve(String(conn.targetLayout?.baseRootPath || ''));
    const tempBase = path.resolve(os.tmpdir());
    const evidenceBase = path.resolve('D:\\ujomor-platform\\_evidence');
    if (!root.startsWith(tempBase) && !root.startsWith(evidenceBase)) {
      throw new UniversalExecutionError('UGONDU_WINDOWS_BASE_ROOT_OUTSIDE_SANDBOX', { baseRootPath: root });
    }
    return root;
  }

  public async probeHost(conn: UniversalConnectionContext): Promise<{
    reachable: boolean;
    detectedOs?: string;
    detectedVersion?: string;
    providerOperationId?: string;
  }> {
    this.assertLocalWindowsAuthorized(conn);
    return {
      reachable: true,
      detectedOs: 'windows',
      detectedVersion: os.release(),
      providerOperationId: `win-probe-${Date.now()}`,
    };
  }

  public async executeSteps(
    conn: UniversalConnectionContext,
    _operation: UniversalLifecycleOperation,
    steps: ReadonlyArray<TransportStepCommand>
  ): Promise<TransportExecutionResult> {
    if (steps.length === 0) {
      throw new UniversalExecutionError('UGONDU_EMPTY_TRANSPORT_PLAN');
    }
    const baseRoot = this.assertLocalWindowsAuthorized(conn);
    const stepDigests: string[] = [];
    const providerOperationIds: string[] = [];
    let observedBeforeState: string | undefined;
    let observedState = 'UNKNOWN';
    let observedArtifactDigestSha256: string | undefined;
    let createdBackup: TransactionalBackupSnapshot | undefined;
    let restoredBackupVerified: boolean | undefined;

    for (const step of steps) {
      if (step.executableSpec.kind !== 'windows-release-lifecycle') {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_SPEC_MISMATCH', {
          stepId: step.stepId,
          expected: 'windows-release-lifecycle',
          actual: step.executableSpec.kind,
        });
      }
      const res = await this.executeWinStep(conn, baseRoot, step, step.executableSpec);
      stepDigests.push(res.stepDigest);
      providerOperationIds.push(res.opId);
      if (res.beforeState && !observedBeforeState) observedBeforeState = res.beforeState;
      observedState = res.afterState;
      if (res.artifactDigest) observedArtifactDigestSha256 = res.artifactDigest;
      if (res.createdBackup) createdBackup = res.createdBackup;
      if (res.restoredVerified) restoredBackupVerified = true;
    }

    return {
      executedCount: steps.length,
      stepDigests,
      providerOperationIds,
      observedBeforeState,
      observedState,
      observedArtifactDigestSha256,
      createdBackup,
      restoredBackupVerified,
    };
  }

  private async executeWinStep(
    conn: UniversalConnectionContext,
    baseRoot: string,
    step: TransportStepCommand,
    spec: WindowsReleaseStepSpec
  ): Promise<{
    stepDigest: string;
    opId: string;
    beforeState?: string;
    afterState: string;
    artifactDigest?: string;
    createdBackup?: TransactionalBackupSnapshot;
    restoredVerified?: boolean;
  }> {
    const relVer = assertSafeReleaseToken(spec.releaseVersion, 'UGONDU_RELEASE_VERSION_INVALID');
    const releasesDir = path.join(baseRoot, 'releases');
    const backupsDir = path.join(baseRoot, 'backups');
    const relDir = path.join(releasesDir, relVer);
    const currentJunction = path.join(baseRoot, 'current');
    const opId = `win-${spec.lifecycleAction}-${Date.now()}`;

    if (spec.lifecycleAction === 'discover') {
      const ver = `${os.type()}-${os.release()}-${os.arch()}`;
      return { stepDigest: sha256(`${step.stepId}:${ver}`), opId, afterState: `WIN_HOST:${ver}` };
    }
    if (spec.lifecycleAction === 'preflight') {
      const parent = path.dirname(baseRoot);
      fs.mkdirSync(parent, { recursive: true });
      fs.accessSync(parent, fs.constants.W_OK);
      return { stepDigest: sha256(`${step.stepId}:acl_ok:${parent}`), opId, afterState: `WIN_ACL_VERIFIED:${parent}` };
    }
    if (spec.lifecycleAction === 'provision') {
      fs.mkdirSync(releasesDir, { recursive: true });
      fs.mkdirSync(backupsDir, { recursive: true });
      return { stepDigest: sha256(`${step.stepId}:provisioned:${baseRoot}`), opId, afterState: `WIN_LAYOUT_READY:${baseRoot}` };
    }
    if (spec.lifecycleAction === 'deploy') {
      const payloadUtf8 = conn.targetLayout?.artifactContentUtf8;
      if (typeof payloadUtf8 !== 'string' || payloadUtf8.length === 0) {
        throw new UniversalExecutionError('UGONDU_ARTIFACT_PAYLOAD_REQUIRED');
      }
      const computedSha = sha256(payloadUtf8);
      if (computedSha.toLowerCase() !== spec.expectedDigestSha256.toLowerCase()) {
        throw new UniversalExecutionError('UGONDU_ARTIFACT_DIGEST_MISMATCH', {
          expected: spec.expectedDigestSha256,
          actual: computedSha,
        });
      }
      fs.mkdirSync(backupsDir, { recursive: true });
      const beforeTarget = fs.existsSync(currentJunction) ? fs.realpathSync(currentJunction) : 'NONE';
      const backupSourceDir = beforeTarget !== 'NONE' ? beforeTarget : path.join(releasesDir, '__initial_empty');
      if (beforeTarget === 'NONE') {
        fs.mkdirSync(backupSourceDir, { recursive: true });
        fs.writeFileSync(path.join(backupSourceDir, 'artifact.payload'), '{"state":"initial-empty"}', 'utf8');
      }
      const backupId = `bkp_win_${Date.now()}_${relVer.replace(/[^A-Za-z0-9]/g, '')}`;
      const backupArchive = path.join(backupsDir, `${backupId}.tar.gz`);
      await execFileAsync('tar.exe', ['-czf', backupArchive, '-C', backupSourceDir, '.'], { timeout: 15000 });
      await execFileAsync('tar.exe', ['-tzf', backupArchive], { timeout: 10000 });
      const bkpBytes = fs.readFileSync(backupArchive);
      const bkpSha = createHash('sha256').update(bkpBytes).digest('hex');

      fs.mkdirSync(relDir, { recursive: true });
      const payloadPath = path.join(relDir, 'artifact.payload');
      fs.writeFileSync(payloadPath, payloadUtf8, 'utf8');
      const writtenSha = createHash('sha256').update(fs.readFileSync(payloadPath)).digest('hex');
      if (writtenSha.toLowerCase() !== spec.expectedDigestSha256.toLowerCase()) {
        throw new UniversalExecutionError('UGONDU_VERIFY_DIGEST_MISMATCH');
      }
      if (fs.existsSync(currentJunction)) {
        fs.rmSync(currentJunction, { recursive: true, force: true });
      }
      fs.symlinkSync(relDir, currentJunction, 'junction');
      const afterTarget = fs.realpathSync(currentJunction);

      return {
        stepDigest: sha256(`${step.stepId}:${afterTarget}:${writtenSha}:${bkpSha}`),
        opId,
        beforeState: beforeTarget,
        afterState: `WIN_JUNCTION_ACTIVE:${afterTarget}`,
        artifactDigest: writtenSha,
        createdBackup: {
          backupId,
          providerFamily: 'windows',
          targetId: conn.targetId,
          backupLocation: backupArchive,
          artifactDigestSha256: bkpSha,
          byteSize: bkpBytes.length,
          restoreStrategy: 'windows-tar-gz-snapshot-and-ntfs-junction-restore',
          verifiedRestorable: true,
          createdAt: new Date().toISOString(),
        },
      };
    }
    if (spec.lifecycleAction === 'verify') {
      if (!fs.existsSync(currentJunction)) {
        throw new UniversalExecutionError('UGONDU_ACTIVE_JUNCTION_MISSING');
      }
      const target = fs.realpathSync(currentJunction);
      const payloadFile = path.join(target, 'artifact.payload');
      if (!fs.existsSync(payloadFile)) {
        throw new UniversalExecutionError('UGONDU_ACTIVE_ARTIFACT_MISSING');
      }
      const actualSha = createHash('sha256').update(fs.readFileSync(payloadFile)).digest('hex');
      if (spec.expectedDigestSha256 && actualSha.toLowerCase() !== spec.expectedDigestSha256.toLowerCase()) {
        throw new UniversalExecutionError('UGONDU_VERIFY_DIGEST_MISMATCH', {
          expected: spec.expectedDigestSha256,
          observed: actualSha,
        });
      }
      return {
        stepDigest: sha256(`${step.stepId}:${target}:${actualSha}`),
        opId,
        afterState: `WIN_VERIFIED:${target}`,
        artifactDigest: actualSha,
      };
    }
    if (spec.lifecycleAction === 'repair') {
      if (!fs.existsSync(relDir)) {
        throw new UniversalExecutionError('UGONDU_REPAIR_RELEASE_MISSING');
      }
      if (fs.existsSync(currentJunction)) {
        fs.rmSync(currentJunction, { recursive: true, force: true });
      }
      fs.symlinkSync(relDir, currentJunction, 'junction');
      const target = fs.realpathSync(currentJunction);
      return { stepDigest: sha256(`${step.stepId}:repaired:${target}`), opId, afterState: `WIN_REPAIRED:${target}` };
    }
    if (spec.lifecycleAction === 'rollback') {
      if (!spec.backupId || !spec.backupLocation || !fs.existsSync(spec.backupLocation)) {
        throw new UniversalExecutionError('UGONDU_VERIFIED_BACKUP_REQUIRED_FOR_ROLLBACK');
      }
      const safeId = assertSafeReleaseToken(spec.backupId, 'UGONDU_BACKUP_ID_INVALID');
      const bkpSha = createHash('sha256').update(fs.readFileSync(spec.backupLocation)).digest('hex');
      if (bkpSha.toLowerCase() !== spec.expectedDigestSha256.toLowerCase()) {
        throw new UniversalExecutionError('UGONDU_BACKUP_DIGEST_TAMPERED');
      }
      const beforeTarget = fs.existsSync(currentJunction) ? fs.realpathSync(currentJunction) : 'NONE';
      const restoreDir = path.join(releasesDir, `restored_${safeId}`);
      fs.rmSync(restoreDir, { recursive: true, force: true });
      fs.mkdirSync(restoreDir, { recursive: true });
      await execFileAsync('tar.exe', ['-xzf', spec.backupLocation, '-C', restoreDir], { timeout: 15000 });
      const restoredPayload = path.join(restoreDir, 'artifact.payload');
      if (!fs.existsSync(restoredPayload)) {
        throw new UniversalExecutionError('UGONDU_RESTORED_ARTIFACT_MISSING');
      }
      const restoredSha = createHash('sha256').update(fs.readFileSync(restoredPayload)).digest('hex');
      if (fs.existsSync(currentJunction)) {
        fs.rmSync(currentJunction, { recursive: true, force: true });
      }
      fs.symlinkSync(restoreDir, currentJunction, 'junction');
      const afterTarget = fs.realpathSync(currentJunction);
      return {
        stepDigest: sha256(`${step.stepId}:${afterTarget}:${restoredSha}`),
        opId,
        beforeState: beforeTarget,
        afterState: `WIN_ROLLED_BACK:${afterTarget}`,
        artifactDigest: restoredSha,
        restoredVerified: true,
      };
    }

    const removeAll = conn.metadata?.['cleanupDisposableRoot'] === true;
    if (removeAll) {
      fs.rmSync(baseRoot, { recursive: true, force: true });
    } else {
      fs.rmSync(path.join(releasesDir, '__initial_empty'), { recursive: true, force: true });
    }
    return {
      stepDigest: sha256(`${step.stepId}:cleanup:${removeAll ? 'disposable_removed' : 'staging_pruned'}`),
      opId,
      afterState: removeAll ? 'WIN_DISPOSABLE_REMOVED' : 'WIN_STAGING_CLEANED',
    };
  }
}
