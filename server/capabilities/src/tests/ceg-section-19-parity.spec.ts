import {
  AUTONOMOUS_OPERATIONS_LEVEL,
  CEG_CAPABILITY_MATRIX,
  CEG_CAPABILITY_EXTENSION_MATRIX,
  CEG_ALL_CAPABILITY_MATRIX,
  EDITION_LIMITS,
  isCegCapabilityEntitled,
  CapabilityManifestSchema,
  isEntitled,
  CORE_CAPABILITY_IDS,
} from '../index';
import { CEG_EDITION_LIMITS } from '@ugondu/shared';

describe('CEG Section 19 and Section 20 parity', () => {
  it('preserves the normative 57-capability Section 19 matrix and keeps extension capabilities separately governed', () => {
    expect(CEG_CAPABILITY_MATRIX).toHaveLength(57);
    expect(new Set(CEG_CAPABILITY_MATRIX.map((item) => item.capabilityId)).size).toBe(57);
    expect(CEG_CAPABILITY_EXTENSION_MATRIX.length).toBeGreaterThanOrEqual(75);
    expect(new Set(CEG_CAPABILITY_EXTENSION_MATRIX.map((item) => item.capabilityId)).size).toBe(CEG_CAPABILITY_EXTENSION_MATRIX.length);
    expect(CEG_ALL_CAPABILITY_MATRIX).toHaveLength(CEG_CAPABILITY_MATRIX.length + CEG_CAPABILITY_EXTENSION_MATRIX.length);
    expect(new Set(CEG_ALL_CAPABILITY_MATRIX.map((item) => item.capabilityId)).size).toBe(CEG_ALL_CAPABILITY_MATRIX.length);
  });

  it('keeps extended CORE capabilities outside edition paywalls', () => {
    const extendedCoreEntries = CEG_CAPABILITY_EXTENSION_MATRIX.filter((entry) => entry.capabilityClass === 'CORE');
    for (const entry of extendedCoreEntries) {
      expect(CORE_CAPABILITY_IDS.has(entry.capabilityId)).toBe(true);
      expect(isCegCapabilityEntitled('COMMUNITY', entry.capabilityId)).toBe(true);
    }
  });

  it('enforces edition gates for Akpati extension and Media Manager integration capabilities', () => {
    expect(isCegCapabilityEntitled('COMMUNITY', 'MEDIA_BINARY_ASSET_INGESTION')).toBe(true);
    expect(isCegCapabilityEntitled('COMMUNITY', 'MEDIA_AI_CAPTIONING_TAGGING')).toBe(false);
    expect(isCegCapabilityEntitled('PROFESSIONAL', 'MEDIA_AI_CAPTIONING_TAGGING')).toBe(true);
    expect(isCegCapabilityEntitled('PROFESSIONAL', 'MEDIA_ASSET_KNOWLEDGE_GRAPH')).toBe(false);
    expect(isCegCapabilityEntitled('BUSINESS', 'MEDIA_ASSET_KNOWLEDGE_GRAPH')).toBe(true);
    expect(isCegCapabilityEntitled('BUSINESS', 'MEDIA_VISUAL_MEMORY_GRAPH')).toBe(false);
    expect(isCegCapabilityEntitled('ENTERPRISE', 'MEDIA_VISUAL_MEMORY_GRAPH')).toBe(true);
    expect(isCegCapabilityEntitled('ENTERPRISE', 'MEDIA_SOVEREIGN_AIR_GAPPED_OPERATION')).toBe(false);
    expect(isCegCapabilityEntitled('SOVEREIGN', 'MEDIA_SOVEREIGN_AIR_GAPPED_OPERATION')).toBe(true);
    expect(isCegCapabilityEntitled('PROFESSIONAL', 'AKPATI_WORDPRESS_PLUGIN_BOOTSTRAP')).toBe(false);
  });

  it('keeps every Foundation CORE capability outside edition paywalls', () => {
    const coreEntries = CEG_CAPABILITY_MATRIX.filter((entry) => entry.capabilityClass === 'CORE');
    expect(coreEntries).toHaveLength(13);
    for (const entry of coreEntries) {
      expect(CORE_CAPABILITY_IDS.has(entry.capabilityId)).toBe(true);
      expect(isCegCapabilityEntitled('COMMUNITY', entry.capabilityId)).toBe(true);
    }
  });

  it('enforces the edition boundaries in Delivery, UPPIE and Sovereign capabilities', () => {
    expect(isCegCapabilityEntitled('COMMUNITY', 'ATOMIC_DEPLOYMENT')).toBe(false);
    expect(isCegCapabilityEntitled('PROFESSIONAL', 'ATOMIC_DEPLOYMENT')).toBe(true);
    expect(isCegCapabilityEntitled('PROFESSIONAL', 'MIGRATION_PLANNING')).toBe(false);
    expect(isCegCapabilityEntitled('BUSINESS', 'MIGRATION_PLANNING')).toBe(true);
    expect(isCegCapabilityEntitled('BUSINESS', 'PRIVATE_CLOUD_DEPLOYMENT')).toBe(false);
    expect(isCegCapabilityEntitled('ENTERPRISE', 'PRIVATE_CLOUD_DEPLOYMENT')).toBe(true);
    expect(isCegCapabilityEntitled('ENTERPRISE', 'AIR_GAPPED_OPERATION')).toBe(false);
    expect(isCegCapabilityEntitled('SOVEREIGN', 'AIR_GAPPED_OPERATION')).toBe(true);
    expect(isCegCapabilityEntitled('SOVEREIGN', 'UNKNOWN_CAPABILITY')).toBe(false);
  });

  it('prevents a signed manifest from overgranting a known CEG capability', () => {
    const manifest: any = {
      edition: 'COMMUNITY',
      capabilities: ['ATOMIC_DEPLOYMENT', 'CUSTOM_EXTENSION'],
    };
    expect(isEntitled(manifest, 'ATOMIC_DEPLOYMENT')).toBe(false);
    expect(isEntitled(manifest, 'CUSTOM_EXTENSION')).toBe(true);
    manifest.edition = 'PROFESSIONAL';
    expect(isEntitled(manifest, 'ATOMIC_DEPLOYMENT')).toBe(true);
  });

  it('preserves the five graduated Autonomous Operations levels', () => {
    expect(AUTONOMOUS_OPERATIONS_LEVEL).toEqual({
      COMMUNITY: 'LIMITED',
      PROFESSIONAL: 'ASSISTED',
      BUSINESS: 'ADVANCED',
      ENTERPRISE: 'GOVERNED',
      SOVEREIGN: 'SOVEREIGN',
    });
  });

  it('uses the single shared quota authority for every canonical edition', () => {
    for (const edition of ['COMMUNITY', 'PROFESSIONAL', 'BUSINESS', 'ENTERPRISE', 'SOVEREIGN'] as const) {
      expect(EDITION_LIMITS[edition]).toEqual(CEG_EDITION_LIMITS[edition]);
    }
  });

  it('matches Section 20 quota semantics without ambiguous nulls', () => {
    expect(EDITION_LIMITS.PROFESSIONAL.maxPluginSlots).toEqual({ kind: 'LIMITED', value: 10 });
    expect(EDITION_LIMITS.BUSINESS.maxPluginSlots).toEqual({ kind: 'LIMITED', value: 50 });
    expect(EDITION_LIMITS.ENTERPRISE.maxPluginSlots).toEqual({ kind: 'UNLIMITED' });
    expect(EDITION_LIMITS.ENTERPRISE.maxWorkspaces).toEqual({ kind: 'NEGOTIATED' });
    expect(EDITION_LIMITS.SOVEREIGN.maxPluginSlots).toEqual({ kind: 'POLICY_DEFINED' });
    expect(EDITION_LIMITS.SOVEREIGN.auditLogRetention).toEqual({ kind: 'POLICY_DEFINED' });
    expect(EDITION_LIMITS.COMMUNITY.maxFleetNodes).toEqual({ kind: 'NOT_INCLUDED' });
  });

  it('normalizes numeric legacy manifest quotas but rejects ambiguous null values', () => {
    const base = {
      tenantId: 'tenant-test',
      subjectId: 'subject-test',
      edition: 'ENTERPRISE',
      entitlementVersion: 1,
      capabilities: [],
      featureStates: {},
      issuedAt: '2026-12-16T00:00:00.000Z',
      expiresAt: '2027-12-16T00:00:00.000Z',
      policyDigest: 'a'.repeat(64),
      manifestDigest: 'b'.repeat(64),
      signature: 'signature',
      signingKeyId: 'key-1',
    };
    const accepted = CapabilityManifestSchema.safeParse({
      ...base,
      limits: {
        maxPlugins: { kind: 'UNLIMITED' },
        maxTargets: 25,
      },
    });
    expect(accepted.success).toBe(true);
    if (accepted.success) {
      expect(accepted.data.limits.maxTargets).toEqual({ kind: 'LIMITED', value: 25 });
    }
    expect(CapabilityManifestSchema.safeParse({
      ...base,
      limits: { maxPlugins: null },
    }).success).toBe(false);
  });
});
