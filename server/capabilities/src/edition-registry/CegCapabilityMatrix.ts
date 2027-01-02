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
  { capabilityId: 'LOCAL_ENVIRONMENT_DIAGNOSTICS', group: 'FOUNDATION', minimumEdition: 'COMMUNITY', capabilityClass: 'CORE', description: "Inspect local CLI, runtime, configuration and prerequisite readiness." },
  { capabilityId: 'MULTI_OPERATOR_LEASE_FENCING', group: 'DELIVERY', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: "Prevent conflicting concurrent operations through scoped leases and environment locks." },
  { capabilityId: 'DELEGATED_APPROVAL_WORKFLOWS', group: 'DELIVERY', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: "Route high-impact operations through explicit role-based approval steps." },
  { capabilityId: 'UGONDU_ADVANCED_REPORTS', group: 'COLLABORATION', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: "Analyze release frequency, rollback trends, drift incidents and host readiness across environments." },
  { capabilityId: 'UGONDU_API_AUTOMATION_ACCESS', group: 'INTELLIGENCE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: "Integrate Ugondu deployment, verification and rollback workflows directly into CI/CD pipelines." },
  { capabilityId: 'UGONDU_AUDIT_EXPORT', group: 'GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: "Export structured deployment and change-control audit records for external compliance reviews." },
  { capabilityId: 'UGONDU_AUDIT_LOGS', group: 'GOVERNANCE', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: "Review chronological records of deployments, configuration changes, approvals and rollbacks." },
  { capabilityId: 'UGONDU_BASIC_REPORTS', group: 'COLLABORATION', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: "View clear deployment status summaries, release outcomes and environment check reports." },
  { capabilityId: 'UGONDU_COMMUNITY_SUPPORT', group: 'GOVERNANCE', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: "Access official Ugondu guides, troubleshooting checklists and community support channels." },
  { capabilityId: 'UGONDU_CROSS_AGENCY_GOVERNANCE', group: 'SOVEREIGN', minimumEdition: 'SOVEREIGN', capabilityClass: 'EDITION', description: "Coordinate delegated release authority and isolated trust boundaries across public-sector departments." },
  { capabilityId: 'UGONDU_CUSTOM_RETENTION', group: 'GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: "Configure retention periods for deployment history, recovery snapshots and operational audit records." },
  { capabilityId: 'UGONDU_EXTERNAL_INTEGRATIONS', group: 'COLLABORATION', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: "Connect Git repositories, release webhooks and operational notification channels to Ugondu." },
  { capabilityId: 'UGONDU_POLICY_CONTROLS', group: 'GOVERNANCE', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: "Define environment protection rules, allowed deployment windows and mandatory pre-release checks." },
  { capabilityId: 'UGONDU_PRIORITY_SUPPORT', group: 'GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: "Receive accelerated response times and dedicated escalation for production-critical deployments." },
  { capabilityId: 'UGONDU_SOVEREIGN_DATA_RESIDENCY', group: 'SOVEREIGN', minimumEdition: 'SOVEREIGN', capabilityClass: 'EDITION', description: "Pin deployment metadata, release records and operational logs to approved sovereign jurisdictions." },
  { capabilityId: 'UGONDU_SOVEREIGN_KEY_CONTROL', group: 'SOVEREIGN', minimumEdition: 'SOVEREIGN', capabilityClass: 'EDITION', description: "Sign and verify release bundles and recovery records using agency-controlled hardware or sovereign keys." },
  { capabilityId: 'UGONDU_SSO_FEDERATION', group: 'GOVERNANCE', minimumEdition: 'ENTERPRISE', capabilityClass: 'EDITION', description: "Connect corporate identity providers for centralized operator sign-in and session governance." },
  { capabilityId: 'UGONDU_STANDARD_SUPPORT', group: 'GOVERNANCE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: "Receive standard business-hours technical assistance for deployment and migration workflows." },
  { capabilityId: 'UGONDU_TEAM_MANAGEMENT', group: 'COLLABORATION', minimumEdition: 'BUSINESS', capabilityClass: 'EDITION', description: "Invite team operators, assign workspace responsibilities and manage deployment access centrally." },
  { capabilityId: 'UGONDU_WORKFLOW_AUTOMATION', group: 'INTELLIGENCE', minimumEdition: 'PROFESSIONAL', capabilityClass: 'EDITION', description: "Chain preflight checks, staged rollouts, verification probes and notifications into repeatable workflows." },
  { capabilityId: 'UGONDU_WORKSPACE_ACCESS', group: 'COLLABORATION', minimumEdition: 'COMMUNITY', capabilityClass: 'EDITION', description: "Access your dedicated Ugondu deployment workspace across CLI and web consoles." },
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
