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
  serviceControlPolicies?: EffectiveIamPolicyDocument[];
  serviceControlPolicyLevels?: EffectiveIamPolicyDocument[][];
  resourcePolicyDocuments?: Array<{ resourceArn: string; document: EffectiveIamPolicyDocument }>;
  kmsKeyPolicyDocuments?: Array<{ keyArn: string; document: EffectiveIamPolicyDocument }>;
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

export type AwsIamJsonRunner = <T>(args: string[]) => Promise<T>;

export class AwsCliIamStsTransport implements IamStsInspectionTransport {
  constructor(private readonly customRunner?: AwsIamJsonRunner) {}

  private async runAwsJson<T>(args: string[]): Promise<T> {
    if (this.customRunner) {
      return this.customRunner<T>(args);
    }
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
      const simArgs = [
        'iam', 'simulate-principal-policy',
        '--policy-source-arn', roleData.Role.Arn,
        '--action-names', ...requiredActions,
        '--resource-arns', ...resourceArns,
      ];
      if (permissionsBoundary) {
        simArgs.push('--permissions-boundary-policy-input-list', JSON.stringify([JSON.stringify(permissionsBoundary)]));
      }
      const sim = await this.runAwsJson<{
        EvaluationResults: Array<{ EvalActionName: string; EvalResourceName: string; EvalDecision: string }>;
      }>(simArgs);
      const results = sim.EvaluationResults ?? [];
      const seenPairs = new Map<string, string>();
      let hasDuplicateConflict = false;
      for (const res of results) {
        const pairKey = `${res.EvalActionName}::${res.EvalResourceName}`;
        if (!res.EvalActionName || !res.EvalResourceName || !res.EvalDecision) {
          hasDuplicateConflict = true;
          continue;
        }
        if (seenPairs.has(pairKey)) {
          hasDuplicateConflict = true;
        } else {
          seenPairs.set(pairKey, res.EvalDecision);
        }
        if (res.EvalDecision !== 'allowed') {
          simulatedDenies.push({
            action: res.EvalActionName,
            resource: res.EvalResourceName,
            decision: res.EvalDecision,
          });
        }
      }
      const allExpectedPairsCovered = requiredActions.every((act) =>
        resourceArns.every((rArn) => seenPairs.has(`${act}::${rArn}`)),
      );
      simulationComplete =
        !hasDuplicateConflict &&
        allExpectedPairsCovered &&
        seenPairs.size === requiredActions.length * resourceArns.length;
    }

    // Inspect Organizations SCPs across account -> OU(s) -> Root. Preserve every level,
    // including empty policy sets; missing authorization evidence must never be skipped.
    const accountId = roleArn.split(':')[4] ?? '';
    const serviceControlPolicyLevels: EffectiveIamPolicyDocument[][] = [];
    let organizationSCPs = false;
    if (/^\\d{12}$/.test(accountId)) {
      try {
        type OrganizationTarget = { id: string; type: 'ACCOUNT' | 'ORGANIZATIONAL_UNIT' | 'ROOT' };
        const targetsToInspect: OrganizationTarget[] = [{ id: accountId, type: 'ACCOUNT' }];
        const visitedTargets = new Set<string>();
        let reachedRoot = false;
        while (targetsToInspect.length > 0 && visitedTargets.size < 16) {
          const target = targetsToInspect.shift()!;
          if (visitedTargets.has(target.id)) throw new Error('ORGANIZATIONS_HIERARCHY_CYCLE');
          visitedTargets.add(target.id);
          const scpList = await this.runAwsJson<{ Policies?: Array<{ Id: string }> }>([
            'organizations', 'list-policies-for-target', '--target-id', target.id, '--filter', 'SERVICE_CONTROL_POLICY',
          ]);
          const levelDocs: EffectiveIamPolicyDocument[] = [];
          for (const p of scpList.Policies ?? []) {
            if (!p.Id) throw new Error('ORGANIZATIONS_SCP_ID_MISSING');
            const desc = await this.runAwsJson<{ Policy?: { Content?: string } }>([
              'organizations', 'describe-policy', '--policy-id', p.Id,
            ]);
            if (!desc.Policy?.Content) throw new Error('ORGANIZATIONS_SCP_DOCUMENT_MISSING');
            levelDocs.push(JSON.parse(desc.Policy.Content) as EffectiveIamPolicyDocument);
          }
          serviceControlPolicyLevels.push(levelDocs);
          // AWS Organizations ListParents accepts account/OU child IDs, never a Root ID.
          // The typed ROOT edge from the preceding child is the root proof; inspect the
          // Root's attached SCPs above, then stop without issuing an invalid ListParents call.
          if (target.type === 'ROOT') {
            reachedRoot = true;
            continue;
          }
          const parents = await this.runAwsJson<{ Parents?: Array<{ Id: string; Type?: string }> }>([
            'organizations', 'list-parents', '--child-id', target.id,
          ]);
          const parentList = parents.Parents ?? [];
          if (parentList.length !== 1 || !parentList[0]?.Id) throw new Error('ORGANIZATIONS_ROOT_NOT_PROVEN');
          const parent = parentList[0];
          if (parent.Type !== 'ROOT' && parent.Type !== 'ORGANIZATIONAL_UNIT') throw new Error('ORGANIZATIONS_PARENT_TYPE_UNSUPPORTED');
          targetsToInspect.push({ id: parent.Id, type: parent.Type });
        }
        organizationSCPs = reachedRoot && targetsToInspect.length === 0;
      } catch (scpErr: unknown) {
        const message = scpErr instanceof Error ? scpErr.message : String(scpErr);
        organizationSCPs = /AWSOrganizationsNotInUseException/i.test(message);
      }
    }

    // Session policy coverage: direct IAM user/role has no inline STS session policy; assumed-role sessions require explicit session policy inspection
    const sessionPolicies = !caller.Arn.includes(':assumed-role/');

    // Resource policy coverage: inspect DynamoDB table policies and fail closed on unsupported resource-policy-bearing services
    const UNSUPPORTED_RESOURCE_POLICY_PREFIXES = [':s3:::', ':sqs:', ':secretsmanager:', ':sns:', ':apigateway:', ':efs:'];
    let resourcePolicies = !resourceArns.some((r) => UNSUPPORTED_RESOURCE_POLICY_PREFIXES.some((prefix) => r.includes(prefix)));
    const resourcePolicyDocuments: Array<{ resourceArn: string; document: EffectiveIamPolicyDocument }> = [];
    for (const rArn of resourceArns.filter((r) => r.includes(':table/'))) {
      try {
        const regionPart = rArn.split(':')[3] ?? 'eu-west-3';
        const rpRes = await this.runAwsJson<{ Policy?: string }>([
          'dynamodb', 'get-resource-policy', '--region', regionPart, '--resource-arn', rArn,
        ]);
        if (rpRes.Policy) {
          resourcePolicyDocuments.push({ resourceArn: rArn, document: JSON.parse(rpRes.Policy) as EffectiveIamPolicyDocument });
        }
      } catch (rpErr: unknown) {
        if (!/PolicyNotFoundException/i.test(rpErr instanceof Error ? rpErr.message : String(rpErr))) {
          resourcePolicies = false;
        }
      }
    }

    // KMS key policy coverage for KMS keys in target resourceArns
    let kmsKeyPolicies = true;
    const kmsKeyPolicyDocuments: Array<{ keyArn: string; document: EffectiveIamPolicyDocument }> = [];
    for (const kArn of resourceArns.filter((r) => r.includes(':key/'))) {
      try {
        const regionPart = kArn.split(':')[3] ?? 'eu-west-3';
        const kpRes = await this.runAwsJson<{ Policy?: string }>([
          'kms', 'get-key-policy', '--region', regionPart, '--key-id', kArn, '--policy-name', 'default',
        ]);
        if (kpRes.Policy) {
          kmsKeyPolicyDocuments.push({ keyArn: kArn, document: JSON.parse(kpRes.Policy) as EffectiveIamPolicyDocument });
        } else {
          kmsKeyPolicies = false;
        }
      } catch {
        kmsKeyPolicies = false;
      }
    }

    // Read-only AssumeRole canary
    let assumeRoleCanary = false;
    try {
      const canary = await this.runAwsJson<{ Credentials?: { AccessKeyId?: string } }>([
        'sts', 'assume-role', '--role-arn', roleData.Role.Arn,
        '--role-session-name', `ugondu-canary-${Date.now()}`,
        '--duration-seconds', '900',
      ]);
      assumeRoleCanary = Boolean(canary.Credentials?.AccessKeyId);
    } catch {
      assumeRoleCanary = false;
    }

    return {
      callerPrincipalArn: caller.Arn,
      roleArn: roleData.Role.Arn,
      trustPolicy,
      identityPolicies,
      permissionsBoundary,
      ...(serviceControlPolicyLevels.length > 0 ? { serviceControlPolicyLevels } : {}),
      ...(resourcePolicyDocuments.length > 0 ? { resourcePolicyDocuments } : {}),
      ...(kmsKeyPolicyDocuments.length > 0 ? { kmsKeyPolicyDocuments } : {}),
      simulatedDenies,
      inspectionCoverage: {
        trustPolicy: Boolean(rawTrust),
        identityPolicies: true,
        permissionsBoundary: true,
        organizationSCPs,
        sessionPolicies,
        resourcePolicies,
        kmsKeyPolicies,
        assumeRoleCanary,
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
          serviceControlPolicies: snapshot.serviceControlPolicies ?? [],
          serviceControlPolicyLevels: snapshot.serviceControlPolicyLevels ?? [],
          resourcePolicyDocuments: snapshot.resourcePolicyDocuments ?? [],
          kmsKeyPolicyDocuments: snapshot.kmsKeyPolicyDocuments ?? [],
          simulatedDenies: snapshot.simulatedDenies ?? [],
          inspectionCoverage: snapshot.inspectionCoverage,
          inspectionCoverageDigest,
        }),
        'utf8',
      )
      .digest('hex');

    const matchPat = (pat: string, val: string) =>
      pat === '*' || new RegExp(`^${pat.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`, 'i').test(val);

    const statementMatchesActionAndResource = (
      stmt: EffectiveIamPolicyDocument['Statement'][number],
      action: string,
      resource: string,
      forDeny: boolean,
    ): boolean => {
      const hasCondition = Boolean(stmt.Condition && Object.keys(stmt.Condition).length > 0);
      if (hasCondition) {
        // Conservatively treat conditioned Deny as matching and conditioned Allow as non-unconditional
        return forDeny;
      }
      const actionMatch = stmt.Action
        ? (Array.isArray(stmt.Action) ? stmt.Action : [stmt.Action]).some((a) => typeof a === 'string' && matchPat(a, action))
        : stmt.NotAction
          ? !(Array.isArray(stmt.NotAction) ? stmt.NotAction : [stmt.NotAction]).some((a) => typeof a === 'string' && matchPat(a, action))
          : false;
      const resourceMatch = stmt.Resource
        ? (Array.isArray(stmt.Resource) ? stmt.Resource : [stmt.Resource]).some((r) => typeof r === 'string' && matchPat(r, resource))
        : stmt.NotResource
          ? !(Array.isArray(stmt.NotResource) ? stmt.NotResource : [stmt.NotResource]).some((r) => typeof r === 'string' && matchPat(r, resource))
          : false;
      return actionMatch && resourceMatch;
    };

    const policyExplicitlyDenies = (doc: EffectiveIamPolicyDocument, action: string, resource: string): boolean => {
      for (const stmt of doc.Statement ?? []) {
        if (stmt.Effect === 'Deny' && statementMatchesActionAndResource(stmt, action, resource, true)) return true;
      }
      return false;
    };

    const kmsPolicyAllowsRole = (doc: EffectiveIamPolicyDocument, action: string, keyArn: string, targetRoleArn: string): boolean => {
      const accountId = targetRoleArn.split(':')[4] ?? '';
      const rootArn = accountId ? `arn:aws:iam::${accountId}:root` : '';
      for (const stmt of doc.Statement ?? []) {
        if (stmt.Effect !== 'Allow' || stmt.NotPrincipal) continue;
        const p = stmt.Principal;
        const awsPrincipals = p === '*' ? ['*'] : typeof p === 'object' && p?.AWS ? (Array.isArray(p.AWS) ? p.AWS : [p.AWS]) : [];
        const principalOk = awsPrincipals.some((ap) => ap === '*' || ap === targetRoleArn || (rootArn && ap === rootArn));
        if (!principalOk) continue;
        if (statementMatchesActionAndResource(stmt, action, keyArn, false)) return true;
      }
      return false;
    };

    const resourceOrKmsDenies: Array<{ action: string; resource: string; layer: string }> = [];
    for (const op of input.operations) {
      const actions = Array.from(new Set([...op.providerActions, ...op.verificationActions, ...op.rollbackActions]));
      for (const action of actions) {
        for (const rArn of op.resourceArns) {
          for (const rp of snapshot.resourcePolicyDocuments ?? []) {
            if (rp.resourceArn === rArn && policyExplicitlyDenies(rp.document, action, rArn)) {
              resourceOrKmsDenies.push({ action, resource: rArn, layer: 'resourcePolicy' });
            }
          }
          for (const kp of snapshot.kmsKeyPolicyDocuments ?? []) {
            if (kp.keyArn === rArn) {
              if (policyExplicitlyDenies(kp.document, action, rArn)) {
                resourceOrKmsDenies.push({ action, resource: rArn, layer: 'kmsKeyPolicy' });
              } else if (action.toLowerCase().startsWith('kms:') && !kmsPolicyAllowsRole(kp.document, action, rArn, snapshot.roleArn)) {
                resourceOrKmsDenies.push({ action, resource: rArn, layer: 'kmsKeyPolicy:missingAllow' });
              }
            }
          }
        }
      }
    }

    const hasSimulatedDenies = (snapshot.simulatedDenies?.length ?? 0) > 0;

    const preEvalInput: EffectiveIamEvaluationInput = {
      callerPrincipalArn: snapshot.callerPrincipalArn,
      targetRoleArn: snapshot.roleArn,
      trustPolicy: snapshot.trustPolicy,
      identityPolicies: snapshot.identityPolicies,
      permissionsBoundary: snapshot.permissionsBoundary,
      serviceControlPolicies: snapshot.serviceControlPolicies ?? input.serviceControlPolicies,
      serviceControlPolicyLevels: snapshot.serviceControlPolicyLevels,
      sessionPolicies: input.sessionPolicies,
    };

    const preEval = PermissionClosureEngine.evaluateEffectiveIamAuthority(input.operations, preEvalInput, input.planDigest);
    const decision: 'ALLOWED' | 'DENIED' =
      !hasSimulatedDenies && resourceOrKmsDenies.length === 0 && preEval.deniedActions.length === 0 ? 'ALLOWED' : 'DENIED';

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
