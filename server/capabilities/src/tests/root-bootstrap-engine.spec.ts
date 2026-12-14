/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Root Bootstrap Lifecycle Tests
 * File           : root-bootstrap-engine.spec.ts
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
import { ResourceNamingStrategy } from '../continuity/ResourceNamingStrategy';
import { AwsCliRootBootstrapTransport, type AwsCliJsonRunner } from '../continuity/AwsCliRootBootstrapTransport';
import {
  RootBootstrapEngine,
  UniversalBootstrapRuntime,
  type RootBootstrapTransport,
  type RootRegistryTableState,
  type RootSigningKeyState,
  type RootEncryptionKeyState,
} from '../continuity';

describe('RootBootstrapEngine (EMPTY_TARGET -> ROOT_BOOTSTRAP -> NORMAL_DEPLOYER_NAME_RESERVATION)', () => {
  const repoRoot = UniversalBootstrapRuntime.resolveRepositoryRoot();
  const keyPair = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKeyPem = keyPair.publicKey.export({ type: 'spki', format: 'pem' }).toString();

  const baseTarget = {
    accountId: '971671216490',
    region: 'eu-west-3',
    environment: 'staging',
    organizationNamespace: 'airroofers',
    callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    transactionId: 'tx-root-bootstrap-001',
    customRootDir: repoRoot,
  };
  const baseNames = RootBootstrapEngine.deriveRootResourceNames(baseTarget);
  const policyDigests = RootBootstrapEngine.deriveRootBootstrapPolicyDigests(baseTarget);
  const baseInput = {
    ...baseTarget,
    bootstrapAuthorityPolicyArn: `arn:aws:iam::971671216490:policy/${baseNames.bootstrapAuthorityPolicyName}`,
    ...policyDigests,
  };

  function createInMemoryRootTransport(initial?: {
    authorized?: boolean;
    missingActions?: string[];
    key?: Partial<RootSigningKeyState>;
    encryptionKey?: Partial<RootEncryptionKeyState>;
    table?: Partial<RootRegistryTableState>;
    onEvent?: (event: string) => void;
    concurrentCreate?: boolean;
    revocationFails?: boolean;
    failSigning?: boolean;
    failAuthorityAfterGrant?: boolean;
    roleTrustFails?: boolean;
    policyDigestFails?: boolean;
    policyAlreadyAttached?: boolean;
    inlinePoliciesPresent?: boolean;
    unexpectedPoliciesPresent?: boolean;
    keyPolicyFails?: boolean;
    keyPolicyDigestMismatch?: boolean;
    deletionProtectionFails?: boolean;
    resourcePolicyFails?: boolean;
    leaseUnavailable?: boolean;
    leaseReleaseFails?: boolean;
    loseLeaseAtCallIndex?: number;
    tamperSignature?: boolean;
    onRevoke?: () => void;
  }): RootBootstrapTransport {
    const ownership = RootBootstrapEngine.deriveRootResourceNames(baseInput);
    let keyState: RootSigningKeyState = {
      exists: false,
      aliasName: 'alias/ugondu-root-authority-airroofers-staging-eu-west-3',
      enabled: false,
      keySpec: 'RSA_2048',
      keyUsage: 'SIGN_VERIFY',
      keyOrigin: 'AWS_KMS',
      multiRegion: false,
      keyPolicyVerified: true,
      keyPolicySha256: baseInput.rootKmsKeyPolicySha256,
      ownerIdentityDigest: ownership.identityDigest,
      managedBy: 'UgonduRootBootstrapEngine',
      product: 'ugondu',
      ...initial?.key,
    };
    let tableState: RootRegistryTableState = {
      exists: false,
      tableName: 'ugondu-root-name-registry-airroofers-staging-971671216490-eu-west-3',
      keySchemaValid: false,
      kmsEncrypted: false,
      atRestEncryptionVerified: true,
      pitrEnabled: false,
      deletionProtectionEnabled: false,
      resourcePolicyVerified: true,
      ownerIdentityDigest: ownership.identityDigest,
      managedBy: 'UgonduRootBootstrapEngine',
      product: 'ugondu',
      ...initial?.table,
    };
    let tempAttached = false;
    let fencingCheckCount = 0;
    let leaseSuperseded = false;
    let encryptionKeyState: RootEncryptionKeyState = {
      exists: false,
      aliasName: ownership.registryEncryptionKmsAliasName,
      enabled: false,
      keySpec: 'SYMMETRIC_DEFAULT',
      keyUsage: 'ENCRYPT_DECRYPT',
      keyOrigin: 'AWS_KMS',
      multiRegion: false,
      keyPolicyVerified: true,
      keyPolicySha256: baseInput.rootDynamoDbEncryptionKeyPolicySha256,
      ownerIdentityDigest: ownership.identityDigest,
      managedBy: 'UgonduRootBootstrapEngine',
      product: 'ugondu',
      ...initial?.encryptionKey,
    };

    return {
      async verifyRootAuthority() {
        return {
          authorized: initial?.authorized ?? true,
          missingActions: initial?.missingActions ?? [],
          roleOwnershipVerified: true,
          trustPolicyVerified: true,
          policyDigestVerified: !initial?.policyDigestFails,
          policyAlreadyAttached: initial?.policyAlreadyAttached ?? false,
          noInlinePoliciesVerified: !initial?.inlinePoliciesPresent,
          noUnexpectedAttachedPoliciesVerified: !initial?.unexpectedPoliciesPresent,
        };
      },
      async describeSigningKey(aliasName) {
        return { ...keyState, aliasName };
      },
      async describeEncryptionKey(aliasName) {
        return { ...encryptionKeyState, aliasName };
      },
      async provisionEncryptionKey(aliasName, owner) {
        initial?.onEvent?.('encryption-key-provisioned');
        encryptionKeyState = {
          exists: true,
          aliasName,
          keyId: 'key-registry-encryption-001',
          keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-registry-encryption-001',
          enabled: true,
          keySpec: owner.keySpec,
          keyUsage: owner.keyUsage,
          keyOrigin: owner.keyOrigin,
          multiRegion: owner.multiRegion,
          keyPolicyVerified: !initial?.keyPolicyFails,
          keyPolicySha256: owner.keyPolicySha256,
          ownerIdentityDigest: owner.ownerIdentityDigest,
          managedBy: owner.managedBy,
          product: owner.product,
        };
        return { ...encryptionKeyState };
      },
      async provisionSigningKey(aliasName, owner) {
        initial?.onEvent?.('signing-key-provisioned');
        keyState = {
          exists: true,
          aliasName,
          keyId: 'key-root-001',
          keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-root-001',
          enabled: true,
          publicKeyPem,
          keySpec: owner.keySpec,
          keyUsage: owner.keyUsage,
          keyOrigin: owner.keyOrigin,
          multiRegion: owner.multiRegion,
          keyPolicyVerified: !initial?.keyPolicyFails,
          keyPolicySha256: initial?.keyPolicyDigestMismatch ? 'c'.repeat(64) : owner.keyPolicySha256,
          ownerIdentityDigest: owner.ownerIdentityDigest,
          managedBy: owner.managedBy,
          product: owner.product,
        };
        return { ...keyState };
      },
      async signDigest(_keyId, digestHex) {
        if (initial?.failSigning) throw new Error('kms:Sign denied');
        const sig = crypto.sign('sha256', Buffer.from(digestHex, 'utf8'), {
          key: keyPair.privateKey,
          padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
          saltLength: 32,
        }).toString('base64');
        return { signatureBase64: initial?.tamperSignature ? Buffer.from('tampered-signature').toString('base64') : sig, algorithm: 'RSASSA_PSS_SHA_256' };
      },
      async describeRegistryTable(tableName) {
        return { ...tableState, tableName };
      },
      async createRegistryTable({ tableName, kmsKeyArn, ownerIdentityDigest, managedBy, deletionProtectionEnabled, product }) {
        initial?.onEvent?.('registry-created');
        if (initial?.concurrentCreate) {
          // Simulate concurrent initializer winning creation; read-back returns the active table
          tableState = {
            exists: true,
            tableName,
            tableArn: `arn:aws:dynamodb:eu-west-3:971671216490:table/${tableName}`,
            status: 'ACTIVE',
            keySchemaValid: true,
            kmsEncrypted: Boolean(kmsKeyArn),
            atRestEncryptionVerified: true,
            kmsKeyArn,
            pitrEnabled: true,
            deletionProtectionEnabled: initial?.deletionProtectionFails ? false : deletionProtectionEnabled,
            resourcePolicyVerified: !initial?.resourcePolicyFails,
            ownerIdentityDigest,
            managedBy,
            product,
          };
          return { ...tableState };
        }
        tableState = {
          exists: true,
          tableName,
          tableArn: `arn:aws:dynamodb:eu-west-3:971671216490:table/${tableName}`,
          status: 'ACTIVE',
          keySchemaValid: true,
          kmsEncrypted: Boolean(kmsKeyArn),
          atRestEncryptionVerified: true,
          kmsKeyArn,
          pitrEnabled: false,
          deletionProtectionEnabled,
          resourcePolicyVerified: !initial?.resourcePolicyFails,
          ownerIdentityDigest,
          managedBy,
          product,
        };
        return { ...tableState };
      },
      async enableRegistryEncryptionAndPitr({ tableName, kmsKeyArn, deletionProtectionEnabled }) {
        initial?.onEvent?.(kmsKeyArn ? 'registry-cmk-bound' : 'registry-pitr-ready');
        tableState = {
          ...tableState,
          tableName,
          tableArn: tableState.tableArn ?? `arn:aws:dynamodb:eu-west-3:971671216490:table/${tableName}`,
          kmsEncrypted: kmsKeyArn ? true : tableState.kmsEncrypted,
          atRestEncryptionVerified: true,
          kmsKeyArn: kmsKeyArn ?? tableState.kmsKeyArn,
          pitrEnabled: true,
          deletionProtectionEnabled: initial?.deletionProtectionFails ? false : deletionProtectionEnabled,
          resourcePolicyVerified: !initial?.resourcePolicyFails,
        };
        return { ...tableState };
      },
      async ensureMinimumBootstrapAuthority({ roleArn, ownerIdentityDigest }) {
        tempAttached = true;
        if (initial?.failAuthorityAfterGrant) throw new Error('iam:AttachRolePolicy response lost after remote mutation');
        return {
          roleArn,
          temporaryGrantAttached: tempAttached,
          ownerIdentityDigest,
          trustPolicyVerified: !initial?.roleTrustFails,
          policyDigestVerified: true,
          noInlinePoliciesVerified: !initial?.inlinePoliciesPresent,
          noUnexpectedAttachedPoliciesVerified: !initial?.unexpectedPoliciesPresent,
        };
      },
      async acquireRootBootstrapLease() {
        initial?.onEvent?.('lease-acquired');
        if (initial?.leaseUnavailable) return { acquired: false, detail: 'lease already owned' };
        return { acquired: true, leaseToken: 'e'.repeat(64), fencingGeneration: 1, expiresAt: '2026-12-10T14:30:00.000Z' };
      },
      async renewAndVerifyRootBootstrapLease({ expectedFencingGeneration }) {
        fencingCheckCount += 1;
        initial?.onEvent?.(`lease-fenced-${fencingCheckCount}`);
        if (initial?.loseLeaseAtCallIndex !== undefined && fencingCheckCount >= initial.loseLeaseAtCallIndex) {
          leaseSuperseded = true;
          return {
            held: false,
            fencingGeneration: expectedFencingGeneration + 1,
            detail: 'lease expired and recovered by newer generation',
          };
        }
        return { held: true, fencingGeneration: expectedFencingGeneration, expiresAt: '2026-12-10T15:00:00.000Z' };
      },
      async releaseRootBootstrapLease() {
        if (leaseSuperseded) return { released: false, readBackStillOwned: false, detail: 'lease superseded by newer generation' };
        if (initial?.leaseReleaseFails) return { released: false, readBackStillOwned: true, detail: 'lease token still owned' };
        return { released: true, readBackStillOwned: false };
      },
      async recoverExpiredRootBootstrapLease({ expectedFencingGeneration }) {
        return {
          recovered: true,
          previousFencingGeneration: expectedFencingGeneration,
          newFencingGeneration: expectedFencingGeneration + 1,
          recoveredAt: '2026-12-10T15:05:00.000Z',
        };
      },
      async revokeTemporaryBootstrapGrant() {
        initial?.onRevoke?.();
        if (initial?.revocationFails) {
          return { revoked: false, readBackStillAttached: true, detail: 'iam:DetachRolePolicy denied' };
        }
        tempAttached = false;
        return { revoked: true, readBackStillAttached: false };
      },
    };
  }

  it('serializes first-use KMS creation behind the registry lease and keeps signer/encryption key types separate', async () => {
    const events: string[] = [];
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      onEvent: (event) => events.push(event),
    }));
    expect(res.status).toBe('READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION');
    expect(events.indexOf('registry-created')).toBeLessThan(events.indexOf('lease-acquired'));
    expect(events.indexOf('lease-acquired')).toBeLessThan(events.indexOf('signing-key-provisioned'));
    expect(events.indexOf('lease-acquired')).toBeLessThan(events.indexOf('encryption-key-provisioned'));
    expect(events.indexOf('encryption-key-provisioned')).toBeLessThan(events.indexOf('registry-cmk-bound'));
    expect(res.signingKey?.keySpec).toBe('RSA_2048');
    expect(res.signingKey?.keyUsage).toBe('SIGN_VERIFY');
    expect(res.encryptionKey?.keySpec).toBe('SYMMETRIC_DEFAULT');
    expect(res.encryptionKey?.keyUsage).toBe('ENCRYPT_DECRYPT');
    expect(res.registryTable?.kmsKeyArn).toBe(res.encryptionKey?.keyArn);
    expect(res.registryTable?.kmsKeyArn).not.toBe(res.signingKey?.keyArn);
  });

  it('1. bootstraps a completely empty cloud account and revokes temporary privileges', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport());
    expect(res.status).toBe('READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION');
    expect(res.exitCode).toBe(0);
    expect(res.registryTable?.kmsEncrypted).toBe(true);
    expect(res.registryTable?.pitrEnabled).toBe(true);
    expect(res.signingKey?.enabled).toBe(true);
    expect(res.temporaryPrivilegesRevoked).toBe(true);
    expect(res.signedEvidence?.algorithm).toBe('RSASSA_PSS_SHA_256');
  });

  it('2. idempotently verifies an existing qualified registry and signing key', async () => {
    const transport = createInMemoryRootTransport({
      key: { exists: true, enabled: true, keyId: 'key-existing', keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-existing', publicKeyPem },
      encryptionKey: {
        exists: true, enabled: true, keyId: 'key-encryption-existing',
        keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-encryption-existing',
        keySpec: 'SYMMETRIC_DEFAULT', keyUsage: 'ENCRYPT_DECRYPT', keyOrigin: 'AWS_KMS',
        multiRegion: false, keyPolicyVerified: true,
        keyPolicySha256: baseInput.rootDynamoDbEncryptionKeyPolicySha256,
      },
      table: { exists: true, status: 'ACTIVE', tableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/existing', keySchemaValid: true, kmsEncrypted: true, atRestEncryptionVerified: true, kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-encryption-existing', pitrEnabled: true, deletionProtectionEnabled: true, resourcePolicyVerified: true },
    });
    const res = await RootBootstrapEngine.execute(baseInput, transport);
    expect(res.status).toBe('READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION');
    expect(res.signingKey?.keyId).toBe('key-existing');
  });

  it('3. reconciles a partially provisioned registry missing encryption and PITR', async () => {
    const transport = createInMemoryRootTransport({
      key: { exists: true, enabled: true, keyId: 'key-part', keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-part', publicKeyPem },
      table: { exists: true, status: 'ACTIVE', tableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/partial', keySchemaValid: true, kmsEncrypted: false, pitrEnabled: false },
    });
    const res = await RootBootstrapEngine.execute(baseInput, transport);
    expect(res.status).toBe('READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION');
    expect(res.registryTable?.kmsEncrypted).toBe(true);
    expect(res.registryTable?.pitrEnabled).toBe(true);
  });

  it('4. resumes cleanly after interrupted bootstrap (key created, table missing)', async () => {
    const transport = createInMemoryRootTransport({
      key: { exists: true, enabled: true, keyId: 'key-interrupted', keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-interrupted', publicKeyPem },
      table: { exists: false },
    });
    const res = await RootBootstrapEngine.execute(baseInput, transport);
    expect(res.status).toBe('READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION');
    expect(res.registryTable?.exists).toBe(true);
  });

  it('5. handles concurrent first-time initialization safely', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ concurrentCreate: true }));
    expect(res.status).toBe('READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION');
    expect(res.registryTable?.status).toBe('ACTIVE');
  });

  it('6. fails closed with AUTHORITY_GAP on insufficient root authority', async () => {
    const res = await RootBootstrapEngine.execute(
      baseInput,
      createInMemoryRootTransport({ authorized: false, missingActions: ['kms:CreateKey', 'dynamodb:CreateTable'] }),
    );
    expect(res.status).toBe('AUTHORITY_GAP');
    expect(res.exitCode).toBe(1);
    expect(res.errorCode).toBe('ROOT_AUTHORITY_INSUFFICIENT');
  });

  it('7. fails closed with recovery guidance on corrupt naming registry', async () => {
    const transport = createInMemoryRootTransport({
      key: { exists: true, enabled: true, keyId: 'key-ok', keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-ok', publicKeyPem },
      table: { exists: true, status: 'CORRUPT', keySchemaValid: false },
    });
    const res = await RootBootstrapEngine.execute(baseInput, transport);
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_CORRUPT_REGISTRY');
    expect(res.recoveryGuidance).toContain('PITR');
  });

  it('8. fails closed when signing key is unavailable or disabled', async () => {
    const transport = createInMemoryRootTransport({
      key: { exists: true, enabled: false, keyId: 'key-disabled', keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-disabled' },
    });
    const res = await RootBootstrapEngine.execute(baseInput, transport);
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE');
  });

  it('9. fails closed when temporary root privilege revocation fails', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ revocationFails: true }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_REVOCATION_FAILED');
    expect(res.temporaryPrivilegesRevoked).toBe(false);
  });
  it('10. revokes a temporary grant when evidence signing fails after authority setup', async () => {
    let revokeAttempted = false;
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      failSigning: true,
      onRevoke: () => { revokeAttempted = true; },
    }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_EVIDENCE_SIGNING_FAILED');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
    expect(revokeAttempted).toBe(true);
  });

  it('11. attempts cleanup when authority setup fails after a possibly successful remote grant', async () => {
    let revokeAttempted = false;
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      failAuthorityAfterGrant: true,
      onRevoke: () => { revokeAttempted = true; },
    }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_AUTHORITY_SETUP_FAILED');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
    expect(revokeAttempted).toBe(true);
  });

  it('12. refuses to adopt a same-name KMS key or registry table without matching Ugondu ownership metadata', async () => {
    const keyConflict = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      key: { exists: true, enabled: true, keyId: 'foreign-key', keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/foreign-key', publicKeyPem, ownerIdentityDigest: 'f'.repeat(64) },
    }));
    expect(keyConflict.errorCode).toBe('ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT');

    const tableConflict = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      table: { exists: true, status: 'ACTIVE', tableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/foreign', keySchemaValid: true, kmsEncrypted: true, pitrEnabled: true, ownerIdentityDigest: 'f'.repeat(64) },
    }));
    expect(tableConflict.errorCode).toBe('ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT');
  });

  it('13. refuses bootstrap authority whose ownership or trust policy cannot be verified', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ roleTrustFails: true }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_AUTHORITY_SETUP_FAILED');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
  });

  it('14. rejects a registry encrypted with a different KMS key than the verified symmetric registry key', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      key: { exists: true, enabled: true, keyId: 'key-ok', keyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-ok', publicKeyPem },
      table: { exists: true, status: 'ACTIVE', tableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/other', keySchemaValid: true, kmsEncrypted: true, kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/other-key', pitrEnabled: true },
    }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_ENCRYPTION_OR_PITR_FAILED');
  });

  it('15. derives deterministic bounded root names with a target-identity collision suffix', () => {
    const longInput = {
      ...baseInput,
      organizationNamespace: 'air-roofers-enterprise-namespace-'.repeat(12),
      environment: 'staging-production-qualification-'.repeat(8),
    };
    const first = RootBootstrapEngine.deriveRootResourceNames(longInput);
    const second = RootBootstrapEngine.deriveRootResourceNames(longInput);
    expect(first).toEqual(second);
    expect(first.identityDigest).toHaveLength(64);
    expect(first.registryTableName.length).toBeLessThanOrEqual(255);
    expect(first.kmsAliasName.length).toBeLessThanOrEqual(256);
    expect(first.bootstrapAuthorityRoleName.length).toBeLessThanOrEqual(64);
    expect(first.bootstrapAuthorityPolicyName.length).toBeLessThanOrEqual(128);
    expect(first.temporaryGrantName.length).toBeLessThanOrEqual(64);
    const otherAccount = RootBootstrapEngine.deriveRootResourceNames({ ...longInput, accountId: '000000000001' });
    expect(first.registryTableName).not.toBe(otherAccount.registryTableName);
    expect(first.kmsAliasName).not.toBe(otherAccount.kmsAliasName);
  });

  it('derives every root bootstrap physical name from the canonical Ugondu deployer catalogue', () => {
    const catalogue = JSON.parse(fs.readFileSync(
      path.join(repoRoot, '.governance/platform/bootstrap/resource-naming-profile-catalog.json'),
      'utf8',
    )) as { authority: string; profiles: Array<{ profileId: string; provider: string; resourceType: string; uniquenessScope: any; maxLength: number; allowedPattern: string; normalization: any; prefix: string }> };
    expect(catalogue.authority).toBe('ugondu-deployer');
    expect(catalogue.profiles.filter((item) => item.provider === 'aws' && item.resourceType === 'AWS::IAM::Role')).toHaveLength(1);
    expect(catalogue.profiles.find((item) => item.profileId === 'aws-iam-role')).toMatchObject({
      nameAuthority: 'DEPLOYER_ASSIGNED',
      immutableAfterCreate: true,
    });
    const common = {
      organizationNamespace: baseTarget.organizationNamespace,
      productSlug: 'ugondu',
      environment: baseTarget.environment,
      provider: 'aws',
      accountOrTenantId: baseTarget.accountId,
      partitionOrCloud: 'aws',
      regionOrLocation: baseTarget.region,
      parentScope: `root:${baseTarget.accountId}:${baseTarget.region}`,
    };
    const candidate = (profileId: string, resourceType: string, logicalResourceId: string, deploymentKey = 'ugondu-root-bootstrap-v1') => {
      const profile = catalogue.profiles.find((item) => item.profileId === profileId);
      if (!profile) throw new Error(`MISSING_TEST_NAMING_PROFILE:${profileId}`);
      return ResourceNamingStrategy.createCandidate({
        ...common, resourceType, logicalResourceId, deploymentKey, profile,
      }).candidate;
    };
    const names = RootBootstrapEngine.deriveRootResourceNames(baseTarget);
    expect(names.registryTableName).toBe(candidate('aws-dynamodb-table-root', 'AWS::DynamoDB::Table', 'root-name-registry'));
    expect(names.kmsAliasName).toBe(`alias/${candidate('aws-kms-alias-root', 'AWS::KMS::Alias', 'root-signing-key-alias')}`);
    expect(names.registryEncryptionKmsAliasName).toBe(`alias/${candidate('aws-kms-alias-root', 'AWS::KMS::Alias', 'root-registry-encryption-key-alias')}`);
    expect(names.registryEncryptionKmsAliasName).not.toBe(names.kmsAliasName);
    expect(names.bootstrapAuthorityRoleName).toBe(candidate('aws-iam-role', 'AWS::IAM::Role', 'bootstrap-authority-role'));
    expect(names.bootstrapAuthorityPolicyName).toBe(candidate('aws-iam-managed-policy-root', 'AWS::IAM::ManagedPolicy', 'bootstrap-authority-policy'));
    expect(names.temporaryGrantName).toBe(candidate(
      'aws-iam-role', 'AWS::IAM::Role', 'temporary-bootstrap-grant',
      `ugondu-root-bootstrap-v1:${baseTarget.transactionId}`,
    ));
  });

  it('16. rejects malformed root target identity before attempting provisioning', () => {
    expect(() => RootBootstrapEngine.deriveRootResourceNames(baseTarget)).not.toThrow();
    expect(() => RootBootstrapEngine.deriveRootResourceNames({ ...baseInput, accountId: 'not-an-account' }))
      .toThrow('ROOT_BOOTSTRAP_TARGET_IDENTITY_INVALID');
  });

  it('17. rejects evidence signatures that do not verify against the returned public key and still revokes temporary grants', async () => {
    let revokeAttempted = false;
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      tamperSignature: true,
      onRevoke: () => { revokeAttempted = true; },
    }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_EVIDENCE_SIGNING_FAILED');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
    expect(revokeAttempted).toBe(true);
  });

  it('18. fails closed when the pre-provisioned managed policy digest is not the approved version', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ policyDigestFails: true }));
    expect(res.status).toBe('AUTHORITY_GAP');
    expect(res.errorCode).toBe('ROOT_AUTHORITY_INSUFFICIENT');
    expect(res.steps.some(step => step.step === 'provision-kms-signing-key')).toBe(false);
  });

  it('19. fails closed when the temporary managed policy is already attached before this transaction', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ policyAlreadyAttached: true }));
    expect(res.status).toBe('AUTHORITY_GAP');
    expect(res.errorCode).toBe('ROOT_AUTHORITY_INSUFFICIENT');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
  });

  it('20. refuses a KMS signing key whose key policy cannot be verified', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ keyPolicyFails: true }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE');
  });

  it('21. refuses a registry table when deletion protection cannot be verified after enablement', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ deletionProtectionFails: true }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_ENCRYPTION_OR_PITR_FAILED');
  });

  it('22. rejects the pre-provisioned role if any inline policy is present', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ inlinePoliciesPresent: true }));
    expect(res.status).toBe('AUTHORITY_GAP');
    expect(res.errorCode).toBe('ROOT_AUTHORITY_INSUFFICIENT');
  });

  it('23. rejects the pre-provisioned role if any unexpected managed policy is attached', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ unexpectedPoliciesPresent: true }));
    expect(res.status).toBe('AUTHORITY_GAP');
    expect(res.errorCode).toBe('ROOT_AUTHORITY_INSUFFICIENT');
  });

  it('24. serializes concurrent first-use bootstrap attempts before temporary policy activation', async () => {
    let attachAttempted = false;
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      leaseUnavailable: true,
      onRevoke: () => { attachAttempted = true; },
    }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_CONCURRENT_EXECUTION');
    expect(attachAttempted).toBe(false);
  });

  it('25. blocks readiness when the first-use lease cannot be released by owner-token read-back', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ leaseReleaseFails: true }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_LEASE_RELEASE_FAILED');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
  });

  it('26. refuses a KMS key whose key policy digest differs from the pinned target policy', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      keyPolicyDigestMismatch: true,
    }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE');
  });

  it('27. refuses a registry table with an unverified cross-account resource policy', async () => {
    const res = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({ resourcePolicyFails: true }));
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_RESOURCE_POLICY_UNVERIFIED');
  });

  it('28. rejects operator-supplied policy digests that differ from the rendered target bundle', async () => {
    const transport = createInMemoryRootTransport();
    const res = await RootBootstrapEngine.execute({
      ...baseInput,
      bootstrapAuthorityPolicySha256: 'a'.repeat(64),
    }, transport);
    expect(res.status).toBe('AUTHORITY_GAP');
    expect(res.errorCode).toBe('ROOT_AUTHORITY_INSUFFICIENT');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
  });

  it('29. derives stable policy digests from canonical rendered bundle templates', () => {
    const first = RootBootstrapEngine.deriveRootBootstrapPolicyDigests(baseTarget);
    const second = RootBootstrapEngine.deriveRootBootstrapPolicyDigests(baseTarget);
    expect(first).toEqual(second);
    for (const digest of Object.values(first)) expect(digest).toMatch(/^[a-f0-9]{64}$/);
    expect(Object.keys(first)).toHaveLength(6);
  });

  it('30. binds the rendered trust policy digest to the exact caller principal ARN', () => {
    const changed = RootBootstrapEngine.deriveRootBootstrapPolicyDigests({
      ...baseTarget,
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UnexpectedCaller',
    });
    expect(changed.bootstrapAuthorityTrustPolicySha256).not.toBe(policyDigests.bootstrapAuthorityTrustPolicySha256);
    expect(changed.bootstrapAuthorityPolicySha256).toBe(policyDigests.bootstrapAuthorityPolicySha256);
  });

  it('creates the KMS key with the pinned policy and does not require redundant PutKeyPolicy authority', async () => {
    const calls: string[][] = [];
    const policyDocument = { Statement: [], Version: '2012-10-17' };
    const policyJson = JSON.stringify(policyDocument);
    const policySha256 = crypto.createHash('sha256').update(policyJson, 'utf8').digest('hex');
    const runner: AwsCliJsonRunner = async (args) => {
      calls.push(args);
      if (args[1] === 'list-aliases') return { Aliases: [] };
      if (args[1] === 'list-keys') return { Keys: [] };
      if (args[1] === 'create-key') return { KeyMetadata: { KeyId: 'key-root-created' } };
      if (args[1] === 'create-alias') return {};
      if (args[1] === 'describe-key') return {
        KeyMetadata: {
          KeyId: 'key-root-created',
          Arn: 'arn:aws:kms:eu-west-3:971671216490:key/key-root-created',
          Enabled: true,
          KeySpec: 'RSA_2048',
          KeyUsage: 'SIGN_VERIFY',
          Origin: 'AWS_KMS',
          MultiRegion: false,
        },
      };
      if (args[1] === 'get-public-key') return { PublicKey: 'AQID' };
      if (args[1] === 'list-resource-tags') return {
        Tags: [
          { TagKey: 'UgonduIdentityDigest', TagValue: 'a'.repeat(64) },
          { TagKey: 'ManagedBy', TagValue: 'UgonduRootBootstrapEngine' },
          { TagKey: 'Product', TagValue: 'ugondu' },
        ],
      };
      if (args[1] === 'get-key-policy') return { Policy: policyJson };
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner);
    const state = await transport.provisionSigningKey('alias/ugondu-root-key', {
      ownerIdentityDigest: 'a'.repeat(64),
      managedBy: 'UgonduRootBootstrapEngine',
      keySpec: 'RSA_2048',
      keyUsage: 'SIGN_VERIFY',
      keyOrigin: 'AWS_KMS',
      multiRegion: false,
      keyPolicySha256: policySha256,
      keyPolicyDocument: policyJson,
      product: 'ugondu',
    });
    expect(state.exists).toBe(true);
    expect(state.keyPolicyVerified).toBe(true);
    expect(state.keyPolicySha256).toBe(policySha256);
    expect(calls.find((args) => args[1] === 'create-key')).toContain('--policy');
    expect(JSON.stringify(calls.find((args) => args[1] === 'create-key'))).toContain('UgonduManagedBy');
    expect(JSON.stringify(calls.find((args) => args[1] === 'create-key'))).toContain('UgonduProduct');
    expect(calls.some((args) => args[1] === 'put-key-policy')).toBe(false);
  });

  it('reads back DynamoDB ownership tags from the real AWS transport before root bootstrap adopts its registry', async () => {
    const calls: string[][] = [];
    const runner: AwsCliJsonRunner = async (args) => {
      calls.push(args);
      if (args[1] === 'describe-table') return {
        Table: {
          TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-registry',
          TableStatus: 'ACTIVE',
          KeySchema: [
            { AttributeName: 'scopeKey', KeyType: 'HASH' },
            { AttributeName: 'candidate', KeyType: 'RANGE' },
          ],
          SSEDescription: {
            Status: 'ENABLED',
            SSEType: 'KMS',
            KMSMasterKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/root-key',
          },
          DeletionProtectionEnabled: true,
        },
      };
      if (args[1] === 'describe-continuous-backups') return {
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' },
        },
      };
      if (args[1] === 'list-tags-of-resource') return {
        Tags: [
          { Key: 'UgonduIdentityDigest', Value: 'a'.repeat(64) },
          { Key: 'ManagedBy', Value: 'UgonduRootBootstrapEngine' },
          { Key: 'Product', Value: 'ugondu' },
        ],
      };
      if (args[1] === 'get-resource-policy') throw new Error('PolicyNotFoundException');
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner);
    const state = await transport.describeRegistryTable('ugondu-root-registry');
    expect(state.exists).toBe(true);
    expect(state.ownerIdentityDigest).toBe('a'.repeat(64));
    expect(state.managedBy).toBe('UgonduRootBootstrapEngine');
    expect(state.product).toBe('ugondu');
    expect(calls.some((args) => args[1] === 'list-tags-of-resource' && args.includes('--resource-arn'))).toBe(true);
  });

  it('waits for an already-visible CREATING registry to become ACTIVE before ownership read-back', async () => {
    let reads = 0;
    const runner: AwsCliJsonRunner = async (args) => {
      if (args[1] === 'describe-table') {
        reads += 1;
        return {
          Table: {
            TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-registry',
            TableStatus: reads === 1 ? 'CREATING' : 'ACTIVE',
            KeySchema: [
              { AttributeName: 'scopeKey', KeyType: 'HASH' },
              { AttributeName: 'candidate', KeyType: 'RANGE' },
            ],
            SSEDescription: {
              Status: 'ENABLED', SSEType: 'KMS',
              KMSMasterKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/root-key',
            },
            DeletionProtectionEnabled: true,
          },
        };
      }
      if (args[1] === 'describe-continuous-backups') return {
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' },
        },
      };
      if (args[1] === 'list-tags-of-resource') return {
        Tags: [
          { Key: 'UgonduIdentityDigest', Value: 'a'.repeat(64) },
          { Key: 'ManagedBy', Value: 'UgonduRootBootstrapEngine' },
          { Key: 'Product', Value: 'ugondu' },
        ],
      };
      if (args[1] === 'get-resource-policy') throw new Error('PolicyNotFoundException');
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner, 1, 1000);
    const state = await transport.describeRegistryTable('ugondu-root-registry');
    expect(state.status).toBe('ACTIVE');
    expect(state.ownerIdentityDigest).toBe('a'.repeat(64));
    expect(reads).toBe(2);
  });

  it('waits for a concurrently created DynamoDB root registry to become ACTIVE before returning it', async () => {
    let tableStatusReads = 0;
    const runner: AwsCliJsonRunner = async (args) => {
      if (args[1] === 'create-table') throw new Error('ResourceInUseException: Table already exists');
      if (args[1] === 'describe-table') {
        tableStatusReads += 1;
        return {
          Table: {
            TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-registry',
            TableStatus: tableStatusReads === 1 ? 'CREATING' : 'ACTIVE',
            KeySchema: [
              { AttributeName: 'scopeKey', KeyType: 'HASH' },
              { AttributeName: 'candidate', KeyType: 'RANGE' },
            ],
            SSEDescription: {
              Status: 'ENABLED', SSEType: 'KMS',
              KMSMasterKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/root-key',
            },
            DeletionProtectionEnabled: true,
          },
        };
      }
      if (args[1] === 'describe-continuous-backups') return {
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' },
        },
      };
      if (args[1] === 'list-tags-of-resource') return {
        Tags: [
          { Key: 'UgonduIdentityDigest', Value: 'a'.repeat(64) },
          { Key: 'ManagedBy', Value: 'UgonduRootBootstrapEngine' },
          { Key: 'Product', Value: 'ugondu' },
        ],
      };
      if (args[1] === 'get-resource-policy') throw new Error('PolicyNotFoundException');
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner, 1, 1000);
    const state = await transport.createRegistryTable({
      tableName: 'ugondu-root-registry',
      kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/root-key',
      ownerIdentityDigest: 'a'.repeat(64),
      managedBy: 'UgonduRootBootstrapEngine',
      deletionProtectionEnabled: true,
      product: 'ugondu',
    });
    expect(state.status).toBe('ACTIVE');
    expect(state.ownerIdentityDigest).toBe('a'.repeat(64));
    expect(tableStatusReads).toBeGreaterThanOrEqual(2);
  });

  it('waits for KMS encryption and PITR read-back after DynamoDB protection updates', async () => {
    let reads = 0;
    const targetKeyArn = 'arn:aws:kms:eu-west-3:971671216490:key/root-key';
    const runner: AwsCliJsonRunner = async (args) => {
      if (args[1] === 'update-table' || args[1] === 'update-continuous-backups') return {};
      if (args[1] === 'describe-table') {
        reads += 1;
        return {
          Table: {
            TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-registry',
            TableStatus: 'ACTIVE',
            KeySchema: [
              { AttributeName: 'scopeKey', KeyType: 'HASH' },
              { AttributeName: 'candidate', KeyType: 'RANGE' },
            ],
            SSEDescription: {
              Status: reads === 1 ? 'UPDATING' : 'ENABLED',
              SSEType: 'KMS',
              KMSMasterKeyArn: targetKeyArn,
            },
            DeletionProtectionEnabled: true,
          },
        };
      }
      if (args[1] === 'describe-continuous-backups') return {
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: {
            PointInTimeRecoveryStatus: reads === 1 ? 'ENABLING' : 'ENABLED',
          },
        },
      };
      if (args[1] === 'list-tags-of-resource') return {
        Tags: [
          { Key: 'UgonduIdentityDigest', Value: 'a'.repeat(64) },
          { Key: 'ManagedBy', Value: 'UgonduRootBootstrapEngine' },
          { Key: 'Product', Value: 'ugondu' },
        ],
      };
      if (args[1] === 'get-resource-policy') throw new Error('PolicyNotFoundException');
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner, 1, 1000);
    const state = await transport.enableRegistryEncryptionAndPitr({
      tableName: 'ugondu-root-registry',
      kmsKeyArn: targetKeyArn,
      deletionProtectionEnabled: true,
    });
    expect(state.kmsEncrypted).toBe(true);
    expect(state.kmsKeyArn).toBe(targetKeyArn);
    expect(state.pitrEnabled).toBe(true);
    expect(state.deletionProtectionEnabled).toBe(true);
    expect(reads).toBe(2);
  });

  it('creates the first-use registry with AWS-owned default encryption before the KMS lease', async () => {
    const calls: string[][] = [];
    const runner: AwsCliJsonRunner = async (args) => {
      calls.push(args);
      if (args[1] === 'create-table' || args[1] === 'update-table' || args[1] === 'update-continuous-backups') return {};
      if (args[1] === 'describe-table') return {
        Table: {
          TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-registry',
          TableStatus: 'ACTIVE',
          KeySchema: [
            { AttributeName: 'scopeKey', KeyType: 'HASH' },
            { AttributeName: 'candidate', KeyType: 'RANGE' },
          ],
          DeletionProtectionEnabled: true,
        },
      };
      if (args[1] === 'describe-continuous-backups') return {
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' },
        },
      };
      if (args[1] === 'list-tags-of-resource') return {
        Tags: [
          { Key: 'UgonduIdentityDigest', Value: 'a'.repeat(64) },
          { Key: 'ManagedBy', Value: 'UgonduRootBootstrapEngine' },
          { Key: 'Product', Value: 'ugondu' },
        ],
      };
      if (args[1] === 'get-resource-policy') throw new Error('PolicyNotFoundException');
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner, 1, 1000);
    const created = await transport.createRegistryTable({
      tableName: 'ugondu-root-registry',
      ownerIdentityDigest: 'a'.repeat(64),
      managedBy: 'UgonduRootBootstrapEngine',
      deletionProtectionEnabled: true,
      product: 'ugondu',
    });
    expect(created.atRestEncryptionVerified).toBe(true);
    expect(created.kmsEncrypted).toBe(false);
    expect(calls.find((args) => args[1] === 'create-table')).not.toContain('--sse-specification');
    const protectedState = await transport.enableRegistryEncryptionAndPitr({
      tableName: 'ugondu-root-registry',
      deletionProtectionEnabled: true,
    });
    expect(protectedState.atRestEncryptionVerified).toBe(true);
    expect(protectedState.pitrEnabled).toBe(true);
    expect(calls.filter((args) => args[1] === 'update-table').every((args) => !args.includes('--sse-specification'))).toBe(true);
  });

  it('creates and verifies a dedicated symmetric KMS key for DynamoDB encryption', async () => {
    const calls: string[][] = [];
    const policy = { Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: 'kms:Encrypt', Resource: '*' }] };
    const policyJson = JSON.stringify(policy);
    const canonicalize = (value: any): any => Array.isArray(value) ? value.map(canonicalize) :
      value && typeof value === 'object' ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonicalize(value[key])])) : value;
    const policySha = crypto.createHash('sha256').update(JSON.stringify(canonicalize(policy)), 'utf8').digest('hex');
    const runner: AwsCliJsonRunner = async (args) => {
      calls.push(args);
      if (args[1] === 'list-aliases') return { Aliases: [] };
      if (args[1] === 'list-keys') return { Keys: [] };
      if (args[1] === 'create-key') return { KeyMetadata: { KeyId: 'symmetric-key-001' } };
      if (args[1] === 'create-alias') return {};
      if (args[1] === 'describe-key') return {
        KeyMetadata: {
          KeyId: 'symmetric-key-001',
          Arn: 'arn:aws:kms:eu-west-3:971671216490:key/symmetric-key-001',
          Enabled: true,
          KeySpec: 'SYMMETRIC_DEFAULT',
          KeyUsage: 'ENCRYPT_DECRYPT',
          Origin: 'AWS_KMS',
          MultiRegion: false,
        },
      };
      if (args[1] === 'list-resource-tags') return {
        Tags: [
          { TagKey: 'UgonduIdentityDigest', TagValue: 'a'.repeat(64) },
          { TagKey: 'ManagedBy', TagValue: 'UgonduRootBootstrapEngine' },
          { TagKey: 'Product', TagValue: 'ugondu' },
        ],
      };
      if (args[1] === 'get-key-policy') return { Policy: policyJson };
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner);
    const state = await transport.provisionEncryptionKey('alias/ugondu-registry-encryption', {
      ownerIdentityDigest: 'a'.repeat(64),
      managedBy: 'UgonduRootBootstrapEngine',
      keySpec: 'SYMMETRIC_DEFAULT',
      keyUsage: 'ENCRYPT_DECRYPT',
      keyOrigin: 'AWS_KMS',
      multiRegion: false,
      keyPolicySha256: policySha,
      keyPolicyDocument: policyJson,
      product: 'ugondu',
    });
    expect(state.exists).toBe(true);
    expect(state.keySpec).toBe('SYMMETRIC_DEFAULT');
    expect(state.keyUsage).toBe('ENCRYPT_DECRYPT');
    expect(state.keyPolicyVerified).toBe(true);
    expect(calls.find((args) => args[1] === 'create-key')).toContain('SYMMETRIC_DEFAULT');
    expect(calls.find((args) => args[1] === 'create-key')).toContain('ENCRYPT_DECRYPT');
    expect(calls.some((args) => args[1] === 'get-public-key')).toBe(false);
  });

  it('does not accept an existing public or cross-account DynamoDB resource policy', async () => {
    const runner: AwsCliJsonRunner = async (args) => {
      if (args[1] === 'describe-table') return {
        Table: {
          TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-registry',
          TableStatus: 'ACTIVE',
          KeySchema: [
            { AttributeName: 'scopeKey', KeyType: 'HASH' },
            { AttributeName: 'candidate', KeyType: 'RANGE' },
          ],
          SSEDescription: {
            Status: 'ENABLED', SSEType: 'KMS',
            KMSMasterKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/root-key',
          },
          DeletionProtectionEnabled: true,
        },
      };
      if (args[1] === 'describe-continuous-backups') return {
        ContinuousBackupsDescription: {
          PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' },
        },
      };
      if (args[1] === 'list-tags-of-resource') return {
        Tags: [
          { Key: 'UgonduIdentityDigest', Value: 'a'.repeat(64) },
          { Key: 'ManagedBy', Value: 'UgonduRootBootstrapEngine' },
          { Key: 'Product', Value: 'ugondu' },
        ],
      };
      if (args[1] === 'get-resource-policy') return {
        Policy: JSON.stringify({
          Version: '2012-10-17',
          Statement: [{ Effect: 'Allow', Principal: '*', Action: 'dynamodb:*', Resource: '*' }],
        }),
      };
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner);
    const state = await transport.describeRegistryTable('ugondu-root-registry');
    expect(state.exists).toBe(true);
    expect(state.resourcePolicyVerified).toBe(false);
  });

  it('fails closed when DynamoDB ownership-tag read-back is denied', async () => {
    const runner: AwsCliJsonRunner = async (args) => {
      if (args[1] === 'describe-table') return {
        Table: {
          TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-registry',
          TableStatus: 'ACTIVE',
          KeySchema: [
            { AttributeName: 'scopeKey', KeyType: 'HASH' },
            { AttributeName: 'candidate', KeyType: 'RANGE' },
          ],
        },
      };
      if (args[1] === 'describe-continuous-backups') return {};
      if (args[1] === 'get-resource-policy') throw new Error('PolicyNotFoundException');
      if (args[1] === 'list-tags-of-resource') throw new Error('AccessDeniedException: dynamodb:ListTagsOfResource');
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner);
    await expect(transport.describeRegistryTable('ugondu-root-registry'))
      .rejects.toThrow('AccessDeniedException');
  });

  it('recovers an unaliased tagged KMS orphan after CreateKey/CreateAlias interruption without creating a duplicate key, and ignores foreign/wrong-spec keys', async () => {
    const calls: string[][] = [];
    const policy = { Statement: [], Version: '2012-10-17' };
    const policyJson = JSON.stringify(policy);
    const policySha = crypto.createHash('sha256').update(policyJson, 'utf8').digest('hex');
    const runner: AwsCliJsonRunner = async (args) => {
      calls.push(args);
      if (args[1] === 'list-aliases') {
        return { Aliases: [{ AliasName: 'alias/unrelated-app', TargetKeyId: 'key-already-aliased' }] };
      }
      if (args[1] === 'list-keys') {
        return {
          Keys: [
            { KeyId: 'key-already-aliased' },
            { KeyId: 'key-foreign-abac-denied' },
            { KeyId: 'key-symmetric-wrong-spec' },
            { KeyId: 'key-signing-orphan-001' },
          ],
        };
      }
      if (args[1] === 'list-resource-tags') {
        const keyId = args[args.indexOf('--key-id') + 1];
        if (keyId === 'key-foreign-abac-denied') throw new Error('AccessDeniedException: ABAC tag mismatch');
        return {
          Tags: [
            { TagKey: 'UgonduIdentityDigest', TagValue: 'a'.repeat(64) },
            { TagKey: 'UgonduManagedBy', TagValue: 'UgonduRootBootstrapEngine' },
            { TagKey: 'UgonduProduct', TagValue: 'ugondu' },
          ],
        };
      }
      if (args[1] === 'describe-key') {
        const keyId = args[args.indexOf('--key-id') + 1];
        if (keyId === 'key-symmetric-wrong-spec') {
          return {
            KeyMetadata: {
              KeyId: 'key-symmetric-wrong-spec',
              Arn: 'arn:aws:kms:eu-west-3:971671216490:key/key-symmetric-wrong-spec',
              Enabled: true,
              KeyState: 'Enabled',
              KeySpec: 'SYMMETRIC_DEFAULT',
              KeyUsage: 'ENCRYPT_DECRYPT',
              Origin: 'AWS_KMS',
              MultiRegion: false,
            },
          };
        }
        return {
          KeyMetadata: {
            KeyId: 'key-signing-orphan-001',
            Arn: 'arn:aws:kms:eu-west-3:971671216490:key/key-signing-orphan-001',
            Enabled: true,
            KeyState: 'Enabled',
            KeySpec: 'RSA_2048',
            KeyUsage: 'SIGN_VERIFY',
            Origin: 'AWS_KMS',
            MultiRegion: false,
          },
        };
      }
      if (args[1] === 'get-key-policy') return { Policy: policyJson };
      if (args[1] === 'create-alias') return {};
      if (args[1] === 'get-public-key') return { PublicKey: 'AQID' };
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', runner);
    const recovered = await transport.provisionSigningKey('alias/ugondu-root-key', {
      ownerIdentityDigest: 'a'.repeat(64),
      managedBy: 'UgonduRootBootstrapEngine',
      keySpec: 'RSA_2048',
      keyUsage: 'SIGN_VERIFY',
      keyOrigin: 'AWS_KMS',
      multiRegion: false,
      keyPolicySha256: policySha,
      keyPolicyDocument: policyJson,
      product: 'ugondu',
    });
    expect(recovered.exists).toBe(true);
    expect(recovered.keyId).toBe('key-signing-orphan-001');
    expect(calls.some((args) => args[1] === 'create-key')).toBe(false);
    expect(calls.find((args) => args[1] === 'create-alias')).toContain('key-signing-orphan-001');
  });

  it('fails closed with ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS when multiple unaliased KMS orphans match the same target key profile', async () => {
    const policy = { Statement: [], Version: '2012-10-17' };
    const policyJson = JSON.stringify(policy);
    const policySha = crypto.createHash('sha256').update(policyJson, 'utf8').digest('hex');
    const runner: AwsCliJsonRunner = async (args) => {
      if (args[1] === 'list-aliases') return { Aliases: [] };
      if (args[1] === 'list-keys') return { Keys: [{ KeyId: 'key-orphan-1' }, { KeyId: 'key-orphan-2' }] };
      if (args[1] === 'list-resource-tags') {
        return {
          Tags: [
            { TagKey: 'UgonduIdentityDigest', TagValue: 'a'.repeat(64) },
            { TagKey: 'UgonduManagedBy', TagValue: 'UgonduRootBootstrapEngine' },
            { TagKey: 'UgonduProduct', TagValue: 'ugondu' },
          ],
        };
      }
      if (args[1] === 'describe-key') {
        const keyId = args[args.indexOf('--key-id') + 1];
        return {
          KeyMetadata: {
            KeyId: keyId,
            Arn: `arn:aws:kms:eu-west-3:971671216490:key/${keyId}`,
            Enabled: true,
            KeyState: 'Enabled',
            KeySpec: 'RSA_2048',
            KeyUsage: 'SIGN_VERIFY',
            Origin: 'AWS_KMS',
            MultiRegion: false,
          },
        };
      }
      if (args[1] === 'get-key-policy') return { Policy: policyJson };
      throw new Error(`UNEXPECTED_AWS_COMMAND:${args.join(' ')}`);
    };
    const awsTransport = new AwsCliRootBootstrapTransport('eu-west-3', runner);
    await expect(awsTransport.provisionSigningKey('alias/ugondu-root-key', {
      ownerIdentityDigest: 'a'.repeat(64),
      managedBy: 'UgonduRootBootstrapEngine',
      keySpec: 'RSA_2048',
      keyUsage: 'SIGN_VERIFY',
      keyOrigin: 'AWS_KMS',
      multiRegion: false,
      keyPolicySha256: policySha,
      keyPolicyDocument: policyJson,
      product: 'ugondu',
    })).rejects.toThrow('KMS_ORPHAN_AMBIGUOUS');

    // Verify RootBootstrapEngine maps KMS_ORPHAN_AMBIGUOUS to ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS and releases lease
    const engineTransport = createInMemoryRootTransport();
    engineTransport.provisionSigningKey = async () => {
      throw new Error('KMS_ORPHAN_AMBIGUOUS:alias/ugondu-root:count=2:keyIds=k1,k2');
    };
    const res = await RootBootstrapEngine.execute(baseInput, engineTransport);
    expect(res.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(res.errorCode).toBe('ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS');
    expect(res.temporaryPrivilegesRevoked).toBe(true);
  });

  it('fences a delayed stale worker before IAM attachment or KMS signing if its lease is superseded, while still revoking any attached temporary grant', async () => {
    const eventsBeforeAttach: string[] = [];
    const fencedBeforeAttach = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      loseLeaseAtCallIndex: 4, // 1: signing key, 2: encryption key, 3: bind registry CMK, 4: before IAM attach
      onEvent: (e) => eventsBeforeAttach.push(e),
    }));
    expect(fencedBeforeAttach.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(fencedBeforeAttach.errorCode).toBe('ROOT_BOOTSTRAP_LEASE_FENCING_LOST');
    expect(fencedBeforeAttach.temporaryPrivilegesRevoked).toBe(true);
    expect(fencedBeforeAttach.signedEvidence).toBeUndefined();

    let revokedAfterFence = false;
    const fencedBeforeSign = await RootBootstrapEngine.execute(baseInput, createInMemoryRootTransport({
      loseLeaseAtCallIndex: 5, // 5: after IAM attach, immediately before kms:Sign
      onRevoke: () => { revokedAfterFence = true; },
    }));
    expect(fencedBeforeSign.status).toBe('ROOT_BOOTSTRAP_FAILED');
    expect(fencedBeforeSign.errorCode).toBe('ROOT_BOOTSTRAP_LEASE_FENCING_LOST');
    expect(revokedAfterFence).toBe(true);
    expect(fencedBeforeSign.temporaryPrivilegesRevoked).toBe(true);
    expect(fencedBeforeSign.signedEvidence).toBeUndefined();
  });

});
