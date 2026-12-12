import * as crypto from 'crypto';

export type NameReservationStatus = 'RESERVED' | 'ALREADY_RESERVED_BY_OWNER' | 'COLLISION';

export interface ResourceNameProfile {
  profileId: string;
  provider: string;
  resourceType: string;
  uniquenessScope: 'GLOBAL' | 'ACCOUNT' | 'ACCOUNT_REGION' | 'SUBSCRIPTION' | 'PROJECT' | 'PARENT' | 'CLUSTER' | 'NAMESPACE';
  maxLength: number;
  allowedPattern: string;
  normalization: 'LOWER_KEBAB' | 'LOWER_DNS_LABEL' | 'LOWER_ALPHANUMERIC' | 'PRESERVE_CASE';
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
  /** Marks a provider-rejected reservation as an immutable tombstone before retrying. */
  abortReservation?(scopeKey: string, candidate: string, ownerKey: string): Promise<{ released: boolean }>;
}

export interface ResourceNameProviderPort {
  create(candidate: ResourceNameCandidate): Promise<{ status: 'CREATED' | 'ALREADY_EXISTS'; resourceId?: string }>;
  verifyOwnership(candidate: ResourceNameCandidate, identityDigest: string): Promise<{ owned: boolean; resourceId?: string; detail?: string }>;
  isNameConflict(error: unknown): boolean;
}

export interface ResourceNameAuthorizationPort {
  /** Rebuilds the candidate-bound plan/policy digest and obtains fresh authority approval. */
  authorizeCandidate(candidate: ResourceNameCandidate): Promise<{
    authorized: boolean;
    planDigest: string;
    authorityReceiptDigest: string;
  }>;
}

export interface ResourceNameCreationReceipt extends ResourceNameReservationReceipt {
  providerStatus: 'CREATED' | 'ALREADY_EXISTS_SAME_OWNER';
  resourceId?: string;
  planDigest: string;
  authorityReceiptDigest: string;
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
  if (scope === 'ACCOUNT' || scope === 'ACCOUNT_REGION' || scope === 'SUBSCRIPTION' || scope === 'PROJECT' || scope === 'PARENT' || scope === 'CLUSTER' || scope === 'NAMESPACE') {
    fields.push(input.accountOrTenantId);
  }
  if (scope === 'ACCOUNT_REGION') fields.push(input.regionOrLocation);
  if (scope === 'PROJECT' || scope === 'NAMESPACE') fields.push(input.organizationNamespace, input.productSlug);
  if (scope === 'PARENT' || scope === 'NAMESPACE' || scope === 'CLUSTER') fields.push(input.parentScope);
  if (scope === 'CLUSTER') fields.push(input.regionOrLocation);
  // Length-prefix each normalized component so delimiter characters cannot alias scopes.
  return fields.map((value) => {
    const normalized = value.trim().toLowerCase();
    return `${normalized.length}:${normalized}`;
  }).join('|');
}

export class ResourceNamingStrategy {
  public static createCandidate(input: ResourceNamingRequest, collisionAttempt = 0): ResourceNameCandidate {
    const { profile } = input;
    const identityParts = [
      input.organizationNamespace, input.productSlug, input.environment, input.provider,
      input.accountOrTenantId, input.partitionOrCloud, input.regionOrLocation, input.parentScope,
      input.resourceType, input.logicalResourceId, input.deploymentKey,
    ];
    if (
      !profile || !profile.profileId || !profile.prefix || !Number.isInteger(profile.maxLength) ||
      profile.maxLength < 18 || profile.maxLength > 1024 || !profile.allowedPattern ||
      profile.provider !== input.provider || profile.resourceType !== input.resourceType ||
      !['LOWER_KEBAB', 'LOWER_DNS_LABEL', 'LOWER_ALPHANUMERIC', 'PRESERVE_CASE'].includes(profile.normalization) ||
      identityParts.some((value) => typeof value !== 'string' || value.trim().length === 0) ||
      collisionAttempt < 0 || !Number.isInteger(collisionAttempt) || collisionAttempt > 32
    ) {
      throw new Error('RESOURCE_NAMING_PROFILE_INVALID');
    }
    let allowedPattern: RegExp;
    try {
      allowedPattern = new RegExp(profile.allowedPattern);
    } catch {
      throw new Error('RESOURCE_NAMING_PROFILE_PATTERN_INVALID');
    }
    const identity = JSON.stringify(identityParts);
    const identityDigest = hash(identity, 64);
    const isAlphanumeric = profile.normalization === 'LOWER_ALPHANUMERIC';
    const parts = [profile.prefix, input.organizationNamespace, input.productSlug, input.environment,
      input.provider, input.regionOrLocation, input.resourceType, input.logicalResourceId]
      .map((value) => {
        const decomposed = value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '');
        if (isAlphanumeric) return decomposed.toLowerCase().replace(/[^a-z0-9]+/g, '') || 'x';
        return profile.normalization === 'PRESERVE_CASE'
          ? decomposed.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'x'
          : slug(decomposed);
      }).filter(Boolean);
    const suffix = collisionAttempt === 0 ? identityDigest.slice(0, 16) : hash(`${identity}|${collisionAttempt}`, 16);
    const joiner = isAlphanumeric ? '' : '-';
    const readable = parts.join(joiner);
    const maxStemLength = Math.max(1, profile.maxLength - suffix.length - joiner.length);
    const stem = isAlphanumeric
      ? readable.slice(0, maxStemLength)
      : readable.slice(0, maxStemLength).replace(/-+$/g, '');
    const candidate = `${stem}${joiner}${suffix}`;
    const match = allowedPattern.exec(candidate);
    if (candidate.length > profile.maxLength || !match || match[0] !== candidate) {
      throw new Error(`RESOURCE_NAME_INVALID_FOR_PROFILE:${profile.profileId}`);
    }
    return {
      candidate,
      scopeKey: scopeFor(input),
      // Owner identity covers every dimension, including provider/account/region/parent scope.
      // No deployment may inherit another account's or provider's reservation by partial-key aliasing.
      ownerKey: `owner:${identityDigest}`,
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

  /**
   * Full deployer-controlled create path. Registry collisions and provider-side
   * AlreadyExists conflicts both advance the deterministic collision attempt.
   * A rejected candidate is permanently tombstoned; an existing resource is
   * adopted only after exact target-identity ownership verification.
   */
  public static async createWithCollisionRecovery(
    input: ResourceNamingRequest,
    registry: ResourceNameRegistryPort,
    provider: ResourceNameProviderPort,
    authorization: ResourceNameAuthorizationPort,
    maxCollisionAttempts = 8,
  ): Promise<ResourceNameCreationReceipt> {
    if (!Number.isInteger(maxCollisionAttempts) || maxCollisionAttempts < 1 || maxCollisionAttempts > 32) {
      throw new Error('RESOURCE_NAME_COLLISION_LIMIT_INVALID');
    }
    const abort = async (candidate: ResourceNameCandidate): Promise<void> => {
      if (!registry.abortReservation) throw new Error('RESOURCE_NAME_ABORT_NOT_SUPPORTED');
      const result = await registry.abortReservation(candidate.scopeKey, candidate.candidate, candidate.ownerKey);
      if (!result.released) throw new Error('RESOURCE_NAME_ABORT_FAILED');
    };
    for (let attempt = 0; attempt < maxCollisionAttempts; attempt++) {
      const candidate = this.createCandidate(input, attempt);
      const reservation = await registry.reserveName(candidate);
      if (reservation.status === 'COLLISION') continue;
      if (!reservation.reservationId) throw new Error('RESOURCE_NAME_RESERVATION_ID_MISSING');
      let approval: { authorized: boolean; planDigest: string; authorityReceiptDigest: string };
      try {
        approval = await authorization.authorizeCandidate(candidate);
      } catch (err: unknown) {
        await abort(candidate);
        throw new Error(`RESOURCE_NAME_REAUTHORIZATION_FAILED:${err instanceof Error ? err.message : String(err)}`);
      }
      if (!approval.authorized || !/^[a-f0-9]{64}$/.test(approval.planDigest) ||
          !/^[a-f0-9]{64}$/.test(approval.authorityReceiptDigest)) {
        await abort(candidate);
        throw new Error('RESOURCE_NAME_REAUTHORIZATION_REQUIRED');
      }
      const receiptDigest = hash(JSON.stringify({
        ...candidate, status: reservation.status, reservationId: reservation.reservationId,
      }), 64);
      const receipt: ResourceNameCreationReceipt = {
        ...candidate, status: reservation.status, reservationId: reservation.reservationId, receiptDigest,
        planDigest: approval.planDigest, authorityReceiptDigest: approval.authorityReceiptDigest,
        providerStatus: 'CREATED',
      };
      let created: { status: 'CREATED' | 'ALREADY_EXISTS'; resourceId?: string };
      try {
        created = await provider.create(candidate);
      } catch (err: unknown) {
        let isConflict = false;
        try { isConflict = provider.isNameConflict(err); } catch { isConflict = false; }
        // A timeout can hide a successful provider-side create. Always read back
        // exact ownership before aborting or retrying, not only for AlreadyExists.
        let ownership: { owned: boolean; resourceId?: string; detail?: string };
        try {
          ownership = await provider.verifyOwnership(candidate, candidate.identityDigest);
        } catch (verificationError: unknown) {
          // The create request may have committed even when ownership read-back
          // is unavailable. Keep the reservation assigned to this owner so a
          // retry resumes the same physical name instead of allocating an orphan.
          throw new Error(`RESOURCE_NAME_PROVIDER_OWNERSHIP_UNVERIFIED:${verificationError instanceof Error ? verificationError.message : String(verificationError)}`);
        }
        if (ownership.owned) {
          return { ...receipt, providerStatus: 'ALREADY_EXISTS_SAME_OWNER', resourceId: ownership.resourceId };
        }
        if (isConflict) {
          // Only a confirmed provider-side name conflict with a completed
          // negative ownership read-back is safe to tombstone and retry.
          await abort(candidate);
          continue;
        }
        // A non-conflict provider error can still hide an accepted mutation.
        // Preserve the reservation; the same owner must reconcile this name.
        throw err;
      }
      if (created.status === 'CREATED') {
        // Provider success is not accepted until owner tags/metadata and physical
        // identity are read back from the target account.
        let ownership: { owned: boolean; resourceId?: string; detail?: string };
        try {
          ownership = await provider.verifyOwnership(candidate, candidate.identityDigest);
        } catch (verificationError: unknown) {
          // Provider returned CREATED: never release the name while read-back
          // is unavailable. Keep the reservation for same-owner reconciliation.
          throw new Error(`RESOURCE_NAME_CREATED_OWNERSHIP_UNVERIFIED:${verificationError instanceof Error ? verificationError.message : String(verificationError)}`);
        }
        if (!ownership.owned) {
          // A resource may already exist under this name. Preserve the claim
          // until an operator/provider reconciliation proves it is safe to abort.
          throw new Error(`RESOURCE_NAME_CREATED_OWNERSHIP_MISMATCH:${ownership.detail ?? candidate.candidate}`);
        }
        return { ...receipt, providerStatus: 'CREATED', resourceId: ownership.resourceId ?? created.resourceId };
      }
      let ownership: { owned: boolean; resourceId?: string; detail?: string };
      try {
        ownership = await provider.verifyOwnership(candidate, candidate.identityDigest);
      } catch (verificationError: unknown) {
        // ALREADY_EXISTS proves the name is occupied, but unavailable ownership
        // evidence is not permission to release or reassign the reservation.
        throw new Error(`RESOURCE_NAME_PROVIDER_OWNERSHIP_UNVERIFIED:${verificationError instanceof Error ? verificationError.message : String(verificationError)}`);
      }
      if (ownership.owned) {
        return { ...receipt, providerStatus: 'ALREADY_EXISTS_SAME_OWNER', resourceId: ownership.resourceId ?? created.resourceId };
      }
      await abort(candidate);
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
