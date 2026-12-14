/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Execution Continuity & Policy Governance
 * File           : index.ts
 * Version        : 1.2.0
 * Author         : Air Roofers SASU / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (Société par actions simplifiée, RCS Paris 943 432 534)
 * Created Date   : 2026-10-21
 * Last Modified  : 2026-10-22
 * Classification : ENTERPRISE
 *
 * Governance:
 * - Corporate Governed / Security Reviewed / Architecture Controlled
 * - Protocol Frozen / Modularization Enforced
 *
 * Standards:
 * - ISO 27001 / SOC 2 / OWASP ASVS 5.0 / NIST SP 800-53 / UAIGOS 3.0.0
 *
 * Signatures:
 * - Architecture Authority : Ujomor Systems Engineering
 * - Security Authority     : Ujomor Systems Governance
 * - Governance Authority   : Air Roofers Corporate Governance
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

// Duplicate Role Guard & Preflight Verification
export * from './DuplicateRoleGuard';

// Canonical Policy Registry & Digest Verification
export * from './CanonicalPolicyRegistry';

// Execution Continuity Ledger & Distributed State
export * from './ExecutionContinuityLedger';

// Environment Reconciler
export * from './EnvironmentReconciler';

// Resume Planner & Mutation Checkpointing
export * from './ResumePlanner';

// Region Policy Renderer
export * from './RegionPolicyRenderer';

// Normative Provider-Neutral Adapter Contract & Registry
export * from './PolicyPermissionAdapter';

// Bootstrap Policy Orchestrator
export * from './BootstrapPolicyOrchestrator';

// Dynamic Location & Placement Catalogue Provider
export * from './LocationCatalogueProvider';

// Universal Placement & Region Selection Resolver
export * from './UniversalPlacementResolver';

// Universal Bootstrap & Cloud Provisioning Runtime (UG-UPLM-BOOTSTRAP-UNIVERSAL-001)
export * from './UniversalBootstrapRuntime';
export * from './PermissionClosureEngine';
export * from './DynamoDbResourceNameRegistry';
export * from './AwsLiveIamAttestationAdapter';
export * from './RootBootstrapEngine';
export * from './DynamoDbRootBootstrapLease';
export * from './AwsCliRootBootstrapTransport';

// Deployer-controlled deterministic naming and atomic collision reservations
export * from './ResourceNamingStrategy';
