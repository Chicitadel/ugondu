/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / AWS Root Transport & Detached Bundle Signature Tests
 * File           : aws-root-transport-and-bundle-sig.spec.ts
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

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import {
  AwsCliRootBootstrapTransport,
  RootBootstrapEngine,
  UniversalBootstrapRuntime,
} from '../continuity';

describe('AwsCliRootBootstrapTransport & Detached Bundle Signature Verification', () => {
  const repoRoot = UniversalBootstrapRuntime.resolveRepositoryRoot();

  it('verifies detached RSA-PSS signature over the complete bootstrap bundle and rejects tampered signatures', () => {
    const { manifestDigest } = UniversalBootstrapRuntime.computeBundleArtifactManifestDigest(repoRoot);
    expect(manifestDigest).toMatch(/^[a-f0-9]{64}$/);

    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' }).toString();
    const sig = crypto
      .sign('sha256', Buffer.from(manifestDigest, 'utf8'), {
        key: privateKey,
        padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
        saltLength: 32,
      })
      .toString('base64');

    const ok = UniversalBootstrapRuntime.verifyDetachedBundleSignature({
      signatureBase64: sig,
      publicKeyPem,
      customRootDir: repoRoot,
    });
    expect(ok.valid).toBe(true);
    expect(ok.manifestDigest).toBe(manifestDigest);

    const bad = UniversalBootstrapRuntime.verifyDetachedBundleSignature({
      signatureBase64: Buffer.from('tampered').toString('base64'),
      publicKeyPem,
      customRootDir: repoRoot,
    });
    expect(bad.valid).toBe(false);
    expect(bad.reason).toBe('BUNDLE_SIGNATURE_INVALID');

    const prevKey = process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM;
    const prevSig = process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64;
    try {
      process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = publicKeyPem;
      process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64 = sig;
      expect(() => UniversalBootstrapRuntime.loadUniversalBootstrapBundle(repoRoot)).not.toThrow();

      process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64 = Buffer.from('tampered').toString('base64');
      expect(() => UniversalBootstrapRuntime.loadUniversalBootstrapBundle(repoRoot)).toThrow('BUNDLE_SIGNATURE_INVALID');
      const prevNodeEnv = process.env.NODE_ENV;
      delete process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM;
      expect(() => UniversalBootstrapRuntime.loadUniversalBootstrapBundle(repoRoot, { requireDetachedSignature: true })).toThrow('BUNDLE_TRUST_ANCHOR_MISSING');
      process.env.NODE_ENV = 'production';
      expect(() => UniversalBootstrapRuntime.loadUniversalBootstrapBundle(repoRoot)).toThrow('BUNDLE_TRUST_ANCHOR_MISSING');
      if (prevNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = prevNodeEnv;
    } finally {
      if (prevKey === undefined) delete process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM;
      else process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = prevKey;
      if (prevSig === undefined) delete process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64;
      else process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64 = prevSig;
    }
  });

  it('exercises AwsCliRootBootstrapTransport authority verification, KMS/DynamoDB describe, attach/assume/detach, and readback', async () => {
    const calls: string[] = [];
    let attached = false;
    const names = RootBootstrapEngine.deriveRootResourceNames({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      organizationNamespace: 'airroofers',
      transactionId: 'tx-aws-transport-001',
    });
    const digests = RootBootstrapEngine.deriveRootBootstrapPolicyDigests({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      organizationNamespace: 'airroofers',
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      transactionId: 'tx-aws-transport-001',
      customRootDir: repoRoot,
    });
    const renderTpl = (relPath: string) => {
      let raw = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
      const vars: Record<string, string> = {
        ACCOUNT_ID: '971671216490', AWS_REGION: 'eu-west-3', ROOT_IDENTITY_DIGEST: names.identityDigest,
        ROOT_BOOTSTRAP_ROLE_NAME: names.bootstrapAuthorityRoleName, ROOT_BOOTSTRAP_POLICY_NAME: names.bootstrapAuthorityPolicyName,
        ROOT_REGISTRY_TABLE_NAME: names.registryTableName, ROOT_KMS_ALIAS_NAME: names.kmsAliasName.replace(/^alias\//, ''),
        ROOT_DYNAMODB_ENCRYPTION_KMS_ALIAS_NAME: names.registryEncryptionKmsAliasName.replace(/^alias\//, ''),
        CALLER_PRINCIPAL_ARN: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      };
      for (const [k, v] of Object.entries(vars)) raw = raw.split(`\${${k}}`).join(v);
      return JSON.parse(raw);
    };
    const trustDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-role-trust-policy.template.json');
    const execDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-execution-role-policy.template.json');
    const actDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-caller-activation-policy.template.json');
    const provDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json');
    const kmsDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-kms-key-policy.template.json');
    const execArn = `arn:aws:iam::971671216490:policy/${names.bootstrapAuthorityPolicyName}`;
    const actArn = 'arn:aws:iam::971671216490:policy/CallerActivation';
    const provArn = 'arn:aws:iam::971671216490:policy/CallerProvisioner';

    const transport = new AwsCliRootBootstrapTransport('eu-west-3', async (args) => {
      calls.push(args.slice(0, 2).join(' '));
      const cmd = `${args[0]} ${args[1]}`;
      if (cmd === 'sts get-caller-identity') return { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' };
      if (cmd === 'iam get-user') return { User: { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest', PermissionsBoundary: { PermissionsBoundaryArn: 'arn:aws:iam::971671216490:policy/CallerBoundary' } } };
      if (cmd === 'iam get-role') return { Role: { Arn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`, AssumeRolePolicyDocument: trustDoc } };
      if (cmd === 'iam list-role-tags') return { Tags: [{ Key: 'ManagedBy', Value: 'ugondu' }, { Key: 'Product', Value: 'ugondu' }] };
      if (cmd === 'iam list-attached-role-policies') {
        return { AttachedPolicies: attached ? [{ PolicyArn: execArn }] : [] };
      }
      if (cmd === 'iam list-attached-user-policies') {
        return { AttachedPolicies: [{ PolicyArn: actArn }, { PolicyArn: provArn }] };
      }
      if (cmd === 'iam list-role-policies') return { PolicyNames: [] };
      if (cmd === 'iam get-policy') return { Policy: { DefaultVersionId: 'v1' } };
      if (cmd === 'iam get-policy-version') {
        const arnIdx = args.indexOf('--policy-arn');
        const pArn = arnIdx >= 0 ? args[arnIdx + 1] : '';
        if (pArn === actArn) return { PolicyVersion: { Document: actDoc } };
        if (pArn === provArn) return { PolicyVersion: { Document: provDoc } };
        if (pArn === 'arn:aws:iam::971671216490:policy/CallerBoundary') return { PolicyVersion: { Document: { Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: '*', Resource: '*' }] } } };
        return { PolicyVersion: { Document: execDoc } };
      }
      if (cmd === 'iam simulate-principal-policy') {
        const actIdx = args.indexOf('--action-names');
        const actionNames = actIdx >= 0 ? args.slice(actIdx + 1).filter((a) => !a.startsWith('--')) : [];
        return { EvaluationResults: actionNames.map((a) => ({ EvalActionName: a, EvalDecision: 'allowed' })) };
      }
      if (cmd === 'iam attach-role-policy') { attached = true; return {}; }
      if (cmd === 'iam detach-role-policy') { attached = false; return {}; }
      if (cmd === 'sts assume-role') return { Credentials: { AccessKeyId: 'ASIA1', SecretAccessKey: 'sec1', SessionToken: 'tok1' } };
      if (cmd === 'kms describe-key') throw new Error('NotFoundException');
      if (cmd === 'kms create-key') return { KeyMetadata: { KeyId: 'key-new-1' } };
      if (cmd === 'kms put-key-policy') return {};
      if (cmd === 'kms create-alias') return {};
      if (cmd === 'kms sign') return { Signature: Buffer.from('sig-1').toString('base64') };
      if (cmd === 'dynamodb describe-table') throw new Error('ResourceNotFoundException');
      return {};
    });

    const auth = await transport.verifyRootAuthority({
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      bootstrapAuthorityRoleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      bootstrapAuthorityPolicyArn: execArn,
      bootstrapAuthorityPolicySha256: digests.bootstrapAuthorityPolicySha256,
      callerActivationPolicySha256: digests.callerActivationPolicySha256,
      callerProvisionerPolicySha256: digests.callerProvisionerPolicySha256,
      bootstrapAuthorityTrustPolicySha256: digests.bootstrapAuthorityTrustPolicySha256,
      requiredCallerActions: ['sts:GetCallerIdentity'],
      requiredRoleActions: ['kms:Sign'],
    });
    expect(auth.authorized).toBe(true);
    expect(auth.roleOwnershipVerified).toBe(true);
    expect(auth.trustPolicyVerified).toBe(true);
    expect(auth.policyDigestVerified).toBe(true);
    expect(auth.policyAlreadyAttached).toBe(false);

    const granted = await transport.ensureMinimumBootstrapAuthority({
      roleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      policyArn: execArn,
      policySha256: digests.bootstrapAuthorityPolicySha256,
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      tableArn: `arn:aws:dynamodb:eu-west-3:971671216490:table/${names.registryTableName}`,
      kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-1',
      temporaryGrantName: names.temporaryGrantName,
      ownerIdentityDigest: names.identityDigest,
      managedBy: 'ugondu',
    });
    expect(granted.temporaryGrantAttached).toBe(true);
    expect(granted.trustPolicyVerified).toBe(true);
    expect(granted.policyDigestVerified).toBe(true);

    // UG-COR-BOOT-008: session-bound signing rejects unknown sessionKey and succeeds with exact sessionKey
    await expect(transport.signDigest('key-1', 'abc', 'wrong-session')).rejects.toThrow('ROOT_BOOTSTRAP_SESSION_CREDENTIALS_MISSING');
    const signed = await transport.signDigest('key-1', 'abc', names.temporaryGrantName);
    expect(signed.algorithm).toBe('RSASSA_PSS_SHA_256');

    const revoked = await transport.revokeTemporaryBootstrapGrant({
      roleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      policyArn: execArn,
      temporaryGrantName: names.temporaryGrantName,
    });
    expect(revoked.revoked).toBe(true);
    expect(revoked.readBackStillAttached).toBe(false);

    const keyState = await transport.describeSigningKey(names.kmsAliasName);
    expect(keyState.exists).toBe(false);
    const tableState = await transport.describeRegistryTable(names.registryTableName);
    expect(tableState.exists).toBe(false);
    expect(calls).toContain('sts assume-role');
    expect(calls).toContain('iam get-user');
    expect(kmsDoc).toBeDefined();
  });

  it('UG-COR-BOOT-006: fails closed when IAM SimulatePrincipalPolicy returns empty EvaluationResults', async () => {
    const names = RootBootstrapEngine.deriveRootResourceNames({
      accountId: '971671216490', region: 'eu-west-3', environment: 'staging',
      organizationNamespace: 'airroofers', transactionId: 'tx-aws-sim-empty-001',
    });
    const digests = RootBootstrapEngine.deriveRootBootstrapPolicyDigests({
      accountId: '971671216490', region: 'eu-west-3', environment: 'staging', organizationNamespace: 'airroofers',
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest', transactionId: 'tx-aws-sim-empty-001', customRootDir: repoRoot,
    });
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', async (args) => {
      const cmd = `${args[0]} ${args[1]}`;
      if (cmd === 'sts get-caller-identity') return { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' };
      if (cmd === 'iam get-role') return { Role: { Arn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`, AssumeRolePolicyDocument: {} } };
      if (cmd === 'iam list-role-tags') return { Tags: [] };
      if (cmd === 'iam list-attached-role-policies' || cmd === 'iam list-attached-user-policies') return { AttachedPolicies: [] };
      if (cmd === 'iam list-role-policies') return { PolicyNames: [] };
      if (cmd === 'iam get-policy') return { Policy: { DefaultVersionId: 'v1' } };
      if (cmd === 'iam get-policy-version') return { PolicyVersion: { Document: {} } };
      if (cmd === 'iam simulate-principal-policy') return { EvaluationResults: [] };
      return {};
    });

    const res = await transport.verifyRootAuthority({
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      bootstrapAuthorityRoleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      bootstrapAuthorityPolicyArn: `arn:aws:iam::971671216490:policy/${names.bootstrapAuthorityPolicyName}`,
      bootstrapAuthorityPolicySha256: digests.bootstrapAuthorityPolicySha256,
      callerActivationPolicySha256: digests.callerActivationPolicySha256,
      callerProvisionerPolicySha256: digests.callerProvisionerPolicySha256,
      bootstrapAuthorityTrustPolicySha256: digests.bootstrapAuthorityTrustPolicySha256,
      requiredCallerActions: ['dynamodb:CreateTable'],
      requiredRoleActions: ['kms:Sign'],
    });
    expect(res.authorized).toBe(false);
    expect(res.missingActions).toContain('dynamodb:CreateTable');
    expect(res.missingActions).toContain('role:kms:Sign');
  });

  it('UG-COR-BOOTSTRAP-IAM-002..004: passes trust-aligned session tags, target simulation contexts, and fail-closed KMS alias absence checks', async () => {
    const names = RootBootstrapEngine.deriveRootResourceNames({
      accountId: '971671216490', region: 'eu-west-3', environment: 'staging',
      organizationNamespace: 'airroofers', transactionId: 'tx-aws-iam-closure-001',
    });
    const digests = RootBootstrapEngine.deriveRootBootstrapPolicyDigests({
      accountId: '971671216490', region: 'eu-west-3', environment: 'staging', organizationNamespace: 'airroofers',
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest', transactionId: 'tx-aws-iam-closure-001', customRootDir: repoRoot,
    });
    const renderTpl = (relPath: string): unknown => {
      let raw = fs.readFileSync(path.join(repoRoot, relPath), 'utf8');
      const vars: Record<string, string> = {
        ACCOUNT_ID: '971671216490', AWS_REGION: 'eu-west-3', ROOT_IDENTITY_DIGEST: names.identityDigest,
        ROOT_BOOTSTRAP_ROLE_NAME: names.bootstrapAuthorityRoleName, ROOT_BOOTSTRAP_POLICY_NAME: names.bootstrapAuthorityPolicyName,
        ROOT_REGISTRY_TABLE_NAME: names.registryTableName, ROOT_KMS_ALIAS_NAME: names.kmsAliasName.replace(/^alias\//, ''),
        ROOT_DYNAMODB_ENCRYPTION_KMS_ALIAS_NAME: names.registryEncryptionKmsAliasName.replace(/^alias\//, ''),
        CALLER_PRINCIPAL_ARN: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      };
      for (const [k, v] of Object.entries(vars)) raw = raw.split(`\${${k}}`).join(v);
      return JSON.parse(raw);
    };
    const trustDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-role-trust-policy.template.json');
    const execDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-execution-role-policy.template.json');
    const actDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-caller-activation-policy.template.json');
    const provDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json');
    const execArn = `arn:aws:iam::971671216490:policy/${names.bootstrapAuthorityPolicyName}`;
    const actArn = 'arn:aws:iam::971671216490:policy/CallerActivation';
    const provArn = 'arn:aws:iam::971671216490:policy/CallerProvisioner';

    const simCalls: string[][] = [];
    let assumeRoleArgs: string[] = [];
    let aliasExistsInList = false;

    const transport = new AwsCliRootBootstrapTransport('eu-west-3', async (args) => {
      const cmd = `${args[0]} ${args[1]}`;
      if (cmd === 'sts get-caller-identity') return { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' };
      if (cmd === 'iam get-user') return { User: { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' } };
      if (cmd === 'iam get-role') return { Role: { Arn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`, AssumeRolePolicyDocument: trustDoc } };
      if (cmd === 'iam list-role-tags') return { Tags: [{ Key: 'UgonduManagedBy', Value: 'UgonduRootBootstrapEngine' }, { Key: 'UgonduProduct', Value: 'ugondu' }, { Key: 'UgonduIdentityDigest', Value: names.identityDigest }] };
      if (cmd === 'iam list-attached-role-policies') return { AttachedPolicies: args.includes(names.bootstrapAuthorityRoleName) && assumeRoleArgs.length === 0 ? [] : [{ PolicyArn: execArn }] };
      if (cmd === 'iam list-attached-user-policies') return { AttachedPolicies: [{ PolicyArn: actArn }, { PolicyArn: provArn }] };
      if (cmd === 'iam list-role-policies') return { PolicyNames: [] };
      if (cmd === 'iam get-policy') return { Policy: { DefaultVersionId: 'v1' } };
      if (cmd === 'iam get-policy-version') {
        const pArn = args[args.indexOf('--policy-arn') + 1];
        if (pArn === actArn) return { PolicyVersion: { Document: actDoc } };
        if (pArn === provArn) return { PolicyVersion: { Document: provDoc } };
        return { PolicyVersion: { Document: execDoc } };
      }
      if (cmd === 'iam simulate-principal-policy') {
        simCalls.push(args);
        const actIdx = args.indexOf('--action-names');
        const actionNames = actIdx >= 0 ? args.slice(actIdx + 1).filter((a) => !a.startsWith('--')) : [];
        return { EvaluationResults: actionNames.map((a) => ({ EvalActionName: a, EvalDecision: 'allowed' })) };
      }
      if (cmd === 'iam attach-role-policy') { assumeRoleArgs = ['attaching']; return {}; }
      if (cmd === 'sts assume-role') {
        assumeRoleArgs = args;
        return { Credentials: { AccessKeyId: 'ASIA2', SecretAccessKey: 'sec2', SessionToken: 'tok2' } };
      }
      if (cmd === 'kms describe-key') throw new Error('AccessDeniedException: alias is not yet tagged');
      if (cmd === 'kms list-aliases') {
        return { Aliases: aliasExistsInList ? [{ AliasName: names.kmsAliasName, TargetKeyId: 'foreign-key' }] : [] };
      }
      return {};
    });

    const auth = await transport.verifyRootAuthority({
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      bootstrapAuthorityRoleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      bootstrapAuthorityPolicyArn: execArn,
      bootstrapAuthorityPolicySha256: digests.bootstrapAuthorityPolicySha256,
      callerActivationPolicySha256: digests.callerActivationPolicySha256,
      callerProvisionerPolicySha256: digests.callerProvisionerPolicySha256,
      bootstrapAuthorityTrustPolicySha256: digests.bootstrapAuthorityTrustPolicySha256,
      expectedIdentityDigest: names.identityDigest,
      expectedTableName: names.registryTableName,
      expectedSigningAliasName: names.kmsAliasName,
      expectedEncryptionAliasName: names.registryEncryptionKmsAliasName,
      requiredCallerActions: ['sts:AssumeRole', 'dynamodb:CreateTable', 'kms:CreateKey', 'kms:CreateAlias'],
      requiredRoleActions: ['kms:Sign'],
    });
    expect(auth.authorized).toBe(true);
    expect(simCalls.some((c) => c.includes('--resource-arns') && c.includes('--context-entries'))).toBe(true);
    expect(simCalls.some((c) => c.some((arg) => arg.includes(names.registryTableName)))).toBe(true);

    await transport.ensureMinimumBootstrapAuthority({
      roleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      policyArn: execArn,
      policySha256: digests.bootstrapAuthorityPolicySha256,
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      tableArn: `arn:aws:dynamodb:eu-west-3:971671216490:table/${names.registryTableName}`,
      kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-1',
      temporaryGrantName: names.temporaryGrantName,
      ownerIdentityDigest: names.identityDigest,
      managedBy: 'UgonduRootBootstrapEngine',
    });
    expect(assumeRoleArgs).toContain(`Key=UgonduTransactionId,Value=${names.temporaryGrantName}`);
    expect(assumeRoleArgs).toContain('Key=UgonduCOR,Value=true');
    expect(assumeRoleArgs.some((a) => a.includes('UgonduIdentityDigest'))).toBe(false);

    // Absent alias with ABAC AccessDeniedException resolves to exists: false
    const absentKey = await transport.describeSigningKey(names.kmsAliasName);
    expect(absentKey.exists).toBe(false);
    const absentEncKey = await transport.describeEncryptionKey(names.registryEncryptionKmsAliasName);
    expect(absentEncKey.exists).toBe(false);

    // Present foreign alias with ABAC AccessDeniedException rethrows fail-closed
    aliasExistsInList = true;
    await expect(transport.describeSigningKey(names.kmsAliasName)).rejects.toThrow('AccessDeniedException');
  });

  it('UG-COR-BOOTSTRAP-TRANSPORT-006: retries transient IAM-to-KMS session AccessDenied on signDigest and separates DynamoDB SSE from DeletionProtection', async () => {
    let signAttempts = 0;
    const updateTableCalls: string[][] = [];
    let pitrCalls = 0;
    const transport = new AwsCliRootBootstrapTransport('eu-west-3', async (args) => {
      const cmd = `${args[0]} ${args[1]}`;
      if (cmd === 'iam attach-role-policy') return {};
      if (cmd === 'iam list-attached-role-policies') return { AttachedPolicies: [{ PolicyArn: 'arn:aws:iam::971671216490:policy/p1' }] };
      if (cmd === 'iam list-role-policies') return { PolicyNames: [] };
      if (cmd === 'iam get-role') return { Role: { AssumeRolePolicyDocument: { Principal: { AWS: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' } } } };
      if (cmd === 'iam get-policy') return { Policy: { DefaultVersionId: 'v1' } };
      if (cmd === 'iam get-policy-version') return { PolicyVersion: { Document: { Version: '2012-10-17' } } };
      if (cmd === 'sts assume-role') return { Credentials: { AccessKeyId: 'ASIA3', SecretAccessKey: 'sec3', SessionToken: 'tok3' } };
      if (cmd === 'kms sign') {
        signAttempts += 1;
        if (signAttempts < 3) throw new Error('AccessDeniedException: IAM attachment propagating to regional KMS');
        return { Signature: Buffer.from('sig-propagated').toString('base64') };
      }
      if (cmd === 'dynamodb update-table') {
        updateTableCalls.push(args);
        if (args.includes('--deletion-protection-enabled')) {
          throw new Error('ValidationException: Table DeletionProtection is already enabled; nothing to update');
        }
        return {};
      }
      if (cmd === 'dynamodb update-continuous-backups') {
        pitrCalls += 1;
        if (pitrCalls === 1) throw new Error('TableInUseException: Table is being updated');
        return {};
      }
      if (cmd === 'dynamodb describe-table') {
        return {
          Table: {
            TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/t1',
            TableStatus: 'ACTIVE',
            KeySchema: [{ AttributeName: 'scopeKey', KeyType: 'HASH' }, { AttributeName: 'candidate', KeyType: 'RANGE' }],
            SSEDescription: { Status: 'ENABLED', SSEType: 'KMS', KMSMasterKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/k-enc' },
            DeletionProtectionEnabled: true,
          },
        };
      }
      if (cmd === 'dynamodb describe-continuous-backups') {
        return { ContinuousBackupsDescription: { PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' } } };
      }
      if (cmd === 'dynamodb list-tags-of-resource') return { Tags: [] };
      if (cmd === 'dynamodb get-resource-policy') throw new Error('PolicyNotFoundException');
      return {};
    }, 1, 2000);

    const docSha = crypto.createHash('sha256').update(JSON.stringify({ Version: '2012-10-17' }), 'utf8').digest('hex');
    await transport.ensureMinimumBootstrapAuthority({
      roleArn: 'arn:aws:iam::971671216490:role/r1',
      policyArn: 'arn:aws:iam::971671216490:policy/p1',
      policySha256: docSha,
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      tableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/t1',
      kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/k1',
      temporaryGrantName: 'tx-prop-001',
      ownerIdentityDigest: '0'.repeat(64),
      managedBy: 'UgonduRootBootstrapEngine',
    });

    const sig = await transport.signDigest('k1', 'deadbeef', 'tx-prop-001');
    expect(signAttempts).toBe(3);
    expect(sig.algorithm).toBe('RSASSA_PSS_SHA_256');

    await transport.enableRegistryEncryptionAndPitr({ tableName: 't1', deletionProtectionEnabled: true });
    const encState = await transport.enableRegistryEncryptionAndPitr({
      tableName: 't1',
      kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/k-enc',
      deletionProtectionEnabled: true,
    });
    expect(encState.kmsEncrypted).toBe(true);
    expect(encState.resourcePolicyVerified).toBe(true);
    expect(encState.resourcePolicyState).toBe('ABSENT_POLICY_NOT_FOUND_CONFIRMED');
    expect(encState.resourcePolicyRawOutcome).toBe('PolicyNotFoundException');
    expect(encState.resourcePolicyCheckAttempts).toBe(2);
    expect(encState.accessBoundaryMode).toBe('SAME_ACCOUNT_IDENTITY_AND_KMS_KEY_POLICY_ONLY');
    expect(pitrCalls).toBe(3);
    const sseCall = updateTableCalls.find((c) => c.includes('--sse-specification'));
    expect(sseCall).toBeDefined();
    expect(sseCall).not.toContain('--deletion-protection-enabled');

    // UG-COR-BOOTSTRAP-RESPOL-008: unexpected attached DynamoDB resource policy fails closed and records SHA-256 digest
    const unexpectedPolicyTransport = new AwsCliRootBootstrapTransport('eu-west-3', async (args) => {
      const cmd = `${args[0]} ${args[1]}`;
      if (cmd === 'dynamodb describe-table') {
        return { Table: { TableArn: 'arn:aws:dynamodb:eu-west-3:971671216490:table/t-pol', TableStatus: 'ACTIVE', KeySchema: [{ AttributeName: 'scopeKey', KeyType: 'HASH' }, { AttributeName: 'candidate', KeyType: 'RANGE' }], SSEDescription: { Status: 'ENABLED', SSEType: 'KMS', KMSMasterKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/k-enc' }, DeletionProtectionEnabled: true } };
      }
      if (cmd === 'dynamodb describe-continuous-backups') return { ContinuousBackupsDescription: { PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' } } };
      if (cmd === 'dynamodb list-tags-of-resource') return { Tags: [] };
      if (cmd === 'dynamodb get-resource-policy') return { Policy: JSON.stringify({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Principal: '*', Action: 'dynamodb:*', Resource: '*' }] }) };
      return {};
    }, 1, 2000);
    const rejectedPolState = await unexpectedPolicyTransport.describeRegistryTable('t-pol');
    expect(rejectedPolState.resourcePolicyVerified).toBe(false);
    expect(rejectedPolState.resourcePolicyState).toBe('REJECTED_UNEXPECTED_POLICY');
    expect(rejectedPolState.resourcePolicyRawOutcome).toMatch(/^POLICY_PRESENT_SHA256:[a-f0-9]{64}$/);
    expect(rejectedPolState.accessBoundaryMode).toBe('UNQUALIFIED_RESOURCE_POLICY_PRESENT');

    // UG-COR-BOOTSTRAP-KMS-LOCKOUT-007: refuses --bypass-policy-lockout-safety-check when account root admin statement is absent
    await expect(
      transport.provisionSigningKey('alias/ugondu-lockout-guard', {
        ownerIdentityDigest: '0'.repeat(64),
        managedBy: 'UgonduRootBootstrapEngine',
        keySpec: 'RSA_2048',
        keyUsage: 'SIGN_VERIFY',
        keyOrigin: 'AWS_KMS',
        multiRegion: false,
        keyPolicySha256: '0'.repeat(64),
        keyPolicyDocument: JSON.stringify({
          Version: '2012-10-17',
          Statement: [{ Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::971671216490:role/OnlyRole' }, Action: 'kms:Sign', Resource: '*' }],
        }),
        product: 'ugondu',
      }),
    ).rejects.toThrow('KMS_KEY_POLICY_ROOT_ADMIN_STATEMENT_MISSING');
  });
});
