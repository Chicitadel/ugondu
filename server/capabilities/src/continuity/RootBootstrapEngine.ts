/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Root Bootstrap Lifecycle Engine
 * File           : RootBootstrapEngine.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-10
 * Last Modified  : 2026-12-10
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Standards      : ISO 27001:2022 / SOC 2 Type II / OWASP ASVS 4.0.3 / NIST SP 800-53 Rev. 5
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { ResourceNamingStrategy, type ResourceNameProfile } from './ResourceNamingStrategy';
import { UniversalBootstrapRuntime } from './UniversalBootstrapRuntime';

export type RootBootstrapLifecycleStage =
  | 'EMPTY_TARGET'
  | 'BUNDLE_AND_TARGET_PREFLIGHT'
  | 'ROOT_AUTHORITY_VERIFICATION'
  | 'ROOT_BOOTSTRAP'
  | 'NORMAL_DEPLOYER_NAME_RESERVATION'
  | 'COMPLETE_PERMISSION_CLOSURE'
  | 'ROLE_POLICY_RENDERING_AND_APPROVAL'
  | 'NORMAL_FIRST_USE_HANDOFF'
  | 'APPLY'
  | 'READBACK_AND_ROLLBACK_QUALIFICATION';

export interface RootResourceNames {
  identityDigest: string;
  registryTableName: string;
  kmsAliasName: string;
  registryEncryptionKmsAliasName: string;
  bootstrapAuthorityRoleName: string;
  bootstrapAuthorityPolicyName: string;
  temporaryGrantName: string;
}

export type RegistryResourcePolicyState =
  | 'ABSENT_POLICY_NOT_FOUND_CONFIRMED'
  | 'REJECTED_UNEXPECTED_POLICY'
  | 'UNVERIFIED_READBACK_ERROR';

export type RegistryAccessBoundaryMode =
  | 'SAME_ACCOUNT_IDENTITY_AND_KMS_KEY_POLICY_ONLY'
  | 'UNQUALIFIED_RESOURCE_POLICY_PRESENT'
  | 'UNVERIFIED';

export interface RootRegistryTableState {
  exists: boolean;
  tableName: string;
  tableArn?: string;
  status?: 'ACTIVE' | 'CREATING' | 'UPDATING' | 'DELETING' | 'CORRUPT';
  keySchemaValid: boolean;
  kmsEncrypted: boolean;
  atRestEncryptionVerified?: boolean;
  kmsKeyArn?: string;
  pitrEnabled: boolean;
  deletionProtectionEnabled: boolean;
  resourcePolicyVerified: boolean;
  resourcePolicyState?: RegistryResourcePolicyState;
  resourcePolicyRawOutcome?: string;
  resourcePolicyCheckAttempts?: number;
  accessBoundaryMode?: RegistryAccessBoundaryMode;
  ownerIdentityDigest?: string;
  managedBy?: string;
  product?: string;
}

export interface RootSigningKeyState {
  exists: boolean;
  keyId?: string;
  keyArn?: string;
  aliasName: string;
  enabled: boolean;
  publicKeyPem?: string;
  keySpec?: 'RSA_2048' | 'RSA_3072';
  keyUsage?: 'SIGN_VERIFY' | 'ENCRYPT_DECRYPT';
  keyOrigin?: 'AWS_KMS' | 'EXTERNAL' | 'EXTERNAL_KEY_STORE';
  multiRegion?: boolean;
  keyPolicyVerified?: boolean;
  keyPolicySha256?: string;
  ownerIdentityDigest?: string;
  managedBy?: string;
  product?: string;
}

export interface RootEncryptionKeyState {
  exists: boolean;
  keyId?: string;
  keyArn?: string;
  aliasName: string;
  enabled: boolean;
  keySpec?: 'SYMMETRIC_DEFAULT';
  keyUsage?: 'ENCRYPT_DECRYPT';
  keyOrigin?: 'AWS_KMS';
  multiRegion?: boolean;
  keyPolicyVerified?: boolean;
  keyPolicySha256?: string;
  ownerIdentityDigest?: string;
  managedBy?: string;
  product?: string;
}

export interface RootBootstrapTransport {
  verifyRootAuthority(input: {
    callerPrincipalArn: string;
    bootstrapAuthorityRoleArn: string;
    bootstrapAuthorityPolicyArn: string;
    bootstrapAuthorityPolicySha256: string;
    callerActivationPolicySha256: string;
    callerProvisionerPolicySha256: string;
    bootstrapAuthorityTrustPolicySha256: string;
    expectedIdentityDigest?: string;
    expectedTableName?: string;
    expectedSigningAliasName?: string;
    expectedEncryptionAliasName?: string;
    requiredCallerActions: string[];
    requiredRoleActions: string[];
  }): Promise<{
    authorized: boolean;
    missingActions: string[];
    roleOwnershipVerified: boolean;
    trustPolicyVerified: boolean;
    policyDigestVerified: boolean;
    policyAlreadyAttached: boolean;
    noInlinePoliciesVerified: boolean;
    noUnexpectedAttachedPoliciesVerified: boolean;
    detail?: string;
  }>;

  describeSigningKey(aliasName: string): Promise<RootSigningKeyState>;
  describeEncryptionKey(aliasName: string): Promise<RootEncryptionKeyState>;
  provisionEncryptionKey(aliasName: string, ownership: {
    ownerIdentityDigest: string;
    managedBy: string;
    keySpec: 'SYMMETRIC_DEFAULT';
    keyUsage: 'ENCRYPT_DECRYPT';
    keyOrigin: 'AWS_KMS';
    multiRegion: false;
    keyPolicySha256: string;
    keyPolicyDocument: string;
    product: 'ugondu';
  }): Promise<RootEncryptionKeyState>;
  provisionSigningKey(aliasName: string, ownership: {
    ownerIdentityDigest: string;
    managedBy: string;
    keySpec: 'RSA_2048';
    keyUsage: 'SIGN_VERIFY';
    keyOrigin: 'AWS_KMS';
    multiRegion: false;
    keyPolicySha256: string;
    keyPolicyDocument: string;
    product: 'ugondu';
  }): Promise<RootSigningKeyState>;
  signDigest(keyId: string, digestHex: string, sessionKey?: string): Promise<{ signatureBase64: string; algorithm: 'RSASSA_PSS_SHA_256' }>;

  describeRegistryTable(tableName: string): Promise<RootRegistryTableState>;
  createRegistryTable(input: {
    tableName: string;
    kmsKeyArn?: string;
    ownerIdentityDigest: string;
    managedBy: string;
    deletionProtectionEnabled: true;
    product: 'ugondu';
  }): Promise<RootRegistryTableState>;
  enableRegistryEncryptionAndPitr(input: { tableName: string; kmsKeyArn?: string; deletionProtectionEnabled: true }): Promise<RootRegistryTableState>;

  /**
   * Activates only the administrator-preprovisioned role and exact hash-pinned
   * customer-managed policy. MUST NOT create/modify IAM roles, trust policies,
   * managed policy documents, or inline policies. The role must already exist,
   * be tagged for this target identity, and trust only callerPrincipalArn.
   * If the exact policy is already attached before this transaction, fail closed.
   * After attachment/readback it must assume this role with a 900-second tagged
   * STS session and route the evidence-signing call through that session. It must
   * discard session credentials after detaching the exact policy.
   */
  ensureMinimumBootstrapAuthority(input: {
    roleArn: string;
    policyArn: string;
    policySha256: string;
    callerPrincipalArn: string;
    tableArn: string;
    kmsKeyArn: string;
    temporaryGrantName: string;
    ownerIdentityDigest: string;
    managedBy: string;
  }): Promise<{
    roleArn: string;
    temporaryGrantAttached: boolean;
    ownerIdentityDigest: string;
    trustPolicyVerified: boolean;
    policyDigestVerified: boolean;
    noInlinePoliciesVerified: boolean;
    noUnexpectedAttachedPoliciesVerified: boolean;
  }>;

  /**
   * Must be idempotent and safe when the preceding grant operation failed after
   * AWS accepted the mutation but before the client received its response.
   * It must inspect, remove if present, and read back absence.
   */
  revokeTemporaryBootstrapGrant(input: {
    roleArn: string;
    policyArn: string;
    temporaryGrantName: string;
  }): Promise<{ revoked: boolean; readBackStillAttached: boolean; detail?: string }>;

  /**
   * Serialize first-use policy activation using the already-created encrypted,
   * PITR-enabled registry table. Acquisition must be conditional and strongly
   * read back; release must match both transactionId and opaque leaseToken.
   */
  acquireRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseTtlSeconds: number;
  }): Promise<{ acquired: boolean; leaseToken?: string; fencingGeneration?: number; expiresAt?: string; detail?: string }>;
  renewAndVerifyRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration: number;
    leaseTtlSeconds: number;
  }): Promise<{ held: boolean; fencingGeneration?: number; expiresAt?: string; detail?: string }>;
  releaseRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration?: number;
  }): Promise<{ released: boolean; readBackStillOwned: boolean; detail?: string }>;
  recoverExpiredRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    expectedStaleOwnerToken: string;
    expectedFencingGeneration: number;
    operatorAttestation: string;
    recoveryReason: string;
    nowEpochSeconds?: number;
  }): Promise<{
    recovered: boolean;
    previousFencingGeneration?: number;
    newFencingGeneration?: number;
    recoveredAt?: string;
    detail?: string;
  }>;
}

export interface RootBootstrapInput {
  accountId: string;
  region: string;
  environment: string;
  organizationNamespace: string;
  callerPrincipalArn: string;
  bootstrapAuthorityPolicyArn: string;
  /** Canonical SHA-256 from the target-rendered execution-role template; never free-form operator input. */
  bootstrapAuthorityPolicySha256: string;
  callerActivationPolicySha256: string;
  callerProvisionerPolicySha256: string;
  bootstrapAuthorityTrustPolicySha256: string;
  /** Canonical SHA-256 of the target-rendered KMS key-policy template. */
  rootKmsKeyPolicySha256: string;
  rootDynamoDbEncryptionKeyPolicySha256: string;
  transactionId: string;
  customRootDir?: string;
}

export interface RootBootstrapStepRecord {
  stage: RootBootstrapLifecycleStage | 'ROOT_BOOTSTRAP_SUBSTEP';
  step: string;
  status: 'PASS' | 'FAIL';
  detail: string;
}

export interface RootBootstrapResult {
  status: 'READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION' | 'AUTHORITY_GAP' | 'ROOT_BOOTSTRAP_FAILED';
  exitCode: 0 | 1;
  errorCode?:
    | 'ROOT_AUTHORITY_INSUFFICIENT'
    | 'ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE'
    | 'ROOT_BOOTSTRAP_CORRUPT_REGISTRY'
    | 'ROOT_BOOTSTRAP_ENCRYPTION_OR_PITR_FAILED'
    | 'ROOT_BOOTSTRAP_REVOCATION_FAILED'
    | 'ROOT_BOOTSTRAP_AUTHORITY_SETUP_FAILED'
    | 'ROOT_BOOTSTRAP_EVIDENCE_SIGNING_FAILED'
    | 'ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT'
    | 'ROOT_BOOTSTRAP_CONCURRENT_EXECUTION'
    | 'ROOT_BOOTSTRAP_LEASE_FENCING_LOST'
    | 'ROOT_BOOTSTRAP_LEASE_RELEASE_FAILED'
    | 'ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS'
    | 'ROOT_BOOTSTRAP_RESOURCE_POLICY_UNVERIFIED'
    | 'ROOT_BOOTSTRAP_PREFLIGHT_FAILED';
  rootResourceNames: RootResourceNames;
  registryTable?: RootRegistryTableState;
  signingKey?: RootSigningKeyState;
  encryptionKey?: RootEncryptionKeyState;
  bootstrapAuthorityRoleArn?: string;
  temporaryPrivilegesRevoked: boolean;
  signedEvidence?: {
    receiptDigest: string;
    signatureBase64: string;
    algorithm: 'RSASSA_PSS_SHA_256';
    signingKeyId: string;
    timestamp: string;
  };
  steps: RootBootstrapStepRecord[];
  recoveryGuidance?: string;
}


export const REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS: readonly string[] = Object.freeze([
  'sts:GetCallerIdentity',
  'sts:AssumeRole',
  'sts:TagSession',
  'iam:GetUser',
  'iam:ListAttachedUserPolicies',
  'iam:GetRole',
  'iam:ListRoleTags',
  'iam:ListAttachedRolePolicies',
  'iam:ListRolePolicies',
  'iam:GetRolePolicy',
  'iam:GetPolicy',
  'iam:GetPolicyVersion',
  'iam:ListPolicyVersions',
  'iam:SimulatePrincipalPolicy',
  'iam:AttachRolePolicy',
  'iam:DetachRolePolicy',
  'dynamodb:DescribeTable',
  'dynamodb:CreateTable',
  'dynamodb:TagResource',
  'dynamodb:ListTagsOfResource',
  'dynamodb:GetResourcePolicy',
  'dynamodb:DescribeContinuousBackups',
  'dynamodb:UpdateContinuousBackups',
  'dynamodb:UpdateTable',
  'dynamodb:GetItem',
  'dynamodb:PutItem',
  'dynamodb:UpdateItem',
  'kms:CreateKey',
  'kms:TagResource',
  'kms:CreateAlias',
  'kms:DescribeKey',
  'kms:GetKeyPolicy',
  'kms:ListResourceTags',
  'kms:GetPublicKey',
  'kms:ListKeys',
  'kms:ListAliases',
]);

/** The assumed role is only a target-bound KMS evidence signer; the caller owns table and lease operations. */
export const REQUIRED_ROOT_BOOTSTRAP_ROLE_ACTIONS: readonly string[] = Object.freeze([
  'kms:DescribeKey',
  'kms:GetKeyPolicy',
  'kms:ListResourceTags',
  'kms:GetPublicKey',
  'kms:Sign',
]);

export const REQUIRED_ROOT_BOOTSTRAP_ACTIONS: readonly string[] = Object.freeze([
  ...REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS,
  ...REQUIRED_ROOT_BOOTSTRAP_ROLE_ACTIONS,
]);

export class RootBootstrapEngine {
  /**
   * Render all six target-specific policy documents (caller activation, caller
   * provisioner, role trust, role execution, asymmetric signing key and symmetric
   * DynamoDB encryption key), canonicalize their JSON and derive SHA-256 pins.
   * This prevents a caller from supplying arbitrary digest strings.
   */
  public static deriveRootBootstrapPolicyDigests(input: {
    accountId: string;
    region: string;
    environment: string;
    organizationNamespace: string;
    callerPrincipalArn: string;
    transactionId: string;
    customRootDir?: string;
  }): {
    bootstrapAuthorityPolicySha256: string;
    callerActivationPolicySha256: string;
    callerProvisionerPolicySha256: string;
    bootstrapAuthorityTrustPolicySha256: string;
    rootKmsKeyPolicySha256: string;
    rootDynamoDbEncryptionKeyPolicySha256: string;
  } {
    const loaded = UniversalBootstrapRuntime.loadUniversalBootstrapBundle(input.customRootDir);
    const bundlePath = path.join(loaded.rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.json');
    const manifest = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as {
      entrypoints: Record<string, string>;
    };
    const names = this.deriveRootResourceNames(input);
    const variables: Record<string, string> = {
      ACCOUNT_ID: input.accountId,
      AWS_REGION: input.region,
      ROOT_IDENTITY_DIGEST: names.identityDigest,
      ROOT_BOOTSTRAP_ROLE_NAME: names.bootstrapAuthorityRoleName,
      ROOT_BOOTSTRAP_POLICY_NAME: names.bootstrapAuthorityPolicyName,
      ROOT_REGISTRY_TABLE_NAME: names.registryTableName,
      ROOT_KMS_ALIAS_NAME: names.kmsAliasName.replace(/^alias\//, ''),
      ROOT_DYNAMODB_ENCRYPTION_KMS_ALIAS_NAME: names.registryEncryptionKmsAliasName.replace(/^alias\//, ''),
      CALLER_PRINCIPAL_ARN: input.callerPrincipalArn,
    };
    const canonicalize = (value: unknown): unknown => {
      if (Array.isArray(value)) return value.map(canonicalize);
      if (value && typeof value === 'object') {
        return Object.fromEntries(Object.keys(value as Record<string, unknown>).sort()
          .map(key => [key, canonicalize((value as Record<string, unknown>)[key])]));
      }
      return value;
    };
    const digestEntrypoint = (entrypoint: string): string => {
      const relativePath = manifest.entrypoints[entrypoint];
      if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) {
        throw new Error(`ROOT_BOOTSTRAP_POLICY_ENTRYPOINT_INVALID:${entrypoint}`);
      }
      const template = fs.readFileSync(path.join(loaded.rootDir, relativePath), 'utf8');
      const rendered = template.replace(/\$\{([A-Z0-9_]+)\}/g, (_match, name: string) => {
        if (!(name in variables)) throw new Error(`ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNSUPPORTED:${name}`);
        return variables[name];
      });
      if (/\$\{[A-Z0-9_]+\}/.test(rendered)) throw new Error(`ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNRESOLVED:${entrypoint}`);
      const canonical = JSON.stringify(canonicalize(JSON.parse(rendered)));
      return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
    };
    return {
      bootstrapAuthorityPolicySha256: digestEntrypoint('root_bootstrap_execution_role_policy'),
      callerActivationPolicySha256: digestEntrypoint('root_bootstrap_caller_activation_policy'),
      callerProvisionerPolicySha256: digestEntrypoint('root_bootstrap_caller_provisioner_policy'),
      bootstrapAuthorityTrustPolicySha256: digestEntrypoint('root_bootstrap_role_trust_policy'),
      rootKmsKeyPolicySha256: digestEntrypoint('root_bootstrap_kms_key_policy'),
      rootDynamoDbEncryptionKeyPolicySha256: digestEntrypoint('root_bootstrap_dynamodb_encryption_key_policy'),
    };
  }

  public static renderRootBootstrapOperatorHandoff(input: {
    accountId: string;
    region: string;
    environment: string;
    organizationNamespace: string;
    callerPrincipalArn: string;
    transactionId: string;
    customRootDir?: string;
  }): {
    rootResourceNames: RootResourceNames;
    policyDigests: ReturnType<typeof RootBootstrapEngine.deriveRootBootstrapPolicyDigests>;
    renderedPolicies: {
      bootstrapAuthorityExecutionRolePolicy: Record<string, unknown>;
      callerActivationPolicy: Record<string, unknown>;
      callerProvisionerPolicy: Record<string, unknown>;
      bootstrapAuthorityTrustPolicy: Record<string, unknown>;
      rootKmsSigningKeyPolicy: Record<string, unknown>;
      rootDynamoDbEncryptionKeyPolicy: Record<string, unknown>;
    };
  } {
    const loaded = UniversalBootstrapRuntime.loadUniversalBootstrapBundle(input.customRootDir);
    const bundlePath = path.join(loaded.rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.json');
    const manifest = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as { entrypoints: Record<string, string> };
    const rootResourceNames = this.deriveRootResourceNames(input);
    const policyDigests = this.deriveRootBootstrapPolicyDigests(input);
    const variables: Record<string, string> = {
      ACCOUNT_ID: input.accountId,
      AWS_REGION: input.region,
      ROOT_IDENTITY_DIGEST: rootResourceNames.identityDigest,
      ROOT_BOOTSTRAP_ROLE_NAME: rootResourceNames.bootstrapAuthorityRoleName,
      ROOT_BOOTSTRAP_POLICY_NAME: rootResourceNames.bootstrapAuthorityPolicyName,
      ROOT_REGISTRY_TABLE_NAME: rootResourceNames.registryTableName,
      ROOT_KMS_ALIAS_NAME: rootResourceNames.kmsAliasName.replace(/^alias\//, ''),
      ROOT_DYNAMODB_ENCRYPTION_KMS_ALIAS_NAME: rootResourceNames.registryEncryptionKmsAliasName.replace(/^alias\//, ''),
      CALLER_PRINCIPAL_ARN: input.callerPrincipalArn,
    };
    const renderEntrypoint = (entrypoint: string): Record<string, unknown> => {
      const relativePath = manifest.entrypoints[entrypoint];
      if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) {
        throw new Error(`ROOT_BOOTSTRAP_POLICY_ENTRYPOINT_INVALID:${entrypoint}`);
      }
      const template = fs.readFileSync(path.join(loaded.rootDir, relativePath), 'utf8');
      const rendered = template.replace(/\$\{([A-Z0-9_]+)\}/g, (_match, name: string) => {
        if (!(name in variables)) throw new Error(`ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNSUPPORTED:${name}`);
        return variables[name];
      });
      if (/\$\{[A-Z0-9_]+\}/.test(rendered)) {
        throw new Error(`ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNRESOLVED:${entrypoint}`);
      }
      return JSON.parse(rendered) as Record<string, unknown>;
    };
    return {
      rootResourceNames,
      policyDigests,
      renderedPolicies: {
        bootstrapAuthorityExecutionRolePolicy: renderEntrypoint('root_bootstrap_execution_role_policy'),
        callerActivationPolicy: renderEntrypoint('root_bootstrap_caller_activation_policy'),
        callerProvisionerPolicy: renderEntrypoint('root_bootstrap_caller_provisioner_policy'),
        bootstrapAuthorityTrustPolicy: renderEntrypoint('root_bootstrap_role_trust_policy'),
        rootKmsSigningKeyPolicy: renderEntrypoint('root_bootstrap_kms_key_policy'),
        rootDynamoDbEncryptionKeyPolicy: renderEntrypoint('root_bootstrap_dynamodb_encryption_key_policy'),
      },
    };
  }

  public static renderRootKmsKeyPolicyDocument(input: {
    accountId: string;
    region: string;
    environment: string;
    organizationNamespace: string;
    callerPrincipalArn: string;
    transactionId: string;
    customRootDir?: string;
  }): string {
    const loaded = UniversalBootstrapRuntime.loadUniversalBootstrapBundle(input.customRootDir);
    const bundlePath = path.join(loaded.rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.json');
    const manifest = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as { entrypoints: Record<string, string> };
    const relativePath = manifest.entrypoints.root_bootstrap_kms_key_policy;
    if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) {
      throw new Error('ROOT_BOOTSTRAP_POLICY_ENTRYPOINT_INVALID:root_bootstrap_kms_key_policy');
    }
    const names = this.deriveRootResourceNames(input);
    const variables: Record<string, string> = {
      ACCOUNT_ID: input.accountId,
      AWS_REGION: input.region,
      ROOT_IDENTITY_DIGEST: names.identityDigest,
      ROOT_BOOTSTRAP_ROLE_NAME: names.bootstrapAuthorityRoleName,
      ROOT_BOOTSTRAP_POLICY_NAME: names.bootstrapAuthorityPolicyName,
      ROOT_REGISTRY_TABLE_NAME: names.registryTableName,
      ROOT_KMS_ALIAS_NAME: names.kmsAliasName.replace(/^alias\//, ''),
      CALLER_PRINCIPAL_ARN: input.callerPrincipalArn,
    };
    const template = fs.readFileSync(path.join(loaded.rootDir, relativePath), 'utf8');
    const rendered = template.replace(/\$\{([A-Z0-9_]+)\}/g, (_match, name: string) => {
      if (!(name in variables)) throw new Error(`ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNSUPPORTED:${name}`);
      return variables[name];
    });
    if (/\$\{[A-Z0-9_]+\}/.test(rendered)) throw new Error('ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNRESOLVED:root_bootstrap_kms_key_policy');
    return JSON.stringify(JSON.parse(rendered));
  }

  public static renderRootDynamoDbEncryptionKeyPolicyDocument(input: {
    accountId: string;
    region: string;
    environment: string;
    organizationNamespace: string;
    callerPrincipalArn: string;
    transactionId: string;
    customRootDir?: string;
  }): string {
    const loaded = UniversalBootstrapRuntime.loadUniversalBootstrapBundle(input.customRootDir);
    const bundlePath = path.join(loaded.rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.json');
    const manifest = JSON.parse(fs.readFileSync(bundlePath, 'utf8')) as { entrypoints: Record<string, string> };
    const relativePath = manifest.entrypoints.root_bootstrap_dynamodb_encryption_key_policy;
    if (!relativePath || path.isAbsolute(relativePath) || relativePath.split(/[\\/]/).includes('..')) {
      throw new Error('ROOT_BOOTSTRAP_POLICY_ENTRYPOINT_INVALID:root_bootstrap_dynamodb_encryption_key_policy');
    }
    const names = this.deriveRootResourceNames(input);
    const variables: Record<string, string> = {
      ACCOUNT_ID: input.accountId,
      AWS_REGION: input.region,
      ROOT_IDENTITY_DIGEST: names.identityDigest,
      ROOT_BOOTSTRAP_ROLE_NAME: names.bootstrapAuthorityRoleName,
      ROOT_BOOTSTRAP_POLICY_NAME: names.bootstrapAuthorityPolicyName,
      ROOT_REGISTRY_TABLE_NAME: names.registryTableName,
      ROOT_KMS_ALIAS_NAME: names.kmsAliasName.replace(/^alias\//, ''),
      ROOT_DYNAMODB_ENCRYPTION_KMS_ALIAS_NAME: names.registryEncryptionKmsAliasName.replace(/^alias\//, ''),
      CALLER_PRINCIPAL_ARN: input.callerPrincipalArn,
    };
    const template = fs.readFileSync(path.join(loaded.rootDir, relativePath), 'utf8');
    const rendered = template.replace(/\$\{([A-Z0-9_]+)\}/g, (_match, name: string) => {
      if (!(name in variables)) throw new Error(`ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNSUPPORTED:${name}`);
      return variables[name];
    });
    if (/\$\{[A-Z0-9_]+\}/.test(rendered)) throw new Error('ROOT_BOOTSTRAP_POLICY_PLACEHOLDER_UNRESOLVED:root_bootstrap_dynamodb_encryption_key_policy');
    return JSON.stringify(JSON.parse(rendered));
  }

  public static deriveRootResourceNames(input: {
    accountId: string;
    region: string;
    environment: string;
    organizationNamespace: string;
    transactionId: string;
    customRootDir?: string;
  }): RootResourceNames {
    if (!/^\d{12}$/.test(input.accountId) || !input.region?.trim() || !input.environment?.trim() ||
        !input.organizationNamespace?.trim() || !input.transactionId?.trim()) {
      throw new Error('ROOT_BOOTSTRAP_TARGET_IDENTITY_INVALID');
    }

    // ROOT_BOOTSTRAP is the one intentional exception to reserving a name in
    // the durable registry it is creating. Names still come from the canonical
    // deployer-owned catalogue; ownership read-back and the bootstrap lease
    // protect the first-use resources before normal reservations become usable.
    const loaded = UniversalBootstrapRuntime.loadUniversalBootstrapBundle(input.customRootDir);
    const catalogPath = path.join(loaded.rootDir, '.governance/platform/bootstrap/resource-naming-profile-catalog.json');
    if (!fs.existsSync(catalogPath)) throw new Error('ROOT_BOOTSTRAP_NAMING_CATALOG_MISSING');
    const catalog = JSON.parse(fs.readFileSync(catalogPath, 'utf8')) as {
      authority?: string;
      profiles?: Array<ResourceNameProfile & { nameAuthority?: string; immutableAfterCreate?: boolean }>;
      resourceNameExemptions?: Array<{ provider: string; resourceType: string }>;
    };
    if (catalog.authority !== 'ugondu-deployer' || !Array.isArray(catalog.profiles) ||
        !Array.isArray(catalog.resourceNameExemptions)) {
      throw new Error('ROOT_BOOTSTRAP_NAMING_CATALOG_INVALID');
    }
    const profileFor = (profileId: string, resourceType: string): ResourceNameProfile => {
      const matches = catalog.profiles!.filter((profile) =>
        profile.profileId === profileId && profile.provider === 'aws' && profile.resourceType === resourceType);
      const resourceClassMatches = catalog.profiles!.filter((profile) =>
        profile.provider === 'aws' && profile.resourceType === resourceType);
      const exemptionMatches = catalog.resourceNameExemptions!.filter((item) =>
        item.provider === 'aws' && item.resourceType === resourceType);
      if (matches.length !== 1 || resourceClassMatches.length !== 1 || exemptionMatches.length !== 0 ||
          matches[0].nameAuthority !== 'DEPLOYER_ASSIGNED' || matches[0].immutableAfterCreate !== true) {
        throw new Error(`ROOT_BOOTSTRAP_NAMING_PROFILE_MISSING_AMBIGUOUS_OR_UNAUTHORIZED:${profileId}`);
      }
      return matches[0];
    };
    const common = {
      organizationNamespace: input.organizationNamespace,
      productSlug: 'ugondu',
      environment: input.environment,
      provider: 'aws',
      accountOrTenantId: input.accountId,
      partitionOrCloud: 'aws',
      regionOrLocation: input.region,
      parentScope: `root:${input.accountId}:${input.region}`,
    };
    const derive = (profileId: string, resourceType: string, logicalResourceId: string, deploymentKey: string) =>
      ResourceNamingStrategy.createCandidate({
        ...common,
        resourceType,
        logicalResourceId,
        deploymentKey,
        profile: profileFor(profileId, resourceType),
      }).candidate;

    const identity = JSON.stringify([
      input.accountId,
      input.region,
      input.environment.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x',
      input.organizationNamespace.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x',
    ]);
    const identityDigest = crypto.createHash('sha256').update(identity, 'utf8').digest('hex');
    const rootDeploymentKey = 'ugondu-root-bootstrap-v1';

    return {
      identityDigest,
      registryTableName: derive('aws-dynamodb-table-root', 'AWS::DynamoDB::Table', 'root-name-registry', rootDeploymentKey),
      kmsAliasName: `alias/${derive('aws-kms-alias-root', 'AWS::KMS::Alias', 'root-signing-key-alias', rootDeploymentKey)}`,
      registryEncryptionKmsAliasName: `alias/${derive('aws-kms-alias-root', 'AWS::KMS::Alias', 'root-registry-encryption-key-alias', rootDeploymentKey)}`,
      bootstrapAuthorityRoleName: derive('aws-iam-role', 'AWS::IAM::Role', 'bootstrap-authority-role', rootDeploymentKey),
      bootstrapAuthorityPolicyName: derive('aws-iam-managed-policy-root', 'AWS::IAM::ManagedPolicy', 'bootstrap-authority-policy', rootDeploymentKey),
      temporaryGrantName: derive(
        'aws-iam-role',
        'AWS::IAM::Role',
        'temporary-bootstrap-grant',
        `${rootDeploymentKey}:${input.transactionId}`,
      ),
    };
  }

  public static async execute(
    input: RootBootstrapInput,
    transport: RootBootstrapTransport,
  ): Promise<RootBootstrapResult> {
    const steps: RootBootstrapStepRecord[] = [];
    const rootResourceNames = RootBootstrapEngine.deriveRootResourceNames(input);

    // 1. BUNDLE_AND_TARGET_PREFLIGHT
    let renderedPolicyDigests: ReturnType<typeof RootBootstrapEngine.deriveRootBootstrapPolicyDigests>;
    try {
      UniversalBootstrapRuntime.loadUniversalBootstrapBundle(input.customRootDir);
      renderedPolicyDigests = RootBootstrapEngine.deriveRootBootstrapPolicyDigests(input);
      steps.push({
        stage: 'BUNDLE_AND_TARGET_PREFLIGHT',
        step: 'verify-bundle-and-target',
        status: 'PASS',
        detail: `Loaded canonical bootstrap bundle for ${input.accountId}/${input.region}`,
      });
    } catch (err: unknown) {
      const detail = err instanceof Error ? err.message : String(err);
      steps.push({ stage: 'BUNDLE_AND_TARGET_PREFLIGHT', step: 'verify-bundle-and-target', status: 'FAIL', detail });
      return {
        status: 'ROOT_BOOTSTRAP_FAILED',
        exitCode: 1,
        errorCode: 'ROOT_BOOTSTRAP_PREFLIGHT_FAILED',
        rootResourceNames,
        temporaryPrivilegesRevoked: true,
        steps,
      };
    }

    // 2. ROOT_AUTHORITY_VERIFICATION. IAM role/policy mutation is limited to
    // attaching one pre-approved, hash-pinned managed policy to an admin-created role.
    const expectedRoleArn = `arn:aws:iam::${input.accountId}:role/${rootResourceNames.bootstrapAuthorityRoleName}`;
    const expectedPolicyArn = `arn:aws:iam::${input.accountId}:policy/${rootResourceNames.bootstrapAuthorityPolicyName}`;
    const policyArnValid = input.bootstrapAuthorityPolicyArn === expectedPolicyArn;
    const policyDigestValid = /^[a-f0-9]{64}$/.test(input.bootstrapAuthorityPolicySha256) &&
      input.bootstrapAuthorityPolicySha256 === renderedPolicyDigests.bootstrapAuthorityPolicySha256;
    const callerPolicyDigestsValid =
      /^[a-f0-9]{64}$/.test(input.callerActivationPolicySha256) &&
      input.callerActivationPolicySha256 === renderedPolicyDigests.callerActivationPolicySha256 &&
      /^[a-f0-9]{64}$/.test(input.callerProvisionerPolicySha256) &&
      input.callerProvisionerPolicySha256 === renderedPolicyDigests.callerProvisionerPolicySha256 &&
      /^[a-f0-9]{64}$/.test(input.bootstrapAuthorityTrustPolicySha256) &&
      input.bootstrapAuthorityTrustPolicySha256 === renderedPolicyDigests.bootstrapAuthorityTrustPolicySha256;
    const kmsKeyPolicyDigestValid = /^[a-f0-9]{64}$/.test(input.rootKmsKeyPolicySha256) &&
      input.rootKmsKeyPolicySha256 === renderedPolicyDigests.rootKmsKeyPolicySha256;
    const dynamoEncryptionKeyPolicyDigestValid = /^[a-f0-9]{64}$/.test(input.rootDynamoDbEncryptionKeyPolicySha256) &&
      input.rootDynamoDbEncryptionKeyPolicySha256 === renderedPolicyDigests.rootDynamoDbEncryptionKeyPolicySha256;
    if (!policyArnValid || !policyDigestValid || !callerPolicyDigestsValid || !kmsKeyPolicyDigestValid ||
        !dynamoEncryptionKeyPolicyDigestValid) {
      return {
        status: 'AUTHORITY_GAP', exitCode: 1, errorCode: 'ROOT_AUTHORITY_INSUFFICIENT',
        rootResourceNames, temporaryPrivilegesRevoked: true, steps,
        recoveryGuidance: 'Use the canonical SHA-256 digests derived from all six validated bootstrap policy templates rendered for this exact account, region, caller and root identity. Do not supply free-form hashes.',
      };
    }
    const authCheck = await transport.verifyRootAuthority({
      callerPrincipalArn: input.callerPrincipalArn,
      bootstrapAuthorityRoleArn: expectedRoleArn,
      bootstrapAuthorityPolicyArn: input.bootstrapAuthorityPolicyArn,
      bootstrapAuthorityPolicySha256: input.bootstrapAuthorityPolicySha256,
      callerActivationPolicySha256: input.callerActivationPolicySha256,
      callerProvisionerPolicySha256: input.callerProvisionerPolicySha256,
      bootstrapAuthorityTrustPolicySha256: input.bootstrapAuthorityTrustPolicySha256,
      expectedIdentityDigest: rootResourceNames.identityDigest,
      expectedTableName: rootResourceNames.registryTableName,
      expectedSigningAliasName: rootResourceNames.kmsAliasName,
      expectedEncryptionAliasName: rootResourceNames.registryEncryptionKmsAliasName,
      requiredCallerActions: [...REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS],
      requiredRoleActions: [...REQUIRED_ROOT_BOOTSTRAP_ROLE_ACTIONS],
    });
    if (!authCheck.authorized || !authCheck.roleOwnershipVerified || !authCheck.trustPolicyVerified ||
        !authCheck.policyDigestVerified || authCheck.policyAlreadyAttached ||
        !authCheck.noInlinePoliciesVerified || !authCheck.noUnexpectedAttachedPoliciesVerified) {
      steps.push({
        stage: 'ROOT_AUTHORITY_VERIFICATION',
        step: 'verify-root-authority',
        status: 'FAIL',
        detail: `Root authority preflight failed. Missing actions: ${authCheck.missingActions.join(', ')}; owner=${authCheck.roleOwnershipVerified}; trust=${authCheck.trustPolicyVerified}; policyDigest=${authCheck.policyDigestVerified}; policyAlreadyAttached=${authCheck.policyAlreadyAttached}; noInlinePolicies=${authCheck.noInlinePoliciesVerified}; noUnexpectedAttachedPolicies=${authCheck.noUnexpectedAttachedPoliciesVerified}. ${authCheck.detail ?? ''}`,
      });
      return {
        status: 'AUTHORITY_GAP',
        exitCode: 1,
        errorCode: 'ROOT_AUTHORITY_INSUFFICIENT',
        rootResourceNames,
        temporaryPrivilegesRevoked: true,
        steps,
        recoveryGuidance: `Pre-provision the target-bound role ${expectedRoleArn}, trust only ${input.callerPrincipalArn}, tag it with the expected owner digest, and ensure the exact managed policy ${input.bootstrapAuthorityPolicyArn} has SHA-256 ${input.bootstrapAuthorityPolicySha256}. Do not grant iam:CreateRole, iam:PutRolePolicy or inline-policy mutation.`,
      };
    }
    steps.push({
      stage: 'ROOT_AUTHORITY_VERIFICATION',
      step: 'verify-root-authority',
      status: 'PASS',
      detail: `Verified pre-provisioned root role ${expectedRoleArn}, pinned managed policy and activation authority for ${input.callerPrincipalArn}`,
    });

    // 3. Establish an encrypted-by-default coordination registry before creating
    // either KMS key. DynamoDB encrypts all table data at rest with an AWS-owned
    // key when no customer-managed key is specified.
    let registryTable = await transport.describeRegistryTable(rootResourceNames.registryTableName);
    if (!registryTable.exists) {
      registryTable = await transport.createRegistryTable({
        tableName: rootResourceNames.registryTableName,
        ownerIdentityDigest: rootResourceNames.identityDigest,
        managedBy: 'UgonduRootBootstrapEngine',
        deletionProtectionEnabled: true,
        product: 'ugondu',
      });
    }
    if (registryTable.exists && (registryTable.ownerIdentityDigest !== rootResourceNames.identityDigest ||
        registryTable.managedBy !== 'UgonduRootBootstrapEngine' || registryTable.product !== 'ugondu')) {
      return {
        status: 'ROOT_BOOTSTRAP_FAILED', exitCode: 1, errorCode: 'ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT',
        rootResourceNames, registryTable, temporaryPrivilegesRevoked: true, steps,
        recoveryGuidance: `DynamoDB table ${rootResourceNames.registryTableName} lacks the expected Ugondu ownership digest; do not adopt, modify or delete it.`,
      };
    }
    if (!registryTable.exists || registryTable.status !== 'ACTIVE' || !registryTable.keySchemaValid ||
        registryTable.atRestEncryptionVerified !== true) {
      steps.push({
        stage: 'ROOT_BOOTSTRAP_SUBSTEP',
        step: 'create-or-verify-naming-registry',
        status: 'FAIL',
        detail: `Naming registry ${rootResourceNames.registryTableName} is not ACTIVE, encrypted at rest or schema-valid (status=${registryTable.status}, keySchemaValid=${registryTable.keySchemaValid}, atRestEncryptionVerified=${registryTable.atRestEncryptionVerified})`,
      });
      return {
        status: 'ROOT_BOOTSTRAP_FAILED', exitCode: 1, errorCode: 'ROOT_BOOTSTRAP_CORRUPT_REGISTRY',
        rootResourceNames, registryTable, temporaryPrivilegesRevoked: true, steps,
        recoveryGuidance: `Inspect or restore DynamoDB table ${rootResourceNames.registryTableName}; required keys are scopeKey HASH and candidate RANGE. Verify at-rest encryption, PITR, deletion protection, owner tags and resource-policy absence. Never silently delete it.`,
      };
    }

    if (!registryTable.pitrEnabled || !registryTable.deletionProtectionEnabled) {
      registryTable = await transport.enableRegistryEncryptionAndPitr({
        tableName: rootResourceNames.registryTableName,
        deletionProtectionEnabled: true,
      });
    }
    if (!registryTable.resourcePolicyVerified) {
      return {
        status: 'ROOT_BOOTSTRAP_FAILED', exitCode: 1, errorCode: 'ROOT_BOOTSTRAP_RESOURCE_POLICY_UNVERIFIED',
        rootResourceNames, registryTable, temporaryPrivilegesRevoked: true, steps,
        recoveryGuidance: 'The root registry must have no resource policy until a separately reviewed allowlist verifier exists.',
      };
    }
    if (registryTable.status !== 'ACTIVE' || registryTable.atRestEncryptionVerified !== true ||
        !registryTable.pitrEnabled || !registryTable.deletionProtectionEnabled || !registryTable.tableArn) {
      return {
        status: 'ROOT_BOOTSTRAP_FAILED', exitCode: 1, errorCode: 'ROOT_BOOTSTRAP_ENCRYPTION_OR_PITR_FAILED',
        rootResourceNames, registryTable, temporaryPrivilegesRevoked: true, steps,
        recoveryGuidance: 'Verify DynamoDB default at-rest encryption, ACTIVE status, PITR and deletion protection before acquiring the first-use lease.',
      };
    }

    // Serialize all KMS create/alias operations behind the already durable lease.
    let lease: { leaseToken: string; fencingGeneration: number; expiresAt: string };
    try {
      const acquired = await transport.acquireRootBootstrapLease({
        tableName: rootResourceNames.registryTableName,
        ownerIdentityDigest: rootResourceNames.identityDigest,
        transactionId: input.transactionId,
        leaseTtlSeconds: 1800,
      });
      if (!acquired.acquired || !acquired.leaseToken || !acquired.expiresAt) {
        return {
          status: 'ROOT_BOOTSTRAP_FAILED', exitCode: 1, errorCode: 'ROOT_BOOTSTRAP_CONCURRENT_EXECUTION',
          rootResourceNames, registryTable, temporaryPrivilegesRevoked: true, steps,
          recoveryGuidance: `Another bootstrap transaction holds the target lease or lease read-back failed. Retry only after the lease expires or an administrator verifies the owner. ${acquired.detail ?? ''}`,
        };
      }
      lease = {
        leaseToken: acquired.leaseToken,
        fencingGeneration: acquired.fencingGeneration ?? 1,
        expiresAt: acquired.expiresAt,
      };
    } catch (err: unknown) {
      return {
        status: 'ROOT_BOOTSTRAP_FAILED', exitCode: 1, errorCode: 'ROOT_BOOTSTRAP_CONCURRENT_EXECUTION',
        rootResourceNames, registryTable, temporaryPrivilegesRevoked: true, steps,
        recoveryGuidance: `Could not acquire the target-bound bootstrap lease: ${err instanceof Error ? err.message : String(err)}`,
      };
    }
    steps.push({
      stage: 'ROOT_BOOTSTRAP_SUBSTEP',
      step: 'acquire-root-bootstrap-lease',
      status: 'PASS',
      detail: `Acquired target-bound first-use lease (generation ${lease.fencingGeneration}) through ${lease.expiresAt}; all KMS key creation is serialized behind this lease`,
    });

    let signingKey: RootSigningKeyState | undefined;
    let encryptionKey: RootEncryptionKeyState | undefined;

    // 6–8. Configure temporary authority, sign evidence, and ALWAYS attempt cleanup.
    // The cleanup call is idempotent because an IAM mutation may succeed remotely
    // even when the CLI/client times out before receiving its response.
    let authoritySetup: { roleArn: string; temporaryGrantAttached: boolean; ownerIdentityDigest: string; trustPolicyVerified: boolean; policyDigestVerified: boolean; noInlinePoliciesVerified: boolean; noUnexpectedAttachedPoliciesVerified: boolean } | undefined;
    let authorityConfigured = false;
    let signedEvidence: RootBootstrapResult['signedEvidence'];
    let stageError: string | undefined;
    let stageErrorCode: 'ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE' | 'ROOT_BOOTSTRAP_ENCRYPTION_OR_PITR_FAILED' |
      'ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT' | 'ROOT_BOOTSTRAP_AUTHORITY_SETUP_FAILED' |
      'ROOT_BOOTSTRAP_EVIDENCE_SIGNING_FAILED' | 'ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS' |
      'ROOT_BOOTSTRAP_LEASE_FENCING_LOST' | undefined;
    let grantSetupAttempted = false;
    let leaseFencingLost = false;

    const assertLeaseFence = async (checkpointStep: string): Promise<void> => {
      const check = await transport.renewAndVerifyRootBootstrapLease({
        tableName: rootResourceNames.registryTableName,
        ownerIdentityDigest: rootResourceNames.identityDigest,
        transactionId: input.transactionId,
        leaseToken: lease.leaseToken,
        expectedFencingGeneration: lease.fencingGeneration,
        leaseTtlSeconds: 1800,
      });
      if (!check.held || check.fencingGeneration !== lease.fencingGeneration) {
        leaseFencingLost = true;
        stageErrorCode = 'ROOT_BOOTSTRAP_LEASE_FENCING_LOST';
        throw new Error(`ROOT_BOOTSTRAP_LEASE_FENCING_LOST:${checkpointStep}:${check.detail ?? 'lease no longer held'}`);
      }
      if (check.expiresAt) lease.expiresAt = check.expiresAt;
    };

    try {
      // 4. Use distinct KMS key types: asymmetric RSA for signatures and
      // symmetric encryption for DynamoDB. AWS DynamoDB rejects asymmetric keys.
      stageErrorCode = 'ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE';
      signingKey = await transport.describeSigningKey(rootResourceNames.kmsAliasName);
      if (signingKey.exists && (signingKey.ownerIdentityDigest !== rootResourceNames.identityDigest ||
          signingKey.managedBy !== 'UgonduRootBootstrapEngine' || signingKey.product !== 'ugondu')) {
        stageErrorCode = 'ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT';
        throw new Error('ROOT_BOOTSTRAP_SIGNING_KEY_OWNERSHIP_CONFLICT');
      }
      if (!signingKey.exists) {
        await assertLeaseFence('before-provision-signing-key');
        signingKey = await transport.provisionSigningKey(rootResourceNames.kmsAliasName, {
          ownerIdentityDigest: rootResourceNames.identityDigest,
          managedBy: 'UgonduRootBootstrapEngine',
          keySpec: 'RSA_2048',
          keyUsage: 'SIGN_VERIFY',
          keyOrigin: 'AWS_KMS',
          multiRegion: false,
          keyPolicySha256: input.rootKmsKeyPolicySha256,
          keyPolicyDocument: RootBootstrapEngine.renderRootKmsKeyPolicyDocument(input),
          product: 'ugondu',
        });
      }
      if (!signingKey.exists || !signingKey.enabled || !signingKey.keyId || !signingKey.keyArn ||
          !signingKey.publicKeyPem || signingKey.keySpec !== 'RSA_2048' ||
          signingKey.keyUsage !== 'SIGN_VERIFY' || signingKey.keyOrigin !== 'AWS_KMS' ||
          signingKey.multiRegion !== false || !signingKey.keyPolicyVerified ||
          signingKey.keyPolicySha256 !== input.rootKmsKeyPolicySha256) {
        throw new Error('ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE');
      }

      stageErrorCode = 'ROOT_BOOTSTRAP_ENCRYPTION_OR_PITR_FAILED';
      encryptionKey = await transport.describeEncryptionKey(rootResourceNames.registryEncryptionKmsAliasName);
      if (encryptionKey.exists && (encryptionKey.ownerIdentityDigest !== rootResourceNames.identityDigest ||
          encryptionKey.managedBy !== 'UgonduRootBootstrapEngine' || encryptionKey.product !== 'ugondu')) {
        stageErrorCode = 'ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT';
        throw new Error('ROOT_BOOTSTRAP_DYNAMODB_ENCRYPTION_KEY_OWNERSHIP_CONFLICT');
      }
      if (!encryptionKey.exists) {
        await assertLeaseFence('before-provision-encryption-key');
        encryptionKey = await transport.provisionEncryptionKey(rootResourceNames.registryEncryptionKmsAliasName, {
          ownerIdentityDigest: rootResourceNames.identityDigest,
          managedBy: 'UgonduRootBootstrapEngine',
          keySpec: 'SYMMETRIC_DEFAULT',
          keyUsage: 'ENCRYPT_DECRYPT',
          keyOrigin: 'AWS_KMS',
          multiRegion: false,
          keyPolicySha256: input.rootDynamoDbEncryptionKeyPolicySha256,
          keyPolicyDocument: RootBootstrapEngine.renderRootDynamoDbEncryptionKeyPolicyDocument(input),
          product: 'ugondu',
        });
      }
      if (!encryptionKey.exists || !encryptionKey.enabled || !encryptionKey.keyId || !encryptionKey.keyArn ||
          encryptionKey.keySpec !== 'SYMMETRIC_DEFAULT' || encryptionKey.keyUsage !== 'ENCRYPT_DECRYPT' ||
          encryptionKey.keyOrigin !== 'AWS_KMS' || encryptionKey.multiRegion !== false ||
          !encryptionKey.keyPolicyVerified || encryptionKey.keyPolicySha256 !== input.rootDynamoDbEncryptionKeyPolicySha256) {
        throw new Error('ROOT_BOOTSTRAP_DYNAMODB_ENCRYPTION_KEY_UNAVAILABLE');
      }

      if (registryTable.kmsEncrypted && registryTable.kmsKeyArn !== encryptionKey.keyArn) {
        throw new Error('ROOT_BOOTSTRAP_REGISTRY_ENCRYPTION_KEY_OWNERSHIP_CONFLICT');
      }
      if (!registryTable.kmsEncrypted || registryTable.kmsKeyArn !== encryptionKey.keyArn) {
        await assertLeaseFence('before-bind-registry-encryption-key');
        registryTable = await transport.enableRegistryEncryptionAndPitr({
          tableName: rootResourceNames.registryTableName,
          kmsKeyArn: encryptionKey.keyArn,
          deletionProtectionEnabled: true,
        });
      }
      if (!registryTable.exists || registryTable.status !== 'ACTIVE' ||
          registryTable.atRestEncryptionVerified !== true || !registryTable.kmsEncrypted ||
          registryTable.kmsKeyArn !== encryptionKey.keyArn || !registryTable.pitrEnabled ||
          !registryTable.deletionProtectionEnabled || !registryTable.resourcePolicyVerified || !registryTable.tableArn) {
        throw new Error('ROOT_BOOTSTRAP_REGISTRY_ENCRYPTION_OR_PITR_READBACK_FAILED');
      }
      steps.push({
        stage: 'ROOT_BOOTSTRAP_SUBSTEP',
        step: 'provision-and-verify-separated-kms-keys',
        status: 'PASS',
        detail: `Verified asymmetric signer ${signingKey.keyArn} and symmetric DynamoDB encryption key ${encryptionKey.keyArn}; registry is bound to the symmetric key`,
      });

      await assertLeaseFence('before-attach-minimum-bootstrap-authority');
      stageErrorCode = 'ROOT_BOOTSTRAP_AUTHORITY_SETUP_FAILED';
      grantSetupAttempted = true;
      authoritySetup = await transport.ensureMinimumBootstrapAuthority({
        roleArn: expectedRoleArn,
        policyArn: input.bootstrapAuthorityPolicyArn,
        policySha256: input.bootstrapAuthorityPolicySha256,
        callerPrincipalArn: input.callerPrincipalArn,
        tableArn: registryTable.tableArn,
        kmsKeyArn: signingKey.keyArn,
        temporaryGrantName: rootResourceNames.temporaryGrantName,
        ownerIdentityDigest: rootResourceNames.identityDigest,
        managedBy: 'UgonduRootBootstrapEngine',
      });
      if (authoritySetup.roleArn !== expectedRoleArn ||
          authoritySetup.ownerIdentityDigest !== rootResourceNames.identityDigest ||
          !authoritySetup.trustPolicyVerified || !authoritySetup.policyDigestVerified ||
          !authoritySetup.noInlinePoliciesVerified || !authoritySetup.noUnexpectedAttachedPoliciesVerified ||
          !authoritySetup.temporaryGrantAttached) {
        throw new Error('ROOT_BOOTSTRAP_AUTHORITY_OWNERSHIP_OR_TRUST_NOT_VERIFIED');
      }
      authorityConfigured = true;
      steps.push({
        stage: 'ROOT_BOOTSTRAP_SUBSTEP',
        step: 'configure-minimum-bootstrap-authority',
        status: 'PASS',
        detail: `Configured least-privilege bootstrap authority ${authoritySetup.roleArn}`,
      });

      const timestamp = new Date().toISOString();
      const evidencePayload = JSON.stringify({
        accountId: input.accountId,
        region: input.region,
        environment: input.environment,
        organizationNamespace: input.organizationNamespace,
        transactionId: input.transactionId,
        registryTableArn: registryTable.tableArn,
        signingKeyArn: signingKey.keyArn,
        bootstrapAuthorityRoleArn: authoritySetup.roleArn,
        timestamp,
      });
      const receiptDigest = crypto.createHash('sha256').update(evidencePayload, 'utf8').digest('hex');
      await assertLeaseFence('before-sign-bootstrap-evidence');
      stageErrorCode = 'ROOT_BOOTSTRAP_EVIDENCE_SIGNING_FAILED';
      const signed = await transport.signDigest(signingKey.keyId, receiptDigest, rootResourceNames.temporaryGrantName);
      if (signed.algorithm !== 'RSASSA_PSS_SHA_256' || !signed.signatureBase64) {
        throw new Error('ROOT_BOOTSTRAP_SIGNATURE_ALGORITHM_OR_VALUE_INVALID');
      }
      const signatureVerified = crypto.verify(
        'sha256',
        Buffer.from(receiptDigest, 'utf8'),
        { key: crypto.createPublicKey(signingKey.publicKeyPem), padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
        Buffer.from(signed.signatureBase64, 'base64'),
      );
      if (!signatureVerified) throw new Error('ROOT_BOOTSTRAP_SIGNATURE_PUBLIC_KEY_VERIFICATION_FAILED');
      signedEvidence = {
        receiptDigest,
        signatureBase64: signed.signatureBase64,
        algorithm: signed.algorithm,
        signingKeyId: signingKey.keyId,
        timestamp,
      };
      steps.push({
        stage: 'ROOT_BOOTSTRAP_SUBSTEP',
        step: 'record-signed-bootstrap-evidence',
        status: 'PASS',
        detail: `Signed root bootstrap receipt ${receiptDigest} with ${signingKey.keyId}`,
      });
    } catch (err: unknown) {
      stageError = err instanceof Error ? err.message : String(err);
      if (/^KMS_ORPHAN_AMBIGUOUS\b/.test(stageError)) {
        stageErrorCode = 'ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS';
      } else if (/^ROOT_BOOTSTRAP_LEASE_FENCING_LOST\b/.test(stageError)) {
        stageErrorCode = 'ROOT_BOOTSTRAP_LEASE_FENCING_LOST';
      } else if (!stageErrorCode) {
        stageErrorCode = authorityConfigured
          ? 'ROOT_BOOTSTRAP_EVIDENCE_SIGNING_FAILED'
          : 'ROOT_BOOTSTRAP_AUTHORITY_SETUP_FAILED';
      }
      steps.push({
        stage: 'ROOT_BOOTSTRAP_SUBSTEP',
        step: /^KMS_ORPHAN_AMBIGUOUS\b/.test(stageError)
          ? 'provision-and-verify-separated-kms-keys'
          : /^ROOT_BOOTSTRAP_LEASE_FENCING_LOST\b/.test(stageError)
            ? 'verify-lease-fencing-checkpoint'
            : authorityConfigured ? 'record-signed-bootstrap-evidence' : 'configure-minimum-bootstrap-authority',
        status: 'FAIL',
        detail: stageError,
      });
    }

    let temporaryPrivilegesRevoked = !grantSetupAttempted;
    let revocationDetail = '';
    if (grantSetupAttempted) {
      try {
        const revocation = await transport.revokeTemporaryBootstrapGrant({
          roleArn: expectedRoleArn,
          policyArn: input.bootstrapAuthorityPolicyArn,
          temporaryGrantName: rootResourceNames.temporaryGrantName,
        });
        temporaryPrivilegesRevoked = revocation.revoked && !revocation.readBackStillAttached;
        revocationDetail = revocation.detail ?? '';
      } catch (err: unknown) {
        temporaryPrivilegesRevoked = false;
        revocationDetail = err instanceof Error ? err.message : String(err);
      }
      steps.push({
        stage: 'ROOT_BOOTSTRAP_SUBSTEP',
        step: 'revoke-temporary-privileges',
        status: temporaryPrivilegesRevoked ? 'PASS' : 'FAIL',
        detail: temporaryPrivilegesRevoked
          ? `Revoked temporary grant ${rootResourceNames.temporaryGrantName} and verified absence by read-back`
          : revocationDetail || `Temporary grant ${rootResourceNames.temporaryGrantName} could not be proven absent`,
      });
    }

    if (!temporaryPrivilegesRevoked) {
      return {
        status: 'ROOT_BOOTSTRAP_FAILED',
        exitCode: 1,
        errorCode: 'ROOT_BOOTSTRAP_REVOCATION_FAILED',
        rootResourceNames,
        registryTable,
        signingKey,
        encryptionKey,
        bootstrapAuthorityRoleArn: authoritySetup?.roleArn,
        temporaryPrivilegesRevoked: false,
        steps,
        recoveryGuidance: `Inspect pre-provisioned role ${expectedRoleArn}, detach only approved managed policy ${input.bootstrapAuthorityPolicyArn}, and verify absence with IAM read-back before retrying. ${revocationDetail}`,
      };
    }

    let leaseReleased = false;
    let leaseStillOwned = false;
    let leaseReleaseDetail = '';
    try {
      const released = await transport.releaseRootBootstrapLease({
        tableName: rootResourceNames.registryTableName,
        ownerIdentityDigest: rootResourceNames.identityDigest,
        transactionId: input.transactionId,
        leaseToken: lease.leaseToken,
        expectedFencingGeneration: lease.fencingGeneration,
      });
      leaseStillOwned = released.readBackStillOwned;
      leaseReleased = released.released && !released.readBackStillOwned;
      leaseReleaseDetail = released.detail ?? '';
    } catch (err: unknown) {
      leaseReleaseDetail = err instanceof Error ? err.message : String(err);
    }
    const skipLeaseReleaseFailureForFencedOutWorker = leaseFencingLost && !leaseStillOwned;
    steps.push({
      stage: 'ROOT_BOOTSTRAP_SUBSTEP',
      step: 'release-root-bootstrap-lease',
      status: leaseReleased || skipLeaseReleaseFailureForFencedOutWorker ? 'PASS' : 'FAIL',
      detail: leaseReleased
        ? 'Released first-use lease and verified ownership absence by read-back'
        : skipLeaseReleaseFailureForFencedOutWorker
          ? 'Stale worker lease was already superseded or recovered; skipped overwriting newer lease generation'
          : leaseReleaseDetail || 'Root bootstrap lease could not be proven released',
    });
    if (!leaseReleased && !skipLeaseReleaseFailureForFencedOutWorker) {
      return {
        status: 'ROOT_BOOTSTRAP_FAILED',
        exitCode: 1,
        errorCode: 'ROOT_BOOTSTRAP_LEASE_RELEASE_FAILED',
        rootResourceNames,
        registryTable,
        signingKey,
        encryptionKey,
        bootstrapAuthorityRoleArn: authoritySetup?.roleArn,
        temporaryPrivilegesRevoked: true,
        steps,
        recoveryGuidance: `Do not retry while the bootstrap lease may still be held. Verify owner ${input.transactionId}, release token state, and lease expiry. ${leaseReleaseDetail}`,
      };
    }

    if (stageError) {
      return {
        status: 'ROOT_BOOTSTRAP_FAILED',
        exitCode: 1,
        errorCode: stageErrorCode,
        rootResourceNames,
        registryTable,
        signingKey,
        encryptionKey,
        bootstrapAuthorityRoleArn: authoritySetup?.roleArn,
        temporaryPrivilegesRevoked: true,
        steps,
        recoveryGuidance: `Temporary bootstrap authority was verified absent. Resolve the failed root-bootstrap step (${stageError}) and resume idempotently.`,
      };
    }

    return {
      status: 'READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION',
      exitCode: 0,
      rootResourceNames,
      registryTable,
      signingKey,
      encryptionKey,
      bootstrapAuthorityRoleArn: authoritySetup?.roleArn,
      temporaryPrivilegesRevoked: true,
      signedEvidence,
      steps,
    };
  }

  public static async recoverExpiredLease(
    input: {
      accountId: string;
      region: string;
      environment: string;
      organizationNamespace: string;
      expectedStaleOwnerToken: string;
      expectedFencingGeneration: number;
      operatorAttestation: string;
      recoveryReason: string;
      nowEpochSeconds?: number;
      customRootDir?: string;
    },
    transport: Pick<RootBootstrapTransport, 'recoverExpiredRootBootstrapLease'>,
  ): Promise<{
    recovered: boolean;
    rootResourceNames: RootResourceNames;
    previousFencingGeneration?: number;
    newFencingGeneration?: number;
    recoveredAt?: string;
    detail?: string;
  }> {
    UniversalBootstrapRuntime.loadUniversalBootstrapBundle(input.customRootDir);
    const rootResourceNames = RootBootstrapEngine.deriveRootResourceNames({
      accountId: input.accountId,
      region: input.region,
      environment: input.environment,
      organizationNamespace: input.organizationNamespace,
      transactionId: `lease-recovery-gen-${input.expectedFencingGeneration}`,
    });
    const outcome = await transport.recoverExpiredRootBootstrapLease({
      tableName: rootResourceNames.registryTableName,
      ownerIdentityDigest: rootResourceNames.identityDigest,
      expectedStaleOwnerToken: input.expectedStaleOwnerToken,
      expectedFencingGeneration: input.expectedFencingGeneration,
      operatorAttestation: input.operatorAttestation,
      recoveryReason: input.recoveryReason,
      nowEpochSeconds: input.nowEpochSeconds,
    });
    return {
      ...outcome,
      rootResourceNames,
    };
  }
}
