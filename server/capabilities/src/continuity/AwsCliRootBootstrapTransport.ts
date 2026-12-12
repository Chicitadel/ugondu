/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Concrete AWS CLI Root Bootstrap Transport
 * File           : AwsCliRootBootstrapTransport.ts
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
import { AwsCliDynamoDbRootBootstrapLeasePort, DynamoDbRootBootstrapLeaseAdapter } from './DynamoDbRootBootstrapLease';
import type {
  RootBootstrapTransport,
  RootRegistryTableState,
  RootSigningKeyState,
  RootEncryptionKeyState,
} from './RootBootstrapEngine';

const execFileAsync = promisify(execFile);

export type AwsCliJsonRunner = (args: string[], env?: NodeJS.ProcessEnv) => Promise<unknown>;

export async function defaultAwsCliJsonRunner(args: string[], env?: NodeJS.ProcessEnv): Promise<unknown> {
  const { stdout } = await execFileAsync('aws', [...args, '--output', 'json'], {
    encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024,
    env: env ? { ...process.env, ...env } : process.env,
  });
  return JSON.parse(stdout || '{}');
}

function sha256Canonical(doc: unknown): string {
  const canonical = JSON.stringify(sortKeys(doc));
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

function sortKeys(val: unknown): unknown {
  if (Array.isArray(val)) return val.map(sortKeys);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(val as Record<string, unknown>).sort()) {
      out[key] = sortKeys((val as Record<string, unknown>)[key]);
    }
    return out;
  }
  return val;
}

function assertRootKeyAdminPreserved(keyPolicyDocument: string): void {
  const parsed = JSON.parse(keyPolicyDocument) as {
    Statement?: Array<{
      Effect?: string;
      Principal?: { AWS?: string | string[] };
      Action?: string | string[];
      Resource?: string | string[];
      Condition?: unknown;
    }>;
  };
  const statements = Array.isArray(parsed.Statement) ? parsed.Statement : [];
  const hasPrincipalStatements = statements.some((s) => s && s.Principal !== undefined);
  if (!hasPrincipalStatements) return;
  const hasRootAdmin = statements.some((s) => {
    if (!s || s.Effect !== 'Allow' || s.Condition !== undefined) return false;
    const principals = Array.isArray(s.Principal?.AWS) ? s.Principal.AWS : s.Principal?.AWS ? [s.Principal.AWS] : [];
    const actions = Array.isArray(s.Action) ? s.Action : s.Action ? [s.Action] : [];
    const resources = Array.isArray(s.Resource) ? s.Resource : s.Resource ? [s.Resource] : [];
    return (
      principals.some((p) => /^arn:aws:iam::\d{12}:root$/.test(p)) &&
      actions.includes('kms:*') &&
      resources.includes('*')
    );
  });
  if (!hasRootAdmin) {
    throw new Error('KMS_KEY_POLICY_ROOT_ADMIN_STATEMENT_MISSING');
  }
}

export class AwsCliRootBootstrapTransport implements RootBootstrapTransport {
  private readonly sessionEnvs = new Map<string, NodeJS.ProcessEnv>();

  constructor(
    private readonly region: string,
    private readonly runner: AwsCliJsonRunner = defaultAwsCliJsonRunner,
    private readonly tableCreationPollIntervalMs = 1000,
    private readonly tableCreationTimeoutMs = 120000,
  ) {
    if (!region?.trim()) throw new Error('AWS_ROOT_BOOTSTRAP_REGION_REQUIRED');
    if (!Number.isInteger(tableCreationPollIntervalMs) || tableCreationPollIntervalMs < 1 ||
        !Number.isInteger(tableCreationTimeoutMs) || tableCreationTimeoutMs < tableCreationPollIntervalMs) {
      throw new Error('AWS_ROOT_BOOTSTRAP_TABLE_WAIT_CONFIG_INVALID');
    }
  }

  public async verifyRootAuthority(input: {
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
  }> {
    const roleName = input.bootstrapAuthorityRoleArn.split('/').pop() ?? input.bootstrapAuthorityRoleArn;
    try {
      const caller = (await this.runner(['sts', 'get-caller-identity'])) as { Arn?: string };
      if (caller.Arn !== input.callerPrincipalArn) {
        return {
          authorized: false, missingActions: [], roleOwnershipVerified: false, trustPolicyVerified: false,
          policyDigestVerified: false, policyAlreadyAttached: false, noInlinePoliciesVerified: false,
          noUnexpectedAttachedPoliciesVerified: false, detail: `Caller mismatch: ${caller.Arn}`,
        };
      }

      const roleData = (await this.runner(['iam', 'get-role', '--role-name', roleName])) as {
        Role?: {
          Arn?: string;
          AssumeRolePolicyDocument?: unknown;
          PermissionsBoundary?: { PermissionsBoundaryArn?: string };
        };
      };
      const rawTrust = roleData.Role?.AssumeRolePolicyDocument;
      const trustDoc = typeof rawTrust === 'string' ? JSON.parse(decodeURIComponent(rawTrust)) : rawTrust;
      const trustPolicyVerified = sha256Canonical(trustDoc) === input.bootstrapAuthorityTrustPolicySha256;

      const fetchManagedPolicyDoc = async (policyArn: string): Promise<unknown> => {
        const pm = (await this.runner(['iam', 'get-policy', '--policy-arn', policyArn])) as {
          Policy?: { DefaultVersionId?: string };
        };
        const pv = (await this.runner([
          'iam', 'get-policy-version', '--policy-arn', policyArn, '--version-id', pm.Policy?.DefaultVersionId ?? 'v1',
        ])) as { PolicyVersion?: { Document?: unknown } };
        const raw = pv.PolicyVersion?.Document;
        return typeof raw === 'string' ? JSON.parse(decodeURIComponent(raw)) : raw;
      };

      const tagsData = (await this.runner(['iam', 'list-role-tags', '--role-name', roleName])) as {
        Tags?: Array<{ Key: string; Value: string }>;
      };
      const roleTags = new Map((tagsData.Tags ?? []).map((t) => [t.Key, t.Value]));
      const roleManagedBy = roleTags.get('UgonduManagedBy') ?? roleTags.get('ManagedBy');
      const roleProduct = roleTags.get('UgonduProduct') ?? roleTags.get('Product');
      const roleIdentityOk = !roleTags.has('UgonduIdentityDigest') || !input.expectedIdentityDigest ||
        roleTags.get('UgonduIdentityDigest') === input.expectedIdentityDigest;
      const roleOwnershipVerified =
        (roleManagedBy === 'UgonduRootBootstrapEngine' || roleManagedBy === 'ugondu') &&
        roleProduct === 'ugondu' &&
        roleIdentityOk;

      const attached = (await this.runner(['iam', 'list-attached-role-policies', '--role-name', roleName])) as {
        AttachedPolicies?: Array<{ PolicyArn: string }>;
      };
      const attachedArns = (attached.AttachedPolicies ?? []).map((p) => p.PolicyArn);
      const policyAlreadyAttached = attachedArns.includes(input.bootstrapAuthorityPolicyArn);
      const noUnexpectedAttachedPoliciesVerified = attachedArns.every((a) => a === input.bootstrapAuthorityPolicyArn);

      const inline = (await this.runner(['iam', 'list-role-policies', '--role-name', roleName])) as {
        PolicyNames?: string[];
      };
      const noInlinePoliciesVerified = (inline.PolicyNames ?? []).length === 0;

      const polDoc = await fetchManagedPolicyDoc(input.bootstrapAuthorityPolicyArn);
      const policyDigestVerified = sha256Canonical(polDoc) === input.bootstrapAuthorityPolicySha256;

      const callerParts = input.callerPrincipalArn.split(':');
      const callerResource = callerParts[callerParts.length - 1] ?? '';
      let callerBoundaryArn: string | undefined;
      if (callerResource.startsWith('user/')) {
        const uData = (await this.runner(['iam', 'get-user', '--user-name', callerResource.slice(5)])) as {
          User?: { PermissionsBoundary?: { PermissionsBoundaryArn?: string } };
        };
        callerBoundaryArn = uData.User?.PermissionsBoundary?.PermissionsBoundaryArn;
      } else if (callerResource.startsWith('role/')) {
        const cRole = (await this.runner(['iam', 'get-role', '--role-name', callerResource.slice(5)])) as {
          Role?: { PermissionsBoundary?: { PermissionsBoundaryArn?: string } };
        };
        callerBoundaryArn = cRole.Role?.PermissionsBoundary?.PermissionsBoundaryArn;
      }
      const callerBoundaryDoc = callerBoundaryArn ? await fetchManagedPolicyDoc(callerBoundaryArn) : undefined;
      const roleBoundaryArn = roleData.Role?.PermissionsBoundary?.PermissionsBoundaryArn;
      const roleBoundaryDoc = roleBoundaryArn ? await fetchManagedPolicyDoc(roleBoundaryArn) : undefined;

      type SimContextEntry = {
        ContextKeyName: string;
        ContextKeyValues: string[];
        ContextKeyType: 'string' | 'stringList' | 'boolean';
      };
      const strCtx = (key: string, val: string): SimContextEntry => ({
        ContextKeyName: key, ContextKeyValues: [val], ContextKeyType: 'string',
      });
      const listCtx = (key: string, vals: string[]): SimContextEntry => ({
        ContextKeyName: key, ContextKeyValues: vals, ContextKeyType: 'stringList',
      });
      const boolCtx = (key: string, val: 'true' | 'false'): SimContextEntry => ({
        ContextKeyName: key, ContextKeyValues: [val], ContextKeyType: 'boolean',
      });
      const runSimBatch = async (
        policySourceArn: string,
        actions: string[],
        resourceArns: string[],
        contextEntries: SimContextEntry[],
        policyDocs?: unknown[],
        boundaryDoc?: unknown,
      ): Promise<string[]> => {
        if (actions.length === 0) return [];
        const simArgs = [
          'iam', 'simulate-principal-policy',
          '--policy-source-arn', policySourceArn,
          '--resource-arns', ...resourceArns,
        ];
        if (contextEntries.length > 0) {
          simArgs.push('--context-entries', JSON.stringify(contextEntries));
        }
        if (policyDocs && policyDocs.length > 0) {
          simArgs.push('--policy-input-list', JSON.stringify(policyDocs.map((d) => JSON.stringify(d))));
        }
        if (boundaryDoc) {
          simArgs.push('--permissions-boundary-policy-input-list', JSON.stringify([JSON.stringify(boundaryDoc)]));
        }
        simArgs.push('--action-names', ...actions);
        const sim = (await this.runner(simArgs)) as {
          EvaluationResults?: Array<{ EvalActionName?: string; EvalDecision?: string }>;
        };
        const failed: string[] = [];
        const decisions = new Map<string, string>();
        for (const r of sim.EvaluationResults ?? []) {
          if (!r.EvalActionName || !r.EvalDecision || decisions.has(r.EvalActionName)) {
            failed.push(r.EvalActionName || 'UNKNOWN_SIMULATION_RESULT');
          } else {
            decisions.set(r.EvalActionName, r.EvalDecision);
          }
        }
        for (const reqAction of actions) {
          if (decisions.get(reqAction) !== 'allowed') {
            failed.push(reqAction);
          }
        }
        return failed;
      };

      const accountId = input.bootstrapAuthorityRoleArn.split(':')[4] || callerParts[4] || '';
      const identityDigest = input.expectedIdentityDigest ?? '0'.repeat(64);
      const tableArn = `arn:aws:dynamodb:${this.region}:${accountId}:table/${input.expectedTableName ?? 'ugondu-root-registry'}`;
      const sampleKeyArn = `arn:aws:kms:${this.region}:${accountId}:key/00000000-0000-0000-0000-000000000001`;
      const normalizeAlias = (alias: string): string => (alias.startsWith('alias/') ? alias : `alias/${alias}`);
      const reqTagCtx: SimContextEntry[] = [
        strCtx('aws:RequestedRegion', this.region),
        strCtx('aws:RequestTag/UgonduManagedBy', 'UgonduRootBootstrapEngine'),
        strCtx('aws:RequestTag/UgonduIdentityDigest', identityDigest),
        strCtx('aws:RequestTag/UgonduProduct', 'ugondu'),
        listCtx('aws:TagKeys', ['UgonduManagedBy', 'UgonduIdentityDigest', 'UgonduProduct']),
      ];
      const resTagCtx: SimContextEntry[] = [
        strCtx('aws:RequestedRegion', this.region),
        strCtx('aws:ResourceTag/UgonduIdentityDigest', identityDigest),
        strCtx('aws:ResourceTag/UgonduManagedBy', 'UgonduRootBootstrapEngine'),
        strCtx('aws:ResourceTag/UgonduProduct', 'ugondu'),
      ];

      const missingActions: string[] = [];
      if (input.requiredCallerActions.length > 0) {
        const callerSpecs: Array<{
          match: ReadonlySet<string>;
          resources: string[];
          context: SimContextEntry[];
        }> = [
          { match: new Set(['sts:GetCallerIdentity']), resources: ['*'], context: [] },
          {
            match: new Set(['iam:GetUser', 'iam:ListAttachedUserPolicies', 'iam:SimulatePrincipalPolicy']),
            resources: [input.callerPrincipalArn],
            context: [],
          },
          {
            match: new Set(['iam:GetRole', 'iam:ListRoleTags', 'iam:ListAttachedRolePolicies', 'iam:ListRolePolicies', 'iam:GetRolePolicy']),
            resources: [input.bootstrapAuthorityRoleArn],
            context: [],
          },
          {
            match: new Set(['iam:GetPolicy', 'iam:GetPolicyVersion', 'iam:ListPolicyVersions']),
            resources: [input.bootstrapAuthorityPolicyArn],
            context: [],
          },
          {
            match: new Set(['iam:AttachRolePolicy', 'iam:DetachRolePolicy']),
            resources: [input.bootstrapAuthorityRoleArn],
            context: [strCtx('iam:PolicyARN', input.bootstrapAuthorityPolicyArn)],
          },
          {
            match: new Set(['sts:AssumeRole', 'sts:TagSession']),
            resources: [input.bootstrapAuthorityRoleArn],
            context: [
              strCtx('aws:RequestTag/UgonduTransactionId', 'ugondu-root-authority-sim'),
              strCtx('aws:RequestTag/UgonduCOR', 'true'),
              listCtx('aws:TagKeys', ['UgonduTransactionId', 'UgonduCOR']),
            ],
          },
          {
            match: new Set(['dynamodb:DescribeTable']),
            resources: [tableArn],
            context: [strCtx('aws:RequestedRegion', this.region)],
          },
          {
            match: new Set(['dynamodb:CreateTable', 'dynamodb:TagResource']),
            resources: [tableArn],
            context: reqTagCtx,
          },
          {
            match: new Set([
              'dynamodb:ListTagsOfResource', 'dynamodb:GetResourcePolicy', 'dynamodb:DescribeContinuousBackups',
              'dynamodb:UpdateContinuousBackups', 'dynamodb:UpdateTable', 'dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:UpdateItem',
            ]),
            resources: [tableArn],
            context: resTagCtx,
          },
          {
            match: new Set(['kms:CreateKey']),
            resources: ['*'],
            context: [
              ...reqTagCtx,
              strCtx('kms:KeySpec', 'RSA_2048'),
              strCtx('kms:KeyUsage', 'SIGN_VERIFY'),
              strCtx('kms:KeyOrigin', 'AWS_KMS'),
              boolCtx('kms:MultiRegion', 'false'),
            ],
          },
          {
            match: new Set(['kms:TagResource']),
            resources: [sampleKeyArn],
            context: [...reqTagCtx, strCtx('aws:ResourceTag/UgonduIdentityDigest', identityDigest)],
          },
          {
            match: new Set(['kms:CreateAlias', 'kms:DescribeKey', 'kms:GetKeyPolicy', 'kms:ListResourceTags', 'kms:GetPublicKey']),
            resources: [sampleKeyArn],
            context: resTagCtx,
          },
          {
            match: new Set(['kms:ListKeys', 'kms:ListAliases']),
            resources: ['*'],
            context: [strCtx('aws:RequestedRegion', this.region)],
          },
        ];

        const claimed = new Set<string>();
        for (const spec of callerSpecs) {
          const groupActions = input.requiredCallerActions.filter((a) => spec.match.has(a));
          if (groupActions.length === 0) continue;
          groupActions.forEach((a) => claimed.add(a));
          const failed = await runSimBatch(input.callerPrincipalArn, groupActions, spec.resources, spec.context, undefined, callerBoundaryDoc);
          missingActions.push(...failed);
        }
        const unclaimed = input.requiredCallerActions.filter((a) => !claimed.has(a));
        if (unclaimed.length > 0) {
          const failed = await runSimBatch(input.callerPrincipalArn, unclaimed, ['*'], [], undefined, callerBoundaryDoc);
          missingActions.push(...failed);
        }
        if (input.requiredCallerActions.includes('kms:CreateKey') && input.expectedEncryptionAliasName) {
          const encKeyFailed = await runSimBatch(
            input.callerPrincipalArn,
            ['kms:CreateKey'],
            ['*'],
            [
              ...reqTagCtx,
              strCtx('kms:KeySpec', 'SYMMETRIC_DEFAULT'),
              strCtx('kms:KeyUsage', 'ENCRYPT_DECRYPT'),
              strCtx('kms:KeyOrigin', 'AWS_KMS'),
              boolCtx('kms:MultiRegion', 'false'),
            ],
            undefined,
            callerBoundaryDoc,
          );
          missingActions.push(...encKeyFailed);
        }
        if (input.requiredCallerActions.includes('kms:CreateAlias')) {
          for (const aliasCandidate of [input.expectedSigningAliasName, input.expectedEncryptionAliasName]) {
            if (!aliasCandidate) continue;
            const aliasArn = `arn:aws:kms:${this.region}:${accountId}:${normalizeAlias(aliasCandidate)}`;
            const aliasFailed = await runSimBatch(
              input.callerPrincipalArn,
              ['kms:CreateAlias'],
              [aliasArn],
              [strCtx('aws:RequestedRegion', this.region)],
              undefined,
              callerBoundaryDoc,
            );
            missingActions.push(...aliasFailed);
          }
        }
      }

      if (input.requiredRoleActions.length > 0) {
        const roleFailed = await runSimBatch(
          input.bootstrapAuthorityRoleArn,
          input.requiredRoleActions,
          [sampleKeyArn],
          [...resTagCtx, strCtx('kms:SigningAlgorithm', 'RSASSA_PSS_SHA_256')],
          [polDoc],
          roleBoundaryDoc,
        );
        for (const f of roleFailed) {
          missingActions.push(`role:${f}`);
        }
      }

      // Inspect caller-attached managed policies to verify callerActivationPolicySha256 and callerProvisionerPolicySha256
      let callerPoliciesVerified = true;
      const callerAttached = callerResource.startsWith('user/')
        ? ((await this.runner(['iam', 'list-attached-user-policies', '--user-name', callerResource.slice(5)])) as { AttachedPolicies?: Array<{ PolicyArn: string }> })
        : callerResource.startsWith('role/')
          ? ((await this.runner(['iam', 'list-attached-role-policies', '--role-name', callerResource.slice(5)])) as { AttachedPolicies?: Array<{ PolicyArn: string }> })
          : { AttachedPolicies: [] };
      const callerPolicyHashes = new Set<string>();
      for (const cp of callerAttached.AttachedPolicies ?? []) {
        const cm = (await this.runner(['iam', 'get-policy', '--policy-arn', cp.PolicyArn])) as { Policy?: { DefaultVersionId?: string } };
        const cv = (await this.runner(['iam', 'get-policy-version', '--policy-arn', cp.PolicyArn, '--version-id', cm.Policy?.DefaultVersionId ?? 'v1'])) as { PolicyVersion?: { Document?: unknown } };
        const cDoc = typeof cv.PolicyVersion?.Document === 'string' ? JSON.parse(decodeURIComponent(cv.PolicyVersion.Document)) : cv.PolicyVersion?.Document;
        if (cDoc) callerPolicyHashes.add(sha256Canonical(cDoc));
      }
      if (!callerPolicyHashes.has(input.callerActivationPolicySha256) || !callerPolicyHashes.has(input.callerProvisionerPolicySha256)) {
        callerPoliciesVerified = false;
      }

      return {
        authorized: missingActions.length === 0 && callerPoliciesVerified,
        missingActions: Array.from(new Set(missingActions)),
        roleOwnershipVerified,
        trustPolicyVerified,
        policyDigestVerified,
        policyAlreadyAttached,
        noInlinePoliciesVerified,
        noUnexpectedAttachedPoliciesVerified,
        ...(callerPoliciesVerified ? {} : { detail: 'Caller activation or provisioner policy digest not verified on caller principal' }),
      };
    } catch (err: unknown) {
      return {
        authorized: false,
        missingActions: [...input.requiredCallerActions],
        roleOwnershipVerified: false,
        trustPolicyVerified: false,
        policyDigestVerified: false,
        policyAlreadyAttached: false,
        noInlinePoliciesVerified: false,
        noUnexpectedAttachedPoliciesVerified: false,
        detail: err instanceof Error ? err.message : String(err),
      };
    }
  }

  public async describeSigningKey(aliasName: string): Promise<RootSigningKeyState> {
    try {
      const desc = (await this.runner(['kms', 'describe-key', '--region', this.region, '--key-id', aliasName])) as {
        KeyMetadata?: { KeyId?: string; Arn?: string; Enabled?: boolean; KeySpec?: string; KeyUsage?: string; Origin?: string; MultiRegion?: boolean };
      };
      const meta = desc.KeyMetadata;
      if (!meta?.KeyId || !meta?.Arn) return { exists: false, aliasName, enabled: false };
      const pub = (await this.runner(['kms', 'get-public-key', '--region', this.region, '--key-id', meta.KeyId])) as {
        PublicKey?: string;
      };
      const tagsRes = (await this.runner(['kms', 'list-resource-tags', '--region', this.region, '--key-id', meta.KeyId])) as {
        Tags?: Array<{ TagKey: string; TagValue: string }>;
      };
      const tagMap = new Map((tagsRes.Tags ?? []).map((t) => [t.TagKey, t.TagValue]));
      const kpRes = (await this.runner([
        'kms', 'get-key-policy', '--region', this.region, '--key-id', meta.KeyId, '--policy-name', 'default',
      ])) as { Policy?: string };
      const kpSha = kpRes.Policy ? sha256Canonical(JSON.parse(kpRes.Policy)) : undefined;
      return {
        exists: true,
        keyId: meta.KeyId,
        keyArn: meta.Arn,
        aliasName,
        enabled: meta.Enabled === true,
        publicKeyPem: pub.PublicKey
          ? `-----BEGIN PUBLIC KEY-----\n${(pub.PublicKey.replace(/\s+/g, '').match(/.{1,64}/g) ?? [pub.PublicKey]).join('\n')}\n-----END PUBLIC KEY-----`
          : undefined,
        keySpec: meta.KeySpec as RootSigningKeyState['keySpec'],
        keyUsage: meta.KeyUsage as RootSigningKeyState['keyUsage'],
        keyOrigin: meta.Origin as RootSigningKeyState['keyOrigin'],
        multiRegion: meta.MultiRegion,
        keyPolicyVerified: Boolean(kpSha),
        keyPolicySha256: kpSha,
        ownerIdentityDigest: tagMap.get('UgonduIdentityDigest'),
        managedBy: tagMap.get('UgonduManagedBy') ?? tagMap.get('ManagedBy'),
        product: tagMap.get('UgonduProduct') ?? tagMap.get('Product'),
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/NotFoundException/i.test(msg)) return { exists: false, aliasName, enabled: false };
      if (aliasName.startsWith('alias/') && /AccessDeniedException|AccessDenied/i.test(msg)) {
        const aliasPresent = await this.isKmsAliasPresent(aliasName);
        if (!aliasPresent) return { exists: false, aliasName, enabled: false };
      }
      throw err;
    }
  }

  private async isKmsAliasPresent(aliasName: string): Promise<boolean> {
    let aliasMarker: string | undefined;
    for (let page = 0; page < 50; page += 1) {
      const args = ['kms', 'list-aliases', '--region', this.region];
      if (aliasMarker) args.push('--marker', aliasMarker);
      const res = (await this.runner(args)) as {
        Aliases?: Array<{ AliasName?: string }>;
        Truncated?: boolean;
        NextMarker?: string;
      };
      if ((res.Aliases ?? []).some((entry) => entry.AliasName === aliasName)) {
        return true;
      }
      if (!res.Truncated || !res.NextMarker) break;
      aliasMarker = res.NextMarker;
    }
    return false;
  }

  public async describeEncryptionKey(aliasName: string): Promise<RootEncryptionKeyState> {
    try {
      const desc = (await this.runner(['kms', 'describe-key', '--region', this.region, '--key-id', aliasName])) as {
        KeyMetadata?: { KeyId?: string; Arn?: string; Enabled?: boolean; KeySpec?: string; KeyUsage?: string; Origin?: string; MultiRegion?: boolean };
      };
      const meta = desc.KeyMetadata;
      if (!meta?.KeyId || !meta?.Arn) return { exists: false, aliasName, enabled: false };
      const tagsRes = (await this.runner(['kms', 'list-resource-tags', '--region', this.region, '--key-id', meta.KeyId])) as {
        Tags?: Array<{ TagKey: string; TagValue: string }>;
      };
      const tagMap = new Map((tagsRes.Tags ?? []).map((t) => [t.TagKey, t.TagValue]));
      const kpRes = (await this.runner([
        'kms', 'get-key-policy', '--region', this.region, '--key-id', meta.KeyId, '--policy-name', 'default',
      ])) as { Policy?: string };
      const kpSha = kpRes.Policy ? sha256Canonical(JSON.parse(kpRes.Policy)) : undefined;
      return {
        exists: true,
        keyId: meta.KeyId,
        keyArn: meta.Arn,
        aliasName,
        enabled: meta.Enabled === true,
        keySpec: meta.KeySpec as RootEncryptionKeyState['keySpec'],
        keyUsage: meta.KeyUsage as RootEncryptionKeyState['keyUsage'],
        keyOrigin: meta.Origin as RootEncryptionKeyState['keyOrigin'],
        multiRegion: meta.MultiRegion,
        keyPolicyVerified: Boolean(kpSha),
        keyPolicySha256: kpSha,
        ownerIdentityDigest: tagMap.get('UgonduIdentityDigest'),
        managedBy: tagMap.get('UgonduManagedBy') ?? tagMap.get('ManagedBy'),
        product: tagMap.get('UgonduProduct') ?? tagMap.get('Product'),
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/NotFoundException/i.test(msg)) return { exists: false, aliasName, enabled: false };
      if (aliasName.startsWith('alias/') && /AccessDeniedException|AccessDenied/i.test(msg)) {
        const aliasPresent = await this.isKmsAliasPresent(aliasName);
        if (!aliasPresent) return { exists: false, aliasName, enabled: false };
      }
      throw err;
    }
  }

  private async resolveExistingOrOrphanedKmsKeyId(
    aliasName: string,
    ownership: {
      ownerIdentityDigest: string;
      managedBy: string;
      keySpec: 'RSA_2048' | 'SYMMETRIC_DEFAULT';
      keyUsage: 'SIGN_VERIFY' | 'ENCRYPT_DECRYPT';
      keyOrigin: 'AWS_KMS';
      multiRegion: false;
      keyPolicySha256: string;
      product: 'ugondu';
    },
  ): Promise<{ mode: 'ALREADY_ALIASED' } | { mode: 'RECOVER_ORPHAN'; keyId: string } | { mode: 'CREATE_NEW' }> {
    const aliasedKeyIds = new Set<string>();
    let aliasMarker: string | undefined;
    for (let page = 0; page < 50; page += 1) {
      const args = ['kms', 'list-aliases', '--region', this.region];
      if (aliasMarker) args.push('--marker', aliasMarker);
      const res = (await this.runner(args)) as {
        Aliases?: Array<{ AliasName?: string; TargetKeyId?: string }>;
        Truncated?: boolean;
        NextMarker?: string;
      };
      for (const entry of res.Aliases ?? []) {
        if (entry.AliasName === aliasName && entry.TargetKeyId) {
          return { mode: 'ALREADY_ALIASED' };
        }
        if (entry.TargetKeyId) aliasedKeyIds.add(entry.TargetKeyId);
      }
      if (!res.Truncated || !res.NextMarker) break;
      aliasMarker = res.NextMarker;
    }

    const unaliasedKeyIds: string[] = [];
    let keyMarker: string | undefined;
    for (let page = 0; page < 50; page += 1) {
      const args = ['kms', 'list-keys', '--region', this.region];
      if (keyMarker) args.push('--marker', keyMarker);
      const res = (await this.runner(args)) as {
        Keys?: Array<{ KeyId?: string }>;
        Truncated?: boolean;
        NextMarker?: string;
      };
      for (const entry of res.Keys ?? []) {
        if (entry.KeyId && !aliasedKeyIds.has(entry.KeyId)) unaliasedKeyIds.push(entry.KeyId);
      }
      if (!res.Truncated || !res.NextMarker) break;
      keyMarker = res.NextMarker;
    }

    const matchingOrphanKeyIds: string[] = [];
    for (const candidateKeyId of unaliasedKeyIds) {
      try {
        const tagsRes = (await this.runner([
          'kms', 'list-resource-tags', '--region', this.region, '--key-id', candidateKeyId,
        ])) as { Tags?: Array<{ TagKey: string; TagValue: string }> };
        const tagMap = new Map((tagsRes.Tags ?? []).map((t) => [t.TagKey, t.TagValue]));
        const managedByTag = tagMap.get('UgonduManagedBy') ?? tagMap.get('ManagedBy');
        const productTag = tagMap.get('UgonduProduct') ?? tagMap.get('Product');
        if (tagMap.get('UgonduIdentityDigest') !== ownership.ownerIdentityDigest ||
            managedByTag !== ownership.managedBy ||
            productTag !== ownership.product) {
          continue;
        }

        const desc = (await this.runner([
          'kms', 'describe-key', '--region', this.region, '--key-id', candidateKeyId,
        ])) as {
          KeyMetadata?: {
            KeyId?: string;
            Arn?: string;
            Enabled?: boolean;
            KeyState?: string;
            KeyManager?: string;
            KeySpec?: string;
            KeyUsage?: string;
            Origin?: string;
            MultiRegion?: boolean;
          };
        };
        const meta = desc.KeyMetadata;
        if (!meta || meta.KeyId !== candidateKeyId || !meta.Arn ||
            meta.Enabled !== true || (meta.KeyState ?? 'Enabled') !== 'Enabled' ||
            (meta.KeyManager ?? 'CUSTOMER') !== 'CUSTOMER' ||
            meta.KeySpec !== ownership.keySpec || meta.KeyUsage !== ownership.keyUsage ||
            meta.Origin !== ownership.keyOrigin || meta.MultiRegion !== ownership.multiRegion) {
          continue;
        }

        const kpRes = (await this.runner([
          'kms', 'get-key-policy', '--region', this.region, '--key-id', candidateKeyId, '--policy-name', 'default',
        ])) as { Policy?: string };
        if (!kpRes.Policy || sha256Canonical(JSON.parse(kpRes.Policy)) !== ownership.keyPolicySha256) {
          continue;
        }
        matchingOrphanKeyIds.push(candidateKeyId);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        // ABAC denies ListResourceTags/DescribeKey on untagged or foreign keys in the account;
        // skip only AccessDenied/NotFound and fail closed on any transport/service error.
        if (/AccessDeniedException|AccessDenied|NotFoundException/i.test(msg)) continue;
        throw err;
      }
    }

    if (matchingOrphanKeyIds.length > 1) {
      throw new Error(
        `KMS_ORPHAN_AMBIGUOUS:${aliasName}:count=${matchingOrphanKeyIds.length}:keyIds=${matchingOrphanKeyIds.sort().join(',')}`,
      );
    }
    if (matchingOrphanKeyIds.length === 1) {
      return { mode: 'RECOVER_ORPHAN', keyId: matchingOrphanKeyIds[0] };
    }
    return { mode: 'CREATE_NEW' };
  }

  public async provisionSigningKey(
    aliasName: string,
    ownership: {
      ownerIdentityDigest: string;
      managedBy: string;
      keySpec: 'RSA_2048';
      keyUsage: 'SIGN_VERIFY';
      keyOrigin: 'AWS_KMS';
      multiRegion: false;
      keyPolicySha256: string;
      keyPolicyDocument: string;
      product: 'ugondu';
    },
  ): Promise<RootSigningKeyState> {
    const resolution = await this.resolveExistingOrOrphanedKmsKeyId(aliasName, ownership);
    if (resolution.mode !== 'ALREADY_ALIASED') {
      let keyId: string | undefined;
      if (resolution.mode === 'RECOVER_ORPHAN') {
        keyId = resolution.keyId;
      } else {
        assertRootKeyAdminPreserved(ownership.keyPolicyDocument);
        const tags = JSON.stringify([
          { TagKey: 'UgonduIdentityDigest', TagValue: ownership.ownerIdentityDigest },
          { TagKey: 'UgonduManagedBy', TagValue: ownership.managedBy },
          { TagKey: 'UgonduProduct', TagValue: ownership.product },
        ]);
        const createArgs = [
          'kms', 'create-key', '--region', this.region,
          '--key-spec', ownership.keySpec,
          '--key-usage', ownership.keyUsage,
          '--origin', ownership.keyOrigin,
          '--bypass-policy-lockout-safety-check',
          '--policy', ownership.keyPolicyDocument,
          '--tags', tags,
        ];
        const created = (await this.runner(createArgs)) as { KeyMetadata?: { KeyId?: string } };
        keyId = created.KeyMetadata?.KeyId;
        if (!keyId) throw new Error('KMS_CREATE_KEY_NO_ID');
      }
      await this.runner(['kms', 'create-alias', '--region', this.region, '--alias-name', aliasName, '--target-key-id', keyId]);
    }
    const state = await this.describeSigningKey(aliasName);
    if (state.keyPolicySha256 !== ownership.keyPolicySha256) {
      return { ...state, keyPolicyVerified: false };
    }
    return state;
  }

  public async provisionEncryptionKey(
    aliasName: string,
    ownership: {
      ownerIdentityDigest: string;
      managedBy: string;
      keySpec: 'SYMMETRIC_DEFAULT';
      keyUsage: 'ENCRYPT_DECRYPT';
      keyOrigin: 'AWS_KMS';
      multiRegion: false;
      keyPolicySha256: string;
      keyPolicyDocument: string;
      product: 'ugondu';
    },
  ): Promise<RootEncryptionKeyState> {
    const resolution = await this.resolveExistingOrOrphanedKmsKeyId(aliasName, ownership);
    if (resolution.mode !== 'ALREADY_ALIASED') {
      let keyId: string | undefined;
      if (resolution.mode === 'RECOVER_ORPHAN') {
        keyId = resolution.keyId;
      } else {
        assertRootKeyAdminPreserved(ownership.keyPolicyDocument);
        const tags = JSON.stringify([
          { TagKey: 'UgonduIdentityDigest', TagValue: ownership.ownerIdentityDigest },
          { TagKey: 'UgonduManagedBy', TagValue: ownership.managedBy },
          { TagKey: 'UgonduProduct', TagValue: ownership.product },
        ]);
        const created = (await this.runner([
          'kms', 'create-key', '--region', this.region,
          '--key-spec', ownership.keySpec,
          '--key-usage', ownership.keyUsage,
          '--origin', ownership.keyOrigin,
          '--bypass-policy-lockout-safety-check',
          '--policy', ownership.keyPolicyDocument,
          '--tags', tags,
        ])) as { KeyMetadata?: { KeyId?: string } };
        keyId = created.KeyMetadata?.KeyId;
        if (!keyId) throw new Error('KMS_CREATE_ENCRYPTION_KEY_NO_ID');
      }
      await this.runner(['kms', 'create-alias', '--region', this.region, '--alias-name', aliasName, '--target-key-id', keyId]);
    }
    const state = await this.describeEncryptionKey(aliasName);
    if (state.keyPolicySha256 !== ownership.keyPolicySha256) {
      return { ...state, keyPolicyVerified: false };
    }
    return state;
  }

  public async signDigest(keyId: string, digestHex: string, sessionKey?: string): Promise<{ signatureBase64: string; algorithm: 'RSASSA_PSS_SHA_256' }> {
    let sessionEnv: NodeJS.ProcessEnv | undefined;
    if (sessionKey) {
      sessionEnv = this.sessionEnvs.get(sessionKey);
      if (!sessionEnv) {
        throw new Error(`ROOT_BOOTSTRAP_SESSION_CREDENTIALS_MISSING:${sessionKey}`);
      }
    }
    const signArgs = [
      'kms', 'sign', '--region', this.region, '--key-id', keyId,
      '--message', Buffer.from(digestHex, 'utf8').toString('base64'),
      '--message-type', 'RAW',
      '--signing-algorithm', 'RSASSA_PSS_SHA_256',
    ];
    const maxAttempts = sessionEnv ? 6 : 1;
    let res: { Signature?: string } | undefined;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        res = (await this.runner(signArgs, sessionEnv)) as { Signature?: string };
        break;
      } catch (err: unknown) {
        const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
        if (attempt < maxAttempts && /AccessDeniedException|AccessDenied/i.test(msg)) {
          await new Promise((resolve) => setTimeout(resolve, Math.min(this.tableCreationPollIntervalMs * attempt, 3000)));
          continue;
        }
        throw err;
      }
    }
    if (!res?.Signature) throw new Error('KMS_SIGN_NO_SIGNATURE');
    return { signatureBase64: res.Signature, algorithm: 'RSASSA_PSS_SHA_256' };
  }

  public async describeRegistryTable(tableName: string): Promise<RootRegistryTableState> {
    try {
      const desc = (await this.runner(['dynamodb', 'describe-table', '--region', this.region, '--table-name', tableName])) as {
        Table?: {
          TableArn?: string; TableStatus?: string;
          KeySchema?: Array<{ AttributeName: string; KeyType: string }>;
          SSEDescription?: { Status?: string; SSEType?: string; KMSMasterKeyArn?: string };
          DeletionProtectionEnabled?: boolean;
        };
      };
      let t = desc.Table;
      if (!t?.TableArn) return { exists: false, tableName, keySchemaValid: false, kmsEncrypted: false, pitrEnabled: false, deletionProtectionEnabled: false, resourcePolicyVerified: false };
      // A table can already exist in CREATING/UPDATING when another first-use
      // bootstrap wins the create or an earlier update is still converging.
      // Never classify that transient state as corruption; wait for ACTIVE
      // before reading tags, policies, encryption and backup state.
      if (t.TableStatus === 'CREATING' || t.TableStatus === 'UPDATING') {
        const deadline = Date.now() + this.tableCreationTimeoutMs;
        while (Date.now() < deadline && t.TableStatus !== 'ACTIVE') {
          await new Promise((resolve) => setTimeout(resolve, this.tableCreationPollIntervalMs));
          const refreshed = (await this.runner([
            'dynamodb', 'describe-table', '--region', this.region, '--table-name', tableName,
          ])) as { Table?: typeof t };
          if (!refreshed.Table?.TableArn) throw new Error('DYNAMODB_ROOT_REGISTRY_DISAPPEARED_DURING_WAIT');
          t = refreshed.Table;
        }
        if (t.TableStatus !== 'ACTIVE') {
          throw new Error(`DYNAMODB_ROOT_REGISTRY_ACTIVE_TIMEOUT:${tableName}:lastStatus=${t.TableStatus ?? 'UNKNOWN'}`);
        }
      }
      const tableArn = t.TableArn;
      if (!tableArn) throw new Error('DYNAMODB_ROOT_REGISTRY_ARN_MISSING');
      const ks = t.KeySchema ?? [];
      const keySchemaValid =
        ks.some((k) => k.AttributeName === 'scopeKey' && k.KeyType === 'HASH') &&
        ks.some((k) => k.AttributeName === 'candidate' && k.KeyType === 'RANGE');
      const backups = (await this.runner(['dynamodb', 'describe-continuous-backups', '--region', this.region, '--table-name', tableName])) as {
        ContinuousBackupsDescription?: { PointInTimeRecoveryDescription?: { PointInTimeRecoveryStatus?: string } };
      };
      const pitrEnabled = backups.ContinuousBackupsDescription?.PointInTimeRecoveryDescription?.PointInTimeRecoveryStatus === 'ENABLED';
      // DynamoDB encrypts every table at rest. No SSEDescription means the
      // AWS-owned default key; a present SSEDescription must be ENABLED.
      const atRestEncryptionVerified = !t.SSEDescription || t.SSEDescription.Status === 'ENABLED';
      const kmsEncrypted = t.SSEDescription?.Status === 'ENABLED' && t.SSEDescription.SSEType === 'KMS';
      const tagsRes = (await this.runner([
        'dynamodb', 'list-tags-of-resource', '--region', this.region, '--resource-arn', tableArn,
      ])) as { Tags?: Array<{ Key: string; Value: string }> };
      const tagMap = new Map((tagsRes.Tags ?? []).map((tag) => [tag.Key, tag.Value]));
      let resourcePolicyVerified = false;
      let resourcePolicyState: RootRegistryTableState['resourcePolicyState'] = 'UNVERIFIED_READBACK_ERROR';
      let resourcePolicyRawOutcome = 'UNCHECKED';
      let resourcePolicyCheckAttempts = 0;
      let accessBoundaryMode: RootRegistryTableState['accessBoundaryMode'] = 'UNVERIFIED';
      const requiredAbsenceConfirmations = 2;
      let confirmedAbsenceCount = 0;
      for (let checkIdx = 0; checkIdx < requiredAbsenceConfirmations; checkIdx += 1) {
        if (checkIdx > 0) {
          await new Promise((resolve) => setTimeout(resolve, Math.min(this.tableCreationPollIntervalMs, 250)));
        }
        let attemptDone = false;
        for (let retry = 0; retry < 3 && !attemptDone; retry += 1) {
          resourcePolicyCheckAttempts += 1;
          try {
            // DynamoDB GetResourcePolicy is eventually consistent. Confirm absence across
            // two reads; reject any attached resource policy fail-closed and record its digest.
            const rpRes = (await this.runner([
              'dynamodb', 'get-resource-policy', '--region', this.region, '--resource-arn', tableArn,
            ])) as { Policy?: string; RevisionId?: string };
            const parsedPolicy = typeof rpRes?.Policy === 'string' && rpRes.Policy.trim()
              ? (() => { try { return JSON.parse(rpRes.Policy); } catch { return rpRes.Policy; } })()
              : rpRes ?? {};
            const policySha = sha256Canonical(parsedPolicy);
            resourcePolicyVerified = false;
            resourcePolicyState = 'REJECTED_UNEXPECTED_POLICY';
            resourcePolicyRawOutcome = `POLICY_PRESENT_SHA256:${policySha}`;
            accessBoundaryMode = 'UNQUALIFIED_RESOURCE_POLICY_PRESENT';
            attemptDone = true;
          } catch (rpErr: unknown) {
            const errMsg = rpErr instanceof Error ? `${rpErr.message} ${(rpErr as { stderr?: string }).stderr ?? ''}` : String(rpErr);
            if (/PolicyNotFoundException/i.test(errMsg)) {
              confirmedAbsenceCount += 1;
              attemptDone = true;
            } else if (retry < 2 && /ThrottlingException|InternalServerError|RequestLimitExceeded|ServiceUnavailable/i.test(errMsg)) {
              await new Promise((resolve) => setTimeout(resolve, Math.min(this.tableCreationPollIntervalMs * (retry + 1), 500)));
            } else {
              const errCode = (errMsg.match(/\(([A-Za-z0-9]+Exception|[A-Za-z0-9]+Error|AccessDenied)\)/)?.[1]) ?? 'GetResourcePolicyError';
              resourcePolicyVerified = false;
              resourcePolicyState = 'UNVERIFIED_READBACK_ERROR';
              resourcePolicyRawOutcome = `ERROR:${errCode}`;
              accessBoundaryMode = 'UNVERIFIED';
              attemptDone = true;
            }
          }
        }
        if (resourcePolicyState === 'REJECTED_UNEXPECTED_POLICY' || (resourcePolicyState === 'UNVERIFIED_READBACK_ERROR' && confirmedAbsenceCount === 0)) {
          break;
        }
      }
      if (confirmedAbsenceCount === requiredAbsenceConfirmations) {
        resourcePolicyVerified = true;
        resourcePolicyState = 'ABSENT_POLICY_NOT_FOUND_CONFIRMED';
        resourcePolicyRawOutcome = 'PolicyNotFoundException';
        accessBoundaryMode = 'SAME_ACCOUNT_IDENTITY_AND_KMS_KEY_POLICY_ONLY';
      }
      return {
        exists: true,
        tableName,
        tableArn,
        status: (t.TableStatus as RootRegistryTableState['status']) ?? 'ACTIVE',
        keySchemaValid,
        kmsEncrypted,
        atRestEncryptionVerified,
        kmsKeyArn: t.SSEDescription?.KMSMasterKeyArn,
        pitrEnabled,
        deletionProtectionEnabled: t.DeletionProtectionEnabled === true,
        resourcePolicyVerified,
        resourcePolicyState,
        resourcePolicyRawOutcome,
        resourcePolicyCheckAttempts,
        accessBoundaryMode,
        ownerIdentityDigest: tagMap.get('UgonduIdentityDigest'),
        managedBy: tagMap.get('UgonduManagedBy') ?? tagMap.get('ManagedBy'),
        product: tagMap.get('UgonduProduct') ?? tagMap.get('Product'),
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/ResourceNotFoundException/i.test(msg)) return { exists: false, tableName, keySchemaValid: false, kmsEncrypted: false, pitrEnabled: false, deletionProtectionEnabled: false, resourcePolicyVerified: false };
      throw err;
    }
  }

  public async createRegistryTable(input: {
    tableName: string;
    kmsKeyArn?: string;
    ownerIdentityDigest: string;
    managedBy: string;
    deletionProtectionEnabled: true;
    product: 'ugondu';
  }): Promise<RootRegistryTableState> {
    try {
      const createArgs = [
        'dynamodb', 'create-table', '--region', this.region, '--table-name', input.tableName,
        '--attribute-definitions', 'AttributeName=scopeKey,AttributeType=S', 'AttributeName=candidate,AttributeType=S',
        '--key-schema', 'AttributeName=scopeKey,KeyType=HASH', 'AttributeName=candidate,KeyType=RANGE',
        '--billing-mode', 'PAY_PER_REQUEST',
      ];
      if (input.kmsKeyArn) {
        createArgs.push('--sse-specification', `Enabled=true,SSEType=KMS,KMSMasterKeyId=${input.kmsKeyArn}`);
      }
      createArgs.push(
        '--deletion-protection-enabled',
        '--tags', `Key=UgonduIdentityDigest,Value=${input.ownerIdentityDigest}`,
        `Key=UgonduManagedBy,Value=${input.managedBy}`, `Key=UgonduProduct,Value=${input.product}`,
      );
      await this.runner(createArgs);
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      // A concurrent first-use initializer may have won CreateTable. Do not
      // adopt it here: wait for ACTIVE and let the caller verify owner tags.
      if (!/ResourceInUseException|Table already exists/i.test(message)) throw err;
    }

    const deadline = Date.now() + this.tableCreationTimeoutMs;
    let lastStatus = 'NOT_VISIBLE';
    while (Date.now() < deadline) {
      try {
        const response = (await this.runner([
          'dynamodb', 'describe-table', '--region', this.region, '--table-name', input.tableName,
        ])) as { Table?: { TableStatus?: string } };
        lastStatus = response.Table?.TableStatus ?? 'UNKNOWN';
        if (lastStatus === 'ACTIVE') return this.describeRegistryTable(input.tableName);
      } catch (err: unknown) {
        const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
        if (!/ResourceNotFoundException/i.test(message)) throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, this.tableCreationPollIntervalMs));
    }
    throw new Error(`DYNAMODB_ROOT_REGISTRY_CREATE_TIMEOUT:${input.tableName}:lastStatus=${lastStatus}`);
  }

  public async enableRegistryEncryptionAndPitr(input: {
    tableName: string;
    kmsKeyArn?: string;
    deletionProtectionEnabled: true;
  }): Promise<RootRegistryTableState> {
    const runIdempotentUpdateTable = async (extraArgs: string[]): Promise<void> => {
      try {
        await this.runner(['dynamodb', 'update-table', '--region', this.region, '--table-name', input.tableName, ...extraArgs]);
      } catch (err: unknown) {
        const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
        if (!/Nothing to update|already enabled|unchanged|SSEStatus is already/i.test(msg)) {
          throw err;
        }
      }
    };
    if (input.kmsKeyArn) {
      await runIdempotentUpdateTable(['--sse-specification', `Enabled=true,SSEType=KMS,KMSMasterKeyId=${input.kmsKeyArn}`]);
    } else {
      await runIdempotentUpdateTable(['--deletion-protection-enabled']);
    }

    const deadline = Date.now() + this.tableCreationTimeoutMs;
    let pitrUpdated = false;
    while (!pitrUpdated) {
      try {
        await this.runner([
          'dynamodb', 'update-continuous-backups', '--region', this.region, '--table-name', input.tableName,
          '--point-in-time-recovery-specification', 'PointInTimeRecoveryEnabled=true',
        ]);
        pitrUpdated = true;
      } catch (err: unknown) {
        const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
        if (Date.now() < deadline && /TableInUseException|ContinuousBackupsUnavailableException/i.test(msg)) {
          await new Promise((resolve) => setTimeout(resolve, this.tableCreationPollIntervalMs));
          continue;
        }
        throw err;
      }
    }

    let lastState: RootRegistryTableState | undefined;
    let deletionProtectionSent = !input.kmsKeyArn;
    while (Date.now() < deadline) {
      lastState = await this.describeRegistryTable(input.tableName);
      if (!lastState.exists) throw new Error('DYNAMODB_ROOT_REGISTRY_DISAPPEARED_DURING_PROTECTION_UPDATE');
      if (!lastState.resourcePolicyVerified) throw new Error('DYNAMODB_ROOT_REGISTRY_RESOURCE_POLICY_NOT_VERIFIED');
      if (input.kmsKeyArn && lastState.kmsEncrypted && lastState.kmsKeyArn !== input.kmsKeyArn) {
        throw new Error('DYNAMODB_ROOT_REGISTRY_KMS_KEY_MISMATCH');
      }
      if (lastState.status === 'ACTIVE' && input.deletionProtectionEnabled && !lastState.deletionProtectionEnabled && !deletionProtectionSent) {
        await runIdempotentUpdateTable(['--deletion-protection-enabled']);
        deletionProtectionSent = true;
        await new Promise((resolve) => setTimeout(resolve, this.tableCreationPollIntervalMs));
        continue;
      }
      const encryptionReady = input.kmsKeyArn
        ? lastState.kmsEncrypted && lastState.kmsKeyArn === input.kmsKeyArn
        : lastState.atRestEncryptionVerified === true;
      if (lastState.status === 'ACTIVE' && encryptionReady && lastState.pitrEnabled &&
          lastState.deletionProtectionEnabled === input.deletionProtectionEnabled) {
        return lastState;
      }
      await new Promise((resolve) => setTimeout(resolve, this.tableCreationPollIntervalMs));
    }
    throw new Error(
      `DYNAMODB_ROOT_REGISTRY_PROTECTION_TIMEOUT:${input.tableName}:kms=${lastState?.kmsEncrypted}:pitr=${lastState?.pitrEnabled}:deletionProtection=${lastState?.deletionProtectionEnabled}`,
    );
  }

  public async ensureMinimumBootstrapAuthority(input: {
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
  }> {
    const roleName = input.roleArn.split('/').pop() ?? input.roleArn;
    await this.runner(['iam', 'attach-role-policy', '--role-name', roleName, '--policy-arn', input.policyArn]);
    const attached = (await this.runner(['iam', 'list-attached-role-policies', '--role-name', roleName])) as {
      AttachedPolicies?: Array<{ PolicyArn: string }>;
    };
    const arns = (attached.AttachedPolicies ?? []).map((p) => p.PolicyArn);
    const temporaryGrantAttached = arns.includes(input.policyArn);
    const noUnexpectedAttachedPoliciesVerified = arns.every((a) => a === input.policyArn);

    const inline = (await this.runner(['iam', 'list-role-policies', '--role-name', roleName])) as { PolicyNames?: string[] };
    const noInlinePoliciesVerified = (inline.PolicyNames ?? []).length === 0;

    const roleData = (await this.runner(['iam', 'get-role', '--role-name', roleName])) as {
      Role?: { AssumeRolePolicyDocument?: unknown };
    };
    const rawTrust = roleData.Role?.AssumeRolePolicyDocument;
    const trustDoc = typeof rawTrust === 'string' ? JSON.parse(decodeURIComponent(rawTrust)) : rawTrust;
    const trustStr = JSON.stringify(trustDoc ?? {});
    const trustPolicyVerified = trustStr.includes(input.callerPrincipalArn);

    const polMeta = (await this.runner(['iam', 'get-policy', '--policy-arn', input.policyArn])) as {
      Policy?: { DefaultVersionId?: string };
    };
    const verId = polMeta.Policy?.DefaultVersionId ?? 'v1';
    const polVer = (await this.runner([
      'iam', 'get-policy-version', '--policy-arn', input.policyArn, '--version-id', verId,
    ])) as { PolicyVersion?: { Document?: unknown } };
    const rawDoc = polVer.PolicyVersion?.Document;
    const polDoc = typeof rawDoc === 'string' ? JSON.parse(decodeURIComponent(rawDoc)) : rawDoc;
    const policyDigestVerified = sha256Canonical(polDoc) === input.policySha256;

    if (temporaryGrantAttached && trustPolicyVerified && policyDigestVerified) {
      const assumed = (await this.runner([
        'sts', 'assume-role', '--role-arn', input.roleArn,
        '--role-session-name', input.temporaryGrantName.slice(0, 64),
        '--duration-seconds', '900',
        '--tags', `Key=UgonduTransactionId,Value=${input.temporaryGrantName}`, 'Key=UgonduCOR,Value=true',
      ])) as { Credentials?: { AccessKeyId: string; SecretAccessKey: string; SessionToken: string } };
      if (assumed.Credentials) {
        this.sessionEnvs.set(input.temporaryGrantName, {
          AWS_ACCESS_KEY_ID: assumed.Credentials.AccessKeyId,
          AWS_SECRET_ACCESS_KEY: assumed.Credentials.SecretAccessKey,
          AWS_SESSION_TOKEN: assumed.Credentials.SessionToken,
        });
      }
    }
    return {
      roleArn: input.roleArn,
      temporaryGrantAttached,
      ownerIdentityDigest: input.ownerIdentityDigest,
      trustPolicyVerified,
      policyDigestVerified,
      noInlinePoliciesVerified,
      noUnexpectedAttachedPoliciesVerified,
    };
  }

  public async revokeTemporaryBootstrapGrant(input: {
    roleArn: string;
    policyArn: string;
    temporaryGrantName: string;
  }): Promise<{ revoked: boolean; readBackStillAttached: boolean; detail?: string }> {
    this.sessionEnvs.delete(input.temporaryGrantName);
    const roleName = input.roleArn.split('/').pop() ?? input.roleArn;
    try {
      await this.runner(['iam', 'detach-role-policy', '--role-name', roleName, '--policy-arn', input.policyArn]);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!/NoSuchEntity/i.test(msg)) {
        return { revoked: false, readBackStillAttached: true, detail: msg };
      }
    }
    const attached = (await this.runner(['iam', 'list-attached-role-policies', '--role-name', roleName])) as {
      AttachedPolicies?: Array<{ PolicyArn: string }>;
    };
    const stillAttached = (attached.AttachedPolicies ?? []).some((p) => p.PolicyArn === input.policyArn);
    return { revoked: !stillAttached, readBackStillAttached: stillAttached };
  }

  public async acquireRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseTtlSeconds: number;
  }): Promise<{ acquired: boolean; leaseToken?: string; fencingGeneration?: number; expiresAt?: string; detail?: string }> {
    const adapter = new DynamoDbRootBootstrapLeaseAdapter(
      input.tableName,
      new AwsCliDynamoDbRootBootstrapLeasePort(input.tableName, this.region),
    );
    return adapter.acquireRootBootstrapLease(input);
  }

  public async renewAndVerifyRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration: number;
    leaseTtlSeconds: number;
  }): Promise<{ held: boolean; fencingGeneration?: number; expiresAt?: string; detail?: string }> {
    const adapter = new DynamoDbRootBootstrapLeaseAdapter(
      input.tableName,
      new AwsCliDynamoDbRootBootstrapLeasePort(input.tableName, this.region),
    );
    return adapter.renewAndVerifyRootBootstrapLease(input);
  }

  public async releaseRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration?: number;
  }): Promise<{ released: boolean; readBackStillOwned: boolean; detail?: string }> {
    const adapter = new DynamoDbRootBootstrapLeaseAdapter(
      input.tableName,
      new AwsCliDynamoDbRootBootstrapLeasePort(input.tableName, this.region),
    );
    return adapter.releaseRootBootstrapLease(input);
  }

  public async recoverExpiredRootBootstrapLease(input: {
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
  }> {
    const adapter = new DynamoDbRootBootstrapLeaseAdapter(
      input.tableName,
      new AwsCliDynamoDbRootBootstrapLeasePort(input.tableName, this.region),
    );
    return adapter.recoverExpiredRootBootstrapLease(input);
  }
}
