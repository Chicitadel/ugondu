import { ResourceNamingAuthority, type ResourceNameReservationStore, type NameReservationRequest, type NameReservationResult } from '../continuity/ResourceNamingAuthority';

class InMemoryNamingRegistry implements ResourceNameReservationStore {
  private readonly names = new Map<string, { canonicalKey: string; name: string }>();
  private readonly keys = new Map<string, string>();
  public async reserveAtomically(request: NameReservationRequest): Promise<NameReservationResult> {
    const scope = `${request.provider}|${request.providerScope}|${request.candidateName}`;
    const existingKey = this.keys.get(request.canonicalKey);
    if (existingKey) {
      const current = this.names.get(existingKey)!;
      return { status: 'EXISTING', reservationId: `res-${request.canonicalKey.slice(0, 12)}`, canonicalKey: request.canonicalKey, name: current.name, registryVersion: 'test-v1' };
    }
    const owner = this.names.get(scope);
    if (owner && owner.canonicalKey !== request.canonicalKey) return { status: 'COLLISION', ownerCanonicalKey: owner.canonicalKey };
    this.names.set(scope, { canonicalKey: request.canonicalKey, name: request.candidateName });
    this.keys.set(request.canonicalKey, scope);
    return { status: 'RESERVED', reservationId: `res-${request.canonicalKey.slice(0, 12)}`, canonicalKey: request.canonicalKey, name: request.candidateName, registryVersion: 'test-v1' };
  }
}

describe('ResourceNamingAuthority', () => {
  const identity = {
    organizationId: 'Air Roofers', tenantId: 'tenant-42', productId: 'Ugondu',
    applicationId: 'Akpati Gateway', environment: 'staging', componentId: 'api',
    resourceType: 'AWS::ECS::Service', provider: 'aws' as const, providerScope: '971671216490/eu-west-3',
  };

  it('creates deterministic provider-safe names and reuses an existing reservation idempotently', async () => {
    const store = new InMemoryNamingRegistry();
    const first = await ResourceNamingAuthority.reservePlanNames({ planDigest: 'a'.repeat(64), identities: [identity], store });
    const second = await ResourceNamingAuthority.reservePlanNames({ planDigest: 'b'.repeat(64), identities: [identity], store });
    expect(first.allocations[0].name).toMatch(/^[a-z0-9][a-z0-9-]{0,62}$/);
    expect(first.allocations[0].name).toBe(second.allocations[0].name);
    expect(second.allocations[0].status).toBe('EXISTING');
    expect(first.proof.namingAuthority).toBe('UGONDU');
  });

  it('resolves a provider-scope collision with a deterministic alternate name', async () => {
    const store = new InMemoryNamingRegistry();
    const first = await ResourceNamingAuthority.reservePlanNames({ planDigest: 'c'.repeat(64), identities: [identity], store });
    let forceCollision = true;
    const collidingStore: ResourceNameReservationStore = {
      reserveAtomically: async (request) => {
        if (forceCollision) {
          forceCollision = false;
          return { status: 'COLLISION', ownerCanonicalKey: 'foreign-owner' };
        }
        return store.reserveAtomically(request);
      },
    };
    const second = await ResourceNamingAuthority.reservePlanNames({ planDigest: 'd'.repeat(64), identities: [{ ...identity, tenantId: 'tenant-other' }], store: collidingStore });
    expect(second.allocations[0].name).not.toBe(first.allocations[0].name);
    expect(second.allocations[0].attempt).toBe(1);
    const replay = await ResourceNamingAuthority.reservePlanNames({
      planDigest: '4'.repeat(64), identities: [{ ...identity, tenantId: 'tenant-other' }], store,
    });
    expect(replay.allocations[0].name).toBe(second.allocations[0].name);
    expect(replay.allocations[0].status).toBe('EXISTING');
  });

  it('applies Azure storage-account and cPanel username-specific naming rules', async () => {
    const store = new InMemoryNamingRegistry();
    const azure = await ResourceNamingAuthority.reservePlanNames({
      planDigest: '1'.repeat(64),
      identities: [{ ...identity, provider: 'azure', providerScope: 'azure-global', resourceType: 'Microsoft.Storage/storageAccounts' }],
      store,
    });
    expect(azure.allocations[0].name).toMatch(/^[a-z0-9]{3,24}$/);
    const cpanel = await ResourceNamingAuthority.reservePlanNames({
      planDigest: '2'.repeat(64),
      identities: [{ ...identity, provider: 'cpanel_directadmin_shared_hosting', providerScope: 'host-01', resourceType: 'account-username' }],
      store,
    });
    expect(cpanel.allocations[0].name).toMatch(/^[a-z][a-z0-9]{0,15}$/);
  });

  it('rejects resource types without an explicit provider naming rule', async () => {
    const store = new InMemoryNamingRegistry();
    await expect(ResourceNamingAuthority.reservePlanNames({
      planDigest: '5'.repeat(64),
      identities: [{ ...identity, resourceType: 'AWS::Unknown::Resource' }],
      store,
    })).rejects.toThrow('RESOURCE_NAME_RULE_UNSUPPORTED:aws:AWS::Unknown::Resource');
  });

  it('uses the Azure Container Registry alphanumeric-only 50-character rule', async () => {
    const store = new InMemoryNamingRegistry();
    const registry = await ResourceNamingAuthority.reservePlanNames({
      planDigest: '6'.repeat(64),
      identities: [{ ...identity, provider: 'azure', providerScope: 'sub-123/westeurope', resourceType: 'Microsoft.ContainerRegistry/registries' }],
      store,
    });
    expect(registry.allocations[0].name).toMatch(/^[a-z0-9]{3,50}$/);
  });

  it('requires global reservation scope for globally unique resource names', async () => {
    const store = new InMemoryNamingRegistry();
    await expect(ResourceNamingAuthority.reservePlanNames({
      planDigest: '3'.repeat(64),
      identities: [{ ...identity, resourceType: 'AWS::S3::Bucket' }],
      store,
    })).rejects.toThrow('RESOURCE_NAME_GLOBAL_SCOPE_REQUIRED:aws-s3-bucket');
  });

  it('fails closed when the central naming registry is unavailable', async () => {
    const unavailable: ResourceNameReservationStore = {
      reserveAtomically: async () => ({ status: 'UNAVAILABLE', reason: 'registry offline' }),
    };
    await expect(ResourceNamingAuthority.reservePlanNames({ planDigest: 'e'.repeat(64), identities: [identity], store: unavailable }))
      .rejects.toThrow('NAMING_REGISTRY_UNAVAILABLE');
  });

  it('rejects invalid plan digests and empty identity sets', async () => {
    const store = new InMemoryNamingRegistry();
    await expect(ResourceNamingAuthority.reservePlanNames({ planDigest: 'bad', identities: [identity], store })).rejects.toThrow('RESOURCE_NAMING_PLAN_DIGEST_INVALID');
    await expect(ResourceNamingAuthority.reservePlanNames({ planDigest: 'f'.repeat(64), identities: [], store })).rejects.toThrow('RESOURCE_NAMING_IDENTITIES_EMPTY');
  });
});
