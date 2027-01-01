import { meetsEditionRequirement, type UgonduEdition } from './EditionDefinition';

export type CegCapabilityGroup =
  | 'FOUNDATION'
  | 'DELIVERY'
  | 'INTELLIGENCE'
  | 'COLLABORATION'
  | 'GOVERNANCE'
  | 'UPPIE'
  | 'SOVEREIGN'
  | 'EXTENSIONS'
  | 'MEDIA'
  | 'STORAGE'
  | 'TRUST'
  | 'INTEGRATION'
  | 'AUTOMATION';

export interface CegCapabilityDefinition {
  readonly capabilityId: string;
  readonly group: CegCapabilityGroup;
  readonly minimumEdition: UgonduEdition;
  readonly capabilityClass: 'CORE' | 'EDITION';
  readonly meteredEditions?: readonly UgonduEdition[];
}

/**
 * Section 19 entitlement eligibility matrix.
 * This is an entitlement declaration, not proof that an implementation has passed
 * product qualification. Runtime implementation state remains a separate release gate.
 */
export const CEG_CAPABILITY_MATRIX: readonly CegCapabilityDefinition[] = [
  ...[
    'AUTHENTICATION_IDENTITY_VERIFICATION',
    'BASIC_TARGET_DISCOVERY',
    'BASIC_DEPLOYMENT_EXECUTION',
    'BASIC_SIMULATION',
    'BASIC_VERIFICATION',
    'SECURITY_KERNEL',
    'CORE_RECOVERY_SAFETY',
    'EMERGENCY_ROLLBACK_EXISTING_DEPLOYMENTS',
    'COR_EXECUTION_INTEGRITY',
    'BASIC_POLICY_INSPECTION',
    'SAFETY_KERNEL',
    'BASIC_AUDIT_TRAIL',
    'CPANEL_TARGET_SUPPORT',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'FOUNDATION' as const,
    minimumEdition: 'COMMUNITY' as const,
    capabilityClass: 'CORE' as const,
  })),
  ...[
    'ADVANCED_PREVIEW',
    'EDITION_ROLLBACK',
    'DEPLOYMENT_HISTORY',
    'EXPANDED_TARGET_TYPES',
    'ATOMIC_DEPLOYMENT',
    'ADVANCED_RECOVERY_ORCHESTRATION',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'DELIVERY' as const,
    minimumEdition: 'PROFESSIONAL' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MIGRATION_PLANNING',
    'FLEET_DEPLOYMENT',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'DELIVERY' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  {
    capabilityId: 'PRIVATE_CLOUD_DEPLOYMENT',
    group: 'DELIVERY',
    minimumEdition: 'ENTERPRISE',
    capabilityClass: 'EDITION',
  },
  {
    capabilityId: 'AIR_GAPPED_DEPLOYMENT',
    group: 'DELIVERY',
    minimumEdition: 'SOVEREIGN',
    capabilityClass: 'EDITION',
  },
  ...[
    'AI_EXPLAIN',
    'AI_RECOMMENDATIONS',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'INTELLIGENCE' as const,
    minimumEdition: 'PROFESSIONAL' as const,
    capabilityClass: 'EDITION' as const,
    meteredEditions: ['PROFESSIONAL', 'BUSINESS'] as const,
  })),
  ...[
    'AI_PLANNING',
    'AI_POLICY_OPTIMIZATION',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'INTELLIGENCE' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
    meteredEditions: ['BUSINESS'] as const,
  })),
  {
    capabilityId: 'GOVERNED_AUTOPILOT',
    group: 'INTELLIGENCE',
    minimumEdition: 'ENTERPRISE',
    capabilityClass: 'EDITION',
  },
  {
    capabilityId: 'OFFLINE_AI_INFERENCE',
    group: 'INTELLIGENCE',
    minimumEdition: 'SOVEREIGN',
    capabilityClass: 'EDITION',
  },
  {
    capabilityId: 'AUTONOMOUS_OPERATIONS',
    group: 'INTELLIGENCE',
    minimumEdition: 'COMMUNITY',
    capabilityClass: 'EDITION',
  },
  ...[
    'SINGLE_WORKSPACE',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'COLLABORATION' as const,
    minimumEdition: 'COMMUNITY' as const,
    capabilityClass: 'EDITION' as const,
  })),
  {
    capabilityId: 'MULTI_WORKSPACE',
    group: 'COLLABORATION',
    minimumEdition: 'PROFESSIONAL',
    capabilityClass: 'EDITION',
  },
  ...[
    'RBAC',
    'ABAC',
    'SSO_SAML_OIDC',
    'FLEET_MANAGEMENT',
    'ADVANCED_POLICY_TEMPLATES',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'COLLABORATION' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  {
    capabilityId: 'SCIM_PROVISIONING',
    group: 'COLLABORATION',
    minimumEdition: 'ENTERPRISE',
    capabilityClass: 'EDITION',
  },
  ...[
    'SCIM_DIRECTORY_SYNC',
    'COMPLIANCE_FRAMEWORK_MAPPING',
    'ADVANCED_AUDIT_FORENSIC_LOGS',
    'PRIVATE_CLOUD_CONNECTOR',
    'ENTERPRISE_SLA',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'GOVERNANCE' as const,
    minimumEdition: 'ENTERPRISE' as const,
    capabilityClass: 'EDITION' as const,
  })),
  {
    capabilityId: 'UPPIE_BASIC_AUTH_READINESS_CHECK',
    group: 'UPPIE',
    minimumEdition: 'COMMUNITY',
    capabilityClass: 'EDITION',
  },
  {
    capabilityId: 'UPPIE_AUTHORITY_GRAPH_READ',
    group: 'UPPIE',
    minimumEdition: 'PROFESSIONAL',
    capabilityClass: 'EDITION',
  },
  ...[
    'UPPIE_EFFECTIVE_AUTHORITY_CALCULATION',
    'UPPIE_LEAST_PRIVILEGE_COMPILER',
    'UPPIE_POLICY_SIMULATION',
    'UPPIE_POLICY_OPTIMIZATION_RECOMMENDATIONS',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'UPPIE' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  {
    capabilityId: 'UPPIE_FULL_ENGINE',
    group: 'UPPIE',
    minimumEdition: 'ENTERPRISE',
    capabilityClass: 'EDITION',
  },
  {
    capabilityId: 'UPPIE_SOVEREIGN_EXPERT_MODE',
    group: 'UPPIE',
    minimumEdition: 'SOVEREIGN',
    capabilityClass: 'EDITION',
  },
  ...[
    'AIR_GAPPED_OPERATION',
    'OFFLINE_LICENSING',
    'HSM_INTEGRATION',
    'PRIVATE_MARKETPLACE',
    'SOVEREIGN_EVIDENCE_CHAIN',
    'FIPS_140_3_VALIDATED_OPERATIONS',
  ].map((capabilityId) => ({
    capabilityId,
    group: 'SOVEREIGN' as const,
    minimumEdition: 'SOVEREIGN' as const,
    capabilityClass: 'EDITION' as const,
  })),
] as const;

export const CEG_CAPABILITY_EXTENSION_MATRIX = [
  ...[
    'LOCAL_ENVIRONMENT_DIAGNOSTICS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'FOUNDATION' as const,
    minimumEdition: 'COMMUNITY' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MULTI_OPERATOR_LEASE_FENCING',
    'DELEGATED_APPROVAL_WORKFLOWS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'DELIVERY' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'AKPATI_EXTENSION_ACTIVATION',
    'AKPATI_EXTENSION_COMPATIBILITY_PREFLIGHT',
    'AKPATI_DISCOVERY_PANEL',
    'AKPATI_MEDIA_GALLERY_CARDS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'EXTENSIONS' as const,
    minimumEdition: 'COMMUNITY' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'AKPATI_PUBLICATION_CONTROLS',
    'AKPATI_EXTENSION_HEALTH'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'EXTENSIONS' as const,
    minimumEdition: 'PROFESSIONAL' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'AKPATI_EXTENSION_SIGNED_UPDATES',
    'AKPATI_MULTI_SITE_EXTENSION_POLICY'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'EXTENSIONS' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'AKPATI_PRIVATE_EXTENSION_REGISTRY'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'EXTENSIONS' as const,
    minimumEdition: 'ENTERPRISE' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'AKPATI_OFFLINE_EXTENSION_DISTRIBUTION'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'EXTENSIONS' as const,
    minimumEdition: 'SOVEREIGN' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_ASSET_LIBRARY',
    'MEDIA_TWO_PHASE_UPLOAD',
    'MEDIA_FOLDER_COLLECTIONS_TAGS',
    'MEDIA_BASIC_SEARCH',
    'MEDIA_METADATA_VIEW',
    'MEDIA_EDITORIAL_LIFECYCLE',
    'MEDIA_THUMBNAIL_PREVIEWS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'MEDIA' as const,
    minimumEdition: 'COMMUNITY' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_CHUNKED_RESUMABLE_UPLOAD',
    'MEDIA_SHA256_DEDUPLICATION',
    'MEDIA_METADATA_EDITOR',
    'MEDIA_ADVANCED_SEARCH_FACETS',
    'MEDIA_SAVED_SEARCHES',
    'MEDIA_BULK_OPERATIONS',
    'MEDIA_NON_DESTRUCTIVE_TRANSFORMS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'MEDIA' as const,
    minimumEdition: 'PROFESSIONAL' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_AI_CAPTIONING',
    'MEDIA_SCENE_OBJECT_RECOGNITION',
    'MEDIA_OCR_SPEECH_INTELLIGENCE',
    'MEDIA_MULTIMODAL_SIMILARITY',
    'MEDIA_HEALTH_ANALYTICS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'MEDIA' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_STORAGE_CONNECTORS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'STORAGE' as const,
    minimumEdition: 'PROFESSIONAL' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_STORAGE_MIGRATION_FAILOVER'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'STORAGE' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_OFFLINE_SOVEREIGN_ARCHIVE'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'STORAGE' as const,
    minimumEdition: 'SOVEREIGN' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_REST_GRAPHQL_WEBHOOKS'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'INTEGRATION' as const,
    minimumEdition: 'PROFESSIONAL' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_WORKFLOW_AUTOMATION'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'AUTOMATION' as const,
    minimumEdition: 'BUSINESS' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_MULTITENANT_RBAC',
    'MEDIA_MALWARE_QUARANTINE',
    'MEDIA_WATERMARKING',
    'MEDIA_RIGHTS_OWNERSHIP',
    'MEDIA_LEGAL_HOLD_RETENTION',
    'MEDIA_PROVENANCE_C2PA',
    'MEDIA_AUDIT_EXPORT'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'TRUST' as const,
    minimumEdition: 'ENTERPRISE' as const,
    capabilityClass: 'EDITION' as const,
  })),
  ...[
    'MEDIA_HSM_CUSTODY'
  ].map((capabilityId) => ({
    capabilityId,
    group: 'TRUST' as const,
    minimumEdition: 'SOVEREIGN' as const,
    capabilityClass: 'EDITION' as const,
  })),
] as const;

export const CEG_ALL_CAPABILITY_MATRIX = [
  ...CEG_CAPABILITY_MATRIX,
  ...CEG_CAPABILITY_EXTENSION_MATRIX,
] as const;


export const AUTONOMOUS_OPERATIONS_LEVEL: Readonly<Record<
  'COMMUNITY' | 'PROFESSIONAL' | 'BUSINESS' | 'ENTERPRISE' | 'SOVEREIGN',
  'LIMITED' | 'ASSISTED' | 'ADVANCED' | 'GOVERNED' | 'SOVEREIGN'
>> = Object.freeze({
  COMMUNITY: 'LIMITED',
  PROFESSIONAL: 'ASSISTED',
  BUSINESS: 'ADVANCED',
  ENTERPRISE: 'GOVERNED',
  SOVEREIGN: 'SOVEREIGN',
});

const capabilityById = new Map(CEG_ALL_CAPABILITY_MATRIX.map((entry) => [entry.capabilityId, entry] as const));

export function isCegCapabilityEntitled(edition: UgonduEdition, capabilityId: string): boolean {
  const entry = capabilityById.get(capabilityId);
  return Boolean(entry && meetsEditionRequirement(edition, entry.minimumEdition));
}
