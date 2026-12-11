import { ResourceNamingStrategy, type ResourceNameRegistryPort, type ResourceNamingRequest } from '../continuity/ResourceNamingStrategy';

const profile = {
  profileId: 'aws-s3-global',
  provider: 'aws',
  resourceType: 'AWS::S3::Bucket',
  uniquenessScope: 'GLOBAL' as const,
  maxLength: 63,
  allowedPattern: '^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$',
  normalization: 'LOWER_DNS_LABEL' as const,
  prefix: 'ar',
};
const approvedNamingAuthorization = {
  authorizeCandidate: async (candidate: { collisionAttempt: number }) => ({
    authorized: true,
    planDigest: candidate.collisionAttempt === 0 ? 'a'.repeat(64) : 'b'.repeat(64),
    authorityReceiptDigest: 'c'.repeat(64),
  }),
};

const request: ResourceNamingRequest = {
  organizationNamespace: 'airroofers',
  productSlug: 'ugondu',
  environment: 'staging',
  provider: 'aws',
  accountOrTenantId: '971671216490',
  partitionOrCloud: 'aws',
  regionOrLocation: 'eu-west-3',
  parentScope: 'global',
  resourceType: 'AWS::S3::Bucket',
  logicalResourceId: 'ArtifactBucket',
  deploymentKey: 'ugondu-staging-bootstrap-v1',
  profile,
};

describe('ResourceNamingStrategy', () => {
  it('generates a deterministic, deployer-controlled name within provider limits', () => {
    const first = ResourceNamingStrategy.createCandidate(request);
    const second = ResourceNamingStrategy.createCandidate(request);
    expect(first).toEqual(second);
    expect(first.candidate).toMatch(new RegExp(profile.allowedPattern));
    expect(first.candidate.length).toBeLessThanOrEqual(profile.maxLength);
    expect(first.scopeKey).toBe('3:aws|15:aws::s3::bucket|3:aws');
    expect(first.candidate.endsWith(first.identityDigest.slice(0, 16))).toBe(true);
  });

  it('changes the deterministic candidate when a namespace collision is reported', async () => {
    const seen: string[] = [];
    const registry: ResourceNameRegistryPort = {
      reserveName: async (candidate) => {
        seen.push(candidate.candidate);
        return seen.length === 1
          ? { status: 'COLLISION', existingOwnerKey: 'another-owner' }
          : { status: 'RESERVED', reservationId: 'reservation-0002' };
      },
    };
    const receipt = await ResourceNamingStrategy.reserve(request, registry);
    expect(seen).toHaveLength(2);
    expect(seen[0]).not.toBe(seen[1]);
    expect(receipt.status).toBe('RESERVED');
    expect(receipt.collisionAttempt).toBe(1);
    expect(receipt.receiptDigest).toMatch(/^[a-f0-9]{64}$/);
    expect(() => ResourceNamingStrategy.assertReservationMatches(receipt, request)).not.toThrow();
  });

  it('reuses an existing reservation owned by the same deployment', async () => {
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'ALREADY_RESERVED_BY_OWNER', reservationId: 'stable-id' }),
    };
    const receipt = await ResourceNamingStrategy.reserve(request, registry);
    expect(receipt.status).toBe('ALREADY_RESERVED_BY_OWNER');
    expect(receipt.reservationId).toBe('stable-id');
  });

  it('rejects a tampered reservation receipt digest', async () => {
    const registry: ResourceNameRegistryPort = { reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-0003' }) };
    const receipt = await ResourceNamingStrategy.reserve(request, registry);
    expect(() => ResourceNamingStrategy.assertReservationMatches({ ...receipt, receiptDigest: '0'.repeat(64) }, request)).toThrow('RESOURCE_NAME_RESERVATION_MISMATCH');
  });

  it('fails closed when the registry cannot allocate a collision-free name', async () => {
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'COLLISION', existingOwnerKey: 'foreign-owner' }),
    };
    await expect(ResourceNamingStrategy.reserve(request, registry, 2))
      .rejects.toThrow('RESOURCE_NAME_COLLISION_BUDGET_EXHAUSTED');
  });
  it('retries a provider-side AlreadyExists conflict after permanently aborting the first reservation', async () => {
    const seen: string[] = [];
    const aborted: string[] = [];
    const registry: ResourceNameRegistryPort = {
      reserveName: async (candidate) => {
        seen.push(candidate.candidate);
        return { status: 'RESERVED', reservationId: `reservation-${seen.length}` };
      },
      abortReservation: async (_scopeKey, candidate) => {
        aborted.push(candidate);
        return { released: true };
      },
    };
    const provider = {
      create: async (candidate: { candidate: string }) => {
        if (seen.length === 1) throw new Error('AlreadyExistsException');
        return { status: 'CREATED' as const, resourceId: 'provider-resource-2' };
      },
      verifyOwnership: async () => ({ owned: seen.length > 1, resourceId: 'provider-resource-2' }),
      isNameConflict: (err: unknown) => err instanceof Error && err.message.includes('AlreadyExistsException'),
    };
    const authorizedAttempts: number[] = [];
    const authorization = {
      authorizeCandidate: async (candidate: { collisionAttempt: number }) => {
        authorizedAttempts.push(candidate.collisionAttempt);
        return {
          authorized: true,
          planDigest: candidate.collisionAttempt === 0 ? 'a'.repeat(64) : 'b'.repeat(64),
          authorityReceiptDigest: 'c'.repeat(64),
        };
      },
    };
    const receipt = await ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, authorization, 3);
    expect(authorizedAttempts).toEqual([0, 1]);
    expect(receipt.planDigest).toBe('b'.repeat(64));
    expect(receipt.authorityReceiptDigest).toBe('c'.repeat(64));
    expect(seen).toHaveLength(2);
    expect(seen[0]).not.toBe(seen[1]);
    expect(aborted).toEqual([seen[0]]);
    expect(receipt.collisionAttempt).toBe(1);
    expect(receipt.providerStatus).toBe('CREATED');
  });

  it('adopts an existing provider resource only after exact owner verification', async () => {
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-owned' }),
      abortReservation: async () => ({ released: true }),
    };
    const provider = {
      create: async () => { throw new Error('AlreadyExistsException'); },
      verifyOwnership: async (_candidate: unknown, digest: string) => ({ owned: digest === ResourceNamingStrategy.createCandidate(request).identityDigest, resourceId: 'same-owner-resource' }),
      isNameConflict: (err: unknown) => err instanceof Error && err.message.includes('AlreadyExistsException'),
    };
    const receipt = await ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization);
    expect(receipt.providerStatus).toBe('ALREADY_EXISTS_SAME_OWNER');
    expect(receipt.resourceId).toBe('same-owner-resource');
  });

  it('aborts and retries when the provider name exists but ownership is foreign or unknown', async () => {
    const seen: string[] = [];
    const aborted: string[] = [];
    const registry: ResourceNameRegistryPort = {
      reserveName: async (candidate) => {
        seen.push(candidate.candidate);
        return { status: 'RESERVED', reservationId: `reservation-${seen.length}` };
      },
      abortReservation: async (_scopeKey, candidate) => {
        aborted.push(candidate);
        return { released: true };
      },
    };
    const provider = {
      create: async (candidate: { candidate: string }) => seen.length === 1
        ? { status: 'ALREADY_EXISTS' as const }
        : { status: 'CREATED' as const, resourceId: 'new-resource' },
      verifyOwnership: async () => ({ owned: seen.length > 1, resourceId: 'new-resource' }),
      isNameConflict: () => false,
    };
    const receipt = await ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization, 3);
    expect(seen).toHaveLength(2);
    expect(aborted).toEqual([seen[0]]);
    expect(receipt.collisionAttempt).toBe(1);
  });

  it('preserves the reservation when a non-conflict provider failure may have committed', async () => {
    let aborted = false;
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-error' }),
      abortReservation: async () => { aborted = true; return { released: true }; },
    };
    const provider = {
      create: async () => { throw new Error('AccessDeniedException'); },
      verifyOwnership: async () => ({ owned: false }),
      isNameConflict: () => false,
    };
    await expect(ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization))
      .rejects.toThrow('AccessDeniedException');
    expect(aborted).toBe(false);
  });

  it('fails closed if a provider collision cannot be tombstoned', async () => {
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-abort-fail' }),
      abortReservation: async () => ({ released: false }),
    };
    const provider = {
      create: async () => { throw new Error('AlreadyExistsException'); },
      verifyOwnership: async () => ({ owned: false }),
      isNameConflict: (err: unknown) => err instanceof Error && err.message.includes('AlreadyExistsException'),
    };
    await expect(ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization))
      .rejects.toThrow('RESOURCE_NAME_ABORT_FAILED');
  });

  it('fails closed when the registry cannot tombstone provider-conflicted reservations', async () => {
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-no-abort' }),
    };
    const provider = {
      create: async () => { throw new Error('AlreadyExistsException'); },
      verifyOwnership: async () => ({ owned: false }),
      isNameConflict: (err: unknown) => err instanceof Error && err.message.includes('AlreadyExistsException'),
    };
    await expect(ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization))
      .rejects.toThrow('RESOURCE_NAME_ABORT_NOT_SUPPORTED');
  });

  it('adopts an exact-owner resource when create timed out after the provider committed it', async () => {
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-timeout' }),
      abortReservation: async () => ({ released: true }),
    };
    const provider = {
      create: async () => { throw new Error('RequestTimeout: response lost after create'); },
      verifyOwnership: async (_candidate: unknown, digest: string) => ({
        owned: digest === ResourceNamingStrategy.createCandidate(request).identityDigest,
        resourceId: 'committed-before-timeout',
      }),
      isNameConflict: () => false,
    };
    const receipt = await ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization);
    expect(receipt.providerStatus).toBe('ALREADY_EXISTS_SAME_OWNER');
    expect(receipt.resourceId).toBe('committed-before-timeout');
  });

  it('preserves the reservation when provider create succeeds without ownership readback', async () => {
    let aborted = false;
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-unverified-create' }),
      abortReservation: async () => { aborted = true; return { released: true }; },
    };
    const provider = {
      create: async () => ({ status: 'CREATED' as const, resourceId: 'unverified-resource' }),
      verifyOwnership: async () => ({ owned: false, detail: 'target tags not visible' }),
      isNameConflict: () => false,
    };
    await expect(ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization))
      .rejects.toThrow('RESOURCE_NAME_CREATED_OWNERSHIP_MISMATCH');
    expect(aborted).toBe(false);
  });

  it('preserves the reservation when a create timeout has an unavailable ownership read-back', async () => {
    let reserveCalls = 0;
    let aborted = false;
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => { reserveCalls++; return { status: 'RESERVED', reservationId: 'reservation-ambiguous' }; },
      abortReservation: async () => { aborted = true; return { released: true }; },
    };
    const provider = {
      create: async () => { throw new Error('RequestTimeout: response may have been committed'); },
      verifyOwnership: async () => { throw new Error('Describe unavailable'); },
      isNameConflict: () => false,
    };
    await expect(ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization))
      .rejects.toThrow('RESOURCE_NAME_PROVIDER_OWNERSHIP_UNVERIFIED');
    expect(reserveCalls).toBe(1);
    expect(aborted).toBe(false);
  });

  it('preserves the reservation when a successful create cannot be reconciled by ownership read-back', async () => {
    let aborted = false;
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-created-unknown' }),
      abortReservation: async () => { aborted = true; return { released: true }; },
    };
    const provider = {
      create: async () => ({ status: 'CREATED' as const, resourceId: 'created-resource' }),
      verifyOwnership: async () => { throw new Error('Eventually consistent read unavailable'); },
      isNameConflict: () => false,
    };
    await expect(ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, approvedNamingAuthorization))
      .rejects.toThrow('RESOURCE_NAME_CREATED_OWNERSHIP_UNVERIFIED');
    expect(aborted).toBe(false);
  });

  it('refuses to create or retry without fresh plan-bound authority approval', async () => {
    let providerCreateCalls = 0;
    let aborted = false;
    const registry: ResourceNameRegistryPort = {
      reserveName: async () => ({ status: 'RESERVED', reservationId: 'reservation-unauthorized' }),
      abortReservation: async () => { aborted = true; return { released: true }; },
    };
    const provider = {
      create: async () => { providerCreateCalls++; return { status: 'CREATED' as const }; },
      verifyOwnership: async () => ({ owned: true }),
      isNameConflict: () => false,
    };
    const authorization = {
      authorizeCandidate: async () => ({
        authorized: false, planDigest: 'a'.repeat(64), authorityReceiptDigest: 'b'.repeat(64),
      }),
    };
    await expect(ResourceNamingStrategy.createWithCollisionRecovery(request, registry, provider, authorization))
      .rejects.toThrow('RESOURCE_NAME_REAUTHORIZATION_REQUIRED');
    expect(providerCreateCalls).toBe(0);
    expect(aborted).toBe(true);
  });

  it('UG-NAME-003: strips combining diacritics without stripping ASCII letters u/f, digits 0-9, or uppercase letters A-Z', () => {
    const dnsCandidate = ResourceNamingStrategy.createCandidate(request);
    expect(dnsCandidate.candidate).toMatch(
      /^ar-airroofers-ugondu-staging-aws-eu-west-3-aws-[a-f0-9]{16}$/,
    );
    expect(dnsCandidate.candidate).toContain('airroofers-ugondu-staging-aws-eu-west-3');

    const preserveCaseCandidate = ResourceNamingStrategy.createCandidate({
      ...request,
      organizationNamespace: 'AirRoofersCafé3',
      resourceType: 'AWS::DynamoDB::Table',
      logicalResourceId: 'RootNameRegistry',
      profile: {
        ...profile,
        profileId: 'aws-dynamodb-preserve-test',
        resourceType: 'AWS::DynamoDB::Table',
        maxLength: 128,
        allowedPattern: '^[A-Za-z0-9-]{3,128}$',
        normalization: 'PRESERVE_CASE',
        prefix: 'ugondu',
      },
    });
    expect(preserveCaseCandidate.candidate).toContain('ugondu-AirRoofersCafe3-ugondu-staging-aws-eu-west-3-AWS-DynamoDB-Table-RootNameRegistry-');
  });

});
