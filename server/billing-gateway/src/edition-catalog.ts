import type { EditionQuota, EditionRetention } from '@ugondu/shared';

export type CanonicalEditionKey =
  | 'community'
  | 'free'
  | 'professional'
  | 'business'
  | 'enterprise'
  | 'sovereign';

export interface EditionCapabilities {
  maxPlugins: EditionQuota;
  allowRollback: boolean;
  allowAtomic: boolean;
  allowTelemetry: boolean;
  maxWorkspaces: EditionQuota;
  maxEnvironments: EditionQuota;
  maxTargets: EditionQuota;
  maxDeploymentsPerMonth: EditionQuota;
  maxFleetNodes: EditionQuota;
  maxAiRequestsPerMonth: EditionQuota;
  auditLogRetention: EditionRetention;
  maxSsoIntegrations: EditionQuota;
  maxScimDirectories: EditionQuota;
  /** Operational safeguards, not CEG edition quotas. */
  maxConcurrentPipelines: number | null;
  maxWorkers: number | null;
}

export interface EditionCatalogEntry {
  edition: CanonicalEditionKey;
  cegTier: 'COMMUNITY' | 'PROFESSIONAL' | 'BUSINESS' | 'ENTERPRISE' | 'SOVEREIGN';
  rank: number;
  capabilities: EditionCapabilities;
}

const limited = (value: number): EditionQuota => ({ kind: 'LIMITED', value });
const unavailable: EditionQuota = { kind: 'NOT_INCLUDED' };
const unlimited: EditionQuota = { kind: 'UNLIMITED' };
const negotiated: EditionQuota = { kind: 'NEGOTIATED' };
const policyDefined: EditionQuota = { kind: 'POLICY_DEFINED' };
const retention = (iso8601: 'P30D' | 'P90D' | 'P1Y' | 'P7Y'): EditionRetention => ({
  kind: 'FIXED',
  iso8601,
});

const COMMUNITY_CAPABILITIES: EditionCapabilities = {
  maxPlugins: limited(1),
  allowRollback: false,
  allowAtomic: false,
  allowTelemetry: false,
  maxWorkspaces: limited(1),
  maxEnvironments: limited(1),
  maxTargets: limited(3),
  maxDeploymentsPerMonth: limited(10),
  maxFleetNodes: unavailable,
  maxAiRequestsPerMonth: unavailable,
  auditLogRetention: retention('P30D'),
  maxSsoIntegrations: unavailable,
  maxScimDirectories: unavailable,
  maxConcurrentPipelines: 1,
  maxWorkers: 1,
};

export const CENTRAL_EDITION_TABLE: Readonly<Record<CanonicalEditionKey, EditionCatalogEntry>> = Object.freeze({
  community: {
    edition: 'community',
    cegTier: 'COMMUNITY',
    rank: 1,
    capabilities: COMMUNITY_CAPABILITIES,
  },
  free: {
    edition: 'free',
    cegTier: 'COMMUNITY',
    rank: 1,
    capabilities: COMMUNITY_CAPABILITIES,
  },
  professional: {
    edition: 'professional',
    cegTier: 'PROFESSIONAL',
    rank: 2,
    capabilities: {
      maxPlugins: limited(10),
      allowRollback: true,
      allowAtomic: true,
      allowTelemetry: false,
      maxWorkspaces: limited(5),
      maxEnvironments: limited(10),
      maxTargets: limited(25),
      maxDeploymentsPerMonth: limited(100),
      maxFleetNodes: unavailable,
      maxAiRequestsPerMonth: limited(100),
      auditLogRetention: retention('P90D'),
      maxSsoIntegrations: unavailable,
      maxScimDirectories: unavailable,
      maxConcurrentPipelines: 5,
      maxWorkers: 4,
    },
  },
  business: {
    edition: 'business',
    cegTier: 'BUSINESS',
    rank: 3,
    capabilities: {
      maxPlugins: limited(50),
      allowRollback: true,
      allowAtomic: true,
      allowTelemetry: true,
      maxWorkspaces: limited(50),
      maxEnvironments: limited(500),
      maxTargets: unlimited,
      maxDeploymentsPerMonth: unlimited,
      maxFleetNodes: limited(50),
      maxAiRequestsPerMonth: limited(1000),
      auditLogRetention: retention('P1Y'),
      maxSsoIntegrations: limited(3),
      maxScimDirectories: unavailable,
      maxConcurrentPipelines: 20,
      maxWorkers: 16,
    },
  },
  enterprise: {
    edition: 'enterprise',
    cegTier: 'ENTERPRISE',
    rank: 4,
    capabilities: {
      maxPlugins: unlimited,
      allowRollback: true,
      allowAtomic: true,
      allowTelemetry: true,
      maxWorkspaces: negotiated,
      maxEnvironments: negotiated,
      maxTargets: unlimited,
      maxDeploymentsPerMonth: unlimited,
      maxFleetNodes: unlimited,
      maxAiRequestsPerMonth: unlimited,
      auditLogRetention: retention('P7Y'),
      maxSsoIntegrations: unlimited,
      maxScimDirectories: unlimited,
      maxConcurrentPipelines: 100,
      maxWorkers: 64,
    },
  },
  sovereign: {
    edition: 'sovereign',
    cegTier: 'SOVEREIGN',
    rank: 5,
    capabilities: {
      maxPlugins: policyDefined,
      allowRollback: true,
      allowAtomic: true,
      allowTelemetry: true,
      maxWorkspaces: policyDefined,
      maxEnvironments: policyDefined,
      maxTargets: policyDefined,
      maxDeploymentsPerMonth: policyDefined,
      maxFleetNodes: policyDefined,
      maxAiRequestsPerMonth: policyDefined,
      auditLogRetention: { kind: 'POLICY_DEFINED' },
      maxSsoIntegrations: policyDefined,
      maxScimDirectories: policyDefined,
      maxConcurrentPipelines: null,
      maxWorkers: null,
    },
  },
});

export function resolveEditionEntitlements(rawEdition: string | undefined | null): EditionCatalogEntry | null {
  if (!rawEdition || typeof rawEdition !== 'string') return null;
  const normalized = rawEdition.trim().toLowerCase() as CanonicalEditionKey;
  const entry = CENTRAL_EDITION_TABLE[normalized];
  if (!entry) return null;
  return {
    ...entry,
    capabilities: { ...entry.capabilities },
  };
}
