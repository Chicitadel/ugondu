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
        ACCOUNT_ID: '971671216490',
        AWS_REGION: 'eu-west-3',
        ROOT_IDENTITY_DIGEST: names.identityDigest,
        ROOT_BOOTSTRAP_ROLE_NAME: names.bootstrapAuthorityRoleName,
        ROOT_BOOTSTRAP_POLICY_NAME: names.bootstrapAuthorityPolicyName,
        ROOT_REGISTRY_TABLE_NAME: names.registryTableName,
        ROOT_KMS_ALIAS_NAME: names.kmsAliasName.replace(/^alias\//, ''),
        CALLER_PRINCIPAL_ARN: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      };
      for (const [k, v] of Object.entries(vars)) raw = raw.split(`\${${k}}`).join(v);
      return JSON.parse(raw);
    };
    const trustDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-role-trust-policy.template.json');
    const execDoc = renderTpl('policy-packs/aws/cor/bootstrap/root-bootstrap-execution-role-policy.template.json');

    const transport = new AwsCliRootBootstrapTransport('eu-west-3', async (args) => {
      calls.push(args.slice(0, 2).join(' '));
      const cmd = `${args[0]} ${args[1]}`;
      if (cmd === 'sts get-caller-identity') return { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' };
      if (cmd === 'iam get-role') return { Role: { Arn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`, AssumeRolePolicyDocument: trustDoc } };
      if (cmd === 'iam list-role-tags') return { Tags: [{ Key: 'ManagedBy', Value: 'ugondu' }, { Key: 'Product', Value: 'ugondu' }] };
      if (cmd === 'iam list-attached-role-policies') {
        return { AttachedPolicies: attached ? [{ PolicyArn: `arn:aws:iam::971671216490:policy/${names.bootstrapAuthorityPolicyName}` }] : [] };
      }
      if (cmd === 'iam list-role-policies') return { PolicyNames: [] };
      if (cmd === 'iam get-policy') return { Policy: { DefaultVersionId: 'v1' } };
      if (cmd === 'iam get-policy-version') return { PolicyVersion: { Document: execDoc } };
      if (cmd === 'iam simulate-principal-policy') return { EvaluationResults: [] };
      if (cmd === 'iam attach-role-policy') { attached = true; return {}; }
      if (cmd === 'iam detach-role-policy') { attached = false; return {}; }
      if (cmd === 'sts assume-role') return { Credentials: { AccessKeyId: 'ASIA1', SecretAccessKey: 'sec1', SessionToken: 'tok1' } };
      if (cmd === 'kms describe-key') throw new Error('NotFoundException');
      if (cmd === 'dynamodb describe-table') throw new Error('ResourceNotFoundException');
      return {};
    });

    const auth = await transport.verifyRootAuthority({
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      bootstrapAuthorityRoleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      bootstrapAuthorityPolicyArn: `arn:aws:iam::971671216490:policy/${names.bootstrapAuthorityPolicyName}`,
      bootstrapAuthorityPolicySha256: digests.bootstrapAuthorityPolicySha256,
      callerActivationPolicySha256: digests.callerActivationPolicySha256,
      callerProvisionerPolicySha256: digests.callerProvisionerPolicySha256,
      bootstrapAuthorityTrustPolicySha256: digests.bootstrapAuthorityTrustPolicySha256,
      requiredCallerActions: [],
      requiredRoleActions: [],
    });
    expect(auth.authorized).toBe(true);
    expect(auth.roleOwnershipVerified).toBe(true);
    expect(auth.trustPolicyVerified).toBe(true);
    expect(auth.policyDigestVerified).toBe(true);
    expect(auth.policyAlreadyAttached).toBe(false);

    const granted = await transport.ensureMinimumBootstrapAuthority({
      roleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      policyArn: `arn:aws:iam::971671216490:policy/${names.bootstrapAuthorityPolicyName}`,
      policySha256: digests.bootstrapAuthorityPolicySha256,
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      tableArn: `arn:aws:dynamodb:eu-west-3:971671216490:table/${names.registryTableName}`,
      kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/key-1',
      temporaryGrantName: names.temporaryGrantName,
      ownerIdentityDigest: names.identityDigest,
      managedBy: 'ugondu',
    });
    expect(granted.temporaryGrantAttached).toBe(true);

    const revoked = await transport.revokeTemporaryBootstrapGrant({
      roleArn: `arn:aws:iam::971671216490:role/${names.bootstrapAuthorityRoleName}`,
      policyArn: `arn:aws:iam::971671216490:policy/${names.bootstrapAuthorityPolicyName}`,
      temporaryGrantName: names.temporaryGrantName,
    });
    expect(revoked.revoked).toBe(true);
    expect(revoked.readBackStillAttached).toBe(false);

    const keyState = await transport.describeSigningKey(names.kmsAliasName);
    expect(keyState.exists).toBe(false);
    const tableState = await transport.describeRegistryTable(names.registryTableName);
    expect(tableState.exists).toBe(false);
    expect(calls).toContain('sts assume-role');
  });
});
