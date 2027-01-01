import { meetsEditionRequirement, type UgonduEdition } from './EditionDefinition';

export type CegCapabilityGroup =
  | 'FOUNDATION'
  | 'DELIVERY'
  | 'INTELLIGENCE'
  | 'COLLABORATION'
  | 'GOVERNANCE'
  | 'UPPIE'
  | 'SOVEREIGN'
  | 'MEDIA_CORE'
  | 'MEDIA_AI'
  | 'MEDIA_STORAGE'
  | 'MEDIA_GOVERNANCE'
  | 'MEDIA_RIGHTS'
  | 'MEDIA_SECURITY'
  | 'MEDIA_PROVENANCE'
  | 'MEDIA_SOVEREIGN'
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
  { capabilityId: 'LOCAL_ENVIRONMENT_DIAGNOSTICS', group: 'FOUNDATION', minimumEdition: 'COMMUNITY', capabilityClass: 'CORE', description: 'Inspect local CLI, runtime, configuration and prerequisite readiness.' },
  { capabilityId: 'MULTI_OPERATOR_LEASE_FENCING', group: 'DELIVERY', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Coordinate concurrent operators with lease fencing and shared environment locks.' },
  { capabilityId: 'DELEGATED_APPROVAL_WORKFLOWS', group: 'DELIVERY', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Route deployment and change approvals to authorized delegated reviewers.' },
  { capabilityId: 'MEDIA_BINARY_ASSET_INGESTION', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Ingest binary media assets into the canonical asset lifecycle.' },
  { capabilityId: 'MEDIA_METADATA_EXTRACTION', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Extract and normalize supported media metadata during ingestion.' },
  { capabilityId: 'MEDIA_VARIANT_TRANSFORMATION', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Generate supported image and media variants through transformation providers.' },
  { capabilityId: 'MEDIA_ASSET_LIFECYCLE', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Track media asset lifecycle states and governed transitions.' },
  { capabilityId: 'MEDIA_CHUNKED_BATCH_UPLOAD_QUEUE', group: 'MEDIA_CORE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Manage chunked, resumable and batch media uploads.' },
  { capabilityId: 'MEDIA_WATERMARK_AVIF_CONVERSION', group: 'MEDIA_CORE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Apply supported watermark transformations and AVIF conversion.' },
  { capabilityId: 'MEDIA_OCR_TEXT_EXTRACTION', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Extract searchable text from supported image and document assets.' },
  { capabilityId: 'MEDIA_FOLDER_HIERARCHY', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Browse and traverse nested media folder hierarchies.' },
  { capabilityId: 'MEDIA_SMART_ALBUM_COLLECTIONS', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Organize assets into collections and smart albums.' },
  { capabilityId: 'MEDIA_VERSION_HISTORY', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Retain and inspect supported asset revisions and version history.' },
  { capabilityId: 'MEDIA_RECYCLE_BIN_RESTORE', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Restore eligible assets from the recycle-bin lifecycle.' },
  { capabilityId: 'MEDIA_CLOUD_STORAGE_ADAPTERS', group: 'MEDIA_STORAGE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Connect supported cloud object-storage adapters alongside S3-compatible storage.' },
  { capabilityId: 'MEDIA_PREVIEW_EDGE_CDN', group: 'MEDIA_STORAGE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Serve supported media previews through the preview and CDN adapter layer.' },
  { capabilityId: 'MEDIA_METADATA_EDITOR_BATCH_TAGGING', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Edit metadata and apply batch tags to eligible assets.' },
  { capabilityId: 'MEDIA_FULLTEXT_FACETED_SEARCH', group: 'MEDIA_AI', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Search media metadata with full-text and faceted filters.' },
  { capabilityId: 'MEDIA_FINE_GRAINED_RBAC', group: 'MEDIA_GOVERNANCE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Apply scoped roles and permissions to media operations.' },
  { capabilityId: 'MEDIA_AUDIT_TRAIL_EVENT_LOGGING', group: 'MEDIA_GOVERNANCE', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Record media lifecycle and operator events for audit review.' },
  { capabilityId: 'MEDIA_BULK_ASSET_OPERATIONS', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Apply supported lifecycle and metadata actions to multiple assets.' },
  { capabilityId: 'MEDIA_REST_GRAPHQL_GATEWAY', group: 'MEDIA_CORE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Expose media operations through REST and GraphQL API surfaces.' },
  { capabilityId: 'MEDIA_SCENE_OBJECT_RECOGNITION', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Detect supported scenes and objects in media assets.' },
  { capabilityId: 'MEDIA_OCR_LAYOUT_MULTILINGUAL', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Extract multilingual text and layout signals from supported assets.' },
  { capabilityId: 'MEDIA_SPEECH_TO_TEXT_INTELLIGENCE', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Derive speech and transcript metadata from supported audio and video.' },
  { capabilityId: 'MEDIA_VIDEO_KEYFRAME_SHOT_BOUNDARY', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Identify supported video keyframes and shot boundaries.' },
  { capabilityId: 'MEDIA_VISUAL_SIMILARITY_EMBEDDINGS', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Find visually related assets through supported similarity representations.' },
  { capabilityId: 'MEDIA_AI_CAPTIONING_TAGGING', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Generate supported captions and descriptive metadata for eligible media.' },
  { capabilityId: 'MEDIA_ACCESSIBILITY_ALT_TEXT', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Generate and manage accessibility-oriented alternative text.' },
  { capabilityId: 'MEDIA_ASSET_KNOWLEDGE_GRAPH', group: 'MEDIA_AI', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Model relationships between media assets, entities and associated knowledge.' },
  { capabilityId: 'MEDIA_WORKFLOW_AUTOMATION_PIPELINE', group: 'AUTOMATION', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Coordinate supported media processing and editorial workflow stages.' },
  { capabilityId: 'MEDIA_COLLABORATIVE_REVIEW_ANNOTATION', group: 'COLLABORATION', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Support collaborative media review and annotation workflows.' },
  { capabilityId: 'MEDIA_IMMUTABLE_PROVENANCE_CUSTODY', group: 'MEDIA_PROVENANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Preserve provenance and custody evidence through supported immutable records.' },
  { capabilityId: 'MEDIA_ENTERPRISE_CONNECTOR_SYNC', group: 'MEDIA_CORE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Synchronize approved enterprise connector and external-system data.' },
  { capabilityId: 'MEDIA_OPERATIONAL_STORAGE_ANALYTICS', group: 'MEDIA_STORAGE', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Expose operational storage and media usage analytics.' },
  { capabilityId: 'MEDIA_MULTI_CLOUD_STORAGE_FAILOVER', group: 'MEDIA_STORAGE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Apply supported multi-cloud storage failover policies.' },
  { capabilityId: 'MEDIA_API_CONTRACT_SDK_GATEWAY', group: 'MEDIA_CORE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Provide governed API contracts and SDK integration surfaces.' },
  { capabilityId: 'MEDIA_DAM_EDITORIAL_WORKFLOW', group: 'AUTOMATION', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Coordinate editorial states and review stages for media workspaces.' },
  { capabilityId: 'MEDIA_DAM_TIMECODED_ANNOTATIONS', group: 'COLLABORATION', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Attach time-coded annotations to supported audio and video assets.' },
  { capabilityId: 'MEDIA_DAM_WORKSPACE_LIFECYCLE', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Manage the lifecycle of media workspaces and their asset collections.' },
  { capabilityId: 'MEDIA_GOVERNANCE_POLICY_COMPILER', group: 'MEDIA_GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Compile declared media governance policies into evaluable policy artifacts.' },
  { capabilityId: 'MEDIA_GOVERNANCE_RISK_ASSESSMENT', group: 'MEDIA_GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Assess policy and asset-governance risks through the Akpati governance module.' },
  { capabilityId: 'MEDIA_GOVERNANCE_APPEALS_ENFORCEMENT', group: 'MEDIA_GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Coordinate appeals, enforcement decisions and governed policy outcomes.' },
  { capabilityId: 'MEDIA_GOVERNANCE_EVIDENCE_VAULT', group: 'MEDIA_GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Retain and retrieve governed evidence for media compliance workflows.' },
  { capabilityId: 'MEDIA_RIGHTS_COPYRIGHT_LICENSE_EXPIRY', group: 'MEDIA_RIGHTS', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Track copyright claims, licensing terms and license-expiration conditions.' },
  { capabilityId: 'MEDIA_LEGAL_HOLD_RETENTION', group: 'MEDIA_RIGHTS', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Apply embargo time locks and legal-hold restrictions to protected assets.' },
  { capabilityId: 'MEDIA_RIGHTS_OWNERSHIP_CHAIN', group: 'MEDIA_RIGHTS', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Record ownership relationships and transfer history for media assets.' },
  { capabilityId: 'MEDIA_DRP_REGISTRATION_PROOF_CERTIFICATES', group: 'MEDIA_RIGHTS', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Register rights claims and produce supported proof-certificate records.' },
  { capabilityId: 'MEDIA_DRP_TRANSFER_DISPUTE_RESOLUTION', group: 'MEDIA_RIGHTS', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Manage ownership transfers and dispute-resolution workflows.' },
  { capabilityId: 'MEDIA_DRP_CONSENT_PERMISSION_WORKFLOWS', group: 'MEDIA_RIGHTS', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Record consent and coordinate permission workflows for media use.' },
  { capabilityId: 'MEDIA_DRP_LICENSING_ROYALTY_ENGINE', group: 'MEDIA_RIGHTS', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Coordinate media licensing and royalty calculation workflows.' },
  { capabilityId: 'MEDIA_DRX_WALLET_EXCHANGE_ORCHESTRATION', group: 'MEDIA_RIGHTS', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Coordinate rights-wallet and media-exchange workflow operations.' },
  { capabilityId: 'MEDIA_DRX_MODERATION_TAKEDOWN', group: 'MEDIA_RIGHTS', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Manage moderation and takedown workflow controls for media exchange.' },
  { capabilityId: 'MEDIA_DRX_REGIONAL_ACTIVATION_REPUTATION', group: 'MEDIA_RIGHTS', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Coordinate regional activation and reputation/incentive policy workflows.' },
  { capabilityId: 'MEDIA_PROVENANCE_INTEROP_ADAPTERS', group: 'MEDIA_PROVENANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Exchange supported provenance metadata through C2PA, IPTC/XMP, IIIF/Dublin Core and related adapters.' },
  { capabilityId: 'MEDIA_STORAGE_MOBILITY_LIVE_MIGRATION', group: 'MEDIA_STORAGE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Move eligible media between registered storage providers using supported migration workflows.' },
  { capabilityId: 'MEDIA_SECURITY_QUARANTINE_YARA', group: 'MEDIA_SECURITY', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Apply file-security and quarantine workflows, including the YARA threat-engine module.' },
  { capabilityId: 'MEDIA_ENTERPRISE_ORG_FEDERATION_DELEGATED_ADMIN', group: 'MEDIA_GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Model enterprise organizations, delegated administration and federation workflows.' },
  { capabilityId: 'MEDIA_FORENSICS_DEEPFAKE_AUTHENTICITY', group: 'MEDIA_PROVENANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Expose forensic analysis for deepfake signals, manipulation heatmaps and authenticity indexes.' },
  { capabilityId: 'MEDIA_CONTEXT_FUSION_LIVING_GALLERY', group: 'MEDIA_AI', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Combine contextual signals to support evolving media galleries.' },
  { capabilityId: 'MEDIA_STORY_RECONSTRUCTION_TIMELINE', group: 'MEDIA_AI', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Reconstruct supported media stories and timeline relationships.' },
  { capabilityId: 'MEDIA_GALLERY_INTELLIGENCE_AI_CURATOR', group: 'MEDIA_AI', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Provide gallery-level intelligence and AI-assisted curation workflows.' },
  { capabilityId: 'MEDIA_FINGERPRINTING', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Generate and use supported media fingerprints for asset identification and similarity workflows.' },
  { capabilityId: 'MEDIA_ADMIN_ASSET_BROWSER', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Browse and inspect media assets through the administrative asset-browser module.' },
  { capabilityId: 'MEDIA_ADMIN_FOLDER_COLLECTION_MANAGER', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Manage media folders and collections through administrative workflows.' },
  { capabilityId: 'MEDIA_STORAGE_QUOTA_BILLING', group: 'MEDIA_STORAGE', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Track storage quotas and usage-metering information for media workspaces.' },
  { capabilityId: 'MEDIA_API_WEBHOOK_EVENTING', group: 'MEDIA_CORE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Publish and consume supported media lifecycle events and webhook integrations.' },
  { capabilityId: 'MEDIA_TRUST_CRYPTOGRAPHIC_WATERMARKING', group: 'MEDIA_PROVENANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Use supported cryptographic watermark primitives for authenticity workflows.' },
  { capabilityId: 'MEDIA_TRUST_MERKLE_COURT_EXPORT', group: 'MEDIA_PROVENANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Anchor evidence and prepare supported court-admissibility export records.' },
  { capabilityId: 'MEDIA_SEARCH_NATURAL_LANGUAGE', group: 'MEDIA_AI', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Translate supported natural-language queries into media search operations.' },
  { capabilityId: 'MEDIA_SEARCH_AI_METADATA_ENRICHMENT', group: 'MEDIA_AI', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Enrich media metadata through supported AI-assisted search and metadata services.' },
  { capabilityId: 'MEDIA_MULTI_TENANT_RBAC', group: 'MEDIA_GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Enforce organization and tenant boundaries with scoped media permissions.' },
  { capabilityId: 'MEDIA_CUSTOM_BRANDING_WHITE_LABEL', group: 'MEDIA_GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Apply supported custom branding and white-label configuration to enterprise media experiences.' },
  { capabilityId: 'MEDIA_SOVEREIGN_AIR_GAPPED_OPERATION', group: 'MEDIA_SOVEREIGN', minimumEdition: 'SOVEREIGN', capabilityClass: 'EDITION', description: 'Support the Akpati sovereign air-gapped capability policy for disconnected environments.' },
  { capabilityId: 'MEDIA_VISUAL_MEMORY_GRAPH', group: 'MEDIA_AI', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Model visual-memory relationships across supported media representations.' },
  { capabilityId: 'MEDIA_KNOWLEDGE_GRAPH_ENGINE', group: 'MEDIA_AI', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Provide the Akpati knowledge-graph capability policy and entity relationship model.' },
  { capabilityId: 'MEDIA_ENTERPRISE_TRUST', group: 'MEDIA_PROVENANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Apply the Akpati enterprise-trust policy profile for provenance and authenticity workflows.' },
  { capabilityId: 'MEDIA_OPERATIONAL_READINESS', group: 'MEDIA_STORAGE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: 'Expose operational-readiness controls and runbook-oriented status from the media domain.' },
  { capabilityId: 'MEDIA_ASSET_LIBRARY', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Provide a canonical library view for media assets and their lifecycle.' },
  { capabilityId: 'MEDIA_TWO_PHASE_SIGNED_UPLOAD', group: 'MEDIA_CORE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Stage and verify media uploads through a two-phase signed upload protocol.' },
  { capabilityId: 'MEDIA_SHA256_DEDUPLICATION', group: 'MEDIA_CORE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Detect duplicate media content through SHA-256 digest comparison.' },
  { capabilityId: 'MEDIA_EXIF_IPTC_METADATA_PROVIDERS', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Extract and normalize EXIF and IPTC metadata from supported media files.' },
  { capabilityId: 'MEDIA_STORAGE_PROVIDER_ABSTRACTION', group: 'MEDIA_STORAGE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Use a logical storage-provider abstraction across configured media backends.' },
  { capabilityId: 'MEDIA_DOMAIN_EVENT_OUTBOX', group: 'MEDIA_CORE', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: 'Publish media domain events through the supported event/outbox integration surface.' },
  { capabilityId: 'MEDIA_RBAC_PERMISSION_MATRIX', group: 'MEDIA_GOVERNANCE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: 'Apply the media domain\'s scoped role and permission matrix.' },
  { capabilityId: 'MEDIA_TRANSFORM_PIPELINE', group: 'MEDIA_CORE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: 'Run supported media transformations through the domain transformation pipeline.' },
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
