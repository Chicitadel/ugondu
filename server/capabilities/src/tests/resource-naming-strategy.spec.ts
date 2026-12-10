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
    expect(first.candidate.endsWith(first.identityDigest.slice(0, 12))).toBe(true);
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
});
