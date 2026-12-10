/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / DynamoDB Name Registry & Live IAM Attestation Tests
 * File           : dynamodb-registry-and-iam-attestation.spec.ts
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
import {
  AwsCliIamStsTransport,
  AwsLiveIamAttestationAdapter,
  DynamoDbResourceNameRegistry,
  PermissionClosureEngine,
  ResourceNamingStrategy,
  UniversalBootstrapRuntime,
  type DynamoDbAtomicTransport,
  type DynamoDbReservedNameRecord,
  type IamStsInspectionTransport,
  type AuthorityReceiptSigner,
} from '../continuity';

describe('DynamoDbResourceNameRegistry & AwsLiveIamAttestationAdapter', () => {
  const authorityKeys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const authorityKeyId = 'test-kms-authority-key';
  const originalPublicKey = process.env.UGONDU_AUTHORITY_ATTESTATION_PUBLIC_KEY_PEM;
  const originalKeyId = process.env.UGONDU_AUTHORITY_ATTESTATION_KEY_ID;
  const signer: AuthorityReceiptSigner = {
    async sign(payload) {
      return {
        keyId: authorityKeyId,
        signature: crypto.sign('sha256', Buffer.from(payload, 'utf8'), { key: authorityKeys.privateKey, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }).toString('base64'),
      };
    },
  };

  beforeEach(() => {
    process.env.UGONDU_AUTHORITY_ATTESTATION_PUBLIC_KEY_PEM = authorityKeys.publicKey.export({ type: 'spki', format: 'pem' }).toString();
    process.env.UGONDU_AUTHORITY_ATTESTATION_KEY_ID = authorityKeyId;
  });

  afterAll(() => {
    if (originalPublicKey === undefined) delete process.env.UGONDU_AUTHORITY_ATTESTATION_PUBLIC_KEY_PEM;
    else process.env.UGONDU_AUTHORITY_ATTESTATION_PUBLIC_KEY_PEM = originalPublicKey;
    if (originalKeyId === undefined) delete process.env.UGONDU_AUTHORITY_ATTESTATION_KEY_ID;
    else process.env.UGONDU_AUTHORITY_ATTESTATION_KEY_ID = originalKeyId;
  });

  function createInMemoryDynamoTransport(): DynamoDbAtomicTransport {
    const store = new Map<string, DynamoDbReservedNameRecord>();
    const keyOf = (scopeKey: string, candidate: string) => `${scopeKey}::${candidate}`;
    return {
      async putItemIfAbsentOrOwned(record) {
        const k = keyOf(record.scopeKey, record.candidate);
        const existing = store.get(k);
        if (existing) {
          return { conditionalCheckFailed: true };
        }
        store.set(k, { ...record });
        return { conditionalCheckFailed: false };
      },
      async getItemConsistent(scopeKey, candidate) {
        return store.get(keyOf(scopeKey, candidate)) ?? null;
      },
      async markItemAbortedIfOwned(scopeKey, candidate, ownerKey) {
        const k = keyOf(scopeKey, candidate);
        const existing = store.get(k);
        if (!existing || existing.ownerKey !== ownerKey || existing.reservationState !== 'RESERVED') return { marked: false };
        store.set(k, { ...existing, reservationState: 'ABORTED' });
        return { marked: true };
      },
    };
  }

  it('reserves names atomically, handles idempotent re-entry, retries on collision, and tombstones aborted names', async () => {
    const transport = createInMemoryDynamoTransport();
    const registry = new DynamoDbResourceNameRegistry(transport);

    const request = {
      organizationNamespace: 'airroofers',
      productSlug: 'akpati',
      environment: 'staging',
      provider: 'aws',
      accountOrTenantId: '971671216490',
      partitionOrCloud: 'aws',
      regionOrLocation: 'eu-west-3',
      parentScope: '971671216490',
      resourceType: 'AWS::S3::Bucket',
      logicalResourceId: 'EvidenceBucket',
      deploymentKey: 'dep-001',
      profile: {
        profileId: 'aws-s3-bucket',
        provider: 'aws',
        resourceType: 'AWS::S3::Bucket',
        uniquenessScope: 'GLOBAL' as const,
        maxLength: 63,
        allowedPattern: '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$',
        normalization: 'LOWER_DNS_LABEL' as const,
        prefix: 'ug',
      },
    };

    const first = await ResourceNamingStrategy.reserve(request, registry);
    expect(first.status).toBe('RESERVED');

    const idempotent = await ResourceNamingStrategy.reserve(request, registry);
    expect(idempotent.status).toBe('ALREADY_RESERVED_BY_OWNER');
    expect(idempotent.candidate).toBe(first.candidate);

    // Pre-occupy attempt 0 candidate with another owner to force collision retry
    const otherRequest = { ...request, deploymentKey: 'dep-002' };
    const candidate0 = ResourceNamingStrategy.createCandidate(otherRequest, 0);
    await transport.putItemIfAbsentOrOwned({
      scopeKey: candidate0.scopeKey,
      candidate: candidate0.candidate,
      ownerKey: 'other-owner',
      identityDigest: 'other-digest',
      reservationId: 'res-other',
      collisionAttempt: 0,
      reservedAt: new Date().toISOString(),
      reservationState: 'RESERVED',
    });

    const retried = await ResourceNamingStrategy.reserve(otherRequest, registry);
    expect(retried.status).toBe('RESERVED');
    expect(retried.collisionAttempt).toBe(1);
    expect(retried.candidate).not.toBe(candidate0.candidate);

    const released = await registry.releaseReservation(first.scopeKey, first.candidate, first.ownerKey);
    expect(released.released).toBe(true);
    const afterAbort = await ResourceNamingStrategy.reserve(request, registry);
    expect(afterAbort.status).toBe('RESERVED');
    expect(afterAbort.collisionAttempt).toBe(1);
    expect(afterAbort.candidate).not.toBe(first.candidate);
  });

  it('attests a fully covered test IAM snapshot with KMS-style RSA receipt and closes PermissionClosureEngine', async () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-live-attest-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      ssmOperations: [{
        instanceId: 'i-09d077ebb3f9dfa83',
        documentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiDeploy',
        commandDigestSha256: 'c'.repeat(64),
        requiresCommandDigestApproval: true,
      }],
    });

    const execPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph,
      roleId: 'execution_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
    });

    const okTransport: IamStsInspectionTransport = {
      async inspectRoleSnapshot(roleArn) {
        return {
          callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
          roleArn,
          trustPolicy: {
            Statement: [{ Effect: 'Allow', Action: 'sts:AssumeRole', Principal: { AWS: 'arn:aws:iam::971671216490:role/UgonduCORRunner' } }],
          },
          identityPolicies: execPack.policy_documents.map((d) => ({ Statement: d.document.Statement as any })),
          simulatedDenies: [],
          inspectionCoverage: {
            trustPolicy: true, identityPolicies: true, permissionsBoundary: true,
            organizationSCPs: true, sessionPolicies: true, resourcePolicies: true,
            kmsKeyPolicies: true, assumeRoleCanary: true, simulationComplete: true,
          },
        };
      },
    };

    const adapter = new AwsLiveIamAttestationAdapter(okTransport, signer);
    const attested = await adapter.attestRoleAuthority({
      planDigest: graph.planDigest,
      roleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      operations: graph.operations,
    });

    expect(attested.status).toBe('ATTESTED');
    expect(attested.evaluationResult?.authorityReceiptVerified).toBe(true);

    const closure = PermissionClosureEngine.provePermissionClosure({
      graph,
      roleArns: {
        runner_base: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
        execution_role: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      },
      effectiveIamByRole: {
        execution_role: attested.evaluationInput!,
      },
      requireEffectiveIamReadback: true,
      runtimePrerequisites: ['Verify SSM node online'],
    });
    expect(closure.status).toBe('CLOSED');
    expect(closure.effectiveIam.authorityReceiptVerified).toBe(true);
  });

  it('refuses to attest when SCP, session, resource, KMS or assume-role coverage is absent', async () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490', region: 'eu-west-3', environment: 'staging',
      projectSlug: 'akpati', transactionId: 'tx-coverage-gap-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      ssmOperations: [{ instanceId: 'i-09d077ebb3f9dfa83', documentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiDeploy', commandDigestSha256: 'e'.repeat(64), requiresCommandDigestApproval: true }],
    });
    const incompleteTransport: IamStsInspectionTransport = {
      async inspectRoleSnapshot(roleArn) {
        return {
          callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner', roleArn,
          trustPolicy: { Statement: [{ Effect: 'Allow', Action: 'sts:AssumeRole', Principal: { AWS: 'arn:aws:iam::971671216490:role/UgonduCORRunner' } }] },
          identityPolicies: [], simulatedDenies: [],
          inspectionCoverage: {
            trustPolicy: true, identityPolicies: true, permissionsBoundary: true,
            organizationSCPs: false, sessionPolicies: false, resourcePolicies: false,
            kmsKeyPolicies: false, assumeRoleCanary: false, simulationComplete: true,
          },
        };
      },
    };
    const result = await new AwsLiveIamAttestationAdapter(incompleteTransport, signer).attestRoleAuthority({
      planDigest: graph.planDigest, roleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole', operations: graph.operations,
    });
    expect(result.status).toBe('AUTHORITY_GAP');
    expect(result.errorDetail).toContain('IAM_INSPECTION_COVERAGE_INCOMPLETE');
    expect(result.evaluationInput).toBeUndefined();
  });

  it('fails closed with AUTHORITY_GAP when live IAM inspection throws AccessDenied or SimulatePrincipalPolicy denies', async () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-live-attest-deny-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      ssmOperations: [{
        instanceId: 'i-09d077ebb3f9dfa83',
        documentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiDeploy',
        commandDigestSha256: 'd'.repeat(64),
        requiresCommandDigestApproval: true,
      }],
    });

    const denyTransport: IamStsInspectionTransport = {
      async inspectRoleSnapshot() {
        throw new Error('AccessDenied: iam:ListAttachedRolePolicies');
      },
    };
    const adapter = new AwsLiveIamAttestationAdapter(denyTransport, signer);
    const res = await adapter.attestRoleAuthority({
      planDigest: graph.planDigest,
      roleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      operations: graph.operations,
    });
    expect(res.status).toBe('AUTHORITY_GAP');
    expect(res.errorDetail).toContain('AccessDenied');
  });

  it('AwsCliIamStsTransport inspects all 9 layers including SCP, boundary, resource, KMS, and AssumeRole canary and fails closed on SCP denial', async () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-9layer-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      ssmOperations: [{
        instanceId: 'i-09d077ebb3f9dfa83',
        documentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiDeploy',
        commandDigestSha256: 'e'.repeat(64),
        requiresCommandDigestApproval: true,
      }],
    });
    const execPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph,
      roleId: 'execution_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
    });

    const mkTransport = (scpDenied: boolean) => new AwsCliIamStsTransport(async <T>(args: string[]): Promise<T> => {
      const cmd = `${args[0]} ${args[1]}`;
      if (cmd === 'sts get-caller-identity') return { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' } as T;
      if (cmd === 'iam get-role') {
        return {
          Role: {
            Arn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
            AssumeRolePolicyDocument: {
              Statement: [
                { Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' }, Action: 'sts:AssumeRole' },
              ],
            },
          },
        } as T;
      }
      if (cmd === 'iam list-attached-role-policies') return { AttachedPolicies: [{ PolicyArn: 'arn:aws:iam::971671216490:policy/Exec' }] } as T;
      if (cmd === 'iam get-policy') return { Policy: { DefaultVersionId: 'v1' } } as T;
      if (cmd === 'iam get-policy-version') return { PolicyVersion: { Document: { Version: '2012-10-17', Statement: execPack.policy_documents[0].document.Statement } } } as T;
      if (cmd === 'iam list-role-policies') return { PolicyNames: [] } as T;
      if (cmd === 'iam simulate-principal-policy') {
        const actIdx = args.indexOf('--action-names');
        const resIdx = args.indexOf('--resource-arns');
        const acts = args.slice(actIdx + 1, resIdx);
        const rsrcs = args.slice(resIdx + 1);
        const EvaluationResults = acts.flatMap((a) => rsrcs.map((r) => ({ EvalActionName: a, EvalResourceName: r, EvalDecision: 'allowed' })));
        return { EvaluationResults } as T;
      }
      if (cmd === 'organizations list-parents') {
        const child = args[args.indexOf('--child-id') + 1];
        if (child === '971671216490') return { Parents: [{ Id: 'ou-abcd-12345678', Type: 'ORGANIZATIONAL_UNIT' }] } as T;
        if (child === 'ou-abcd-12345678') return { Parents: [{ Id: 'r-abcd', Type: 'ROOT' }] } as T;
        if (child === 'r-abcd') return { Parents: [] } as T;
        return { Parents: [] } as T;
      }
      if (cmd === 'organizations list-policies-for-target') {
        if (scpDenied) throw new Error('AccessDeniedException');
        return { Policies: [{ Id: 'p-FullAWSAccess' }] } as T;
      }
      if (cmd === 'organizations describe-policy') {
        return { Policy: { Content: JSON.stringify({ Version: '2012-10-17', Statement: [{ Effect: 'Allow', Action: '*', Resource: '*' }] }) } } as T;
      }
      if (cmd === 'sts assume-role') return { Credentials: { AccessKeyId: 'ASIA1' } } as T;
      return {} as T;
    });

    const okAdapter = new AwsLiveIamAttestationAdapter(mkTransport(false), signer);
    const okRes = await okAdapter.attestRoleAuthority({
      planDigest: graph.planDigest,
      roleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      operations: graph.operations,
    });
    expect(okRes.status).toBe('ATTESTED');

    const scpFailAdapter = new AwsLiveIamAttestationAdapter(mkTransport(true), signer);
    const scpRes = await scpFailAdapter.attestRoleAuthority({
      planDigest: graph.planDigest,
      roleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      operations: graph.operations,
    });
    expect(scpRes.status).toBe('AUTHORITY_GAP');
    expect(scpRes.errorDetail).toContain('organizationSCPs');
  });

  it('fails closed on inherited OU SCP deny, DynamoDB/KMS resource policy deny, unsupported S3 resource policy, and duplicate simulation pairs', async () => {
    const planDigest = 'f'.repeat(64);
    const operations = [{
      operationId: 'op-ddb-kms',
      capabilityId: 'cap.bootstrap.resource_name_registry',
      resourceFamily: 'state.dynamodb',
      logicalResourceId: 'RegistryTable',
      resourceType: 'AWS::DynamoDB::Table',
      targetRoleId: 'execution_role' as const,
      providerActions: ['dynamodb:PutItem'],
      verificationActions: ['kms:DescribeKey'],
      rollbackActions: [],
      resourceArns: [
        'arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-root-name-registry',
        'arn:aws:kms:eu-west-3:971671216490:key/key-root-1',
      ],
    }];
    const execStatements = [{
      Effect: 'Allow',
      Action: ['dynamodb:PutItem', 'kms:DescribeKey'],
      Resource: operations[0].resourceArns,
    }];

    const runScenario = (opts: {
      ouDeny?: boolean;
      ouNotActionDeny?: boolean;
      ouConditionDeny?: boolean;
      emptyOuPolicies?: boolean;
      conditionalTrustDeny?: boolean;
      acctNarrow?: boolean;
      incompleteHierarchy?: boolean;
      ddbDeny?: boolean;
      ddbNotActionDeny?: boolean;
      kmsDeny?: boolean;
      kmsMissingAllow?: boolean;
      duplicateSim?: boolean;
      extraSim?: boolean;
      extraResourceArn?: string;
    }) => {
      const transport = new AwsCliIamStsTransport(async <T>(args: string[]): Promise<T> => {
        const cmd = `${args[0]} ${args[1]}`;
        if (cmd === 'sts get-caller-identity') return { Arn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' } as T;
        if (cmd === 'iam get-role') {
          return {
            Role: {
              Arn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
              AssumeRolePolicyDocument: {
                Statement: [
                  { Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' }, Action: 'sts:AssumeRole' },
                  ...(opts.conditionalTrustDeny ? [{ Effect: 'Deny', Principal: { AWS: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest' }, Action: 'sts:AssumeRole', Condition: { StringEquals: { 'aws:SourceIp': '192.0.2.1' } } }] : []),
                ],
              },
            },
          } as T;
        }
        if (cmd === 'iam list-attached-role-policies') return { AttachedPolicies: [{ PolicyArn: 'arn:aws:iam::971671216490:policy/Exec' }] } as T;
        if (cmd === 'iam get-policy') return { Policy: { DefaultVersionId: 'v1' } } as T;
        if (cmd === 'iam get-policy-version') return { PolicyVersion: { Document: { Version: '2012-10-17', Statement: execStatements } } } as T;
        if (cmd === 'iam list-role-policies') return { PolicyNames: [] } as T;
        if (cmd === 'iam simulate-principal-policy') {
          const actIdx = args.indexOf('--action-names');
          const resIdx = args.indexOf('--resource-arns');
          const acts = args.slice(actIdx + 1, resIdx);
          const rsrcs = args.slice(resIdx + 1);
          let EvaluationResults = acts.flatMap((a) => rsrcs.map((r) => ({ EvalActionName: a, EvalResourceName: r, EvalDecision: 'allowed' })));
          if (opts.duplicateSim && EvaluationResults.length >= 2) {
            EvaluationResults = [EvaluationResults[0], EvaluationResults[0], ...EvaluationResults.slice(2)];
          }
          if (opts.extraSim) {
            EvaluationResults = [...EvaluationResults, { EvalActionName: 'ec2:DescribeInstances', EvalResourceName: '*', EvalDecision: 'allowed' }];
          }
          return { EvaluationResults } as T;
        }
        if (cmd === 'organizations list-parents') {
          const child = args[args.indexOf('--child-id') + 1];
          if (opts.incompleteHierarchy) {
            const nextIdx = child === '971671216490' ? 1 : Number(child.split('-').pop() ?? '0') + 1;
            return { Parents: [{ Id: `ou-abcd-${String(nextIdx).padStart(8, '0')}`, Type: 'ORGANIZATIONAL_UNIT' }] } as T;
          }
          if (child === '971671216490') return { Parents: [{ Id: 'ou-abcd-12345678', Type: 'ORGANIZATIONAL_UNIT' }] } as T;
          if (child === 'ou-abcd-12345678') return { Parents: [{ Id: 'r-abcd', Type: 'ROOT' }] } as T;
          if (child === 'r-abcd') throw new Error('ListParents must never be called with a Root ID');
          return { Parents: [] } as T;
        }
        if (cmd === 'organizations list-policies-for-target') {
          const tgt = args[args.indexOf('--target-id') + 1];
          if (tgt === 'ou-abcd-12345678' && opts.emptyOuPolicies) return { Policies: [] } as T;
          return { Policies: [{ Id: tgt === 'ou-abcd-12345678' ? 'p-ou' : 'p-acct' }] } as T;
        }
        if (cmd === 'organizations describe-policy') {
          const pid = args[args.indexOf('--policy-id') + 1];
          let stmt: Array<Record<string, unknown>> = [{ Effect: 'Allow', Action: '*', Resource: '*' }];
          if (pid === 'p-ou' && opts.ouDeny) stmt = [{ Effect: 'Deny', Action: 'dynamodb:PutItem', Resource: '*' }];
          if (pid === 'p-ou' && opts.ouNotActionDeny) stmt = [{ Effect: 'Deny', NotAction: 's3:GetObject', Resource: '*' }];
          if (pid === 'p-ou' && opts.ouConditionDeny) stmt = [{ Effect: 'Deny', Action: 'dynamodb:PutItem', Resource: '*', Condition: { StringEquals: { 'aws:RequestedRegion': 'us-east-1' } } }];
          if (pid === 'p-acct' && opts.acctNarrow) stmt = [{ Effect: 'Allow', Action: 's3:GetObject', Resource: '*' }];
          return { Policy: { Content: JSON.stringify({ Version: '2012-10-17', Statement: stmt }) } } as T;
        }
        if (cmd === 'dynamodb get-resource-policy') {
          let stmt: Array<Record<string, unknown>> = [{ Effect: 'Allow', Principal: '*', Action: 'dynamodb:PutItem', Resource: '*' }];
          if (opts.ddbDeny) stmt = [{ Effect: 'Deny', Action: 'dynamodb:PutItem', Resource: '*' }];
          if (opts.ddbNotActionDeny) stmt = [{ Effect: 'Deny', NotAction: 's3:GetObject', Resource: '*' }];
          return { Policy: JSON.stringify({ Version: '2012-10-17', Statement: stmt }) } as T;
        }
        if (cmd === 'kms get-key-policy') {
          let stmt: Array<Record<string, unknown>> = [{ Effect: 'Allow', Principal: '*', Action: 'kms:*', Resource: '*' }];
          if (opts.kmsDeny) stmt = [{ Effect: 'Deny', Action: 'kms:DescribeKey', Resource: '*' }];
          if (opts.kmsMissingAllow) stmt = [{ Effect: 'Allow', Principal: { AWS: 'arn:aws:iam::971671216490:role/OtherRole' }, Action: 'kms:*', Resource: '*' }];
          return { Policy: JSON.stringify({ Version: '2012-10-17', Statement: stmt }) } as T;
        }
        if (cmd === 'sts assume-role') return { Credentials: { AccessKeyId: 'ASIA1' } } as T;
        return {} as T;
      });
      const adapter = new AwsLiveIamAttestationAdapter(transport, signer);
      const ops = opts.extraResourceArn
        ? [{ ...operations[0], resourceArns: [...operations[0].resourceArns, opts.extraResourceArn] }]
        : operations;
      return adapter.attestRoleAuthority({
        planDigest,
        roleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
        operations: ops,
      });
    };

    expect((await runScenario({ ouDeny: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ ouNotActionDeny: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ ouConditionDeny: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ emptyOuPolicies: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ conditionalTrustDeny: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ acctNarrow: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ incompleteHierarchy: true })).errorDetail).toContain('organizationSCPs');
    expect((await runScenario({ ddbDeny: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ ddbNotActionDeny: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ kmsDeny: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ kmsMissingAllow: true })).status).toBe('AUTHORITY_GAP');
    expect((await runScenario({ duplicateSim: true })).errorDetail).toContain('simulationComplete');
    expect((await runScenario({ extraSim: true })).errorDetail).toContain('simulationComplete');
    expect((await runScenario({ extraResourceArn: 'arn:aws:s3:::uninspected-bucket' })).errorDetail).toContain('resourcePolicies');
  });
});
