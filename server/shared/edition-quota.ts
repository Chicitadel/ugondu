/**
 * Ugondu Capability Entitlement Graph (CEG) — canonical five-edition contract.
 * Source: local authoritative blueprint v1.0 (2026-10-02), Sections 2, 19 and 20.
 * This checked-in extract records only the supplied normative sections; it does not
 * claim to reproduce the complete 1,670-line source blueprint.
 */
export const CEG_EDITION_KEYS = [
  'COMMUNITY',
  'PROFESSIONAL',
  'BUSINESS',
  'ENTERPRISE',
  'SOVEREIGN',
] as const;

export type CegEdition = typeof CEG_EDITION_KEYS[number];

export type EditionQuota =
  | { readonly kind: 'LIMITED'; readonly value: number }
  | { readonly kind: 'UNLIMITED' }
  | { readonly kind: 'NEGOTIATED' }
  | { readonly kind: 'POLICY_DEFINED' }
  | { readonly kind: 'NOT_INCLUDED' }
  | { readonly kind: 'RETENTION'; readonly iso8601: string };

export interface EditionQuotaSet {
  readonly workspaces: EditionQuota;
  readonly environments: EditionQuota;
  readonly targets: EditionQuota;
  readonly deploymentsPerMonth: EditionQuota;
  readonly fleetNodes: EditionQuota;
  readonly aiRequestsPerMonth: EditionQuota;
  readonly auditLogRetention: EditionQuota;
  readonly pluginSlots: EditionQuota;
  readonly ssoIntegrations: EditionQuota;
  readonly scimDirectories: EditionQuota;
}

const limited = (value: number): EditionQuota => {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new Error('CEG_QUOTA_LIMIT_MUST_BE_A_NON_NEGATIVE_SAFE_INTEGER');
  }
  return Object.freeze({ kind: 'LIMITED', value });
};
const retention = (iso8601: string): EditionQuota => Object.freeze({ kind: 'RETENTION', iso8601 });

export const CEG_EDITION_QUOTAS: Readonly<Record<CegEdition, EditionQuotaSet>> = Object.freeze({
  COMMUNITY: Object.freeze({
    workspaces: limited(1), environments: limited(1), targets: limited(3),
    deploymentsPerMonth: limited(10), fleetNodes: { kind: 'NOT_INCLUDED' },
    aiRequestsPerMonth: { kind: 'NOT_INCLUDED' }, auditLogRetention: retention('P30D'),
    pluginSlots: limited(1), ssoIntegrations: { kind: 'NOT_INCLUDED' },
    scimDirectories: { kind: 'NOT_INCLUDED' },
  }),
  PROFESSIONAL: Object.freeze({
    workspaces: limited(5), environments: limited(10), targets: limited(25),
    deploymentsPerMonth: limited(100), fleetNodes: { kind: 'NOT_INCLUDED' },
    aiRequestsPerMonth: limited(100), auditLogRetention: retention('P90D'),
    pluginSlots: limited(10), ssoIntegrations: { kind: 'NOT_INCLUDED' },
    scimDirectories: { kind: 'NOT_INCLUDED' },
  }),
  BUSINESS: Object.freeze({
    workspaces: limited(50), environments: limited(500), targets: { kind: 'UNLIMITED' },
    deploymentsPerMonth: { kind: 'UNLIMITED' }, fleetNodes: limited(50),
    aiRequestsPerMonth: limited(1000), auditLogRetention: retention('P1Y'),
    pluginSlots: limited(50), ssoIntegrations: limited(3),
    scimDirectories: { kind: 'NOT_INCLUDED' },
  }),
  ENTERPRISE: Object.freeze({
    workspaces: { kind: 'NEGOTIATED' }, environments: { kind: 'NEGOTIATED' },
    targets: { kind: 'UNLIMITED' }, deploymentsPerMonth: { kind: 'UNLIMITED' },
    fleetNodes: { kind: 'UNLIMITED' }, aiRequestsPerMonth: { kind: 'UNLIMITED' },
    auditLogRetention: retention('P7Y'), pluginSlots: { kind: 'UNLIMITED' },
    ssoIntegrations: { kind: 'UNLIMITED' }, scimDirectories: { kind: 'UNLIMITED' },
  }),
  SOVEREIGN: Object.freeze({
    workspaces: { kind: 'POLICY_DEFINED' }, environments: { kind: 'POLICY_DEFINED' },
    targets: { kind: 'POLICY_DEFINED' }, deploymentsPerMonth: { kind: 'POLICY_DEFINED' },
    fleetNodes: { kind: 'POLICY_DEFINED' }, aiRequestsPerMonth: { kind: 'POLICY_DEFINED' },
    auditLogRetention: { kind: 'POLICY_DEFINED' }, pluginSlots: { kind: 'POLICY_DEFINED' },
    ssoIntegrations: { kind: 'POLICY_DEFINED' }, scimDirectories: { kind: 'POLICY_DEFINED' },
  }),
});

export type CegCapabilityId =
  | 'identity.authentication-verification'
  | 'target.discovery.basic'
  | 'deployment.execution.basic'
  | 'simulation.basic'
  | 'verification.basic'
  | 'security.kernel'
  | 'recovery.safety.core'
  | 'rollback.emergency.existing-deployments'
  | 'cor.execution-integrity'
  | 'policy.inspection.basic'
  | 'safety.kernel-execution'
  | 'audit.trail.basic'
  | 'target.cpanel'
  | 'delivery.preview.advanced'
  | 'delivery.rollback.edition'
  | 'delivery.history'
  | 'target.types.expanded'
  | 'deployment.atomic'
  | 'recovery.orchestration.advanced'
  | 'migration.planning'
  | 'fleet.deployment'
  | 'deployment.private-cloud'
  | 'deployment.air-gapped'
  | 'ai.explain'
  | 'ai.recommendations'
  | 'ai.planning'
  | 'ai.policy-optimization'
  | 'ai.governed-autopilot'
  | 'ai.offline-inference'
  | 'collaboration.workspace.single'
  | 'collaboration.workspace.multi'
  | 'collaboration.rbac'
  | 'collaboration.abac'
  | 'collaboration.sso-saml-oidc'
  | 'collaboration.fleet-management'
  | 'collaboration.policy-templates.advanced'
  | 'collaboration.scim-provisioning'
  | 'governance.scim-directory-sync'
  | 'governance.compliance-framework-mapping'
  | 'governance.audit-forensic-logs'
  | 'governance.private-cloud-connector'
  | 'governance.enterprise-sla'
  | 'uppie.auth-readiness.basic'
  | 'uppie.authority-graph.read'
  | 'uppie.effective-authority.calculate'
  | 'uppie.least-privilege.compile'
  | 'uppie.policy.simulate'
  | 'uppie.policy-optimization.recommendations'
  | 'uppie.full'
  | 'uppie.expert.sovereign-governance'
  | 'sovereign.air-gapped-operation'
  | 'sovereign.offline-licensing'
  | 'sovereign.offline-ai-inference'
  | 'sovereign.hsm-integration'
  | 'sovereign.private-marketplace'
  | 'sovereign.evidence-chain'
  | 'sovereign.fips-140-3-validated-operations';

const ALL: readonly CegEdition[] = CEG_EDITION_KEYS;
const PRO: readonly CegEdition[] = ['PROFESSIONAL', 'BUSINESS', 'ENTERPRISE', 'SOVEREIGN'];
const BIZ: readonly CegEdition[] = ['BUSINESS', 'ENTERPRISE', 'SOVEREIGN'];
const ENT: readonly CegEdition[] = ['ENTERPRISE', 'SOVEREIGN'];
const SOV: readonly CegEdition[] = ['SOVEREIGN'];

export const CEG_CAPABILITY_EDITIONS: Readonly<Record<CegCapabilityId, readonly CegEdition[]>> = Object.freeze({
  'identity.authentication-verification': ALL,
  'target.discovery.basic': ALL,
  'deployment.execution.basic': ALL,
  'simulation.basic': ALL,
  'verification.basic': ALL,
  'security.kernel': ALL,
  'recovery.safety.core': ALL,
  'rollback.emergency.existing-deployments': ALL,
  'cor.execution-integrity': ALL,
  'policy.inspection.basic': ALL,
  'safety.kernel-execution': ALL,
  'audit.trail.basic': ALL,
  'target.cpanel': ALL,
  'delivery.preview.advanced': PRO,
  'delivery.rollback.edition': PRO,
  'delivery.history': PRO,
  'target.types.expanded': PRO,
  'deployment.atomic': PRO,
  'recovery.orchestration.advanced': PRO,
  'migration.planning': BIZ,
  'fleet.deployment': BIZ,
  'deployment.private-cloud': ENT,
  'deployment.air-gapped': SOV,
  'ai.explain': PRO,
  'ai.recommendations': PRO,
  'ai.planning': BIZ,
  'ai.policy-optimization': BIZ,
  'ai.governed-autopilot': ENT,
  'ai.offline-inference': SOV,
  'collaboration.workspace.single': ALL,
  'collaboration.workspace.multi': PRO,
  'collaboration.rbac': BIZ,
  'collaboration.abac': BIZ,
  'collaboration.sso-saml-oidc': BIZ,
  'collaboration.fleet-management': BIZ,
  'collaboration.policy-templates.advanced': BIZ,
  'collaboration.scim-provisioning': ENT,
  'governance.scim-directory-sync': ENT,
  'governance.compliance-framework-mapping': ENT,
  'governance.audit-forensic-logs': ENT,
  'governance.private-cloud-connector': ENT,
  'governance.enterprise-sla': ENT,
  'uppie.auth-readiness.basic': ALL,
  'uppie.authority-graph.read': PRO,
  'uppie.effective-authority.calculate': BIZ,
  'uppie.least-privilege.compile': BIZ,
  'uppie.policy.simulate': BIZ,
  'uppie.policy-optimization.recommendations': BIZ,
  'uppie.full': ENT,
  'uppie.expert.sovereign-governance': SOV,
  'sovereign.air-gapped-operation': SOV,
  'sovereign.offline-licensing': SOV,
  'sovereign.offline-ai-inference': SOV,
  'sovereign.hsm-integration': SOV,
  'sovereign.private-marketplace': SOV,
  'sovereign.evidence-chain': SOV,
  'sovereign.fips-140-3-validated-operations': SOV,
});

export const CEG_AUTONOMOUS_OPERATIONS: Readonly<Record<CegEdition, 'LIMITED' | 'ASSISTED' | 'ADVANCED' | 'GOVERNED' | 'SOVEREIGN'>> = Object.freeze({
  COMMUNITY: 'LIMITED',
  PROFESSIONAL: 'ASSISTED',
  BUSINESS: 'ADVANCED',
  ENTERPRISE: 'GOVERNED',
  SOVEREIGN: 'SOVEREIGN',
});

export type EditionQuotaDecision =
  | { readonly decision: 'ALLOW' }
  | { readonly decision: 'DENY'; readonly reason: 'LIMIT_EXCEEDED' | 'NOT_INCLUDED' | 'INVALID_REQUEST' }
  | { readonly decision: 'UNRESOLVED'; readonly reason: 'CONTRACT_LIMIT_REQUIRED' | 'SIGNED_POLICY_LIMIT_REQUIRED' }
  | { readonly decision: 'NOT_APPLICABLE' };

export function evaluateEditionQuota(
  quota: EditionQuota,
  requested: number,
  resolvedLimit?: number,
): EditionQuotaDecision {
  if (!Number.isSafeInteger(requested) || requested < 0) {
    return { decision: 'DENY', reason: 'INVALID_REQUEST' };
  }
  switch (quota.kind) {
    case 'LIMITED':
      return requested <= quota.value
        ? { decision: 'ALLOW' }
        : { decision: 'DENY', reason: 'LIMIT_EXCEEDED' };
    case 'UNLIMITED':
      return { decision: 'ALLOW' };
    case 'NOT_INCLUDED':
      return requested === 0
        ? { decision: 'ALLOW' }
        : { decision: 'DENY', reason: 'NOT_INCLUDED' };
    case 'NEGOTIATED':
      return Number.isSafeInteger(resolvedLimit) && (resolvedLimit as number) >= 0
        ? (requested <= (resolvedLimit as number) ? { decision: 'ALLOW' } : { decision: 'DENY', reason: 'LIMIT_EXCEEDED' })
        : { decision: 'UNRESOLVED', reason: 'CONTRACT_LIMIT_REQUIRED' };
    case 'POLICY_DEFINED':
      return Number.isSafeInteger(resolvedLimit) && (resolvedLimit as number) >= 0
        ? (requested <= (resolvedLimit as number) ? { decision: 'ALLOW' } : { decision: 'DENY', reason: 'LIMIT_EXCEEDED' })
        : { decision: 'UNRESOLVED', reason: 'SIGNED_POLICY_LIMIT_REQUIRED' };
    case 'RETENTION':
      return { decision: 'NOT_APPLICABLE' };
  }
}

export function legacyNumericQuota(quota: EditionQuota): number | null {
  return quota.kind === 'LIMITED' ? quota.value : null;
}
