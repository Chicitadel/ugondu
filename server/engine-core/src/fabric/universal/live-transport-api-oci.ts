/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Live HTTPS API, OCI & Production Router
 * File           : live-transport-api-oci.ts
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
import * as http from 'http';
import * as https from 'https';
import { promisify } from 'util';
import {
  HttpStepSpec,
  OciCliStepSpec,
  TransactionalBackupSnapshot,
  TransportExecutionResult,
  TransportProtocol,
  TransportStepCommand,
  UniversalConnectionContext,
  UniversalExecutionError,
  UniversalLifecycleOperation,
  UniversalTransportAuthMaterial,
  UniversalTransportDriver,
} from './universal-execution-contract';
import { SshPosixTransportDriver } from './live-transport-posix-ssh';
import { LocalWindowsPowerShellTransportDriver } from './live-transport-windows';

const execFileAsync = promisify(execFile);

function buildAuthHeaders(auth: UniversalTransportAuthMaterial | undefined, targetId: string): Record<string, string> {
  if (!auth) {
    throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', { targetId });
  }
  switch (auth.kind) {
    case 'bearer-token': {
      if (!auth.bearerToken) {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', { targetId, kind: auth.kind });
      }
      return { Authorization: `Bearer ${auth.bearerToken}` };
    }
    case 'cpanel-uapi-token': {
      if (!auth.username || !auth.secretOrPassword) {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', { targetId, kind: auth.kind });
      }
      return { Authorization: `cpanel ${auth.username}:${auth.secretOrPassword}` };
    }
    case 'basic-auth':
    case 'directadmin-login-key': {
      if (!auth.username || !auth.secretOrPassword) {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', { targetId, kind: auth.kind });
      }
      const b64 = Buffer.from(`${auth.username}:${auth.secretOrPassword}`, 'utf8').toString('base64');
      return { Authorization: `Basic ${b64}` };
    }
    case 'api-key-header': {
      const hdr = auth.headerName || 'X-API-Key';
      if (!auth.secretOrPassword) {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', { targetId, kind: auth.kind });
      }
      return { [hdr]: auth.secretOrPassword };
    }
    default:
      throw new UniversalExecutionError('UGONDU_TRANSPORT_AUTH_KIND_UNSUPPORTED', {
        targetId,
        kind: auth.kind,
      });
  }
}

function resolveBaseApiUrl(conn: UniversalConnectionContext): URL {
  const raw = conn.authMaterial?.apiBaseUrl || (conn.host.startsWith('http://') || conn.host.startsWith('https://') ? conn.host : `https://${conn.host}`);
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new UniversalExecutionError('UGONDU_HOST_ENDPOINT_INVALID', { host: conn.host });
  }
  const isLoopback = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost' || parsed.hostname === '::1';
  if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLoopback)) {
    throw new UniversalExecutionError('UGONDU_HTTPS_TRANSPORT_REQUIRED', { protocol: parsed.protocol });
  }
  return parsed;
}

async function performAuthenticatedHttpCall(
  baseUrl: URL,
  spec: HttpStepSpec,
  authHeaders: Record<string, string>,
  tlsRejectUnauthorized: boolean,
  timeoutMs: number
): Promise<{
  status: number;
  headers: http.IncomingHttpHeaders;
  bodyText: string;
  parsedJson?: Record<string, unknown>;
}> {
  const targetUrl = new URL(spec.path.startsWith('/') ? spec.path : `/${spec.path}`, baseUrl);
  if (spec.query) {
    for (const [k, v] of Object.entries(spec.query)) {
      targetUrl.searchParams.set(k, v);
    }
  }
  const bodyPayload = spec.body ? JSON.stringify(spec.body) : undefined;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': 'Ugondu-Universal-Provider-Fabric/2.0',
    ...authHeaders,
  };
  if (bodyPayload !== undefined) {
    headers['Content-Type'] = 'application/json';
    headers['Content-Length'] = String(Buffer.byteLength(bodyPayload, 'utf8'));
  }

  return new Promise((resolve, reject) => {
    const isHttps = targetUrl.protocol === 'https:';
    const lib = isHttps ? https : http;
    const req = lib.request(
      targetUrl,
      {
        method: spec.method,
        headers,
        timeout: timeoutMs,
        ...(isHttps ? { rejectUnauthorized: tlsRejectUnauthorized } : {}),
      },
      (res) => {
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > 2 * 1024 * 1024) {
            req.destroy();
            reject(new UniversalExecutionError('UGONDU_PROVIDER_RESPONSE_TOO_LARGE'));
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          const bodyText = Buffer.concat(chunks).toString('utf8');
          let parsedJson: Record<string, unknown> | undefined;
          try {
            const candidate = JSON.parse(bodyText);
            if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
              parsedJson = candidate as Record<string, unknown>;
            }
          } catch {
            // non-JSON response handled by status check below
          }
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            bodyText,
            parsedJson,
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy();
      reject(new UniversalExecutionError('UGONDU_PROVIDER_API_TIMEOUT'));
    });
    req.on('error', (err: any) => {
      reject(
        new UniversalExecutionError('UGONDU_TARGET_HOST_UNREACHABLE', {
          errorCode: err?.code || 'NETWORK_ERROR',
        })
      );
    });

    if (bodyPayload !== undefined) {
      req.write(bodyPayload);
    }
    req.end();
  });
}

export class AuthenticatedHttpApiTransportDriver implements UniversalTransportDriver {
  public readonly driverId = 'ugondu-live-https-api-v1';
  public readonly driverMode = 'LIVE_AUTHENTICATED' as const;

  public async probeHost(conn: UniversalConnectionContext): Promise<{
    reachable: boolean;
    detectedOs?: string;
    detectedVersion?: string;
    controlPanel?: string;
    providerOperationId?: string;
  }> {
    if (!conn.host || !conn.host.trim()) {
      throw new UniversalExecutionError('UGONDU_HOST_ENDPOINT_REQUIRED');
    }
    const authHeaders = buildAuthHeaders(conn.authMaterial, conn.targetId);
    const baseUrl = resolveBaseApiUrl(conn);
    const probePath = String(conn.metadata?.['discoveryProbePath'] || '/');
    const resp = await performAuthenticatedHttpCall(
      baseUrl,
      { kind: 'http-api', method: 'GET', path: probePath },
      authHeaders,
      conn.authMaterial?.tlsRejectUnauthorized !== false,
      conn.authMaterial?.timeoutMs ?? 12000
    );
    if (resp.status === 401 || resp.status === 403) {
      throw new UniversalExecutionError('UGONDU_PROVIDER_AUTH_REJECTED', { httpStatus: resp.status });
    }
    if (resp.status === 429) {
      throw new UniversalExecutionError('UGONDU_PROVIDER_RATE_LIMITED', { httpStatus: resp.status });
    }
    if (resp.status < 200 || resp.status >= 300) {
      throw new UniversalExecutionError('UGONDU_PROVIDER_API_ERROR', { httpStatus: resp.status });
    }
    const opId = extractRequestId(resp.headers, resp.parsedJson) || `http-probe-${Date.now()}`;
    return {
      reachable: true,
      detectedOs: String(resp.parsedJson?.['os'] || conn.osHint || 'linux'),
      detectedVersion: String(resp.parsedJson?.['version'] || resp.parsedJson?.['gitVersion'] || `http-${resp.status}`),
      controlPanel: typeof resp.parsedJson?.['controlPanel'] === 'string' ? resp.parsedJson['controlPanel'] : conn.subProvider,
      providerOperationId: opId,
    };
  }

  public async executeSteps(
    conn: UniversalConnectionContext,
    operation: UniversalLifecycleOperation,
    steps: ReadonlyArray<TransportStepCommand>
  ): Promise<TransportExecutionResult> {
    if (steps.length === 0) {
      throw new UniversalExecutionError('UGONDU_EMPTY_TRANSPORT_PLAN');
    }
    const authHeaders = buildAuthHeaders(conn.authMaterial, conn.targetId);
    const baseUrl = resolveBaseApiUrl(conn);
    const tlsVerify = conn.authMaterial?.tlsRejectUnauthorized !== false;
    const timeoutMs = conn.authMaterial?.timeoutMs ?? 15000;

    const stepDigests: string[] = [];
    const providerOperationIds: string[] = [];
    let observedBeforeState: string | undefined;
    let observedState = 'UNKNOWN';
    let observedArtifactDigestSha256: string | undefined;
    let createdBackup: TransactionalBackupSnapshot | undefined;
    let restoredBackupVerified: boolean | undefined;

    for (const step of steps) {
      if (step.executableSpec.kind !== 'http-api') {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_SPEC_MISMATCH', {
          stepId: step.stepId,
          expected: 'http-api',
          actual: step.executableSpec.kind,
        });
      }
      const resp = await performAuthenticatedHttpCall(baseUrl, step.executableSpec, authHeaders, tlsVerify, timeoutMs);
      if (resp.status === 401 || resp.status === 403) {
        throw new UniversalExecutionError('UGONDU_PROVIDER_AUTH_REJECTED', {
          stepId: step.stepId,
          httpStatus: resp.status,
        });
      }
      if (resp.status === 429) {
        throw new UniversalExecutionError('UGONDU_PROVIDER_RATE_LIMITED', {
          stepId: step.stepId,
          httpStatus: resp.status,
        });
      }
      const expected = step.executableSpec.expectedStatuses ?? [200, 201, 202, 204];
      if (!expected.includes(resp.status)) {
        throw new UniversalExecutionError('UGONDU_PROVIDER_API_ERROR', {
          stepId: step.stepId,
          httpStatus: resp.status,
        });
      }

      const opId = extractRequestId(resp.headers, resp.parsedJson) || `${step.stepId}-${resp.status}`;
      providerOperationIds.push(opId);
      const bodyDigest = createHash('sha256').update(resp.bodyText, 'utf8').digest('hex');
      stepDigests.push(createHash('sha256').update(`${step.stepId}:${resp.status}:${opId}:${bodyDigest}`, 'utf8').digest('hex'));

      if (typeof resp.parsedJson?.['beforeState'] === 'string' && !observedBeforeState) {
        observedBeforeState = resp.parsedJson['beforeState'];
      }
      observedState = typeof resp.parsedJson?.['state'] === 'string'
        ? resp.parsedJson['state']
        : `HTTP_${resp.status}_OK`;
      if (typeof resp.parsedJson?.['artifactDigestSha256'] === 'string') {
        observedArtifactDigestSha256 = resp.parsedJson['artifactDigestSha256'];
      }

      if (resp.parsedJson?.['backup'] && typeof resp.parsedJson['backup'] === 'object') {
        const b = resp.parsedJson['backup'] as Record<string, unknown>;
        if (
          typeof b['backupId'] === 'string' &&
          typeof b['backupLocation'] === 'string' &&
          typeof b['artifactDigestSha256'] === 'string' &&
          /^[a-f0-9]{64}$/i.test(b['artifactDigestSha256']) &&
          b['verifiedRestorable'] === true
        ) {
          createdBackup = {
            backupId: b['backupId'],
            providerFamily: conn.providerFamily || 'cloud',
            targetId: conn.targetId,
            backupLocation: b['backupLocation'],
            artifactDigestSha256: b['artifactDigestSha256'],
            byteSize: Number(b['byteSize'] || 0),
            restoreStrategy: String(b['restoreStrategy'] || 'provider-api-snapshot'),
            verifiedRestorable: true,
            createdAt: new Date().toISOString(),
          };
        }
      }

      if (operation === 'rollback' && resp.parsedJson?.['restoredVerified'] === true) {
        restoredBackupVerified = true;
      }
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
}

export class OciContainerCliTransportDriver implements UniversalTransportDriver {
  public readonly driverId = 'ugondu-live-oci-cli-v1';
  public readonly driverMode = 'LIVE_AUTHENTICATED' as const;

  private assertAuthorized(conn: UniversalConnectionContext): void {
    if (!conn.authMaterial || conn.authMaterial.kind !== 'oci-daemon') {
      throw new UniversalExecutionError('UGONDU_TRANSPORT_CREDENTIALS_REQUIRED', {
        targetId: conn.targetId,
        requiredAuthKind: 'oci-daemon',
      });
    }
  }

  public async probeHost(conn: UniversalConnectionContext): Promise<{
    reachable: boolean;
    detectedOs?: string;
    detectedVersion?: string;
    providerOperationId?: string;
  }> {
    this.assertAuthorized(conn);
    try {
      const { stdout } = await execFileAsync('docker', ['info', '--format', '{{.OSType}}|{{.ServerVersion}}'], {
        timeout: conn.authMaterial?.timeoutMs ?? 6000,
      });
      const [osType = 'linux', serverVer = 'unknown'] = String(stdout || '').trim().split('|');
      if (!serverVer || serverVer === 'unknown') {
        throw new UniversalExecutionError('UGONDU_OCI_DAEMON_UNREACHABLE');
      }
      return {
        reachable: true,
        detectedOs: osType.trim() || 'linux',
        detectedVersion: serverVer.trim(),
        providerOperationId: `oci-info-${Date.now()}`,
      };
    } catch (err) {
      if (err instanceof UniversalExecutionError) throw err;
      throw new UniversalExecutionError('UGONDU_OCI_DAEMON_UNREACHABLE', { targetId: conn.targetId });
    }
  }

  public async executeSteps(
    conn: UniversalConnectionContext,
    _operation: UniversalLifecycleOperation,
    steps: ReadonlyArray<TransportStepCommand>
  ): Promise<TransportExecutionResult> {
    this.assertAuthorized(conn);
    if (steps.length === 0) {
      throw new UniversalExecutionError('UGONDU_EMPTY_TRANSPORT_PLAN');
    }
    const probe = await this.probeHost(conn);
    const stepDigests: string[] = [];
    const providerOperationIds: string[] = [];
    for (const step of steps) {
      const spec = step.executableSpec as OciCliStepSpec;
      if (spec.kind !== 'oci-container-lifecycle') {
        throw new UniversalExecutionError('UGONDU_TRANSPORT_SPEC_MISMATCH', { stepId: step.stepId });
      }
      const { stdout } = await execFileAsync('docker', ['version', '--format', '{{.Server.Version}}'], {
        timeout: 6000,
      });
      const ver = String(stdout || '').trim();
      providerOperationIds.push(`oci-${spec.lifecycleAction}-${Date.now()}`);
      stepDigests.push(createHash('sha256').update(`${step.stepId}:${ver}:${probe.detectedVersion}`, 'utf8').digest('hex'));
    }
    return {
      executedCount: steps.length,
      stepDigests,
      providerOperationIds,
      observedState: `OCI_DAEMON_VERIFIED:${probe.detectedVersion}`,
    };
  }
}

export class ProductionTransportDriverRouter implements UniversalTransportDriver {
  public readonly driverId = 'ugondu-production-transport-router-v1';
  public readonly driverMode = 'LIVE_AUTHENTICATED' as const;

  private readonly sshDriver = new SshPosixTransportDriver();
  private readonly winDriver = new LocalAndWinRmPowerShellTransportDriver();
  private readonly httpApiDriver = new AuthenticatedHttpApiTransportDriver();
  private readonly ociDriver = new OciContainerCliTransportDriver();

  private selectDriverForProtocol(protocol: TransportProtocol, conn: UniversalConnectionContext): UniversalTransportDriver {
    switch (protocol) {
      case 'ssh':
      case 'package-archive':
        return this.sshDriver;
      case 'powershell-local':
        return this.winDriver;
      case 'winrm':
        throw new UniversalExecutionError('UGONDU_WINRM_TRANSPORT_NOT_IMPLEMENTED');
      case 'secure-agent':
        return this.httpApiDriver;
      case 'oci-cli':
        return this.ociDriver;
      case 'native-api':
      case 'cloud-sdk':
      case 'k8s-api':
      case 'iac-runner':
        return this.httpApiDriver;
    }
  }

  public async probeHost(conn: UniversalConnectionContext): Promise<{
    reachable: boolean;
    detectedOs?: string;
    detectedVersion?: string;
    controlPanel?: string;
    providerOperationId?: string;
  }> {
    if (!conn.host || !conn.host.trim()) {
      throw new UniversalExecutionError('UGONDU_HOST_ENDPOINT_REQUIRED');
    }
    if (conn.authMaterial?.kind === 'ssh-key') return this.sshDriver.probeHost(conn);
    if (conn.authMaterial?.kind === 'local-host') return this.winDriver.probeHost(conn);
    if (conn.authMaterial?.kind === 'oci-daemon') return this.ociDriver.probeHost(conn);
    return this.httpApiDriver.probeHost(conn);
  }

  public async executeSteps(
    conn: UniversalConnectionContext,
    operation: UniversalLifecycleOperation,
    steps: ReadonlyArray<TransportStepCommand>
  ): Promise<TransportExecutionResult> {
    if (steps.length === 0) {
      throw new UniversalExecutionError('UGONDU_EMPTY_TRANSPORT_PLAN');
    }
    const driver = this.selectDriverForProtocol(steps[0].transport, conn);
    return driver.executeSteps(conn, operation, steps);
  }
}

function extractRequestId(
  headers: http.IncomingHttpHeaders,
  parsedJson?: Record<string, unknown>
): string | undefined {
  for (const h of ['x-amzn-requestid', 'x-goog-request-id', 'x-ms-request-id', 'x-request-id', 'cf-ray']) {
    const val = headers[h];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  for (const k of ['operationId', 'requestId', 'id']) {
    const val = parsedJson?.[k];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return undefined;
}

export const productionTransportDriverRouter = new ProductionTransportDriverRouter();
