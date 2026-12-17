import {
  CEG_EDITION_LIMITS,
  type CanonicalCegEdition,
  type EditionQuota,
  type EditionRetention,
} from '@ugondu/shared';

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
  cegTier: CanonicalCegEdition;
  rank: number;
  capabilities: EditionCapabilities;
}

function capabilitiesFor(
  tier: CanonicalCegEdition,
  allowRollback: boolean,
  allowAtomic: boolean,
  allowTelemetry: boolean,
  maxConcurrentPipelines: number | null,
  maxWorkers: number | null,
): EditionCapabilities {
  const quota = CEG_EDITION_LIMITS[tier];
  return {
    maxPlugins: quota.maxPluginSlots,
    allowRollback,
    allowAtomic,
    allowTelemetry,
    maxWorkspaces: quota.maxWorkspaces,
    maxEnvironments: quota.maxEnvironments,
    maxTargets: quota.maxTargets,
    maxDeploymentsPerMonth: quota.maxDeploymentsPerMonth,
    maxFleetNodes: quota.maxFleetNodes,
    maxAiRequestsPerMonth: quota.maxAiRequestsPerMonth,
    auditLogRetention: quota.auditLogRetention,
    maxSsoIntegrations: quota.maxSsoIntegrations,
    maxScimDirectories: quota.maxScimDirectories,
    maxConcurrentPipelines,
    maxWorkers,
  };
}

const COMMUNITY_CAPABILITIES = capabilitiesFor('COMMUNITY', false, false, false, 1, 1);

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
    capabilities: capabilitiesFor('PROFESSIONAL', true, true, false, 5, 4),
  },
  business: {
    edition: 'business',
    cegTier: 'BUSINESS',
    rank: 3,
    capabilities: capabilitiesFor('BUSINESS', true, true, true, 20, 16),
  },
  enterprise: {
    edition: 'enterprise',
    cegTier: 'ENTERPRISE',
    rank: 4,
    capabilities: capabilitiesFor('ENTERPRISE', true, true, true, 100, 64),
  },
  sovereign: {
    edition: 'sovereign',
    cegTier: 'SOVEREIGN',
    rank: 5,
    capabilities: capabilitiesFor('SOVEREIGN', true, true, true, null, null),
  },
});

function cloneQuota<T extends EditionQuota | EditionRetention>(quota: T): T {
  return { ...quota } as T;
}

export function resolveEditionEntitlements(rawEdition: string | undefined | null): EditionCatalogEntry | null {
  if (!rawEdition || typeof rawEdition !== 'string') return null;
  const normalized = rawEdition.trim().toLowerCase() as CanonicalEditionKey;
  const entry = CENTRAL_EDITION_TABLE[normalized];
  if (!entry) return null;
  const capabilities = entry.capabilities;
  return {
    ...entry,
    capabilities: {
      ...capabilities,
      maxPlugins: cloneQuota(capabilities.maxPlugins),
      maxWorkspaces: cloneQuota(capabilities.maxWorkspaces),
      maxEnvironments: cloneQuota(capabilities.maxEnvironments),
      maxTargets: cloneQuota(capabilities.maxTargets),
      maxDeploymentsPerMonth: cloneQuota(capabilities.maxDeploymentsPerMonth),
      maxFleetNodes: cloneQuota(capabilities.maxFleetNodes),
      maxAiRequestsPerMonth: cloneQuota(capabilities.maxAiRequestsPerMonth),
      auditLogRetention: cloneQuota(capabilities.auditLogRetention),
      maxSsoIntegrations: cloneQuota(capabilities.maxSsoIntegrations),
      maxScimDirectories: cloneQuota(capabilities.maxScimDirectories),
    },
  };
}
