import type { EditionQuota, EditionRetention } from './edition-quota';

export type CanonicalCegEdition =
  | 'COMMUNITY'
  | 'PROFESSIONAL'
  | 'BUSINESS'
  | 'ENTERPRISE'
  | 'SOVEREIGN';

export interface CegEditionLimits {
  maxWorkspaces: EditionQuota;
  maxEnvironments: EditionQuota;
  maxTargets: EditionQuota;
  maxDeploymentsPerMonth: EditionQuota;
  maxFleetNodes: EditionQuota;
  maxAiRequestsPerMonth: EditionQuota;
  maxPluginSlots: EditionQuota;
  auditLogRetention: EditionRetention;
  maxSsoIntegrations: EditionQuota;
  maxScimDirectories: EditionQuota;
}

const limited = (value: number): EditionQuota => Object.freeze({ kind: 'LIMITED' as const, value });
const unavailable: EditionQuota = Object.freeze({ kind: 'NOT_INCLUDED' as const });
const unlimited: EditionQuota = Object.freeze({ kind: 'UNLIMITED' as const });
const negotiated: EditionQuota = Object.freeze({ kind: 'NEGOTIATED' as const });
const policyDefined: EditionQuota = Object.freeze({ kind: 'POLICY_DEFINED' as const });
const fixedRetention = (iso8601: 'P30D' | 'P90D' | 'P1Y' | 'P7Y'): EditionRetention => Object.freeze({
  kind: 'FIXED' as const,
  iso8601,
});

/** Single source of truth for the authoritative CEG Section 20 quotas. */
export const CEG_EDITION_LIMITS: Readonly<Record<CanonicalCegEdition, CegEditionLimits>> = Object.freeze({
  COMMUNITY: Object.freeze({
    maxWorkspaces: limited(1),
    maxEnvironments: limited(1),
    maxTargets: limited(3),
    maxDeploymentsPerMonth: limited(10),
    maxFleetNodes: unavailable,
    maxAiRequestsPerMonth: unavailable,
    maxPluginSlots: limited(1),
    auditLogRetention: fixedRetention('P30D'),
    maxSsoIntegrations: unavailable,
    maxScimDirectories: unavailable,
  }),
  PROFESSIONAL: Object.freeze({
    maxWorkspaces: limited(5),
    maxEnvironments: limited(10),
    maxTargets: limited(25),
    maxDeploymentsPerMonth: limited(100),
    maxFleetNodes: unavailable,
    maxAiRequestsPerMonth: limited(100),
    maxPluginSlots: limited(10),
    auditLogRetention: fixedRetention('P90D'),
    maxSsoIntegrations: unavailable,
    maxScimDirectories: unavailable,
  }),
  BUSINESS: Object.freeze({
    maxWorkspaces: limited(50),
    maxEnvironments: limited(500),
    maxTargets: unlimited,
    maxDeploymentsPerMonth: unlimited,
    maxFleetNodes: limited(50),
    maxAiRequestsPerMonth: limited(1000),
    maxPluginSlots: limited(50),
    auditLogRetention: fixedRetention('P1Y'),
    maxSsoIntegrations: limited(3),
    maxScimDirectories: unavailable,
  }),
  ENTERPRISE: Object.freeze({
    maxWorkspaces: negotiated,
    maxEnvironments: negotiated,
    maxTargets: unlimited,
    maxDeploymentsPerMonth: unlimited,
    maxFleetNodes: unlimited,
    maxAiRequestsPerMonth: unlimited,
    maxPluginSlots: unlimited,
    auditLogRetention: fixedRetention('P7Y'),
    maxSsoIntegrations: unlimited,
    maxScimDirectories: unlimited,
  }),
  SOVEREIGN: Object.freeze({
    maxWorkspaces: policyDefined,
    maxEnvironments: policyDefined,
    maxTargets: policyDefined,
    maxDeploymentsPerMonth: policyDefined,
    maxFleetNodes: policyDefined,
    maxAiRequestsPerMonth: policyDefined,
    maxPluginSlots: policyDefined,
    auditLogRetention: Object.freeze({ kind: 'POLICY_DEFINED' as const }),
    maxSsoIntegrations: policyDefined,
    maxScimDirectories: policyDefined,
  }),
});
