/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Universal Execution Contract & Security
 * File           : universal-execution-contract.ts
 * Version        : 2.0.0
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

import { createHash, createHmac, KeyObject, randomUUID, sign, verify } from 'crypto';
import canonicalize from 'canonicalize';

export type ProviderQualificationStage =
  | 'REQUIRED'
  | 'ADAPTER_IMPLEMENTED'
  | 'INTEGRATION_TESTED'
  | 'PHYSICALLY_QUALIFIED'
  | 'PRODUCTION_QUALIFIED';

export const QUALIFICATION_STAGE_RANK: Readonly<Record<ProviderQualificationStage, number>> = Object.freeze({
  REQUIRED: 1,
  ADAPTER_IMPLEMENTED: 2,
  INTEGRATION_TESTED: 3,
  PHYSICALLY_QUALIFIED: 4,
  PRODUCTION_QUALIFIED: 5,
});

export type UniversalProviderFamilyId =
  | 'windows'
  | 'linux'
  | 'macos'
  | 'aws'
  | 'gcp'
  | 'azure'
  | 'kubernetes'
  | 'docker'
  | 'cpanel'
  | 'directadmin'
  | 'ssh-vps'
  | 'control-panels'
  | 'on-prem';

export const UNIVERSAL_MANDATORY_FAMILIES: ReadonlyArray<UniversalProviderFamilyId> = Object.freeze([
  'windows',
  'linux',
  'macos',
  'aws',
  'gcp',
  'azure',
  'kubernetes',
  'docker',
  'cpanel',
  'directadmin',
  'ssh-vps',
  'control-panels',
  'on-prem',
]);

export type UniversalLifecycleOperation =
  | 'discover'
  | 'preflight'
  | 'provision'
  | 'deploy'
  | 'verify'
  | 'repair'
  | 'rollback'
  | 'cleanup';

export const UNIVERSAL_LIFECYCLE_OPERATIONS: ReadonlyArray<UniversalLifecycleOperation> = Object.freeze([
  'discover',
  'preflight',
  'provision',
  'deploy',
  'verify',
  'repair',
  'rollback',
  'cleanup',
]);

export type CapabilityNegotiationMode =
  | 'SUPPORTED'
  | 'CONDITIONAL'
  | 'SECURE_FALLBACK'
  | 'UNSUPPORTED';

export type TransportProtocol =
  | 'native-api'
  | 'cloud-sdk'
  | 'ssh'
  | 'winrm'
  | 'powershell-local'
  | 'secure-agent'
  | 'iac-runner'
  | 'oci-cli'
  | 'k8s-api'
  | 'package-archive';

export type TransportDriverMode = 'LIVE_AUTHENTICATED' | 'SIMULATED_TEST';

export interface CredentialVaultReference {
  vaultKeyId: string;
  scope: string;
  leastPrivilegeVerified: boolean;
}

export interface UniversalTransportAuthMaterial {
  kind:
    | 'ssh-key'
    | 'local-host'
    | 'bearer-token'
    | 'basic-auth'
    | 'cpanel-uapi-token'
    | 'directadmin-login-key'
    | 'api-key-header'
    | 'aws-ambient-sdk'
    | 'oci-daemon';
  username?: string;
  privateKeyPath?: string;
  privateKeyPem?: string;
  port?: number;
  bearerToken?: string;
  secretOrPassword?: string;
  headerName?: string;
  apiBaseUrl?: string;
  tlsRejectUnauthorized?: boolean;
  timeoutMs?: number;
  expectedHostKeyFingerprint?: string;
}

export interface UniversalDeploymentTargetLayout {
  baseRootPath?: string;
  artifactContentUtf8?: string;
  artifactLocalFilePath?: string;
  containerImage?: string;
  containerName?: string;
  namespace?: string;
  serviceName?: string;
  healthProbeUrl?: string;
}

export interface UniversalConnectionContext {
  targetId: string;
  host: string;
  providerFamily?: string;
  subProvider?: string;
  workloadMode?: string;
  osHint?: 'windows' | 'linux' | 'macos';
  region?: string;
  grantedPermissions: ReadonlyArray<string>;
  restrictedAutomationOperations?: ReadonlyArray<UniversalLifecycleOperation>;
  allowNegotiatedSecureFallback?: boolean;
  credentialRef: CredentialVaultReference;
  authMaterial?: UniversalTransportAuthMaterial;
  targetLayout?: UniversalDeploymentTargetLayout;
  metadata?: Record<string, unknown>;
}

export interface UniversalSecurityAuthorization {
  tenantId: string;
  passportId: string;
  authorizedActor: string;
  mandatagEntitlementVerified: boolean;
  signingPrivateKey?: KeyObject;
  signingPublicKey?: KeyObject;
  hmacSecret?: string;
  keyId?: string;
}

export interface HostCapabilityDiscoveryProfile {
  targetId: string;
  providerFamily: string;
  subProvider: string;
  detectedOs: string;
  detectedVersion: string;
  controlPanel?: string;
  primaryTransport: TransportProtocol;
  fallbackTransports: ReadonlyArray<TransportProtocol>;
  supportedWorkloads: ReadonlyArray<string>;
  grantedPermissions: ReadonlyArray<string>;
  missingPermissions: ReadonlyArray<string>;
  restrictedOperations: ReadonlyArray<UniversalLifecycleOperation>;
  transactionalRecoverySupported: boolean;
  transportDriverId: string;
  executionAuthenticity: 'LIVE_PROVIDER_VERIFIED' | 'SIMULATED_CONTRACT_TEST';
  discoveredAt: string;
}

export interface NegotiatedOperationCapability {
  operation: UniversalLifecycleOperation;
  mode: CapabilityNegotiationMode;
  selectedTransport: TransportProtocol | 'none';
  requiredPermissions: ReadonlyArray<string>;
  missingPermissions: ReadonlyArray<string>;
  fallbackWorkflowId?: string;
  disclosureCode?: string;
  blockedReasonCode?: string;
}

export interface CapabilityNegotiationPlan {
  targetId: string;
  providerFamily: string;
  subProvider: string;
  allRequestedExecutable: boolean;
  operations: Record<UniversalLifecycleOperation, NegotiatedOperationCapability>;
  negotiatedAt: string;
}

export interface TransactionalBackupSnapshot {
  backupId: string;
  providerFamily: string;
  targetId: string;
  backupLocation: string;
  artifactDigestSha256: string;
  byteSize: number;
  restoreStrategy: string;
  verifiedRestorable: boolean;
  restoreDrillVerified?: boolean;
  createdAt: string;
}

export interface HttpStepSpec {
  kind: 'http-api';
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  path: string;
  query?: Record<string, string>;
  body?: Record<string, unknown>;
  expectedStatuses?: ReadonlyArray<number>;
  requestIdHeaders?: ReadonlyArray<string>;
}

export interface PosixReleaseStepSpec {
  kind: 'posix-release-lifecycle';
  lifecycleAction: UniversalLifecycleOperation;
  releaseVersion: string;
  expectedDigestSha256: string;
  backupId?: string;
  backupLocation?: string;
}

export interface WindowsReleaseStepSpec {
  kind: 'windows-release-lifecycle';
  lifecycleAction: UniversalLifecycleOperation;
  releaseVersion: string;
  expectedDigestSha256: string;
  backupId?: string;
  backupLocation?: string;
}

export interface OciCliStepSpec {
  kind: 'oci-container-lifecycle';
  lifecycleAction: UniversalLifecycleOperation;
  releaseVersion: string;
  expectedDigestSha256: string;
  backupId?: string;
  backupLocation?: string;
}

export type TypedExecutableStepSpec =
  | HttpStepSpec
  | PosixReleaseStepSpec
  | WindowsReleaseStepSpec
  | OciCliStepSpec;

export interface TransportStepCommand {
  stepId: string;
  transport: TransportProtocol;
  commandOrEndpoint: string;
  parameters: Record<string, unknown>;
  executableSpec: TypedExecutableStepSpec;
  compensatingStep?: string;
}

export interface TransportExecutionResult {
  executedCount: number;
  stepDigests: string[];
  providerOperationIds: string[];
  observedBeforeState?: string;
  observedState: string;
  observedArtifactDigestSha256?: string;
  createdBackup?: TransactionalBackupSnapshot;
  restoredBackupVerified?: boolean;
}

export interface UniversalTransportDriver {
  readonly driverId: string;
  readonly driverMode: TransportDriverMode;
  probeHost(conn: UniversalConnectionContext): Promise<{
    reachable: boolean;
    detectedOs?: string;
    detectedVersion?: string;
    controlPanel?: string;
    providerOperationId?: string;
  }>;
  executeSteps(
    conn: UniversalConnectionContext,
    operation: UniversalLifecycleOperation,
    steps: ReadonlyArray<TransportStepCommand>
  ): Promise<TransportExecutionResult>;
}

export interface SignedOperationReceipt {
  receiptId: string;
  executionId: string;
  providerFamily: string;
  subProvider: string;
  operation: UniversalLifecycleOperation;
  outcome: 'COMPLETED' | 'ROLLED_BACK';
  executionAuthenticity: 'LIVE_PROVIDER_VERIFIED' | 'SIMULATED_CONTRACT_TEST';
  transportDriverId: string;
  providerOperationIds: ReadonlyArray<string>;
  observedBeforeState?: string;
  observedAfterState: string;
  observedArtifactDigestSha256?: string;
  negotiatedMode: CapabilityNegotiationMode;
  transportUsed: TransportProtocol;
  targetId: string;
  tenantId: string;
  passportId: string;
  authorizedActor: string;
  stepsExecuted: number;
  stepDigests: ReadonlyArray<string>;
  backupSnapshot?: TransactionalBackupSnapshot;
  redactedMetadata: Record<string, unknown>;
  payloadDigestSha256: string;
  signatureAlgorithm: 'Ed25519' | 'HMAC-SHA256';
  signature: string;
  keyId: string;
  issuedAt: string;
}

export interface UniversalOperationRequest {
  executionId?: string;
  connection: UniversalConnectionContext;
  authorization: UniversalSecurityAuthorization;
  artifactDigestSha256: string;
  releaseVersion: string;
  existingBackup?: TransactionalBackupSnapshot;
  simulateFailureAtOperation?: UniversalLifecycleOperation;
  transportDriver?: UniversalTransportDriver;
  /**
   * Must remain false/omitted in production. Simulated drivers are rejected fail-closed
   * unless explicitly enabled by an isolated contract test harness.
   */
  allowSimulatedTransportForTesting?: boolean;
}

export interface UniversalProviderAdapter {
  readonly familyId: string;
  readonly displayName: string;
  readonly primaryTransport: TransportProtocol;
  readonly fallbackTransports: ReadonlyArray<TransportProtocol>;
  readonly supportedSubProviders: ReadonlyArray<string>;
  readonly supportedWorkloads: ReadonlyArray<string>;
  readonly transactionalRestoreStrategy: string;
  readonly fallbackWorkflowId?: string;
  requiredPermissionsFor(operation: UniversalLifecycleOperation, subProvider?: string): ReadonlyArray<string>;
  discover(
    conn: UniversalConnectionContext,
    driver?: UniversalTransportDriver,
    options?: { allowSimulatedTransportForTesting?: boolean }
  ): Promise<HostCapabilityDiscoveryProfile>;
  negotiate(
    conn: UniversalConnectionContext,
    operations?: ReadonlyArray<UniversalLifecycleOperation>
  ): CapabilityNegotiationPlan;
  buildOperationSteps(
    operation: UniversalLifecycleOperation,
    req: UniversalOperationRequest,
    negotiated: NegotiatedOperationCapability
  ): ReadonlyArray<TransportStepCommand>;
  executeOperation(
    operation: UniversalLifecycleOperation,
    req: UniversalOperationRequest
  ): Promise<SignedOperationReceipt>;
}

export class UniversalExecutionError extends Error {
  public readonly code: string;
  public readonly details?: Record<string, unknown>;

  constructor(code: string, details?: Record<string, unknown>) {
    super(code);
    this.name = 'UniversalExecutionError';
    this.code = code;
    this.details = details ? (redactSensitiveData(details) as Record<string, unknown>) : undefined;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

const SENSITIVE_KEY_RE =
  /(?:secret|password|passwd|token|api[_-]?key|private[_-]?key|authorization|cookie|connection[_-]?string|client[_-]?secret|sas[_-]?token|access[_-]?key|bearer)/i;
const INLINE_SECRET_RE =
  /(?:Bearer\s+[A-Za-z0-9._~+/-]+=*|sk-[A-Za-z0-9_-]{12,}|-----BEGIN [A-Z ]+-----)/g;
const URL_CREDENTIAL_RE = /([a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:)([^@\s/]+)(@)/gi;

export function redactSensitiveData(value: unknown): unknown {
  if (typeof value === 'string') {
    return value
      .replace(INLINE_SECRET_RE, '[REDACTED_SECRET]')
      .replace(URL_CREDENTIAL_RE, '$1[REDACTED_SECRET]$3');
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item));
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_RE.test(k) ? '[REDACTED_SECRET]' : redactSensitiveData(v);
    }
    return out;
  }
  return value;
}

export function signOperationReceipt(
  unsignedReceipt: Omit<SignedOperationReceipt, 'payloadDigestSha256' | 'signatureAlgorithm' | 'signature' | 'keyId'>,
  auth: UniversalSecurityAuthorization
): SignedOperationReceipt {
  const canonicalPayload = canonicalize(unsignedReceipt) ?? '{}';
  const payloadDigestSha256 = createHash('sha256').update(canonicalPayload, 'utf8').digest('hex');
  const keyId = auth.keyId || 'ugondu-universal-hmac-v1';

  if (auth.signingPrivateKey) {
    const sig = sign(null, Buffer.from(payloadDigestSha256, 'utf8'), auth.signingPrivateKey).toString('base64url');
    return {
      ...unsignedReceipt,
      payloadDigestSha256,
      signatureAlgorithm: 'Ed25519',
      signature: sig,
      keyId,
    };
  }

  const secret = auth.hmacSecret || `ugondu-tenant-seal:${auth.tenantId}:${auth.passportId}`;
  const hmac = createHmac('sha256', secret).update(payloadDigestSha256, 'utf8').digest('base64url');
  return {
    ...unsignedReceipt,
    payloadDigestSha256,
    signatureAlgorithm: 'HMAC-SHA256',
    signature: hmac,
    keyId,
  };
}

export function verifyOperationReceiptSignature(
  receipt: SignedOperationReceipt,
  verificationMaterial: { publicKey?: KeyObject; hmacSecret?: string }
): boolean {
  const { payloadDigestSha256, signatureAlgorithm, signature, keyId: _keyId, ...unsigned } = receipt;
  const expectedDigest = createHash('sha256').update(canonicalize(unsigned) ?? '{}', 'utf8').digest('hex');
  if (expectedDigest !== payloadDigestSha256) {
    return false;
  }
  if (signatureAlgorithm === 'Ed25519') {
    if (!verificationMaterial.publicKey) return false;
    return verify(
      null,
      Buffer.from(payloadDigestSha256, 'utf8'),
      verificationMaterial.publicKey,
      Buffer.from(signature, 'base64url')
    );
  }
  const secret = verificationMaterial.hmacSecret || `ugondu-tenant-seal:${receipt.tenantId}:${receipt.passportId}`;
  const expectedHmac = createHmac('sha256', secret).update(payloadDigestSha256, 'utf8').digest('base64url');
  return expectedHmac === signature;
}

export const createExecutionUuid = (): string => randomUUID();
