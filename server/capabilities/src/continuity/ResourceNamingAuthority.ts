import * as crypto from 'crypto';

export type NamingProvider = 'aws' | 'gcp' | 'azure' | 'kubernetes' | 'vps_private_cloud' | 'cpanel_directadmin_shared_hosting' | 'generic_hosting';

export interface ResourceNamingIdentity {
  organizationId: string;
  tenantId: string;
  productId: string;
  applicationId: string;
  environment: string;
  componentId: string;
  resourceType: string;
  provider: NamingProvider;
  providerScope: string;
}

export interface NameReservationRequest {
  canonicalKey: string;
  provider: NamingProvider;
  providerScope: string;
  resourceType: string;
  candidateName: string;
  attempt: number;
}

export type NameReservationResult =
  | { status: 'RESERVED' | 'EXISTING'; reservationId: string; canonicalKey: string; name: string; registryVersion: string }
  | { status: 'COLLISION'; ownerCanonicalKey: string }
  | { status: 'UNAVAILABLE'; reason: string };

export interface ResourceNameReservationStore {
  reserveAtomically(request: NameReservationRequest): Promise<NameReservationResult>;
}

export interface ResourceNameAllocation {
  canonicalKey: string;
  name: string;
  reservationId: string;
  registryVersion: string;
  status: 'RESERVED' | 'EXISTING';
  attempt: number;
}

export interface ResourceNamingPlan {
  planDigest: string;
  allocations: ResourceNameAllocation[];
  proof: {
    status: 'RESERVED';
    planDigest: string;
    reservationCount: number;
    reservationIds: string[];
    registryVersions: string[];
    collisionChecksPassed: true;
    namingAuthority: 'UGONDU';
  };
}

const RULES: Record<NamingProvider, { max: number; pattern: RegExp; prefix: string; separator?: string }> = {
  aws: { max: 63, pattern: /^[a-z0-9][a-z0-9-]*$/, prefix: 'ar' },
  gcp: { max: 63, pattern: /^[a-z][a-z0-9-]*$/, prefix: 'ar' },
  azure: { max: 64, pattern: /^[a-z][a-z0-9-]*$/, prefix: 'ar' },
  kubernetes: { max: 63, pattern: /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/, prefix: 'ar' },
  vps_private_cloud: { max: 63, pattern: /^[a-z0-9][a-z0-9-]*$/, prefix: 'ar' },
  cpanel_directadmin_shared_hosting: { max: 63, pattern: /^[a-z][a-z0-9-]*$/, prefix: 'ar' },
  generic_hosting: { max: 63, pattern: /^[a-z0-9][a-z0-9-]*$/, prefix: 'ar' },
};

function slug(value: string): string {
  const normalized = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const result = normalized.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').replace(/-+/g, '-');
  if (!result) throw new Error('RESOURCE_NAME_COMPONENT_EMPTY');
  return result;
}

function canonicalIdentity(identity: ResourceNamingIdentity): string {
  for (const [key, value] of Object.entries(identity)) {
    if (typeof value !== 'string' || !value.trim()) throw new Error(`RESOURCE_NAME_IDENTITY_MISSING:${key}`);
  }
  return [
    identity.provider, identity.providerScope.toLowerCase(), identity.organizationId.toLowerCase(),
    identity.tenantId.toLowerCase(), identity.productId.toLowerCase(), identity.applicationId.toLowerCase(),
    identity.environment.toLowerCase(), identity.componentId.toLowerCase(), identity.resourceType.toLowerCase(),
  ].join('|');
}

function ruleFor(identity: ResourceNamingIdentity): { max: number; pattern: RegExp; prefix: string; separator: string } {
  const type = identity.resourceType.toLowerCase();
  const supportedTypes: Record<NamingProvider, string[]> = {
    aws: ['aws::s3::bucket', 'aws::iam::role', 'aws::ecs::service', 'aws::ecs::cluster', 'aws::ecs::taskdefinition', 'aws::ecr::repository', 'aws::rds::dbinstance', 'aws::ec2::instance', 'aws::ssm::document', 'aws::cloudformation::stack'],
    gcp: ['google_project', 'project', 'google_compute_instance', 'google_service_account', 'google_storage_bucket', 'google_cloud_run_v2_service'],
    azure: ['microsoft.storage/storageaccounts', 'microsoft.resources/resourcegroups', 'microsoft.compute/virtualmachines', 'microsoft.containerservice/managedclusters', 'microsoft.containerregistry/registries', 'microsoft.web/sites'],
    kubernetes: ['deployment', 'service', 'configmap', 'secret', 'statefulset', 'daemonset', 'job', 'cronjob', 'namespace', 'persistentvolumeclaim'],
    vps_private_cloud: ['hostname', 'instance', 'volume', 'vps'],
    cpanel_directadmin_shared_hosting: ['account-username', 'account', 'username', 'user'],
    generic_hosting: ['subdomain-label', 'account', 'resource-prefix', 'directory'],
  };
  if (!supportedTypes[identity.provider].includes(type)) {
    throw new Error(`RESOURCE_NAME_RULE_UNSUPPORTED:${identity.provider}:${identity.resourceType}`);
  }
  if (identity.provider === 'azure' && type === 'microsoft.containerservice/managedclusters') {
    return { max: 63, pattern: /^[a-z][a-z0-9-]*$/, prefix: 'ar', separator: '-' };
  }
  if (identity.provider === 'azure' && type === 'microsoft.containerregistry/registries') {
    return { max: 50, pattern: /^[a-z0-9]+$/, prefix: 'ar', separator: '' };
  }
  if (identity.provider === 'azure' && type.includes('microsoft.storage/storageaccounts')) {
    if (!identity.providerScope.toLowerCase().startsWith('azure-global')) throw new Error('RESOURCE_NAME_GLOBAL_SCOPE_REQUIRED:azure-storage-account');
    return { max: 24, pattern: /^[a-z0-9]+$/, prefix: 'ar', separator: '' };
  }
  if (identity.provider === 'gcp' && type === 'google_storage_bucket' && !identity.providerScope.toLowerCase().startsWith('gcp-global')) throw new Error('RESOURCE_NAME_GLOBAL_SCOPE_REQUIRED:gcp-storage-bucket');
  if (identity.provider === 'gcp' && (type === 'google_project' || type === 'project')) {
    return { max: 30, pattern: /^[a-z][a-z0-9-]*[a-z0-9]$/, prefix: 'ar', separator: '-' };
  }
  if (identity.provider === 'cpanel_directadmin_shared_hosting' && /account|username|user/.test(type)) {
    return { max: 16, pattern: /^[a-z][a-z0-9]*$/, prefix: 'ar', separator: '' };
  }
  if (identity.provider === 'aws' && type === 'aws::s3::bucket') {
    if (!identity.providerScope.toLowerCase().startsWith('aws-global')) throw new Error('RESOURCE_NAME_GLOBAL_SCOPE_REQUIRED:aws-s3-bucket');
  }
  return { ...RULES[identity.provider], separator: RULES[identity.provider].separator ?? '-' };
}

function candidateName(identity: ResourceNamingIdentity, canonicalKey: string, attempt: number): string {
  const rule = ruleFor(identity);
  const parts = [rule.prefix, identity.organizationId, identity.productId, identity.applicationId, identity.environment, identity.componentId]
    .map((value) => {
      const normalized = slug(value);
      return rule.separator === '' ? normalized.replace(/-/g, '') : normalized;
    });
  const suffix = crypto.createHash('sha256').update(attempt === 0 ? canonicalKey : `${canonicalKey}|collision:${attempt}`).digest('hex').slice(0, 10);
  const tail = rule.separator === '' ? suffix : `-${suffix}`;
  const maxPrefix = rule.max - tail.length;
  const prefix = parts.join(rule.separator).slice(0, maxPrefix).replace(/[-]+$/g, '');
  const name = `${prefix}${tail}`;
  if (name.length > rule.max || !rule.pattern.test(name)) throw new Error(`RESOURCE_NAME_PROVIDER_RULE_VIOLATION:${identity.provider}:${identity.resourceType}`);
  return name;
}

/**
 * Ugondu is the sole resource-name authority. Production adapters MUST back
 * this with a durable, atomic registry unique on (provider, providerScope, name)
 * and (provider, providerScope, canonicalKey). No local/random fallback exists.
 */
export class ResourceNamingAuthority {
  public static async reservePlanNames(input: {
    planDigest: string;
    identities: ResourceNamingIdentity[];
    store: ResourceNameReservationStore;
    maxCollisionAttempts?: number;
  }): Promise<ResourceNamingPlan> {
    if (!/^[a-f0-9]{64}$/i.test(input.planDigest)) throw new Error('RESOURCE_NAMING_PLAN_DIGEST_INVALID');
    if (!input.identities.length) throw new Error('RESOURCE_NAMING_IDENTITIES_EMPTY');
    const seen = new Set<string>();
    const allocations: ResourceNameAllocation[] = [];
    const maxAttempts = input.maxCollisionAttempts ?? 16;
    for (const identity of input.identities) {
      const canonicalKey = canonicalIdentity(identity);
      if (seen.has(canonicalKey)) throw new Error(`DUPLICATE_RESOURCE_NAME_IDENTITY:${canonicalKey}`);
      seen.add(canonicalKey);
      let allocated: ResourceNameAllocation | undefined;
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const name = candidateName(identity, canonicalKey, attempt);
        const result = await input.store.reserveAtomically({
          canonicalKey, provider: identity.provider, providerScope: identity.providerScope,
          resourceType: identity.resourceType, candidateName: name, attempt,
        });
        if (result.status === 'UNAVAILABLE') throw new Error(`NAMING_REGISTRY_UNAVAILABLE:${result.reason}`);
        if (result.status === 'COLLISION') continue;
        const selectedRule = ruleFor(identity);
        if (
          result.canonicalKey !== canonicalKey ||
          !result.reservationId ||
          !result.registryVersion ||
          (result.status === 'RESERVED' && result.name !== name) ||
          result.name.length > selectedRule.max ||
          !selectedRule.pattern.test(result.name)
        ) {
          throw new Error('NAMING_REGISTRY_RESPONSE_INVALID');
        }
        allocated = { canonicalKey, name: result.name, reservationId: result.reservationId, registryVersion: result.registryVersion, status: result.status, attempt };
        break;
      }
      if (!allocated) throw new Error(`RESOURCE_NAME_COLLISION_EXHAUSTED:${canonicalKey}`);
      allocations.push(allocated);
    }
    const ids = allocations.map((allocation) => allocation.reservationId);
    return {
      planDigest: input.planDigest,
      allocations,
      proof: {
        status: 'RESERVED', planDigest: input.planDigest, reservationCount: allocations.length,
        reservationIds: ids, registryVersions: Array.from(new Set(allocations.map((a) => a.registryVersion))),
        collisionChecksPassed: true, namingAuthority: 'UGONDU',
      },
    };
  }
}
