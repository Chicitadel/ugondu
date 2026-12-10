import * as crypto from 'crypto';

export type NameReservationStatus = 'RESERVED' | 'ALREADY_RESERVED_BY_OWNER' | 'COLLISION';

export interface ResourceNameProfile {
  profileId: string;
  provider: string;
  resourceType: string;
  uniquenessScope: 'GLOBAL' | 'ACCOUNT' | 'ACCOUNT_REGION' | 'SUBSCRIPTION' | 'PROJECT' | 'PARENT' | 'CLUSTER' | 'NAMESPACE';
  maxLength: number;
  allowedPattern: string;
  normalization: 'LOWER_KEBAB' | 'LOWER_DNS_LABEL' | 'PRESERVE_CASE';
  prefix: string;
}

export interface ResourceNamingRequest {
  organizationNamespace: string;
  productSlug: string;
  environment: string;
  provider: string;
  accountOrTenantId: string;
  partitionOrCloud: string;
  regionOrLocation: string;
  parentScope: string;
  resourceType: string;
  logicalResourceId: string;
  deploymentKey: string;
  profile: ResourceNameProfile;
}

export interface ResourceNameCandidate {
  candidate: string;
  scopeKey: string;
  ownerKey: string;
  identityDigest: string;
  collisionAttempt: number;
}

export interface NameReservationResult {
  status: NameReservationStatus;
  reservationId?: string;
  existingOwnerKey?: string;
}

export interface ResourceNameRegistryPort {
  /**
   * Must be implemented by a durable, strongly-consistent registry using an
   * atomic conditional create/compare-and-set. A read-then-write is not safe.
   */
  reserveName(input: ResourceNameCandidate): Promise<NameReservationResult>;
}

export interface ResourceNameReservationReceipt extends ResourceNameCandidate {
  status: 'RESERVED' | 'ALREADY_RESERVED_BY_OWNER';
  reservationId: string;
  receiptDigest: string;
}

function slug(value: string): string {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
}

function hash(value: string, length = 12): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex').slice(0, length);
}

function scopeFor(input: ResourceNamingRequest): string {
  const scope = input.profile.uniquenessScope;
  const fields = [input.provider, input.profile.resourceType];
  if (scope === 'GLOBAL') fields.push(input.partitionOrCloud);
  if (scope === 'ACCOUNT' || scope === 'ACCOUNT_REGION' || scope === 'SUBSCRIPTION' || scope === 'PROJECT') fields.push(input.accountOrTenantId);
  if (scope === 'ACCOUNT_REGION') fields.push(input.regionOrLocation);
  if (scope === 'PARENT' || scope === 'NAMESPACE') fields.push(input.parentScope);
  if (scope === 'CLUSTER') fields.push(input.parentScope, input.regionOrLocation);
  return fields.join(':').toLowerCase();
}

export class ResourceNamingStrategy {
  public static createCandidate(input: ResourceNamingRequest, collisionAttempt = 0): ResourceNameCandidate {
    const { profile } = input;
    if (!profile || profile.maxLength < 14 || !profile.allowedPattern || profile.provider !== input.provider || profile.resourceType !== input.resourceType || collisionAttempt < 0 || !Number.isInteger(collisionAttempt)) {
      throw new Error('RESOURCE_NAMING_PROFILE_INVALID');
    }
    const identity = [
      input.organizationNamespace, input.productSlug, input.environment, input.provider,
      input.accountOrTenantId, input.partitionOrCloud, input.regionOrLocation, input.parentScope,
      input.resourceType, input.logicalResourceId, input.deploymentKey,
    ].join('|');
    const identityDigest = hash(identity, 20);
    const parts = [profile.prefix, input.organizationNamespace, input.productSlug, input.environment,
      input.regionOrLocation, input.resourceType, input.logicalResourceId].map(slug).filter(Boolean);
    const suffix = collisionAttempt === 0 ? identityDigest.slice(0, 12) : hash(`${identity}|${collisionAttempt}`, 12);
    const readable = [...parts].join('-');
    const normalized = profile.normalization === 'PRESERVE_CASE' ? readable : readable.toLowerCase();
    const stem = normalized.slice(0, Math.max(1, profile.maxLength - suffix.length - 1)).replace(/-+$/g, '');
    const candidate = `${stem}-${suffix}`;
    if (candidate.length < 1 || !new RegExp(profile.allowedPattern).test(candidate)) {
      throw new Error(`RESOURCE_NAME_INVALID_FOR_PROFILE:${profile.profileId}`);
    }
    return {
      candidate,
      scopeKey: scopeFor(input),
      ownerKey: `${input.organizationNamespace}:${input.productSlug}:${input.environment}:${input.deploymentKey}:${input.resourceType}:${input.logicalResourceId}`,
      identityDigest,
      collisionAttempt,
    };
  }

  public static async reserve(
    input: ResourceNamingRequest,
    registry: ResourceNameRegistryPort,
    maxCollisionAttempts = 8,
  ): Promise<ResourceNameReservationReceipt> {
    if (!Number.isInteger(maxCollisionAttempts) || maxCollisionAttempts < 1 || maxCollisionAttempts > 32) {
      throw new Error('RESOURCE_NAME_COLLISION_LIMIT_INVALID');
    }
    for (let attempt = 0; attempt < maxCollisionAttempts; attempt++) {
      const candidate = this.createCandidate(input, attempt);
      const result = await registry.reserveName(candidate);
      if (result.status === 'COLLISION') continue;
      if (!result.reservationId) throw new Error('RESOURCE_NAME_RESERVATION_ID_MISSING');
      const receiptDigest = hash(JSON.stringify({
        ...candidate, status: result.status, reservationId: result.reservationId,
      }), 64);
      return { ...candidate, status: result.status, reservationId: result.reservationId, receiptDigest };
    }
    throw new Error('RESOURCE_NAME_COLLISION_BUDGET_EXHAUSTED');
  }

  public static assertReservationMatches(
    receipt: ResourceNameReservationReceipt,
    expected: ResourceNamingRequest,
  ): void {
    const expectedOwner = this.createCandidate(expected, receipt.collisionAttempt);
    if (
      receipt.ownerKey !== expectedOwner.ownerKey ||
      receipt.identityDigest !== expectedOwner.identityDigest ||
      receipt.scopeKey !== expectedOwner.scopeKey ||
      receipt.candidate !== expectedOwner.candidate ||
      !receipt.reservationId ||
      !['RESERVED', 'ALREADY_RESERVED_BY_OWNER'].includes(receipt.status) ||
      receipt.receiptDigest !== hash(JSON.stringify({ ...expectedOwner, status: receipt.status, reservationId: receipt.reservationId }), 64)
    ) throw new Error('RESOURCE_NAME_RESERVATION_MISMATCH');
  }
}
