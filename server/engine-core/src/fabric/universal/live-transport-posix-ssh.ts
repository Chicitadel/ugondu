/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Live SSH/POSIX Host Transport Driver
 * File           : live-transport-posix-ssh.ts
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
import { promisify } from 'util';
import {
  PosixReleaseStepSpec,
  TransactionalBackupSnapshot,
  TransportExecutionResult,
  TransportStepCommand,
  UniversalConnectionContext,
  UniversalExecutionError,
  UniversalLifecycleOperation,
  UniversalTransportDriver,
} from './universal-execution-contract';

const execFileAsync = promisify(execFile);

const SAFE_TOKEN_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
const SAFE_POSIX_PATH_RE = /^\/[A-Za-z0-9/_.-]{3,240}$/;

export function assertSafeReleaseToken(value: string, code: string): string {
  if (!value || !SAFE_TOKEN_RE.test(value) || value.includes('..')) {
    throw new UniversalExecutionError(code, { value });
  }
  return value;
}

function assertSafePosixBaseRoot(rawPath: string | undefined): string {
  const clean = String(rawPath || '').trim().replace(/\/+$/, '');
  if (!clean || !SAFE_POSIX_PATH_RE.test(clean) || clean.includes('..') || clean === '/' || clean === '/home') {
    throw new UniversalExecutionError('UGONDU_POSIX_BASE_ROOT_INVALID', { baseRootPath: rawPath });
  }
  return clean;
}

function escapeSingleQuotedSh(value: string): string {
  return `'${value.replace(/'/g, `'\\''`)}'`;
}

function resolveOpenSshBinary(): string {
  if (process.platform === 'win32') {
    const sysSsh = 'C:\\Windows\\System32\\OpenSSH\\ssh.exe';
    if (fs.existsSync(sysSsh)) return sysSsh;
    const gitSsh = 'C:\\Program Files\\Git\\usr\\bin\\ssh.exe';
    if (fs.existsSync(gitSsh)) return gitSsh;
  }
  return 'ssh';
}

function sha256(text: string): string {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

export class SshPosixTransportDriver implements UniversalTransportDriver {
  public readonly driverId = 'ugondu-live-ssh-posix-v1';
  public readonly driverMode = 'LIVE_AUTHENTICATED' as const;

  private async runRemoteSh(conn: UniversalConnectionContext, script: string): Promise<string> {
    if (!conn.host || !conn.host.trim()) {
      throw new UniversalExecutionError('UGONDU_HOST_ENDPOINT_REQUIRED');
    }
    const auth = conn.authMaterial;
    if (!auth || auth.kind !== 'ssh-key' || !auth.username) {
      throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', {
        targetId: conn.targetId,
        requiredAuthKind: 'ssh-key',
      });
    }
    const user = assertSafeReleaseToken(auth.username, 'UGONDU_SSH_USERNAME_INVALID');
    const host = conn.host.trim();
    if (!/^[A-Za-z0-9.-]+$/.test(host)) {
      throw new UniversalExecutionError('UGONDU_SSH_HOST_INVALID', { host });
    }
    const port = auth.port ?? 22;
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new UniversalExecutionError('UGONDU_SSH_PORT_INVALID', { port });
    }

    const timeoutMs = auth.timeoutMs ?? 20000;
    const timeoutSec = Math.max(3, Math.ceil(timeoutMs / 1000));
    const prelude = [
      'ug_sha256() { (sha256sum "$1" 2>/dev/null || shasum -a 256 "$1") | awk \'{print $1}\'; }',
      'ug_realpath() { (cd "$1" 2>/dev/null && pwd -P); }',
      'ug_swap_symlink() { ln -sfn "$1" "$2" && (mv -Tf "$2" "$3" 2>/dev/null || { rm -f "$3" && mv "$2" "$3"; }); }',
    ].join('\n');
    const b64Script = Buffer.from(`${prelude}\n${script}\n`, 'utf8').toString('base64');
    const remoteCmd = `echo ${b64Script} | (base64 -d 2>/dev/null || base64 -D) | sh -eu`;

    const args: string[] = ['-n', '-T', '-o', 'BatchMode=yes', '-o', `ConnectTimeout=${timeoutSec}`, '-p', String(port)];
    if (auth.privateKeyPath) {
      args.push('-i', auth.privateKeyPath);
    }
    args.push(`${user}@${host}`, remoteCmd);

    try {
      const { stdout } = await execFileAsync(resolveOpenSshBinary(), args, {
        timeout: timeoutMs,
        maxBuffer: 4 * 1024 * 1024,
        windowsHide: true,
      });
      return String(stdout || '').trim();
    } catch (err: any) {
      const code = Number(err?.code);
      const stderr = String(err?.stderr || err?.message || '').trim();
      if (code === 43) {
        throw new UniversalExecutionError('UGONDU_BACKUP_DIGEST_TAMPERED', { targetId: conn.targetId });
      }
      if (
        code === 255 ||
        err?.killed ||
        /timed out|Could not resolve|Connection refused|No route|Permission denied \(publickey/i.test(stderr)
      ) {
        throw new UniversalExecutionError('UGONDU_TARGET_HOST_UNREACHABLE', {
          targetId: conn.targetId,
          host,
          exitCode: err?.code,
        });
      }
      throw new UniversalExecutionError('UGONDU_SSH_EXECUTION_FAILED', {
        targetId: conn.targetId,
        exitCode: err?.code,
        stderrSnippet: stderr.slice(0, 240),
      });
    }
  }

  public async probeHost(conn: UniversalConnectionContext): Promise<{
    reachable: boolean;
    detectedOs?: string;
    detectedVersion?: string;
    controlPanel?: string;
    providerOperationId?: string;
  }> {
    const out = await this.runRemoteSh(
      conn,
      'UNAME=$(uname -s 2>/dev/null || echo unknown); REL=$(uname -r 2>/dev/null || echo unknown); PANEL="none"; if [ -d /usr/local/directadmin ]; then PANEL="directadmin"; elif [ -d /usr/local/cpanel ]; then PANEL="cpanel"; fi; printf "%s|%s|%s\\n" "$UNAME" "$REL" "$PANEL"'
    );
    const [unameRaw = 'linux', relRaw = 'unknown', panelRaw = 'none'] = out.split('|');
    return {
      reachable: true,
      detectedOs: unameRaw.toLowerCase().includes('darwin') ? 'macos' : 'linux',
      detectedVersion: relRaw.trim(),
      controlPanel: panelRaw.trim() !== 'none' ? panelRaw.trim() : undefined,
      providerOperationId: `ssh-probe-${Date.now()}`,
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
    if (!conn.authMaterial || conn.authMaterial.kind !== 'ssh-key' || !conn.authMaterial.username) {
      throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', {
        targetId: conn.targetId,
        requiredAuthKind: 'ssh-key',
      });
    }
    const baseRoot = assertSafePosixBaseRoot(conn.targetLayout?.baseRootPath);
    const stepDigests: string[] = [];
    const providerOperationIds: string[] = [];
    let observedBeforeState: string | undefined;
    let observedState = 'UNKNOWN';
    let observedArtifactDigestSha256: string | undefined;
    let createdBackup: TransactionalBackupSnapshot | undefined;
    let restoredBackupVerified: boolean | undefined;

    for (const step of steps) {
      if (step.executableSpec.kind !== 'posix-release-lifecycle') {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_SPEC_MISMATCH', {
          stepId: step.stepId,
          expected: 'posix-release-lifecycle',
          actual: step.executableSpec.kind,
        });
      }
      const res = await this.executePosixStep(conn, baseRoot, step, step.executableSpec);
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

  private async executePosixStep(
    conn: UniversalConnectionContext,
    baseRoot: string,
    step: TransportStepCommand,
    spec: PosixReleaseStepSpec
  ): Promise<{
    stepDigest: string;
    opId: string;
    beforeState?: string;
    afterState: string;
    artifactDigest?: string;
    createdBackup?: TransactionalBackupSnapshot;
    restoredVerified?: boolean;
  }> {
    const qRoot = escapeSingleQuotedSh(baseRoot);
    const relVer = assertSafeReleaseToken(spec.releaseVersion, 'UGONDU_RELEASE_VERSION_INVALID');
    const qRelDir = escapeSingleQuotedSh(`${baseRoot}/releases/${relVer}`);
    const qCurrent = escapeSingleQuotedSh(`${baseRoot}/current`);
    const qCurrentTmp = escapeSingleQuotedSh(`${baseRoot}/current.next`);
    const opId = `ssh-${spec.lifecycleAction}-${Date.now()}`;

    if (spec.lifecycleAction === 'discover') {
      const out = await this.runRemoteSh(conn, 'uname -srm');
      return { stepDigest: sha256(`${step.stepId}:${out}`), opId, afterState: `POSIX_HOST:${out}` };
    }
    if (spec.lifecycleAction === 'preflight') {
      const out = await this.runRemoteSh(
        conn,
        `ANC=${qRoot}; while [ ! -e "$ANC" ] && [ "$ANC" != "/" ]; do ANC=$(dirname "$ANC"); done; test -d "$ANC" && test -w "$ANC" && df -Pk "$ANC" | awk 'NR==2 {print $4}'`
      );
      const freeKb = Number(out.trim());
      if (!Number.isFinite(freeKb) || freeKb < 10240) {
        throw new UniversalExecutionError('UGONDU_PREFLIGHT_DISK_INSUFFICIENT', { freeKb });
      }
      return { stepDigest: sha256(`${step.stepId}:freeKb=${freeKb}`), opId, afterState: `PREFLIGHT_OK:FREE_KB_${freeKb}` };
    }
    if (spec.lifecycleAction === 'provision') {
      const out = await this.runRemoteSh(
        conn,
        `mkdir -p ${escapeSingleQuotedSh(`${baseRoot}/releases`)} ${escapeSingleQuotedSh(`${baseRoot}/backups`)} ${escapeSingleQuotedSh(`${baseRoot}/shared`)} && test -d ${escapeSingleQuotedSh(`${baseRoot}/releases`)} && echo PROVISIONED`
      );
      return { stepDigest: sha256(`${step.stepId}:${out}`), opId, afterState: `LAYOUT_PROVISIONED:${baseRoot}` };
    }
    if (spec.lifecycleAction === 'deploy') {
      const payloadUtf8 = conn.targetLayout?.artifactContentUtf8;
      if (typeof payloadUtf8 !== 'string' || payloadUtf8.length === 0) {
        throw new UniversalExecutionError('UGONDU_ARTIFACT_PAYLOAD_REQUIRED');
      }
      const computedLocalSha = sha256(payloadUtf8);
      if (computedLocalSha.toLowerCase() !== spec.expectedDigestSha256.toLowerCase()) {
        throw new UniversalExecutionError('UGONDU_ARTIFACT_DIGEST_MISMATCH', {
          expected: spec.expectedDigestSha256,
          actual: computedLocalSha,
        });
      }
      const b64Payload = Buffer.from(payloadUtf8, 'utf8').toString('base64');
      const backupId = `bkp_${Date.now()}_${relVer.replace(/[^A-Za-z0-9]/g, '')}`;
      const backupPath = `${baseRoot}/backups/${backupId}.tar.gz`;
      const qBackupPath = escapeSingleQuotedSh(backupPath);

      const script = [
        `BEFORE="NONE"`,
        `BKP_SHA=""`,
        `BKP_BYTES="0"`,
        `if [ -L ${qCurrent} ] && [ -d ${qCurrent} ]; then`,
        `  BEFORE=$(ug_realpath ${qCurrent})`,
        `  tar -czf ${qBackupPath} -C ${qCurrent} .`,
        `  tar -tzf ${qBackupPath} >/dev/null`,
        `  BKP_SHA=$(ug_sha256 ${qBackupPath})`,
        `  BKP_BYTES=$(wc -c < ${qBackupPath} | tr -d ' ')`,
        `else`,
        `  mkdir -p ${escapeSingleQuotedSh(`${baseRoot}/releases/__initial_empty`)}`,
        `  printf '%s' '{"state":"initial-empty"}' > ${escapeSingleQuotedSh(`${baseRoot}/releases/__initial_empty/artifact.payload`)}`,
        `  tar -czf ${qBackupPath} -C ${escapeSingleQuotedSh(`${baseRoot}/releases/__initial_empty`)} .`,
        `  tar -tzf ${qBackupPath} >/dev/null`,
        `  BKP_SHA=$(ug_sha256 ${qBackupPath})`,
        `  BKP_BYTES=$(wc -c < ${qBackupPath} | tr -d ' ')`,
        `fi`,
        `mkdir -p ${qRelDir}`,
        `printf '%s' ${escapeSingleQuotedSh(b64Payload)} | (base64 -d 2>/dev/null || base64 -D) > ${escapeSingleQuotedSh(`${baseRoot}/releases/${relVer}/artifact.payload`)}`,
        `ACTUAL_SHA=$(ug_sha256 ${escapeSingleQuotedSh(`${baseRoot}/releases/${relVer}/artifact.payload`)})`,
        `if [ "$ACTUAL_SHA" != ${escapeSingleQuotedSh(spec.expectedDigestSha256.toLowerCase())} ]; then exit 42; fi`,
        `ug_swap_symlink ${qRelDir} ${qCurrentTmp} ${qCurrent}`,
        `AFTER=$(ug_realpath ${qCurrent})`,
        `printf "%s|%s|%s|%s|%s\\n" "$BEFORE" "$AFTER" "$ACTUAL_SHA" "$BKP_SHA" "$BKP_BYTES"`,
      ].join('\n');

      const out = await this.runRemoteSh(conn, script);
      const [before = 'NONE', after = '', actualSha = '', bkpSha = '', bkpBytesStr = '0'] = out.split('|');
      const byteSize = Number(bkpBytesStr);
      if (!/^[a-f0-9]{64}$/i.test(bkpSha) || !Number.isFinite(byteSize) || byteSize <= 0) {
        throw new UniversalExecutionError('UGONDU_BACKUP_VERIFICATION_FAILED');
      }
      return {
        stepDigest: sha256(`${step.stepId}:${after}:${actualSha}:${bkpSha}`),
        opId,
        beforeState: before,
        afterState: `ACTIVE_RELEASE:${after}`,
        artifactDigest: actualSha,
        createdBackup: {
          backupId,
          providerFamily: conn.providerFamily || 'linux',
          targetId: conn.targetId,
          backupLocation: backupPath,
          artifactDigestSha256: bkpSha,
          byteSize,
          restoreStrategy: 'posix-tar-gz-archive-and-atomic-symlink-swap',
          verifiedRestorable: true,
          createdAt: new Date().toISOString(),
        },
      };
    }
    if (spec.lifecycleAction === 'verify') {
      const out = await this.runRemoteSh(
        conn,
        `test -L ${qCurrent}\nTARGET=$(ug_realpath ${qCurrent})\nSHA=$(ug_sha256 "$TARGET/artifact.payload")\nprintf "%s|%s\\n" "$TARGET" "$SHA"`
      );
      const [target = '', observedSha = ''] = out.split('|');
      if (spec.expectedDigestSha256 && observedSha.toLowerCase() !== spec.expectedDigestSha256.toLowerCase()) {
        throw new UniversalExecutionError('UGONDU_VERIFY_DIGEST_MISMATCH', {
          expected: spec.expectedDigestSha256,
          observed: observedSha,
        });
      }
      return {
        stepDigest: sha256(`${step.stepId}:${target}:${observedSha}`),
        opId,
        afterState: `VERIFIED_ACTIVE:${target}`,
        artifactDigest: observedSha,
      };
    }
    if (spec.lifecycleAction === 'repair') {
      const out = await this.runRemoteSh(
        conn,
        `chmod 0755 ${qRoot} ${qRelDir}\nchmod 0644 ${escapeSingleQuotedSh(`${baseRoot}/releases/${relVer}/artifact.payload`)}\nug_swap_symlink ${qRelDir} ${qCurrentTmp} ${qCurrent}\nug_realpath ${qCurrent}`
      );
      return { stepDigest: sha256(`${step.stepId}:repaired:${out}`), opId, afterState: `REPAIRED_ACTIVE:${out}` };
    }
    if (spec.lifecycleAction === 'rollback') {
      if (!spec.backupId || !spec.backupLocation) {
        throw new UniversalExecutionError('UGONDU_VERIFIED_BACKUP_REQUIRED_FOR_ROLLBACK');
      }
      const safeBackupId = assertSafeReleaseToken(spec.backupId, 'UGONDU_BACKUP_ID_INVALID');
      if (!spec.backupLocation.startsWith(`${baseRoot}/backups/`)) {
        throw new UniversalExecutionError('UGONDU_BACKUP_PATH_OUTSIDE_ROOT');
      }
      const restoreDir = `${baseRoot}/releases/restored_${safeBackupId}`;
      const qBackup = escapeSingleQuotedSh(spec.backupLocation);
      const qRestoreDir = escapeSingleQuotedSh(restoreDir);
      const out = await this.runRemoteSh(
        conn,
        [
          `BEFORE=$(ug_realpath ${qCurrent} || echo NONE)`,
          `test -f ${qBackup}`,
          `BKP_SHA=$(ug_sha256 ${qBackup})`,
          `if [ "$BKP_SHA" != ${escapeSingleQuotedSh(spec.expectedDigestSha256.toLowerCase())} ]; then exit 43; fi`,
          `rm -rf ${qRestoreDir} && mkdir -p ${qRestoreDir}`,
          `tar -xzf ${qBackup} -C ${qRestoreDir}`,
          `test -f ${escapeSingleQuotedSh(`${restoreDir}/artifact.payload`)}`,
          `RESTORED_PAYLOAD_SHA=$(ug_sha256 ${escapeSingleQuotedSh(`${restoreDir}/artifact.payload`)})`,
          `ug_swap_symlink ${qRestoreDir} ${qCurrentTmp} ${qCurrent}`,
          `AFTER=$(ug_realpath ${qCurrent})`,
          `printf "%s|%s|%s\\n" "$BEFORE" "$AFTER" "$RESTORED_PAYLOAD_SHA"`,
        ].join('\n')
      );
      const [before = 'NONE', after = '', restoredSha = ''] = out.split('|');
      return {
        stepDigest: sha256(`${step.stepId}:${after}:${restoredSha}`),
        opId,
        beforeState: before,
        afterState: `ROLLED_BACK_TO:${after}`,
        artifactDigest: restoredSha,
        restoredVerified: true,
      };
    }

    const removeAll = conn.metadata?.['cleanupDisposableRoot'] === true;
    const out = await this.runRemoteSh(
      conn,
      removeAll
        ? `rm -rf ${qRoot} && test ! -e ${qRoot} && echo DISPOSABLE_ROOT_REMOVED`
        : `rm -f ${qCurrentTmp} && rm -rf ${escapeSingleQuotedSh(`${baseRoot}/releases/__initial_empty`)} && echo STAGING_CLEANED`
    );
    return { stepDigest: sha256(`${step.stepId}:${out}`), opId, afterState: `CLEANUP_OK:${out}` };
  }
}
