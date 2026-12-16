import type { EditionQuota, EditionRetention } from '@ugondu/shared';

/**
 * Canonical Ugondu edition hierarchy. OEM/MSP are commercial overlays, not editions.
 * DEVELOPER maps to COMMUNITY; FREE remains a deprecated compatibility alias.
 */
export const CANONICAL_UGONDU_EDITIONS = [
  'COMMUNITY',
  'PROFESSIONAL',
  'BUSINESS',
  'ENTERPRISE',
  'SOVEREIGN',
] as const;

export const UGONDU_EDITIONS = [
  'FREE',
  'COMMUNITY',
  'PROFESSIONAL',
  'BUSINESS',
  'ENTERPRISE',
  'SOVEREIGN',
] as const;

export type UgonduEdition = typeof UGONDU_EDITIONS[number];

export const EDITION_RANK: Record<UgonduEdition, number> = {
  FREE: 1,
  COMMUNITY: 1,
  PROFESSIONAL: 2,
  BUSINESS: 3,
  ENTERPRISE: 4,
  SOVEREIGN: 5,
};

export function normalizeEdition(value: string): UgonduEdition | undefined {
  const upper = value.trim().toUpperCase();
  if (upper === 'FREE') {
    process.emitWarning(
      "[UGONDU_DEPRECATION] Edition alias 'FREE' is deprecated. Use 'COMMUNITY'.",
      'DeprecationWarning',
    );
    return 'COMMUNITY';
  }
  return UGONDU_EDITIONS.find((edition) => edition === upper);
}

export function meetsEditionRequirement(actual: UgonduEdition, required: UgonduEdition): boolean {
  return EDITION_RANK[actual] >= EDITION_RANK[required];
}

export function parseEdition(value: string): UgonduEdition | undefined {
  return normalizeEdition(value);
}

export interface EditionLimits {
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

const limited = (value: number): EditionQuota => ({ kind: 'LIMITED', value });
const unavailable: EditionQuota = { kind: 'NOT_INCLUDED' };
const unlimited: EditionQuota = { kind: 'UNLIMITED' };
const negotiated: EditionQuota = { kind: 'NEGOTIATED' };
const policyDefined: EditionQuota = { kind: 'POLICY_DEFINED' };
const fixedRetention = (iso8601: 'P30D' | 'P90D' | 'P1Y' | 'P7Y'): EditionRetention => ({
  kind: 'FIXED',
  iso8601,
});

/** CEG Section 20 quotas. Operational pipeline/worker safeguards are not edition quotas. */
export const EDITION_LIMITS: Record<UgonduEdition, EditionLimits> = {
  FREE: {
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
  },
  COMMUNITY: {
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
  },
  PROFESSIONAL: {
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
  },
  BUSINESS: {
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
  },
  ENTERPRISE: {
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
  },
  SOVEREIGN: {
    maxWorkspaces: policyDefined,
    maxEnvironments: policyDefined,
    maxTargets: policyDefined,
    maxDeploymentsPerMonth: policyDefined,
    maxFleetNodes: policyDefined,
    maxAiRequestsPerMonth: policyDefined,
    maxPluginSlots: policyDefined,
    auditLogRetention: { kind: 'POLICY_DEFINED' },
    maxSsoIntegrations: policyDefined,
    maxScimDirectories: policyDefined,
  },
};
