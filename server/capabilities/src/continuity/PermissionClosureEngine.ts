/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Permission Closure & First-Use Bootstrap Engine
 * File           : PermissionClosureEngine.ts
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
import { buildAuthorityGapDiagnosis } from './UniversalBootstrapCompiler';
import { UniversalBootstrapRuntime } from './UniversalBootstrapRuntime';
import type {
  EffectiveIamEvaluationInput,
  EffectiveIamEvaluationResult,
  EffectiveIamPolicyDocument,
  FirstUseBootstrapHandoffPackage,
  LogicalBootstrapRoleId,
  PermissionClosureCheck,
  PermissionClosureReport,
  PlanBoundPolicyPack,
  PlannedCloudOperation,
  PlanOperationGraphResult,
  ProviderQualificationStatus,
  SupportedClosureProvider,
} from './UniversalBootstrapTypes';

const DOCUMENTED_WILDCARD_EXCEPTIONS: Record<string, string> = {
  'ssm:GetCommandInvocation': 'AWS Systems Manager defines no resource type for GetCommandInvocation; adapter binds exact CommandId and InstanceId.',
  'ssm:ListCommandInvocations': 'AWS Systems Manager defines no resource type for ListCommandInvocations; adapter always filters exact CommandId and InstanceId.',
  'ssm:DescribeInstanceInformation': 'AWS Systems Manager defines no resource type for DescribeInstanceInformation; adapter filters the exact managed InstanceId.',
  'ecr:DescribeRepositories': 'AWS ECR repository inventory discovery is account/region-scoped and read-only.',
  'ecs:ListClusters': 'AWS ECS cluster inventory discovery is account/region-scoped and read-only.',
  'route53:GetChange': 'Route 53 exposes change status by change ID and does not support a hosted-zone resource ARN for this action.',
  'route53:ListHostedZonesByName': 'Route 53 hosted-zone discovery has no resource-level authorization; adapter sends exact DNSName and accepts only exact zone-name matches before pinning the hosted-zone ARN.',
  'acm:ListCertificates': 'AWS Certificate Manager certificate inventory is read-only and does not support resource-level authorization for this action.',
};

const SUPPORTED_PROVIDERS = new Set<SupportedClosureProvider>([
  'aws',
  'gcp',
  'azure',
  'kubernetes',
  'vps_private_cloud',
  'cpanel_directadmin_shared_hosting',
  'generic_hosting',
]);

function wildcardPatternToRegex(pattern: string): RegExp {
  const escaped = pattern.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return new RegExp(`^${escaped}$`, 'i');
}

function matchesIamPattern(pattern: string, value: string): boolean {
  if (pattern === '*') return true;
  if (!pattern.includes('*')) return pattern.toLowerCase() === value.toLowerCase();
  return wildcardPatternToRegex(pattern).test(value);
}

function conditionMatches(
  condition: Record<string, Record<string, string | string[]>> | undefined,
  context: Record<string, string | string[]> = {},
): boolean {
  if (!condition) return true;
  for (const [operator, entries] of Object.entries(condition)) {
    if (!['StringEquals', 'ArnEquals', 'ForAllValues:StringEquals', 'StringLike'].includes(operator)) return false;
    for (const [key, expectedRaw] of Object.entries(entries)) {
      const actualRaw = context[key];
      if (actualRaw === undefined) return false;
      const actual = Array.isArray(actualRaw) ? actualRaw : [actualRaw];
      const expected = Array.isArray(expectedRaw) ? expectedRaw : [expectedRaw];
      if (operator === 'ForAllValues:StringEquals') {
        if (!actual.every((value) => expected.includes(value))) return false;
      } else if (operator === 'StringLike') {
        if (!actual.some((value) => expected.some((pattern) => matchesIamPattern(pattern, value)))) return false;
      } else if (!actual.some((value) => expected.includes(value))) return false;
    }
  }
  return true;
}

function statementMatches(
  stmt: { Action: string | string[]; Resource?: string | string[]; Condition?: Record<string, Record<string, string | string[]>> },
  action: string,
  resource: string,
  context: Record<string, string | string[]> = {},
): boolean {
  const actions = Array.isArray(stmt.Action) ? stmt.Action : [stmt.Action];
  const resources = Array.isArray(stmt.Resource) ? stmt.Resource : stmt.Resource ? [stmt.Resource] : [];
  return actions.some((a) => matchesIamPattern(a, action))
    && resources.some((r) => matchesIamPattern(r, resource))
    && conditionMatches(stmt.Condition, context);
}

function evaluatePolicyLayer(
  docs: EffectiveIamPolicyDocument[],
  action: string,
  resource: string,
  context: Record<string, string | string[]> = {},
): { allowed: boolean; explicitlyDenied: boolean } {
  let allowed = false;
  for (const doc of docs) {
    for (const stmt of doc.Statement ?? []) {
      if (!statementMatches(stmt, action, resource, context)) continue;
      if (stmt.Effect === 'Deny') return { allowed: false, explicitlyDenied: true };
      if (stmt.Effect === 'Allow') allowed = true;
    }
  }
  return { allowed, explicitlyDenied: false };
}

function principalMatches(principal: EffectiveIamPolicyDocument['Statement'][number]['Principal'], callerArn: string): boolean {
  if (principal === '*') return true;
  if (!principal) return false;
  const values = typeof principal === 'string'
    ? [principal]
    : Array.isArray(principal)
      ? principal
      : Object.values(principal).flatMap((value) => Array.isArray(value) ? value : [value]);
  return values.some((value) => matchesIamPattern(value, callerArn));
}

function evaluateTrustPolicy(
  policy: EffectiveIamPolicyDocument | undefined,
  callerArn: string,
  context: Record<string, string | string[]> = {},
): { allowed: boolean; explicitlyDenied: boolean } {
  if (!policy) return { allowed: false, explicitlyDenied: false };
  let allowed = false;
  for (const statement of policy.Statement ?? []) {
    const actions = Array.isArray(statement.Action) ? statement.Action : [statement.Action];
    if (!actions.some((action) => matchesIamPattern(action, 'sts:AssumeRole'))) continue;
    if (!principalMatches(statement.Principal, callerArn)) continue;
    if (!conditionMatches(statement.Condition, context)) continue;
    if (statement.Effect === 'Deny') return { allowed: false, explicitlyDenied: true };
    if (statement.Effect === 'Allow') allowed = true;
  }
  return { allowed, explicitlyDenied: false };
}

export function resolveProviderQualificationStatus(provider: SupportedClosureProvider): ProviderQualificationStatus {
  // Capability compilation or a successful probe is not physical COR qualification.
  // PHYSICAL_VERIFIED requires a separately reviewed, candidate-bound qualification receipt.
  if (provider === 'gcp') return 'BOOTSTRAP_VERIFIED_WORKLOAD_UNQUALIFIED';
  return 'UNQUALIFIED';
}

export class PermissionClosureEngine {
  public static toApplyGateProofSummary(report: PermissionClosureReport): {
    closureId: string;
    status: 'CLOSED' | 'AUTHORITY_GAP';
    planDigest: string;
    executionIrHash: string;
    roleIsolationVerified: boolean;
    operationCoveragePercent: number;
    lifecycleStageCoveragePercent: number;
    namingReservationVerified: boolean;
    effectiveIamReadbackVerified: boolean;
  } {
    return {
      closureId: report.closureId,
      status: report.status,
      planDigest: report.planDigest,
      executionIrHash: report.executionIrHash,
      roleIsolationVerified: report.roleIsolationVerified,
      operationCoveragePercent: report.operationCoveragePercent,
      lifecycleStageCoveragePercent: report.lifecycleStageCoveragePercent,
      namingReservationVerified: report.checks.some((check) => check.gate === 'RESOURCE_NAMING_AUTHORITY' && check.passed),
      effectiveIamReadbackVerified: report.effectiveIam.status === 'EFFECTIVE' && report.effectiveIam.readBackVerified,
    };
  }

  public static evaluateEffectiveIamAuthority(
    operations: PlannedCloudOperation[],
    evalInput: EffectiveIamEvaluationInput,
  ): EffectiveIamEvaluationResult {
    const deniedActions: EffectiveIamEvaluationResult['deniedActions'] = [];
    const allowedActions = new Set<string>();
    let explicitDeniesFound = 0;

    const trustCheck = evaluateTrustPolicy(evalInput.trustPolicy, evalInput.callerPrincipalArn, evalInput.trustPolicyContext);
    const trustPolicyValid = trustCheck.allowed && !trustCheck.explicitlyDenied;
    if (!trustPolicyValid) {
      if (trustCheck.explicitlyDenied) explicitDeniesFound++;
      deniedActions.push({
        action: 'sts:AssumeRole',
        resource: evalInput.targetRoleArn,
        layer: 'trustPolicy',
        reason: trustCheck.explicitlyDenied ? 'Explicitly denied by role trust policy' : 'Missing or non-matching Principal in role trust policy',
      });
    }

    let boundarySatisfied = true;
    let scpSatisfied = true;
    let sessionPolicySatisfied = true;

    const identityDocs = evalInput.identityPolicies ?? [];
    for (const op of operations) {
      const actions = Array.from(new Set([...op.providerActions, ...op.verificationActions, ...op.rollbackActions]));
      for (const action of actions) {
        for (const resource of op.resourceArns) {
          const idRes = evaluatePolicyLayer(identityDocs, action, resource, op.requestContext);
          if (idRes.explicitlyDenied || !idRes.allowed) {
            if (idRes.explicitlyDenied) explicitDeniesFound++;
            deniedActions.push({
              action,
              resource,
              layer: 'identityPolicy',
              reason: idRes.explicitlyDenied ? 'Explicitly denied by identity policy' : 'Not allowed by identity policy',
            });
            continue;
          }

          if (evalInput.permissionsBoundary) {
            const bRes = evaluatePolicyLayer([evalInput.permissionsBoundary], action, resource, op.requestContext);
            if (bRes.explicitlyDenied || !bRes.allowed) {
              boundarySatisfied = false;
              if (bRes.explicitlyDenied) explicitDeniesFound++;
              deniedActions.push({
                action,
                resource,
                layer: 'permissionsBoundary',
                reason: bRes.explicitlyDenied ? 'Explicitly denied by permissions boundary' : 'Blocked by permissions boundary',
              });
              continue;
            }
          }

          if (evalInput.serviceControlPolicies && evalInput.serviceControlPolicies.length > 0) {
            const scpResults = evalInput.serviceControlPolicies.map((scp) => evaluatePolicyLayer([scp], action, resource, op.requestContext));
            const scpRes = {
              explicitlyDenied: scpResults.some((result) => result.explicitlyDenied),
              allowed: scpResults.every((result) => result.allowed),
            };
            if (scpRes.explicitlyDenied || !scpRes.allowed) {
              scpSatisfied = false;
              if (scpRes.explicitlyDenied) explicitDeniesFound++;
              deniedActions.push({
                action,
                resource,
                layer: 'serviceControlPolicy',
                reason: scpRes.explicitlyDenied ? 'Explicitly denied by SCP' : 'Not permitted by organization SCP',
              });
              continue;
            }
          }

          if (evalInput.sessionPolicies && evalInput.sessionPolicies.length > 0) {
            const sessRes = evaluatePolicyLayer(evalInput.sessionPolicies, action, resource, op.requestContext);
            if (sessRes.explicitlyDenied || !sessRes.allowed) {
              sessionPolicySatisfied = false;
              if (sessRes.explicitlyDenied) explicitDeniesFound++;
              deniedActions.push({
                action,
                resource,
                layer: 'sessionPolicy',
                reason: sessRes.explicitlyDenied ? 'Explicitly denied by session policy' : 'Blocked by session policy',
              });
              continue;
            }
          }

          allowedActions.add(action);
        }
      }
    }

    const readBackVerified = evalInput.readBackVerified === true && evalInput.policyLayerInventoryComplete === true;
    const status: EffectiveIamEvaluationResult['status'] =
      deniedActions.length > 0 ? 'AUTHORITY_GAP' : readBackVerified ? 'EFFECTIVE' : 'UNVERIFIED';

    return {
      status,
      readBackVerified,
      allowedActions: Array.from(allowedActions),
      deniedActions,
      trustPolicyValid,
      boundarySatisfied,
      scpSatisfied,
      sessionPolicySatisfied,
      explicitDeniesFound,
    };
  }

  public static provePermissionClosure(input: {
    graph: PlanOperationGraphResult;
    executionIrHash: string;
    roleArns: Partial<Record<LogicalBootstrapRoleId, string>>;
    effectiveIamByRole?: Partial<Record<LogicalBootstrapRoleId, EffectiveIamEvaluationInput>>;
    requireEffectiveIamReadback?: boolean;
    runtimePrerequisites?: string[];
    secretNamesRequired?: string[];
    bootstrapMode?: 'DELEGATED_BOOTSTRAP_TRANSACTION' | 'COMPLETE_OPERATOR_HANDOFF';
    namingProof?: { status: 'RESERVED'; planDigest: string; reservationCount: number; reservationIds: string[]; registryVersions: string[]; collisionChecksPassed: true; namingAuthority: 'UGONDU' };
  }): PermissionClosureReport {
    const provider = (SUPPORTED_PROVIDERS.has(input.graph.provider as SupportedClosureProvider)
      ? input.graph.provider
      : 'generic_hosting') as SupportedClosureProvider;
    const qualificationStatus = resolveProviderQualificationStatus(provider);
    const nowIso = new Date().toISOString();
    const closureId = `closure-${crypto.createHash('sha256').update(`${input.graph.planDigest}:${input.graph.transactionId}`).digest('hex').slice(0, 16)}`;

    const unresolvedPlaceholders: string[] = [];
    const unmappedOperations: string[] = [...(input.graph.authorityGap?.unmappedResourceTypes ?? [])];
    const wildcardExceptions: PermissionClosureReport['wildcardExceptions'] = [];
    const disallowedWildcards: string[] = [];
    const mutatingOps = input.graph.operations.filter(
      (op) => op.targetRoleId !== 'runner_base' && op.targetRoleId !== 'observer_verifier',
    );
    const prohibitedRoleMutations = input.graph.operations.filter(
      (op) => (op.targetRoleId === 'runner_base' || op.targetRoleId === 'observer_verifier') && (op.providerActions.length > 0 || op.rollbackActions.length > 0),
    );

    for (const op of input.graph.operations) {
      const serialized = JSON.stringify({ resourceArns: op.resourceArns, conditions: op.conditions ?? {} });
      const matches = serialized.match(/\{\{[^}]+\}\}/g);
      if (matches) unresolvedPlaceholders.push(...matches);

      const allActions = [...op.providerActions, ...op.verificationActions, ...op.rollbackActions];
      if (allActions.length === 0) unmappedOperations.push(op.operationId);

      for (const resourceArn of op.resourceArns.filter((resource) => resource.includes('*'))) {
        for (const action of allActions) {
          if (DOCUMENTED_WILDCARD_EXCEPTIONS[action]) {
            wildcardExceptions.push({
              operationId: op.operationId,
              action,
              justification: DOCUMENTED_WILDCARD_EXCEPTIONS[action],
            });
          } else {
            disallowedWildcards.push(`${op.operationId}:${action}:${resourceArn}`);
          }
        }
      }
    }

    const roleIds = Array.from(new Set(mutatingOps.map((op) => op.targetRoleId)));
    const rolePolicyPacks: PlanBoundPolicyPack[] = [];
    const roleIsolationErrors: string[] = [];

    if (input.graph.status === 'READY' && provider === 'aws') {
      for (const roleId of roleIds) {
        const targetRoleArn = input.roleArns[roleId];
        if (!targetRoleArn) {
          roleIsolationErrors.push(`MISSING_TARGET_ROLE_ARN:${roleId}`);
          continue;
        }
        try {
          const pack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
            graph: input.graph,
            roleId,
            targetRoleArn,
          });
          rolePolicyPacks.push(pack);
        } catch (err) {
          roleIsolationErrors.push(err instanceof Error ? err.message : String(err));
        }
      }
    }

    const effectiveResults: EffectiveIamEvaluationResult[] = [];
    for (const roleId of roleIds) {
      const evalInput = input.effectiveIamByRole?.[roleId];
      if (!evalInput) continue;
      const roleOps = mutatingOps.filter((op) => op.targetRoleId === roleId);
      effectiveResults.push(PermissionClosureEngine.evaluateEffectiveIamAuthority(roleOps, evalInput));
    }

    const aggregatedEffectiveIam: EffectiveIamEvaluationResult =
      effectiveResults.length === 0
        ? {
            status: 'UNVERIFIED',
            readBackVerified: false,
            allowedActions: [],
            deniedActions: [],
            trustPolicyValid: false,
            boundarySatisfied: true,
            scpSatisfied: true,
            sessionPolicySatisfied: true,
            explicitDeniesFound: 0,
          }
        : {
            status: effectiveResults.every((r) => r.status === 'EFFECTIVE')
              ? 'EFFECTIVE'
              : effectiveResults.some((r) => r.status === 'AUTHORITY_GAP')
                ? 'AUTHORITY_GAP'
                : 'UNVERIFIED',
            readBackVerified: effectiveResults.every((r) => r.readBackVerified),
            allowedActions: Array.from(new Set(effectiveResults.flatMap((r) => r.allowedActions))),
            deniedActions: effectiveResults.flatMap((r) => r.deniedActions),
            trustPolicyValid: effectiveResults.every((r) => r.trustPolicyValid),
            boundarySatisfied: effectiveResults.every((r) => r.boundarySatisfied),
            scpSatisfied: effectiveResults.every((r) => r.scpSatisfied),
            sessionPolicySatisfied: effectiveResults.every((r) => r.sessionPolicySatisfied),
            explicitDeniesFound: effectiveResults.reduce((acc, r) => acc + r.explicitDeniesFound, 0),
          };

    const executionIrHashOk = /^[a-f0-9]{64}$/i.test(input.executionIrHash);
    const opCoverageOk = input.graph.status === 'READY' && input.graph.operations.length > 0 && unmappedOperations.length === 0;
    const lifecycleOk =
      input.graph.operations.length > 0 &&
      input.graph.operations.every((op) => {
        const requiredStages = [
          'DISCOVER', 'RESOLVE_TARGET', 'PLAN', 'VALIDATE', 'AUTHORIZE', 'APPROVE',
          ...(op.providerActions.length > 0 ? ['APPLY'] : []),
          ...(op.verificationActions.length > 0 ? ['VERIFY'] : []),
          ...(op.rollbackActions.length > 0 ? ['ROLLBACK'] : []),
          'CERTIFY', 'FREEZE', 'HANDOFF',
        ];
        return requiredStages.every((stage) => op.lifecycleStages?.includes(stage as any));
      });
    if (provider !== 'aws' && roleIds.length > 0) roleIsolationErrors.push(`PROVIDER_POLICY_RENDERER_NOT_IMPLEMENTED:${provider}`);
    const roleIsolationOk =
      prohibitedRoleMutations.length === 0 &&
      roleIsolationErrors.length === 0 &&
      rolePolicyPacks.length === roleIds.length;
    const scopeResolutionOk = unresolvedPlaceholders.length === 0 && disallowedWildcards.length === 0;
    const namingProof = input.namingProof;
    const namingAuthorityOk = Boolean(
      namingProof && namingProof.status === 'RESERVED' && namingProof.namingAuthority === 'UGONDU'
      && namingProof.planDigest === input.graph.planDigest && namingProof.collisionChecksPassed === true
      && namingProof.reservationCount > 0 && namingProof.reservationIds.length === namingProof.reservationCount
      && new Set(namingProof.reservationIds).size === namingProof.reservationIds.length
      && namingProof.registryVersions.length > 0
    );
    const requiredSecretNames = input.secretNamesRequired ?? [];
    const declaredSecretNames = input.graph.operations
      .filter((operation) => operation.resourceType === 'AWS::SecretsManager::Secret')
      .map((operation) => operation.logicalResourceId);
    const missingSecretOperations = requiredSecretNames.filter((name) => !declaredSecretNames.includes(name));
    const prereqsAndRollbackOk =
      (input.runtimePrerequisites?.length ?? 0) > 0 &&
      missingSecretOperations.length === 0;
    // A closure proof is not CLOSED until every mutating role has a verified
    // effective-authority readback. Missing evaluation data is not a pass.
    const effectiveIamOk =
      roleIds.length > 0 &&
      effectiveResults.length === roleIds.length &&
      aggregatedEffectiveIam.status === 'EFFECTIVE' &&
      aggregatedEffectiveIam.readBackVerified;

    const firstUseBootstrap: FirstUseBootstrapHandoffPackage = {
      mode: input.bootstrapMode ?? (aggregatedEffectiveIam.status === 'EFFECTIVE' ? 'DELEGATED_BOOTSTRAP_TRANSACTION' : 'COMPLETE_OPERATOR_HANDOFF'),
      planDigest: input.graph.planDigest,
      provider,
      qualificationStatus,
      rolePolicyPacks,
      trustPolicyPrerequisites: roleIds.map((r) => `Verify sts:AssumeRole trust policy for ${r} (${input.roleArns[r] ?? 'UNASSIGNED'})`),
      runtimePrerequisites: input.runtimePrerequisites ?? ['Verify target identity, region, and runtime secret references before APPLY'],
      secretNamesRequired: input.secretNamesRequired ?? [],
      temporaryGrantRevocationSteps: [
        'Detach temporary bootstrap_authority policy after effective read-back verification',
        'Verify detached state via read-back before workload APPLY',
      ],
      readBackVerificationCommands: roleIds
        .map((r) => input.roleArns[r])
        .filter((arn): arn is string => Boolean(arn))
        .map((arn) => `aws iam list-attached-role-policies --role-name ${arn.split('/').pop()}`),
      rollbackPlan: input.graph.operations
        .filter((op) => op.rollbackActions.length > 0)
        .map((op) => `${op.operationId}: ${op.rollbackActions.join(', ')}`),
      noIncrementalAdjustment: true,
    };

    const checks: PermissionClosureCheck[] = [
      { gate: 'EXECUTION_IR_BINDING', passed: executionIrHashOk, detail: executionIrHashOk ? 'Closure is bound to the exact execution IR SHA-256' : 'Missing or invalid execution IR SHA-256 binding' },
      { gate: 'OPERATION_TO_PERMISSION_COVERAGE', passed: opCoverageOk, detail: opCoverageOk ? '100% operations mapped to provider permissions' : `Unmapped: ${unmappedOperations.join(', ') || 'empty graph'}` },
      { gate: 'LIFECYCLE_STAGE_COVERAGE', passed: lifecycleOk, detail: lifecycleOk ? 'Discovery, execution, verification, and rollback actions present' : 'Missing verification or rollback actions' },
      { gate: 'LOGICAL_ROLE_ISOLATION', passed: roleIsolationOk, detail: roleIsolationOk ? `Isolated ${rolePolicyPacks.length} role policy pack(s)` : `Role isolation errors: ${roleIsolationErrors.join(', ')}` },
      { gate: 'RESOURCE_SCOPE_RESOLUTION', passed: scopeResolutionOk, detail: scopeResolutionOk ? 'All resource ARNs/scopes resolved' : `Unresolved: ${[...unresolvedPlaceholders, ...disallowedWildcards].join(', ')}` },
      { gate: 'RESOURCE_NAMING_AUTHORITY', passed: namingAuthorityOk, detail: namingAuthorityOk ? `Ugondu reserved ${namingProof!.reservationCount} collision-checked resource names for this plan digest` : 'Missing, stale, incomplete, or invalid Ugondu atomic naming reservation proof' },
      { gate: 'PREREQUISITES_AND_ROLLBACK', passed: prereqsAndRollbackOk, detail: prereqsAndRollbackOk ? 'Runtime prerequisites and rollback plan included' : 'Missing runtime prerequisites' },
      { gate: 'EFFECTIVE_IAM_AUTHORITY', passed: effectiveIamOk, detail: `Effective IAM status: ${aggregatedEffectiveIam.status} (readBack=${aggregatedEffectiveIam.readBackVerified})` },
      { gate: 'FIRST_USE_BOOTSTRAP_OR_HANDOFF', passed: true, detail: `Generated ${firstUseBootstrap.mode} package with ${rolePolicyPacks.length} role pack(s)` },
    ];

    const allPassed = checks.every((c) => c.passed);
    return {
      schemaVersion: '1.0.0',
      closureId,
      status: allPassed ? 'CLOSED' : 'AUTHORITY_GAP',
      exitCode: allPassed ? 0 : 1,
      provider,
      qualificationStatus,
      planDigest: input.graph.planDigest,
      executionIrHash: input.executionIrHash,
      transactionId: input.graph.transactionId,
      operationCoveragePercent: opCoverageOk ? 100 : 0,
      lifecycleStageCoveragePercent: lifecycleOk ? 100 : 0,
      roleIsolationVerified: roleIsolationOk,
      unresolvedPlaceholders: Array.from(new Set(unresolvedPlaceholders)),
      unmappedOperations,
      wildcardExceptions,
      checks,
      effectiveIam: aggregatedEffectiveIam,
      rolePolicyPacks,
      firstUseBootstrap,
      authorityGap: allPassed
        ? undefined
        : buildAuthorityGapDiagnosis({
            rootCauseCategory: aggregatedEffectiveIam.deniedActions.length > 0 ? 'IDENTITY_POLICY_MISSING' : 'UNMAPPED_PLAN_OPERATION',
            callerPrincipalArn: input.roleArns.runner_base ?? 'unknown-caller',
            targetAccountId: input.graph.accountId,
            targetRegion: input.graph.region,
            targetRoleId: roleIds[0] ?? 'execution_role',
            targetRoleArn: input.roleArns[roleIds[0] ?? 'execution_role'] ?? 'unknown-role',
            deniedActions: aggregatedEffectiveIam.deniedActions.map((d) => d.action),
            affectedResourceArns: aggregatedEffectiveIam.deniedActions.map((d) => d.resource),
            unmappedResourceTypes: [...unmappedOperations, ...unresolvedPlaceholders, ...disallowedWildcards, ...roleIsolationErrors],
            planDigest: input.graph.planDigest,
          }),
      generatedAt: nowIso,
    };
  }
}
