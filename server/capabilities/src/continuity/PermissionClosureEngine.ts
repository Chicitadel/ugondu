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
import { ResourceNamingStrategy } from './ResourceNamingStrategy';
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
  'ecr:DescribeRepositories': 'AWS ECR repository inventory discovery is account/region-scoped and read-only.',
  'ecs:ListClusters': 'AWS ECS cluster inventory discovery is account/region-scoped and read-only.',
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

function canonicalizeCondition(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((item) => canonicalizeCondition(item)).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalizeCondition(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function statementMatches(
  stmt: { Effect?: string; Action?: string | string[]; NotAction?: string | string[]; Resource?: string | string[]; NotResource?: string | string[]; Condition?: Record<string, unknown> },
  action: string,
  resource: string,
  expectedCondition?: Record<string, unknown>,
): boolean {
  // Conditions are not evaluated here: conditioned Deny is conservatively matching;
  // conditioned Allow is never accepted unless it exactly matches the planned operation's bound condition.
  if (stmt.Condition && Object.keys(stmt.Condition).length > 0) {
    if (stmt.Effect === 'Deny') return true;
    if (!expectedCondition || Object.keys(expectedCondition).length === 0) return false;
    if (canonicalizeCondition(stmt.Condition) !== canonicalizeCondition(expectedCondition)) return false;
  }
  const actions = (Array.isArray(stmt.Action) ? stmt.Action : [stmt.Action]).filter((a): a is string => typeof a === 'string');
  const notActions = (Array.isArray(stmt.NotAction) ? stmt.NotAction : [stmt.NotAction]).filter((a): a is string => typeof a === 'string');
  const resources = (Array.isArray(stmt.Resource) ? stmt.Resource : [stmt.Resource]).filter((r): r is string => typeof r === 'string');
  const notResources = (Array.isArray(stmt.NotResource) ? stmt.NotResource : [stmt.NotResource]).filter((r): r is string => typeof r === 'string');
  const actionMatches = actions.length > 0
    ? actions.some((pattern) => matchesIamPattern(pattern, action))
    : notActions.length > 0 && !notActions.some((pattern) => matchesIamPattern(pattern, action));
  const resourceMatches = resources.length > 0
    ? resources.some((pattern) => matchesIamPattern(pattern, resource))
    : notResources.length > 0 && !notResources.some((pattern) => matchesIamPattern(pattern, resource));
  return actionMatches && resourceMatches;
}

function evaluateTrustPolicy(
  doc: EffectiveIamPolicyDocument,
  callerPrincipalArn: string,
): { allowed: boolean; explicitlyDenied: boolean } {
  let allowed = false;
  const statements = doc.Statement ?? [];
  for (const raw of statements) {
    const stmt = raw as unknown as {
      Effect?: string; Action?: string | string[]; Principal?: string | { AWS?: string | string[] };
      Condition?: Record<string, unknown>; NotPrincipal?: unknown;
    };
    const actions = Array.isArray(stmt.Action) ? stmt.Action : [stmt.Action];
    if (!actions.some((action) => typeof action === 'string' && (action === 'sts:AssumeRole' || action === '*'))) continue;
    // Trust-policy conditions and NotPrincipal require full AWS context evaluation.
    // Do not skip them: a skipped conditional Deny could incorrectly leave another Allow effective.
    if (stmt.NotPrincipal !== undefined || stmt.Condition !== undefined) {
      return { allowed: false, explicitlyDenied: stmt.Effect === 'Deny' };
    }
    const awsPrincipal = typeof stmt.Principal === 'string'
      ? stmt.Principal
      : stmt.Principal?.AWS;
    const principals = Array.isArray(awsPrincipal) ? awsPrincipal : [awsPrincipal];
    // Deliberately support only exact AWS principal ARNs here. Wildcards, account-root
    // delegation and service principals require a provider-native evaluator.
    const matches = principals.some((principal) => principal === callerPrincipalArn);
    if (!matches) continue;
    if (stmt.Effect === 'Deny') return { allowed: false, explicitlyDenied: true };
    if (stmt.Effect === 'Allow') allowed = true;
  }
  return { allowed, explicitlyDenied: false };
}

function evaluatePolicyLayer(
  docs: EffectiveIamPolicyDocument[],
  action: string,
  resource: string,
  expectedCondition?: Record<string, unknown>,
): { allowed: boolean; explicitlyDenied: boolean } {
  let allowed = false;
  for (const doc of docs) {
    for (const stmt of doc.Statement ?? []) {
      if (!statementMatches(stmt, action, resource, expectedCondition)) continue;
      if (stmt.Effect === 'Deny') return { allowed: false, explicitlyDenied: true };
      if (stmt.Effect === 'Allow') allowed = true;
    }
  }
  return { allowed, explicitlyDenied: false };
}

export function resolveProviderQualificationStatus(provider: SupportedClosureProvider): ProviderQualificationStatus {
  // Provider discovery (including an online SSM node) is not deployment qualification.
  // No provider receives PHYSICAL_VERIFIED until a candidate-bound physical receipt exists.
  if (provider === 'aws') return 'TARGET_DISCOVERY_VERIFIED_DEPLOYMENT_UNQUALIFIED';
  if (provider === 'gcp') return 'BOOTSTRAP_VERIFIED_WORKLOAD_UNQUALIFIED';
  return 'UNQUALIFIED';
}

export class PermissionClosureEngine {
  private static verifyAuthorityReceipt(
    receipt: NonNullable<EffectiveIamEvaluationInput['authorityReceipt']>,
    expectedPlanDigest: string,
    expectedRoleArn: string,
  ): boolean {
    const publicKey = process.env.UGONDU_AUTHORITY_ATTESTATION_PUBLIC_KEY_PEM;
    const expectedKeyId = process.env.UGONDU_AUTHORITY_ATTESTATION_KEY_ID;
    if (!publicKey || !expectedKeyId || receipt.provider !== 'aws' || receipt.planDigest !== expectedPlanDigest || receipt.roleArn !== expectedRoleArn) return false;
    if (receipt.decision !== 'ALLOWED' || receipt.signingKeyId !== expectedKeyId || receipt.signatureAlgorithm !== 'RSASSA_PSS_SHA_256') return false;
    if (!/^[a-f0-9]{64}$/.test(receipt.policySnapshotDigest) || !/^[a-f0-9]{64}$/.test(receipt.inspectionCoverageDigest)) return false;
    const issued = Date.parse(receipt.verifiedAt), expires = Date.parse(receipt.expiresAt);
    if (!Number.isFinite(issued) || !Number.isFinite(expires) || issued > Date.now() || expires <= Date.now() || expires <= issued) return false;
    const payload = JSON.stringify({
      provider: receipt.provider, planDigest: receipt.planDigest, roleArn: receipt.roleArn,
      decision: receipt.decision, policySnapshotDigest: receipt.policySnapshotDigest,
      inspectionCoverageDigest: receipt.inspectionCoverageDigest,
      verifiedAt: receipt.verifiedAt, expiresAt: receipt.expiresAt,
    });
    try {
      return crypto.verify(
        'sha256',
        Buffer.from(payload, 'utf8'),
        { key: publicKey, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
        Buffer.from(receipt.signature, 'base64'),
      );
    } catch {
      return false;
    }
  }

  public static evaluateEffectiveIamAuthority(
    operations: PlannedCloudOperation[],
    evalInput: EffectiveIamEvaluationInput,
    expectedPlanDigest: string,
  ): EffectiveIamEvaluationResult {
    const deniedActions: EffectiveIamEvaluationResult['deniedActions'] = [];
    const allowedActions = new Set<string>();
    let explicitDeniesFound = 0;

    let trustPolicyValid = true;
    if (evalInput.trustPolicy) {
      const trustCheck = evaluateTrustPolicy(evalInput.trustPolicy, evalInput.callerPrincipalArn);
      if (trustCheck.explicitlyDenied || !trustCheck.allowed) {
        trustPolicyValid = false;
        if (trustCheck.explicitlyDenied) explicitDeniesFound++;
        deniedActions.push({
          action: 'sts:AssumeRole',
          resource: evalInput.targetRoleArn,
          layer: 'trustPolicy',
          reason: trustCheck.explicitlyDenied ? 'Explicitly denied by role trust policy' : 'Caller principal not trusted to assume role',
        });
      }
    }

    let boundarySatisfied = true;
    let scpSatisfied = true;
    let sessionPolicySatisfied = true;

    const identityDocs = evalInput.identityPolicies ?? [];
    for (const op of operations) {
      const actions = Array.from(new Set([...op.providerActions, ...op.verificationActions, ...op.rollbackActions]));
      for (const action of actions) {
        for (const resource of op.resourceArns) {
          const expectedCondition =
            action === 'iam:PassRole' && op.passRoleService
              ? { StringEquals: { 'iam:PassedToService': op.passRoleService } }
              : op.conditions;
          const idRes = evaluatePolicyLayer(identityDocs, action, resource, expectedCondition);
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
            const bRes = evaluatePolicyLayer([evalInput.permissionsBoundary], action, resource);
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

          if (evalInput.serviceControlPolicyLevels && evalInput.serviceControlPolicyLevels.length > 0) {
            let levelDenied = false;
            for (const levelDocs of evalInput.serviceControlPolicyLevels) {
              const scpRes = evaluatePolicyLayer(levelDocs, action, resource);
              if (scpRes.explicitlyDenied || !scpRes.allowed) {
                scpSatisfied = false;
                if (scpRes.explicitlyDenied) explicitDeniesFound++;
                deniedActions.push({
                  action,
                  resource,
                  layer: 'serviceControlPolicy',
                  reason: scpRes.explicitlyDenied ? 'Explicitly denied by SCP hierarchy level' : 'Not permitted by SCP hierarchy level',
                });
                levelDenied = true;
                break;
              }
            }
            if (levelDenied) continue;
          } else if (evalInput.serviceControlPolicies && evalInput.serviceControlPolicies.length > 0) {
            const scpRes = evaluatePolicyLayer(evalInput.serviceControlPolicies, action, resource);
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
            const sessRes = evaluatePolicyLayer(evalInput.sessionPolicies, action, resource);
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

    const receiptVerified = Boolean(evalInput.authorityReceipt && this.verifyAuthorityReceipt(evalInput.authorityReceipt, expectedPlanDigest, evalInput.targetRoleArn));
    const readBackVerified = receiptVerified;
    const status: EffectiveIamEvaluationResult['status'] =
      deniedActions.length > 0 || evalInput.authorityReceipt?.decision === 'DENIED' ? 'AUTHORITY_GAP' : receiptVerified ? 'EFFECTIVE' : 'UNVERIFIED';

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
      authorityReceiptVerified: receiptVerified,
    };
  }

  public static provePermissionClosure(input: {
    graph: PlanOperationGraphResult;
    roleArns: Partial<Record<LogicalBootstrapRoleId, string>>;
    effectiveIamByRole?: Partial<Record<LogicalBootstrapRoleId, EffectiveIamEvaluationInput>>;
    requireEffectiveIamReadback?: boolean;
    runtimePrerequisites?: string[];
    secretNamesRequired?: string[];
    bootstrapMode?: 'DELEGATED_BOOTSTRAP_TRANSACTION' | 'COMPLETE_OPERATOR_HANDOFF';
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
      (op) => (op.targetRoleId === 'runner_base' || op.targetRoleId === 'observer_verifier') && op.providerActions.length > 0,
    );

    for (const op of input.graph.operations) {
      const serialized = JSON.stringify({ resourceArns: op.resourceArns, conditions: op.conditions ?? {} });
      const matches = serialized.match(/\{\{[^}]+\}\}/g);
      if (matches) unresolvedPlaceholders.push(...matches);

      const allActions = [...op.providerActions, ...op.verificationActions, ...op.rollbackActions];
      if (allActions.length === 0) unmappedOperations.push(op.operationId);

      if (op.resourceArns.includes('*')) {
        for (const action of allActions) {
          if (DOCUMENTED_WILDCARD_EXCEPTIONS[action]) {
            wildcardExceptions.push({
              operationId: op.operationId,
              action,
              justification: DOCUMENTED_WILDCARD_EXCEPTIONS[action],
            });
          } else {
            disallowedWildcards.push(`${op.operationId}:${action}`);
          }
        }
      }
    }

    const nameIntents = input.graph.resourceNameIntents ?? [];
    const nameReceipts = input.graph.resourceNameReservations ?? [];
    let resourceNamesOk = nameIntents.length === nameReceipts.length;
    if (resourceNamesOk) {
      for (const intent of nameIntents) {
        const receipt = nameReceipts.find((item) => item.ownerKey === intent.candidate.ownerKey);
        if (!receipt) { resourceNamesOk = false; break; }
        try {
          ResourceNamingStrategy.assertReservationMatches(receipt, intent.request);
          if (receipt.candidate !== intent.candidate.candidate || receipt.collisionAttempt !== intent.candidate.collisionAttempt) resourceNamesOk = false;
          const boundOperation = input.graph.operations.find((operation) => operation.resourceType === intent.request.resourceType && operation.logicalResourceId === intent.request.logicalResourceId);
          if (!boundOperation || boundOperation.deployerPhysicalName !== receipt.candidate) resourceNamesOk = false;
        } catch { resourceNamesOk = false; }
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
      effectiveResults.push(PermissionClosureEngine.evaluateEffectiveIamAuthority(roleOps, evalInput, input.graph.planDigest));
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
            authorityReceiptVerified: false,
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
            authorityReceiptVerified: effectiveResults.length === roleIds.length && effectiveResults.every((r) => r.authorityReceiptVerified === true),
          };

    const operationIds = input.graph.operations.map((op) => op.operationId);
    const duplicateOperationIds = operationIds.filter((id, index) => operationIds.indexOf(id) !== index);
    if (duplicateOperationIds.length) unmappedOperations.push(...duplicateOperationIds.map((id) => `DUPLICATE_OPERATION_ID:${id}`));
    const opCoverageOk = input.graph.status === 'READY' && input.graph.operations.length > 0 && unmappedOperations.length === 0 && input.graph.operations.every((op) => Boolean(op.capabilityId && op.resourceFamily && op.resourceArns.length > 0 && [...op.providerActions, ...op.verificationActions, ...op.rollbackActions].length > 0));
    const lifecycleOk =
      input.graph.operations.length > 0 &&
      input.graph.operations.every(
        (op) => (op.verificationActions.length > 0 || op.providerActions.length > 0) && (op.rollbackActions.length > 0 || op.providerActions.length === 0),
      );
    const roleIsolationOk =
      prohibitedRoleMutations.length === 0 &&
      roleIsolationErrors.length === 0 &&
      rolePolicyPacks.length === roleIds.length && roleIds.length > 0;
    const scopeResolutionOk = unresolvedPlaceholders.length === 0 && disallowedWildcards.length === 0;
    const prereqsAndRollbackOk = (input.runtimePrerequisites?.length ?? 0) > 0 && input.graph.operations.filter((op) => op.providerActions.length > 0).every((op) => op.rollbackActions.length > 0);
    // Static policy documents and caller-supplied booleans are not effective IAM proof.
    // Every mutating role needs a current, HMAC-attested provider read-back receipt.
    const effectiveIamOk = roleIds.length > 0 && effectiveResults.length === roleIds.length && aggregatedEffectiveIam.status === 'EFFECTIVE' && aggregatedEffectiveIam.readBackVerified && aggregatedEffectiveIam.authorityReceiptVerified === true;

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
      { gate: 'OPERATION_TO_PERMISSION_COVERAGE', passed: opCoverageOk, detail: opCoverageOk ? '100% operations mapped to provider permissions' : `Unmapped: ${unmappedOperations.join(', ') || 'empty graph'}` },
      { gate: 'LIFECYCLE_STAGE_COVERAGE', passed: lifecycleOk, detail: lifecycleOk ? 'Discovery, execution, verification, and rollback actions present' : 'Missing verification or rollback actions' },
      { gate: 'LOGICAL_ROLE_ISOLATION', passed: roleIsolationOk, detail: roleIsolationOk ? `Isolated ${rolePolicyPacks.length} role policy pack(s)` : `Role isolation errors: ${roleIsolationErrors.join(', ')}` },
      { gate: 'RESOURCE_SCOPE_RESOLUTION', passed: scopeResolutionOk, detail: scopeResolutionOk ? 'All resource ARNs/scopes resolved' : `Unresolved: ${[...unresolvedPlaceholders, ...disallowedWildcards].join(', ')}` },
      { gate: 'PREREQUISITES_AND_ROLLBACK', passed: prereqsAndRollbackOk, detail: prereqsAndRollbackOk ? 'Runtime prerequisites and rollback plan included' : 'Missing runtime prerequisites' },
      { gate: 'EFFECTIVE_IAM_AUTHORITY', passed: effectiveIamOk, detail: `Effective IAM status: ${aggregatedEffectiveIam.status} (readBack=${aggregatedEffectiveIam.readBackVerified})` },
      { gate: 'RESOURCE_NAME_RESERVATIONS', passed: resourceNamesOk, detail: resourceNamesOk ? `Reserved ${nameReceipts.length} deployer-controlled physical name(s)` : `Required ${nameIntents.length} name reservation(s), verified ${nameReceipts.length}` },
      { gate: 'FIRST_USE_BOOTSTRAP_OR_HANDOFF', passed: rolePolicyPacks.length === roleIds.length && roleIds.length > 0 && firstUseBootstrap.trustPolicyPrerequisites.every((v) => !v.includes('UNASSIGNED')) && firstUseBootstrap.runtimePrerequisites.length > 0 && firstUseBootstrap.rollbackPlan.length > 0 && firstUseBootstrap.readBackVerificationCommands.length === roleIds.length, detail: `Generated ${firstUseBootstrap.mode} package with ${rolePolicyPacks.length}/${roleIds.length} role pack(s); trust, prerequisites, rollback and read-back must be complete` },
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
