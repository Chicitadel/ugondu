/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Live AWS IAM Readback & KMS Asymmetric Attestation Adapter
 * File           : AwsLiveIamAttestationAdapter.ts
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

import { execFile } from 'child_process';
import * as crypto from 'crypto';
import { promisify } from 'util';
import { PermissionClosureEngine } from './PermissionClosureEngine';
import type {
  EffectiveIamEvaluationInput,
  EffectiveIamEvaluationResult,
  EffectiveIamPolicyDocument,
  PlannedCloudOperation,
} from './UniversalBootstrapTypes';

type LiveAuthorityReceipt = NonNullable<EffectiveIamEvaluationInput['authorityReceipt']>;

const execFileAsync = promisify(execFile);

export interface AuthorityReceiptSigner {
  sign(payload: string): Promise<{ signature: string; keyId: string }>;
}

/** Uses a dedicated asymmetric AWS KMS SIGN_VERIFY key; private key material never enters Ugondu. */
export class AwsCliKmsAuthorityReceiptSigner implements AuthorityReceiptSigner {
  constructor(private readonly keyId = process.env.UGONDU_AUTHORITY_ATTESTATION_KEY_ID, private readonly region = process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION) {
    if (!keyId || !region) throw new Error('AWS_KMS_AUTHORITY_SIGNER_CONFIGURATION_MISSING');
  }

  public async sign(payload: string): Promise<{ signature: string; keyId: string }> {
    const { stdout } = await execFileAsync('aws', [
      'kms', 'sign', '--key-id', this.keyId!, '--region', this.region!,
      '--message', Buffer.from(payload, 'utf8').toString('base64'),
      '--message-type', 'RAW', '--signing-algorithm', 'RSASSA_PSS_SHA_256', '--output', 'json',
    ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
    const response = JSON.parse(stdout || '{}') as { KeyId?: string; Signature?: string };
    if (response.KeyId !== this.keyId || !response.Signature) throw new Error('AWS_KMS_AUTHORITY_SIGNATURE_INVALID');
    return { signature: response.Signature, keyId: response.KeyId! };
  }
}

export interface LiveIamRoleSnapshot {
  callerPrincipalArn: string;
  roleArn: string;
  trustPolicy: EffectiveIamPolicyDocument;
  identityPolicies: EffectiveIamPolicyDocument[];
  permissionsBoundary?: EffectiveIamPolicyDocument;
  simulatedDenies?: Array<{ action: string; resource: string; decision: string }>;
  inspectionCoverage: {
    trustPolicy: boolean; identityPolicies: boolean; permissionsBoundary: boolean;
    organizationSCPs: boolean; sessionPolicies: boolean; resourcePolicies: boolean;
    kmsKeyPolicies: boolean; assumeRoleCanary: boolean; simulationComplete: boolean;
  };
}

export interface IamStsInspectionTransport {
  inspectRoleSnapshot(roleArn: string, requiredActions: string[], resourceArns: string[]): Promise<LiveIamRoleSnapshot>;
}

export class AwsCliIamStsTransport implements IamStsInspectionTransport {
  private async runAwsJson<T>(args: string[]): Promise<T> {
    const { stdout } = await execFileAsync('aws', [...args, '--output', 'json'], {
      encoding: 'utf8',
      maxBuffer: 4 * 1024 * 1024,
    });
    return JSON.parse(stdout || '{}') as T;
  }

  public async inspectRoleSnapshot(
    roleArn: string,
    requiredActions: string[],
    resourceArns: string[],
  ): Promise<LiveIamRoleSnapshot> {
    const roleName = roleArn.split('/').pop() ?? roleArn;
    const caller = await this.runAwsJson<{ Arn: string }>(['sts', 'get-caller-identity']);
    const roleData = await this.runAwsJson<{
      Role: {
        Arn: string;
        AssumeRolePolicyDocument?: EffectiveIamPolicyDocument | string;
        PermissionsBoundary?: { PermissionsBoundaryArn?: string };
      };
    }>(['iam', 'get-role', '--role-name', roleName]);

    const rawTrust = roleData.Role?.AssumeRolePolicyDocument;
    const trustPolicy: EffectiveIamPolicyDocument =
      typeof rawTrust === 'string' ? JSON.parse(decodeURIComponent(rawTrust)) : (rawTrust ?? { Statement: [] });

    const attached = await this.runAwsJson<{ AttachedPolicies: Array<{ PolicyArn: string }> }>([
      'iam', 'list-attached-role-policies', '--role-name', roleName,
    ]);

    const identityPolicies: EffectiveIamPolicyDocument[] = [];
    for (const pol of attached.AttachedPolicies ?? []) {
      const meta = await this.runAwsJson<{ Policy: { DefaultVersionId: string } }>([
        'iam', 'get-policy', '--policy-arn', pol.PolicyArn,
      ]);
      const ver = await this.runAwsJson<{ PolicyVersion: { Document: EffectiveIamPolicyDocument | string } }>([
        'iam', 'get-policy-version', '--policy-arn', pol.PolicyArn, '--version-id', meta.Policy.DefaultVersionId,
      ]);
      const doc = ver.PolicyVersion.Document;
      identityPolicies.push(typeof doc === 'string' ? JSON.parse(decodeURIComponent(doc)) : doc);
    }

    const inlineNames = await this.runAwsJson<{ PolicyNames: string[] }>([
      'iam', 'list-role-policies', '--role-name', roleName,
    ]);
    for (const pName of inlineNames.PolicyNames ?? []) {
      const inline = await this.runAwsJson<{ PolicyDocument: EffectiveIamPolicyDocument | string }>([
        'iam', 'get-role-policy', '--role-name', roleName, '--policy-name', pName,
      ]);
      const doc = inline.PolicyDocument;
      identityPolicies.push(typeof doc === 'string' ? JSON.parse(decodeURIComponent(doc)) : doc);
    }

    let permissionsBoundary: EffectiveIamPolicyDocument | undefined;
    const boundaryArn = roleData.Role?.PermissionsBoundary?.PermissionsBoundaryArn;
    if (boundaryArn) {
      const bMeta = await this.runAwsJson<{ Policy: { DefaultVersionId: string } }>([
        'iam', 'get-policy', '--policy-arn', boundaryArn,
      ]);
      const bVer = await this.runAwsJson<{ PolicyVersion: { Document: EffectiveIamPolicyDocument | string } }>([
        'iam', 'get-policy-version', '--policy-arn', boundaryArn, '--version-id', bMeta.Policy.DefaultVersionId,
      ]);
      const doc = bVer.PolicyVersion.Document;
      permissionsBoundary = typeof doc === 'string' ? JSON.parse(decodeURIComponent(doc)) : doc;
    }

    const simulatedDenies: Array<{ action: string; resource: string; decision: string }> = [];
    let simulationComplete = false;
    if (requiredActions.length > 0 && resourceArns.length > 0) {
      const sim = await this.runAwsJson<{
        EvaluationResults: Array<{ EvalActionName: string; EvalResourceName: string; EvalDecision: string }>;
      }>([
        'iam', 'simulate-principal-policy',
        '--policy-source-arn', roleData.Role.Arn,
        '--action-names', ...requiredActions,
        '--resource-arns', ...resourceArns,
      ]);
      const results = sim.EvaluationResults ?? [];
      simulationComplete = results.length === requiredActions.length * resourceArns.length;
      for (const res of results) {
        if (res.EvalDecision !== 'allowed') {
          simulatedDenies.push({
            action: res.EvalActionName,
            resource: res.EvalResourceName,
            decision: res.EvalDecision,
          });
        }
      }
    }

    return {
      callerPrincipalArn: caller.Arn,
      roleArn: roleData.Role.Arn,
      trustPolicy,
      identityPolicies,
      permissionsBoundary,
      simulatedDenies,
      inspectionCoverage: {
        trustPolicy: Boolean(rawTrust),
        identityPolicies: true,
        permissionsBoundary: true,
        organizationSCPs: false,
        sessionPolicies: false,
        resourcePolicies: false,
        kmsKeyPolicies: false,
        assumeRoleCanary: false,
        simulationComplete,
      },
    };
  }
}

export class AwsLiveIamAttestationAdapter {
  constructor(
    private readonly transport: IamStsInspectionTransport,
    private readonly signer: AuthorityReceiptSigner = new AwsCliKmsAuthorityReceiptSigner(),
  ) {}

  private async signAuthorityReceipt(input: {
    planDigest: string;
    roleArn: string;
    decision: 'ALLOWED' | 'DENIED';
    policySnapshotDigest: string;
    inspectionCoverageDigest: string;
    ttlSeconds?: number;
  }): Promise<LiveAuthorityReceipt> {
    const verifiedAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + (input.ttlSeconds ?? 900) * 1000).toISOString();
    const payload = JSON.stringify({
      provider: 'aws',
      planDigest: input.planDigest,
      roleArn: input.roleArn,
      decision: input.decision,
      policySnapshotDigest: input.policySnapshotDigest,
      inspectionCoverageDigest: input.inspectionCoverageDigest,
      verifiedAt,
      expiresAt,
    });
    const signed = await this.signer.sign(payload);
    return {
      provider: 'aws',
      planDigest: input.planDigest,
      roleArn: input.roleArn,
      decision: input.decision,
      policySnapshotDigest: input.policySnapshotDigest,
      inspectionCoverageDigest: input.inspectionCoverageDigest,
      verifiedAt,
      expiresAt,
      signatureAlgorithm: 'RSASSA_PSS_SHA_256',
      signingKeyId: signed.keyId,
      signature: signed.signature,
    };
  }

  public async attestRoleAuthority(input: {
    planDigest: string;
    roleArn: string;
    operations: PlannedCloudOperation[];
    serviceControlPolicies?: EffectiveIamPolicyDocument[];
    sessionPolicies?: EffectiveIamPolicyDocument[];
  }): Promise<{
    status: 'ATTESTED' | 'AUTHORITY_GAP';
    evaluationInput?: EffectiveIamEvaluationInput;
    evaluationResult?: EffectiveIamEvaluationResult;
    errorDetail?: string;
  }> {
    const requiredActions = Array.from(
      new Set(input.operations.flatMap((op) => [...op.providerActions, ...op.verificationActions, ...op.rollbackActions])),
    );
    const resourceArns = Array.from(new Set(input.operations.flatMap((op) => op.resourceArns)));

    let snapshot: LiveIamRoleSnapshot;
    try {
      snapshot = await this.transport.inspectRoleSnapshot(input.roleArn, requiredActions, resourceArns);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { status: 'AUTHORITY_GAP', errorDetail: msg };
    }

    if (snapshot.roleArn !== input.roleArn) {
      return { status: 'AUTHORITY_GAP', errorDetail: 'IAM_ROLE_ARN_READBACK_MISMATCH' };
    }
    const requiredCoverage: Array<keyof LiveIamRoleSnapshot['inspectionCoverage']> = [
      'trustPolicy', 'identityPolicies', 'permissionsBoundary', 'organizationSCPs',
      'sessionPolicies', 'resourcePolicies', 'kmsKeyPolicies', 'assumeRoleCanary', 'simulationComplete',
    ];
    const missingCoverage = requiredCoverage.filter((key) => snapshot.inspectionCoverage?.[key] !== true);
    if (missingCoverage.length > 0) {
      return { status: 'AUTHORITY_GAP', errorDetail: `IAM_INSPECTION_COVERAGE_INCOMPLETE:${missingCoverage.join(',')}` };
    }

    const inspectionCoverageDigest = crypto.createHash('sha256').update(JSON.stringify(snapshot.inspectionCoverage), 'utf8').digest('hex');
    const policySnapshotDigest = crypto
      .createHash('sha256')
      .update(
        JSON.stringify({
          trustPolicy: snapshot.trustPolicy,
          identityPolicies: snapshot.identityPolicies,
          permissionsBoundary: snapshot.permissionsBoundary ?? null,
          simulatedDenies: snapshot.simulatedDenies ?? [],
          inspectionCoverage: snapshot.inspectionCoverage,
          inspectionCoverageDigest,
        }),
        'utf8',
      )
      .digest('hex');

    const hasSimulatedDenies = (snapshot.simulatedDenies?.length ?? 0) > 0;

    const preEvalInput: EffectiveIamEvaluationInput = {
      callerPrincipalArn: snapshot.callerPrincipalArn,
      targetRoleArn: snapshot.roleArn,
      trustPolicy: snapshot.trustPolicy,
      identityPolicies: snapshot.identityPolicies,
      permissionsBoundary: snapshot.permissionsBoundary,
      serviceControlPolicies: input.serviceControlPolicies,
      sessionPolicies: input.sessionPolicies,
    };

    const preEval = PermissionClosureEngine.evaluateEffectiveIamAuthority(input.operations, preEvalInput, input.planDigest);
    const decision: 'ALLOWED' | 'DENIED' =
      !hasSimulatedDenies && preEval.deniedActions.length === 0 ? 'ALLOWED' : 'DENIED';

    const receipt = await this.signAuthorityReceipt({
      planDigest: input.planDigest,
      roleArn: snapshot.roleArn,
      decision,
      policySnapshotDigest,
      inspectionCoverageDigest,
    });

    const finalInput: EffectiveIamEvaluationInput = { ...preEvalInput, authorityReceipt: receipt };
    const finalResult = PermissionClosureEngine.evaluateEffectiveIamAuthority(input.operations, finalInput, input.planDigest);

    return {
      status: finalResult.status === 'EFFECTIVE' ? 'ATTESTED' : 'AUTHORITY_GAP',
      evaluationInput: finalInput,
      evaluationResult: finalResult,
      errorDetail: hasSimulatedDenies ? `Simulated IAM denies: ${snapshot.simulatedDenies!.map((d) => `${d.action}:${d.decision}`).join(', ')}` : undefined,
    };
  }
}
