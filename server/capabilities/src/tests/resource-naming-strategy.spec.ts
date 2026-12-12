import * as fs from 'fs';
import * as path from 'path';
import { ResourceNamingStrategy, type ResourceNameProfile, type ResourceNameRegistryPort, type ResourceNamingRequest } from '../continuity/ResourceNamingStrategy';
import { UniversalBootstrapRuntime } from '../continuity/UniversalBootstrapRuntime';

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

  it('validates all 43 multi-provider deployer naming profiles and 39 exemptions (82 matrix entries) across collision retries', () => {
    const repoRoot = UniversalBootstrapRuntime.resolveRepositoryRoot();
    const catalog = JSON.parse(
      fs.readFileSync(path.join(repoRoot, '.governance/platform/bootstrap/resource-naming-profile-catalog.json'), 'utf8'),
    ) as { profiles: Array<ResourceNameProfile & { nameAuthority?: string; immutableAfterCreate?: boolean }>; resourceNameExemptions: Array<{ provider: string; resourceType: string }> };
    const matrix = JSON.parse(
      fs.readFileSync(path.join(repoRoot, '.governance/platform/bootstrap/resource-naming-coverage-matrix.json'), 'utf8'),
    ) as { entries: Array<{ provider: string; resourceType: string; classification: string }> };
    expect(catalog.profiles).toHaveLength(43);
    expect(catalog.resourceNameExemptions).toHaveLength(39);
    expect(matrix.entries).toHaveLength(82);
    expect(new Set(matrix.entries.map((e) => `${e.provider}::${e.resourceType}`)).size).toBe(82);

    for (const prof of catalog.profiles) {
      expect(prof.nameAuthority).toBe('DEPLOYER_ASSIGNED');
      expect(prof.immutableAfterCreate).toBe(true);
      const seenForProfile = new Set<string>();
      for (const attempt of [0, 1, 7]) {
        const cand = ResourceNamingStrategy.createCandidate({
          organizationNamespace: 'airroofers', productSlug: 'ugondu', environment: 'staging',
          provider: prof.provider, accountOrTenantId: '971671216490', partitionOrCloud: prof.provider,
          regionOrLocation: 'eu-west-3', parentScope: 'parent-scope-01', resourceType: prof.resourceType,
          logicalResourceId: 'PrimaryResource01', deploymentKey: 'tx-multiprovider-20261212', profile: prof,
        }, attempt);
        expect(cand.candidate.length).toBeLessThanOrEqual(prof.maxLength);
        expect(new RegExp(prof.allowedPattern).test(cand.candidate)).toBe(true);
        if (prof.normalization === 'LOWER_ALPHANUMERIC') expect(cand.candidate.includes('-')).toBe(false);
        seenForProfile.add(cand.candidate);
      }
      expect(seenForProfile.size).toBe(3);
    }
  });

  it('recompiles planDigest and role-isolated policy packs after global S3 and GCP bucket provider conflicts while failing closed without negative ownership read-back', async () => {
    const slots = new Map<string, { ownerKey: string; aborted: boolean; id: string }>();
    let seq = 1;
    const memoryRegistry: ResourceNameRegistryPort = {
      reserveName: async (cand) => {
        const key = `${cand.scopeKey}::${cand.candidate}`;
        const existing = slots.get(key);
        if (!existing) {
          const id = `res-${seq++}`;
          slots.set(key, { ownerKey: cand.ownerKey, aborted: false, id });
          return { status: 'RESERVED', reservationId: id };
        }
        if (existing.aborted || existing.ownerKey !== cand.ownerKey) {
          return { status: 'COLLISION', existingOwnerKey: existing.ownerKey };
        }
        return { status: 'ALREADY_RESERVED_BY_OWNER', reservationId: existing.id };
      },
      abortReservation: async (scopeKey, candidate, ownerKey) => {
        const key = `${scopeKey}::${candidate}`;
        const existing = slots.get(key);
        if (!existing || existing.ownerKey !== ownerKey) return { released: false };
        existing.aborted = true;
        return { released: true };
      },
    };

    // 1. AWS S3 global bucket conflict -> tombstones attempt 0, reserves attempt 1, recompiles planDigest + policy packs
    const awsGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      provider: 'aws',
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-s3-conflict-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
      iacServiceRoleArn: 'arn:aws:iam::971671216490:role/UgonduIacRole',
      cloudFormationStackName: 'akpati-staging-media',
      cloudFormationTemplateContent: JSON.stringify({
        Resources: {
          EvidenceBucket: { Type: 'AWS::S3::Bucket', Properties: {} },
        },
      }),
    });
    expect(awsGraph.status).toBe('READY');
    const initialAwsReceipts = [];
    for (const intent of awsGraph.resourceNameIntents ?? []) {
      initialAwsReceipts.push(await ResourceNamingStrategy.reserve(intent.request, memoryRegistry));
    }
    const boundAwsGraph = UniversalBootstrapRuntime.applyNameReservationsToPlan(awsGraph, initialAwsReceipts);

    await expect(
      UniversalBootstrapRuntime.recompilePlanAfterProviderNameConflict({
        graph: boundAwsGraph,
        conflictedResourceType: 'AWS::S3::Bucket',
        conflictedLogicalResourceId: 'EvidenceBucket',
        ownershipVerifiedNegative: false,
        registry: memoryRegistry,
      }),
    ).rejects.toThrow('PROVIDER_CONFLICT_OWNERSHIP_READBACK_REQUIRED');

    const recompiledAws = await UniversalBootstrapRuntime.recompilePlanAfterProviderNameConflict({
      graph: boundAwsGraph,
      conflictedResourceType: 'AWS::S3::Bucket',
      conflictedLogicalResourceId: 'EvidenceBucket',
      ownershipVerifiedNegative: true,
      registry: memoryRegistry,
      roleArns: {
        execution_role: 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
        iac_service_role: 'arn:aws:iam::971671216490:role/UgonduIacRole',
      },
    });
    expect(recompiledAws.tombstoned).toBe(true);
    expect(recompiledAws.nextReceipt.collisionAttempt).toBe(1);
    expect(recompiledAws.nextReceipt.candidate).not.toBe(recompiledAws.previousCandidate);
    expect(recompiledAws.recompiledGraph.planDigest).not.toBe(boundAwsGraph.planDigest);
    expect(recompiledAws.rolePolicyPacks).toHaveLength(2);
    expect(recompiledAws.rolePolicyPacks.every((p) => p.plan_digest === recompiledAws.recompiledGraph.planDigest)).toBe(true);

    // 2. GCP global Cloud Storage bucket conflict -> tombstones attempt 0, reserves attempt 1, recompiles planDigest
    const gcpGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      provider: 'gcp',
      partition: 'gcp',
      accountId: 'airroofers-staging-proj',
      region: 'europe-west9',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-gcs-conflict-001',
      callerPrincipalArn: 'serviceAccount:ugondu@airroofers-staging-proj.iam.gserviceaccount.com',
      executionRoleArn: 'serviceAccount:ugondu-exec@airroofers-staging-proj.iam.gserviceaccount.com',
      providerOperations: [
        {
          operationId: 'op-gcs-bucket-evidence',
          capabilityId: 'cap.workload.runtime_compute_data',
          resourceFamily: 'storage.gcs_bucket',
          logicalResourceId: 'AkpatiEvidenceBucket',
          resourceType: 'google.storage.bucket',
          targetRoleId: 'execution_role',
          providerActions: ['storage.buckets.create'],
          verificationActions: ['storage.buckets.get'],
          rollbackActions: ['storage.buckets.delete'],
          resourceArns: ['projects/_/buckets/ar-airroofers-akpati-staging-*'],
        },
      ],
    });
    expect(gcpGraph.status).toBe('READY');
    const initialGcpReceipts = [];
    for (const intent of gcpGraph.resourceNameIntents ?? []) {
      initialGcpReceipts.push(await ResourceNamingStrategy.reserve(intent.request, memoryRegistry));
    }
    const boundGcpGraph = UniversalBootstrapRuntime.applyNameReservationsToPlan(gcpGraph, initialGcpReceipts);
    const recompiledGcp = await UniversalBootstrapRuntime.recompilePlanAfterProviderNameConflict({
      graph: boundGcpGraph,
      conflictedResourceType: 'google.storage.bucket',
      conflictedLogicalResourceId: 'AkpatiEvidenceBucket',
      ownershipVerifiedNegative: true,
      registry: memoryRegistry,
    });
    expect(recompiledGcp.nextReceipt.collisionAttempt).toBe(1);
    expect(recompiledGcp.recompiledGraph.planDigest).not.toBe(boundGcpGraph.planDigest);
    expect(
      recompiledGcp.recompiledGraph.operations.find((o) => o.logicalResourceId === 'AkpatiEvidenceBucket')?.deployerPhysicalName,
    ).toBe(recompiledGcp.nextReceipt.candidate);
  });

});
