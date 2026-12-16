/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capability Entitlement Graph & Commercial Edition Architecture (CEG)
 * File           : ugondu_capability_entitlement_blueprint_v1_2026-10-02.md
 * Version        : 1.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers (Société par actions simplifiée, RCS Paris 943 432 534)
 * Created Date   : 2026-10-02
 * Last Modified  : 2026-10-02
 * Classification : ENTERPRISE | COMMERCIAL | ARCHITECTURAL SPECIFICATION
 *
 * Governance:
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 *
 * Standards: ISO 27001, SOC 2, OWASP ASVS, NIST
 *
 * Signatures:
 * - Architecture Authority: Ujomor Systems Engineering
 * - Commercial Authority: Mandatag / AeroBill
 * - Governance Authority: Air Roofers Corporate Governance
 *
 * Copyright (c) 2026 Air Roofers. All Rights Reserved.
 ******************************************************************************/

# Ugondu Capability Entitlement Graph & Commercial Edition Architecture — CEG
## Blueprint v1.0 / 2026-10-02

> **CRITICAL RULE:** Licensing and entitlement authority is owned exclusively by **Mandatag** (`license.airroofers.eu`). Billing and payment is owned exclusively by **AeroBill** (`billing.airroofers.eu`). Ugondu **MUST NOT** implement local billing, payment, or entitlement authority. No proprietary planning, AI, or delivery intelligence code resides on the client.

---

## Table of Contents

1. [Commercial Architecture Principles](#section-1--commercial-architecture-principles)
2. [Canonical Edition Hierarchy](#section-2--canonical-edition-hierarchy)
3. [Capability Entitlement Graph (CEG) Architecture](#section-3--capability-entitlement-graph-ceg-architecture)
4. [Commercial Capability Classes](#section-4--commercial-capability-classes)
5. [Capability State Machine](#section-5--capability-state-machine)
6. [Six-Predicate Feature Resolution](#section-6--six-predicate-feature-resolution)
7. [Three Distinct Upgrade Prompt Types](#section-7--three-distinct-upgrade-prompt-types)
8. [CapabilityManifest (Server-Signed)](#section-8--capabilitymanifest-server-signed)
9. [CapabilityGrant Token](#section-9--capabilitygrant-token)
10. [Upgrade Flow](#section-10--upgrade-flow)
11. [Downgrade Lifecycle](#section-11--downgrade-lifecycle)
12. [Feature Deactivation Modes](#section-12--feature-deactivation-modes)
13. [Safety Preservation Invariant](#section-13--safety-preservation-invariant)
14. [Entitlement State Machine](#section-14--entitlement-state-machine)
15. [Signed Entitlement Events](#section-15--signed-entitlement-events)
16. [Client Capability Refresh](#section-16--client-capability-refresh)
17. [Offline / Sovereign Entitlement](#section-17--offline--sovereign-entitlement)
18. [Dynamic Feature Activation Invariants](#section-18--dynamic-feature-activation-invariants)
19. [Full Capability Matrix](#section-19--full-capability-matrix)
20. [Metered Limits by Edition](#section-20--metered-limits-by-edition)
21. [Feature Discovery for Free Users](#section-21--feature-discovery-for-free-users)
22. [Commercial Conversion Funnel Architecture](#section-22--commercial-conversion-funnel-architecture)
23. [Plugin Licensing](#section-23--plugin-licensing)
24. [Capability Dependency Graph](#section-24--capability-dependency-graph)
25. [Thin-Client IP Invariant (Mandatory)](#section-25--thin-client-ip-invariant-mandatory)
26. [Server-Side Architecture](#section-26--server-side-architecture)
27. [Final Architecture Diagram](#section-27--final-architecture-diagram)
28. [Qualification Gate: 70 Test Cases](#section-28--qualification-gate-70-test-cases)
29. [Two Ultimate Invariants](#section-29--two-ultimate-invariants)

---

## Section 1 — Commercial Architecture Principles

The Ugondu commercial architecture is governed by six inviolable invariants. These invariants take precedence over any product, feature, or delivery consideration. Any implementation, contribution, or integration that violates these invariants is non-conformant and MUST be rejected at architecture review.

### Invariant 1 — Edition Is Never the Security Authority

The edition tier assigned to a tenant, workspace, or user is a **commercial classification**, not a security classification. Runtime admission decisions — including but not limited to deployment authorization, target access, policy enforcement, and credential use — are **always server-side decisions**. Client-side edition-gating is a UX convenience layer only and carries zero security weight. An attacker who modifies their local edition record gains nothing; the server does not accept the client's self-reported edition.

### Invariant 2 — The Authoritative Decision Is Always Server-Side

No feature resolution, capability check, entitlement calculation, limit evaluation, or policy determination that affects security, billing, or infrastructure state may be performed authoritatively on the client. The server is the single source of truth for all capability decisions. Client-side capability state is a reflection of server-signed manifests and MUST be treated as a presentation cache, not a decision authority.

### Invariant 3 — No Proprietary Implementation Is Delivered to the Client Upon Upgrade

Upgrading an edition does **not** deliver proprietary Ugondu planning intelligence, AI orchestration logic, optimization algorithms, or delivery decision code to the client. Capabilities unlocked by an upgrade are **server-resident services** exposed to the client through typed, protocol-level APIs. The client receives expanded API access; it does not receive expanded code. This invariant protects Ugondu's intellectual property and ensures that no capability can be reverse-engineered from client artifacts.

### Invariant 4 — Commercial Entitlements Control Access to Capabilities, Never the Safety of Managed Infrastructure

A paid capability controls access to a feature. It does **not** control the continued safety of infrastructure that Ugondu has already accepted responsibility for managing. If a deployment is in flight, or if a managed target is in a state requiring recovery, commercial entitlement state is irrelevant to safety enforcement. Ugondu MUST complete safety operations regardless of subscription state. Paywalling safety is an architectural violation.

### Invariant 5 — Billing, Entitlement, and Licensing Are Exclusively Owned by Mandatag and AeroBill

Ugondu's control plane does not implement billing logic, payment processing, subscription management, entitlement calculation, or license issuance. These responsibilities belong exclusively to:

- **Mandatag** (`license.airroofers.eu`) — License issuance, capability entitlement, tenant provisioning, entitlement event emission.
- **AeroBill** (`billing.airroofers.eu`) — Payment processing, subscription lifecycle, invoice management, billing webhooks.

Ugondu's control plane receives **signed entitlement events** from Mandatag and acts upon them. It MUST NOT interpret raw billing events as entitlement decisions.

### Invariant 6 — Server Entitlement Is Authority; Server Capability Admission Is Security

A malicious actor controlling the client runtime can modify any client-side value: cached manifests, local feature flags, edition labels, environment variables, command-line parameters, local databases. This is an irremovable threat. Therefore, every security-relevant capability check MUST occur on the server. The server entitlement record is the authority. Server-side capability admission — the act of the server refusing to perform an operation for an unauthorized entity — is the security control. Client-side checks are UX affordances only.

---

## Section 2 — Canonical Edition Hierarchy

Ugondu uses five canonical editions aligned with Air Roofers platform-wide packaging standard **AR-STD-PKG-005**:

```
COMMUNITY (1) → PROFESSIONAL (2) → BUSINESS (3) → ENTERPRISE (4) → SOVEREIGN (5)
```

> **Note on DEVELOPER tier:** Ugondu does not expose a separate DEVELOPER edition. The DEVELOPER tier from the Air Roofers Enterprise Application Offering and Release Classification Standard (EAORCS) maps to **COMMUNITY** in Ugondu's edition model, because Ugondu is delivery-focused rather than SDK/API-focused. Developers consuming Ugondu for integration purposes begin at COMMUNITY.

> **Note on OEM and MSP:** OEM (Original Equipment Manufacturer) and MSP (Managed Service Provider) are **commercial overlay programs**, not ranked editions. An OEM or MSP agreement layered on top of BUSINESS, ENTERPRISE, or SOVEREIGN grants commercial redistribution rights and operational controls without changing the underlying edition rank.

---

### Edition 1 — COMMUNITY

| Field | Value |
|---|---|
| **Persona** | Individual developer, hobbyist, open-source maintainer, early evaluator |
| **Deployment Model** | Self-managed, single-machine or single cloud account |
| **Autonomy Level** | Manual with guided verification |
| **Workspace Limit** | 1 workspace |
| **Target Limit** | 3 targets |
| **Deployments / Month** | 10 |
| **Support SLA** | Community forums; best-effort |
| **Token Prefix** | `ugondu_com_` |

**Key Capabilities:** Basic discovery, basic deployment execution, cPanel target support, basic simulation, basic verification, security kernel, core recovery safety, basic audit trail. All CORE capabilities are fully available.

**Upgrade Trigger:** User encounters deployment volume limits, needs rollback, needs advanced preview, or requires multi-environment support.

---

### Edition 2 — PROFESSIONAL

| Field | Value |
|---|---|
| **Persona** | Freelance developer, small agency, solo SaaS operator, startup technical lead |
| **Deployment Model** | Self-managed; up to 10 environments |
| **Autonomy Level** | Semi-automated; assisted rollback and recovery |
| **Workspace Limit** | 5 workspaces |
| **Target Limit** | 25 targets |
| **Deployments / Month** | 100 |
| **Support SLA** | Email support; 2-business-day response |
| **Token Prefix** | `ugondu_pro_` |

**Key Capabilities:** All COMMUNITY capabilities plus: rollback, advanced preview, AI explain, AI recommendations, deployment history, expanded target types, atomic deployment.

**Upgrade Trigger:** User requires team collaboration, SSO, RBAC, fleet management, or multi-workspace isolation.

---

### Edition 3 — BUSINESS

| Field | Value |
|---|---|
| **Persona** | SMB engineering team, growth-stage SaaS, digital agency managing multiple client environments |
| **Deployment Model** | Team-managed; multi-workspace; cloud or hybrid |
| **Autonomy Level** | Automation-ready; AI-assisted planning and policy suggestion |
| **Workspace Limit** | 50 workspaces |
| **Target Limit** | Unlimited |
| **Deployments / Month** | Unlimited |
| **Support SLA** | Priority email + chat; 1-business-day response |
| **Token Prefix** | `ugondu_biz_` |

**Key Capabilities:** All PROFESSIONAL capabilities plus: multi-workspace, RBAC/ABAC, SSO, fleet management (up to 50 nodes), advanced policy, AI planning, AI policy optimization.

**Upgrade Trigger:** User requires SCIM provisioning, compliance framework mapping, private cloud deployment, enterprise SLA, or governed autonomy.

---

### Edition 4 — ENTERPRISE

| Field | Value |
|---|---|
| **Persona** | Mid-to-large enterprise engineering organization, regulated industry operator, multi-team platform team |
| **Deployment Model** | Enterprise-managed; private cloud or hybrid; negotiated limits |
| **Autonomy Level** | Governed autopilot; full UPPIE authority graph |
| **Workspace Limit** | Negotiated |
| **Target Limit** | Unlimited |
| **Deployments / Month** | Unlimited |
| **Support SLA** | Dedicated CSM; 4-hour critical response |
| **Token Prefix** | `ugondu_ent_` |

**Key Capabilities:** All BUSINESS capabilities plus: SCIM, compliance framework mapping, advanced audit, private cloud connector, enterprise SLA, governed autopilot, full UPPIE (Unified Policy & Permission Intelligence Engine).

**Upgrade Trigger:** User requires air-gapped operation, offline licensing, HSM integration, private marketplace, sovereign evidence chain, or FIPS-validated cryptographic operations.

---

### Edition 5 — SOVEREIGN

| Field | Value |
|---|---|
| **Persona** | National government, defense agency, critical infrastructure operator, intelligence community, highly regulated financial institution |
| **Deployment Model** | Air-gapped or fully isolated; policy-defined limits; dedicated deployment |
| **Autonomy Level** | Fully governed; sovereignty-aware; offline AI capable |
| **Workspace Limit** | Policy-defined |
| **Target Limit** | Policy-defined |
| **Deployments / Month** | Policy-defined |
| **Support SLA** | Dedicated sovereign support team; contractual SLA |
| **Token Prefix** | `ugondu_sov_` |

**Key Capabilities:** All ENTERPRISE capabilities plus: air-gapped deployment, offline licensing, offline AI inference, HSM (Hardware Security Module) integration, private marketplace, sovereign evidence chain, FIPS 140-3 validated cryptographic operations.

**Upgrade Trigger:** N/A — this is the apex edition. Capacity and limit expansion is handled through contractual amendment.

---

## Section 3 — Capability Entitlement Graph (CEG) Architecture

An edition is not a monolithic feature set. It is a **commercial bundle of discrete, named capabilities**. The Capability Entitlement Graph (CEG) is the authoritative, versioned mapping from edition to capability set. Each capability is a named, versioned unit with its own state machine, dependency graph, class classification, and deactivation behavior.

The CEG is stored server-side, governed by Mandatag, and distributed to clients only as signed, cryptographically verified manifests. The client MUST NOT maintain its own CEG implementation or derive capabilities from any source other than a valid server-signed manifest.

### Inheritance Tree

Ugondu editions form an additive inheritance chain. Each edition includes all capabilities of the edition below it, plus its own edition-specific capabilities.

```
COMMUNITY
  DISCOVERY_BASIC
  DEPLOY_BASIC
  TARGET_CPANEL
  SIMULATION_BASIC
  VERIFICATION_BASIC
  SAFETY_KERNEL
  BASIC_AUDIT_TRAIL
  CORE_RECOVERY_SAFETY
  COR_EXECUTION_INTEGRITY

PROFESSIONAL  (inherits Community +)
  ROLLBACK
  PREVIEW_ADVANCED
  AI_EXPLAIN
  AI_RECOMMEND
  DEPLOYMENT_HISTORY
  TARGET_EXPANDED
  ATOMIC_DEPLOY

BUSINESS  (inherits Professional +)
  WORKSPACES
  RBAC
  SSO
  FLEET
  ADVANCED_POLICY
  AI_PLANNING
  AI_POLICY_OPTIMIZATION

ENTERPRISE  (inherits Business +)
  SCIM
  COMPLIANCE
  ADVANCED_AUDIT
  PRIVATE_CLOUD
  ENTERPRISE_SLA
  GOVERNED_AUTOPILOT
  UPPIE_FULL

SOVEREIGN  (inherits Enterprise +)
  AIR_GAPPED
  OFFLINE_AI
  HSM
  PRIVATE_MARKETPLACE
  SOVEREIGN_EVIDENCE
  FIPS_OPERATIONS
```

This additive model means that the set of capabilities available to a SOVEREIGN tenant is the full union of all rows above. The CEG resolver evaluates the tenant's edition, resolves all inherited capabilities, applies any ADDON grants and METERED quotas, and produces the effective `CapabilityManifest`.

---

## Section 4 — Commercial Capability Classes

Every capability in the CEG is assigned exactly one **commercial class**. The class determines how access is governed, priced, and enforced.

| Class | Meaning | Paywall Permitted |
|---|---|---|
| `CORE` | Always available — foundational to safe Ugondu operation. Required for any tenant regardless of commercial state. | **NEVER** |
| `EDITION` | Unlocked by a specific paid edition tier. Unavailable below the minimum edition. | Yes — requires edition upgrade |
| `METERED` | Available across one or more editions but subject to quota limits (requests/month, nodes, targets). Quota is enforced server-side. | Quota enforcement only; hard paywall is prohibited for usage within quota |
| `ADDON` | Separately licensed capability that may be grafted onto any eligible edition. Requires explicit grant from Mandatag beyond base edition entitlement. | Yes — requires addon purchase |

### CORE Capabilities — Must Never Be Paywalled

The following capabilities are classified `CORE` and MUST remain available to all tenants at all commercial states, including free, suspended, past-due, and grace states. Paywalling any of these is an architectural and commercial compliance violation:

| Capability | Rationale |
|---|---|
| `SAFETY_KERNEL` | Foundational execution safety. Blocking this creates unsafe infrastructure states. |
| `VERIFICATION_BASIC` | Minimum verification required to detect failed deployments. |
| `CORE_RECOVERY_SAFETY` | Recovery operations for existing managed deployments. An operator cannot be denied recovery access to infrastructure they manage. |
| `COR_EXECUTION_INTEGRITY` | Ensures that executing operations maintain corruptibility-resistant state. |
| `BASIC_AUDIT_TRAIL` | Minimum audit trail required for incident reconstruction. Removing this creates compliance gaps. |
| `EMERGENCY_ROLLBACK` | Emergency rollback for actively managed deployments. Paywalling rollback during a live incident is categorically prohibited. |
| `DEPLOY_BASIC` | Without basic deployment capability, Ugondu has no function. |
| `DISCOVERY_BASIC` | Required to reason about the target environment. |

---

## Section 5 — Capability State Machine

Every capability in the CEG, as presented in a tenant's effective `CapabilityManifest`, carries an explicit state. Implementations MUST use the full state vocabulary. Boolean `true/false` representations of capability availability are non-conformant and MUST NOT be used anywhere in the control plane, API, or client.

```
┌─────────────────────────────────────────────────────────────────────┐
│                    CAPABILITY STATE MACHINE                          │
│                                                                      │
│  AVAILABLE ──────────────────────────────────────────► ACTIVE       │
│                                                           │          │
│                                               ┌───────── │          │
│                                               ▼           ▼         │
│                                          LIMITED      IN_USE        │
│                                               │           │          │
│                                               └─────┬─────┘         │
│                                                     │               │
│                         PENDING_UPGRADE ◄───────────┤               │
│                         PENDING_ACTIVATION ◄────────┤               │
│                                                     │               │
│  DEACTIVATED ◄── DEACTIVATING ◄── GRACE ◄──── SUSPENDED            │
│                       │                              ▲              │
│                   BLOCKED ◄──────────────────────────┘              │
│                                                                      │
│                   UNSUPPORTED  (terminal — env/provider mismatch)   │
└─────────────────────────────────────────────────────────────────────┘
```

### State Definitions

| State | Description |
|---|---|
| `AVAILABLE` | Capability is entitled but not yet activated or in use. |
| `ACTIVE` | Capability is entitled, configured, and operational. |
| `IN_USE` | Capability is actively being exercised in a running operation. Must not be interrupted. |
| `LIMITED` | Capability is available but operating under active quota constraint (e.g., metered limit approaching). |
| `PENDING_UPGRADE` | Capability requires an edition upgrade. Currently not entitled. |
| `PENDING_ACTIVATION` | Capability is entitled but requires operator configuration before it becomes active. |
| `SUSPENDED` | Capability has been administratively or commercially suspended. No new invocations permitted. |
| `DEACTIVATING` | Capability is undergoing graceful deactivation. In-flight operations are completing. |
| `DEACTIVATED` | Capability has been fully deactivated. No state active. |
| `GRACE` | Entitlement has lapsed but grace period is active. Capability continues operating under grace terms. |
| `BLOCKED` | Capability is blocked by a policy, dependency conflict, or governance constraint. Distinct from suspension. |
| `UNSUPPORTED` | Capability is not supported by the current provider or environment. Cannot be activated regardless of edition. |

---

## Section 6 — Six-Predicate Feature Resolution

A feature being "entitled" is a necessary but not sufficient condition for the feature to be usable. Ugondu uses a **six-predicate resolution model**. A feature is truly usable only when all applicable predicates evaluate to `PASS`.

| Predicate | Definition |
|---|---|
| **ENTITLED** | Mandatag has issued a valid, non-expired entitlement grant for this capability to this tenant at this edition. |
| **SUPPORTED** | The current deployment provider and target environment natively support this capability. |
| **CONFIGURED** | The necessary infrastructure configuration, connector configuration, or operator setup required by this capability is complete. |
| **AUTHORIZED** | Ugondu has been granted the required permissions by the target environment, credential authority, or infrastructure provider to execute this capability. |
| **ACTIVE** | The capability is not in a SUSPENDED, GRACE, BLOCKED, DEACTIVATING, or DEACTIVATED state. |
| **QUOTA_AVAILABLE** | For METERED capabilities: the tenant has not exhausted the server-enforced quota for this capability in the current period. |

> **Note:** The QUOTA_AVAILABLE predicate applies only to capabilities with class `METERED`. It is implicitly PASS for `CORE` and `EDITION` capabilities that are not metered.

### Resolution Examples

**Example A — AI_PLANNING: All Predicates Pass**

```
Capability:   AI_PLANNING
  ENTITLED:         YES  (tenant is BUSINESS edition; AI_PLANNING included)
  SUPPORTED:        YES  (AI gateway available in deployment region)
  CONFIGURED:       YES  (AI preferences configured, model selected)
  AUTHORIZED:       YES  (workspace AI permissions granted)
  ACTIVE:           YES  (no suspension or grace condition)
  QUOTA_AVAILABLE:  YES  (450 of 1000 monthly AI requests used)
  ─────────────────────────────────────────────────────────────
  RESOLUTION:       USABLE
  UX:               Feature rendered active, no prompt shown.
```

**Example B — PRIVATE_CLOUD: Entitled but Not Configured**

```
Capability:   PRIVATE_CLOUD
  ENTITLED:         YES  (tenant is ENTERPRISE edition)
  SUPPORTED:        YES  (private-cloud connector runtime available)
  CONFIGURED:       NO   (private-cloud connector not yet configured by operator)
  AUTHORIZED:       YES  (permissions available pending configuration)
  ACTIVE:           NO   (PENDING_ACTIVATION state — config required)
  ─────────────────────────────────────────────────────────────
  RESOLUTION:       NOT USABLE — PENDING_ACTIVATION
  UX:               "Enterprise capability available. Configure your
                    private-cloud connector to activate Private Cloud Deployment."
```

**Example C — FLEET: Not Entitled**

```
Capability:   FLEET
  ENTITLED:         NO   (tenant is PROFESSIONAL edition; FLEET requires BUSINESS)
  ─────────────────────────────────────────────────────────────
  RESOLUTION:       NOT USABLE — PENDING_UPGRADE
  UX:               "Fleet Management requires Business edition. Upgrade to
                    unlock fleet-scale deployment and management."
```

**Example D — ROLLBACK: Quota Exhausted**

```
Capability:   AI_RECOMMEND
  ENTITLED:         YES  (PROFESSIONAL edition)
  SUPPORTED:        YES
  CONFIGURED:       YES
  AUTHORIZED:       YES
  ACTIVE:           YES
  QUOTA_AVAILABLE:  NO   (100 of 100 monthly AI requests used)
  ─────────────────────────────────────────────────────────────
  RESOLUTION:       NOT USABLE — QUOTA_EXHAUSTED
  UX:               "AI Recommendations quota reached for this billing period.
                    Upgrade to Business for 1,000 monthly AI requests, or
                    quota resets in 14 days."
```

---

## Section 7 — Three Distinct Upgrade Prompt Types

Conflating these three prompt types is an architecture violation and creates inaccurate, misleading user experience. Each prompt type has a distinct semantic meaning, distinct call-to-action, and distinct resolution path.

### Prompt Type 1 — NOT ENTITLED

**Trigger:** ENTITLED predicate = FAIL

**User Communication Pattern:**
```
Feature:    Fleet Management
──────────────────────────────────────────────────────────────
Status:     Available in Business edition

Fleet Management lets you deploy and govern hundreds of targets
simultaneously with centralized policy and real-time status.

[ Upgrade to Business ]    [ Learn More ]
```

**Resolution:** Navigate to AeroBill checkout for edition upgrade. On successful Mandatag entitlement event, feature activates automatically.

---

### Prompt Type 2 — ENTITLED BUT NOT CONFIGURED

**Trigger:** ENTITLED = PASS, CONFIGURED = FAIL (or ACTIVE = PENDING_ACTIVATION)

**User Communication Pattern:**
```
Feature:    Private Cloud Deployment
──────────────────────────────────────────────────────────────
Status:     Included in your Enterprise plan — setup required

Private Cloud Deployment is part of your Enterprise plan.
Connect your private cloud environment to activate this capability.

[ Configure Private Cloud Connector ]    [ Documentation ]
```

**Resolution:** Operator completes configuration. No checkout required. Capability transitions PENDING_ACTIVATION → ACTIVE on configuration completion.

---

### Prompt Type 3 — ENTITLED AND CONFIGURED BUT UNAUTHORIZED

**Trigger:** ENTITLED = PASS, CONFIGURED = PASS, AUTHORIZED = FAIL

**User Communication Pattern:**
```
Feature:    Autonomous Deployment — Production Environment
──────────────────────────────────────────────────────────────
Status:     Permission required

Ugondu has the capability to autonomously manage this target,
but has not been granted the necessary permissions by the
production environment credential authority.

[ Grant Permissions ]    [ Review Required Permissions ]
```

**Resolution:** Operator grants required permissions in the target environment or credential authority. No checkout required. Capability transitions to AUTHORIZED = PASS on permission grant.

---

## Section 8 — CapabilityManifest (Server-Signed)

The `CapabilityManifest` is the canonical document delivered by the Mandatag entitlement service to the Ugondu control plane, and propagated (in tenant-scoped form) to the Ugondu client. It is the sole authoritative source of capability state for a given tenant and subject.

### Schema

```json
{
  "schemaVersion": "1.0",
  "tenantId": "ten_abc123xyz",
  "subjectId": "usr_def456uvw",
  "edition": "BUSINESS",
  "entitlementVersion": "3",
  "issuedAt": "2026-10-02T14:00:00Z",
  "expiresAt": "2026-10-02T20:00:00Z",
  "capabilities": [
    "DISCOVERY_BASIC",
    "DEPLOY_BASIC",
    "TARGET_CPANEL",
    "SIMULATION_BASIC",
    "VERIFICATION_BASIC",
    "SAFETY_KERNEL",
    "BASIC_AUDIT_TRAIL",
    "CORE_RECOVERY_SAFETY",
    "COR_EXECUTION_INTEGRITY",
    "ROLLBACK",
    "PREVIEW_ADVANCED",
    "AI_EXPLAIN",
    "AI_RECOMMEND",
    "DEPLOYMENT_HISTORY",
    "TARGET_EXPANDED",
    "ATOMIC_DEPLOY",
    "WORKSPACES",
    "RBAC",
    "SSO",
    "FLEET",
    "ADVANCED_POLICY",
    "AI_PLANNING",
    "AI_POLICY_OPTIMIZATION"
  ],
  "limits": {
    "workspaces": 50,
    "environments": 500,
    "targets": -1,
    "deployments_per_month": -1,
    "fleet_nodes": 50,
    "ai_requests_per_month": 1000
  },
  "featureStates": {
    "FLEET": "PENDING_ACTIVATION",
    "AI_PLANNING": "ACTIVE",
    "PRIVATE_CLOUD": "UNSUPPORTED"
  },
  "policyDigest": "sha256:a1b2c3d4e5f6...",
  "manifestDigest": "sha256:f6e5d4c3b2a1...",
  "signature": "eyJhbGciOiJFZERTQSIsImtpZCI6Im1hbmRhdGFnLWtleS0yMDI2In0..."
}
```

### Client Verification Requirements

1. The client MUST verify `signature` against the Mandatag public key pinned at installation. Key rotation follows the Air Roofers PKI standard.
2. The client MUST verify `manifestDigest` is consistent with the manifest body.
3. The client MUST reject manifests where `expiresAt` has passed, unless a valid offline grace extension has been server-issued.
4. The client MUST reject manifests with an `entitlementVersion` lower than the last accepted version for this tenant (replay protection).
5. The client MUST NOT modify, extend, or re-sign any field of the `CapabilityManifest`.
6. The client DOES NOT decide what it is entitled to. It presents what the manifest declares.

---

## Section 9 — CapabilityGrant Token

A `CapabilityGrant` is a fine-grained, short-lived token issued by the Mandatag entitlement service for a specific capability operation. It is used for high-risk or high-value capability activations where per-operation server-side entitlement confirmation is required, rather than relying solely on the cached `CapabilityManifest`.

### Schema

```json
{
  "schemaVersion": "1.0",
  "grantId": "cgr_7f8a9b0c1d2e",
  "tenantId": "ten_abc123xyz",
  "subjectId": "usr_def456uvw",
  "edition": "BUSINESS",
  "capabilityId": "AI_PLANNING",
  "scope": "workspace:ws_prod01:plan:read,write",
  "limits": {
    "max_invocations": 1,
    "max_duration_seconds": 3600
  },
  "issuedAt": "2026-10-02T14:05:00Z",
  "expiresAt": "2026-10-02T15:05:00Z",
  "entitlementVersion": "3",
  "policyDigest": "sha256:a1b2c3d4e5f6...",
  "providerConstraints": {
    "allowedProviders": ["aws", "gcp"],
    "allowedRegions": ["eu-west-1", "us-east-1"]
  },
  "signature": "eyJhbGciOiJFZERTQSIsImtpZCI6Im1hbmRhdGFnLWtleS0yMDI2In0..."
}
```

### CapabilityGrant Usage Rules

- Grants are **single-purpose** and **short-lived**. TTL MUST NOT exceed 1 hour for standard operations.
- Grants are **non-transferable**. `tenantId` and `subjectId` are verified at each use.
- Grants are **non-extensible**. A client MUST NOT reuse an expired grant. A new grant must be requested.
- The server MUST verify the grant signature and freshness at every admission point.
- `grantId` is logged in the audit trail for full traceability.
- Grants are **not cached** on the client for reuse across sessions.

---

## Section 10 — Upgrade Flow

The upgrade flow is a fully event-driven, server-orchestrated activation process. The client initiates a request; activation is driven by authoritative events from Mandatag. At no point does payment success alone activate a feature.

```
┌────────────────────────────────────────────────────────────────────┐
│                         UPGRADE FLOW                               │
│                                                                    │
│  1. User requests feature (e.g., Fleet Management)                │
│         │                                                          │
│         ▼                                                          │
│  2. Ugondu server performs capability check                       │
│         │                                                          │
│         ▼                                                          │
│  3. CAPABILITY_NOT_ENTITLED event raised                          │
│         │                                                          │
│         ▼                                                          │
│  4. Upgrade prompt rendered with:                                  │
│     - Exact capability name                                        │
│     - Minimum required edition                                     │
│     - Value explanation (what the feature enables)                │
│     - Clear call-to-action                                         │
│         │                                                          │
│         ▼                                                          │
│  5. User initiates checkout at AeroBill                           │
│     (billing.airroofers.eu)                                        │
│         │                                                          │
│         ▼                                                          │
│  6. AeroBill processes payment and issues billing confirmation    │
│         │                                                          │
│         ▼                                                          │
│  7. AeroBill notifies Mandatag of successful subscription change  │
│         │                                                          │
│         ▼                                                          │
│  8. Mandatag evaluates subscription event and issues              │
│     ENTITLEMENT_ISSUED or SUBSCRIPTION_CHANGED event              │
│     (signed, versioned, idempotent, replay-protected)             │
│         │                                                          │
│         ▼                                                          │
│  9. Ugondu control plane receives signed entitlement event        │
│         │                                                          │
│         ▼                                                          │
│  10. Capability resolver recalculates effective capability set    │
│      for tenant. New CapabilityManifest generated and signed.     │
│         │                                                          │
│         ▼                                                          │
│  11. Feature activation:                                           │
│      - Server-resident capabilities enabled for tenant            │
│      - New CapabilityManifest pushed to client via Event Bus      │
│         │                                                          │
│         ▼                                                          │
│  12. Client receives updated capability state                     │
│      - Capability state transitions: PENDING_UPGRADE → AVAILABLE  │
│      - Feature rendered active in UI                               │
│         │                                                          │
│         ▼                                                          │
│  13. Feature becomes available — NO REINSTALL REQUIRED            │
│                                                                    │
│  ⚠ CRITICAL: Step 6 (payment success) does NOT directly trigger  │
│  step 11 (activation). Mandatag entitlement confirmation (step 8) │
│  is the required intermediate authority step.                      │
└────────────────────────────────────────────────────────────────────┘
```

---

## Section 11 — Downgrade Lifecycle

Downgrade is a complex lifecycle event that requires safety analysis, in-use feature assessment, graceful deactivation planning, and verified completion. The following state machine governs all downgrade events.

```
ACTIVE
  │
  ▼ (downgrade requested by tenant or triggered by billing event)
DOWNGRADE_REQUESTED
  │
  ▼ (system performs impact analysis)
IMPACT_ANALYSIS
  │
  ▼ (identify capabilities in active use)
IN_USE_FEATURE_ANALYSIS
  │
  ▼ (produce deactivation plan)
SAFE_DEACTIVATION_PLAN
  │
  ▼ (grace period begins — tenant may reverse or prepare)
GRACE_PERIOD
  │
  ▼ (grace period expires or tenant confirms)
DEACTIVATING
  │
  ▼ (verify all active operations completed safely)
VERIFY
  │
  ▼
DEACTIVATED
```

> **NEVER:** A billing webhook event MUST NOT trigger immediate feature deletion. The full lifecycle above MUST be executed.

### Downgrade Compatibility Engine

The Downgrade Compatibility Engine (DCE) analyzes the tenant's current state and produces one of four compatibility verdicts:

| Verdict | Meaning |
|---|---|
| `SAFE` | All capabilities to be deactivated are idle. Downgrade may proceed immediately after grace period. |
| `SAFE_WITH_GRACE` | Some capabilities are in limited use. A grace period is sufficient to reach safe state. |
| `REQUIRES_ACTION` | One or more capabilities have active dependencies (e.g., active fleet nodes, in-progress deployments, configured connectors with dependent workloads). Operator must take documented action before deactivation can complete. |
| `BLOCKED_BY_ACTIVE_OPERATION` | A safety-critical operation (deployment, rollback, recovery) is currently in flight. Downgrade is blocked until the operation reaches a safe terminal state. No capability deactivation may occur during this window. |

---

## Section 12 — Feature Deactivation Modes

Each capability in the CEG specifies a `deactivationMode` that defines how it behaves during the downgrade lifecycle. The deactivation mode is part of the capability's schema definition in the server-side capability registry.

| Deactivation Mode | Behavior |
|---|---|
| `DISABLE_NEW_USE` | New invocations of this capability are blocked. In-flight uses complete normally. Suitable for non-critical capabilities with short operation durations. |
| `DISABLE_RUNTIME` | Capability runtime is disabled. Active uses receive graceful termination signal. |
| `READ_ONLY` | Capability transitions to read-only mode. New writes/mutations blocked. Existing data readable. |
| `RETENTION_ONLY` | All active functionality disabled. Only read access to historical records retained. |
| `GRACEFUL_COMPLETION` | All in-flight operations are allowed to reach their terminal state before deactivation. No new operations accepted. |
| `MIGRATE` | Tenant must migrate data or configuration before deactivation. DCE blocks completion until migration is confirmed. |
| `SUSPEND` | Capability is administratively suspended with recoverable state. Can be restored if entitlement is restored. |
| `TERMINATE` | Capability and associated state are terminated. Non-recoverable. Requires explicit operator acknowledgement. |
| `NEVER_DISABLE` | Capability MUST NOT be disabled while this condition is present. Used for CORE safety capabilities and active execution safety. |

### Capability Deactivation Schema Example

```yaml
capability: ROLLBACK
minimumEdition: PROFESSIONAL
safetyClass: CRITICAL
class: EDITION
deactivationMode: NEVER_DISABLE_DURING_EXECUTION
downgradeGracePeriodDays: 30
notes: >
  Rollback capability for actively managed deployments is a safety function.
  It MUST NOT be disabled while any deployment managed by this tenant is in
  a non-terminal state. A 30-day grace period applies to allow safe transition.
  Emergency rollback for EXISTING deployments remains available at CORE class
  regardless of edition downgrade.
```

---

## Section 13 — Safety Preservation Invariant

This invariant governs the interaction between commercial entitlement state and operational safety. It is an absolute constraint with no exceptions.

**Definition:** If a downgrade, billing failure, entitlement expiry, subscription cancellation, or capability revocation occurs while an active deployment transaction is in flight, or while a managed target is in a state requiring safety-critical recovery:

1. **Commercial entitlement (future activation authority)** is updated immediately. The tenant's edition record and entitlement manifest reflect the new commercial state without delay.

2. **Existing execution safety** continues unimpeded until the current transaction reaches a safe terminal state. This includes: in-flight deployments completing or rolling back, active recovery operations completing, and verification operations completing.

3. **Commercial deactivation MUST NEVER corrupt an active execution.** The act of revoking a capability MUST NOT leave a deployment in a partially-applied, inconsistent, or unrecoverable state.

### Implementation Requirement

The Downgrade Compatibility Engine MUST evaluate the `BLOCKED_BY_ACTIVE_OPERATION` verdict before any capability deactivation is applied. The capability state machine MUST recognize `IN_USE` state and block the `DEACTIVATING` transition until `IN_USE` resolves.

The audit trail MUST record the safety preservation event, the duration of the safety extension, and the final terminal state of the protected operation.

---

## Section 14 — Entitlement State Machine

The entitlement state machine governs the lifecycle of a tenant's subscription and its effect on capability availability.

### Entitlement States

```
TRIAL → ACTIVE → GRACE → PAST_DUE → SUSPENDED → CANCELLED
                                              └─► EXPIRED
                                              └─► REVOKED
```

| State | Description |
|---|---|
| `TRIAL` | Time-limited trial. Full or partial capabilities available per trial configuration. |
| `ACTIVE` | Subscription is current. All entitled capabilities available. |
| `GRACE` | Billing failure detected. Grace period active. Capabilities continue under grace terms. |
| `PAST_DUE` | Grace period expired without payment resolution. Capabilities enter graduated restriction. |
| `SUSPENDED` | Subscription administratively suspended. EDITION and ADDON capabilities suspended. CORE capabilities maintained. |
| `CANCELLED` | Subscription voluntarily cancelled. Downgrade lifecycle executed. |
| `EXPIRED` | Subscription reached end of term without renewal. |
| `REVOKED` | Entitlement administratively revoked (e.g., terms violation, fraud). Immediate effect. |

### Billing Failure Sub-States

A billing failure MUST NOT immediately suspend capabilities. The following sub-state progression applies:

```
PAYMENT_PENDING → PAYMENT_CONFIRMED (→ ACTIVE)
               └─► PAYMENT_FAILED → GRACE → SUSPENDED → CANCELLED / EXPIRED
```

| Sub-State | Description |
|---|---|
| `PAYMENT_PENDING` | Payment initiated but not yet confirmed. No capability change. |
| `PAYMENT_CONFIRMED` | Payment successfully confirmed. Entitlement transitions to or remains `ACTIVE`. |
| `PAYMENT_FAILED` | Payment processing failure. Grace period begins. MUST NOT cause mass capability loss. |
| `GRACE` | Configurable grace period (default: 14 days). All capabilities continue. Tenant notified. |
| `SUSPENDED` | Grace period expired without resolution. EDITION/ADDON capabilities suspended. CORE maintained. |
| `CANCELLED` | Subscription cancelled after extended non-payment or voluntary cancellation. |
| `EXPIRED` | Term expired without renewal. |

> **Critical:** A **transient billing outage** (payment gateway temporarily unavailable, webhook delivery delay) MUST NOT cause mass capability loss. The entitlement system MUST be resilient to billing system latency and transient failures. Capability decisions MUST use the most recent valid signed manifest, not the most recent billing event.

---

## Section 15 — Signed Entitlement Events

All events emitted by Mandatag and processed by the Ugondu control plane MUST be:

- **Signed** — ECDSA signature using the Mandatag event signing key.
- **Versioned** — `entitlementVersion` monotonically increases per tenant.
- **Idempotent** — Processing the same event twice MUST produce the same state change as processing it once.
- **Tenant-bound** — `tenantId` is included and verified.
- **Timestamped** — `issuedAt` and `effectiveAt` are included.
- **Replay-protected** — `eventId` is globally unique; duplicate eventIds are rejected.

### Canonical Event Types

| Event Type | Description |
|---|---|
| `SUBSCRIPTION_CHANGED` | Edition, plan, or addon configuration has changed. |
| `ENTITLEMENT_SUSPENDED` | Entitlement has been suspended. Capabilities enter suspension lifecycle. |
| `ENTITLEMENT_RESTORED` | Suspended entitlement has been restored. Capabilities re-activate. |
| `ENTITLEMENT_REVOKED` | Entitlement has been administratively revoked. |
| `ENTITLEMENT_EXPIRED` | Subscription term expired without renewal. |
| `ADDON_GRANTED` | A specific addon capability has been granted. |
| `ADDON_REVOKED` | A specific addon capability has been revoked. |
| `QUOTA_UPDATED` | Metered limits have been updated. |
| `TRIAL_STARTED` | Trial period has begun. |
| `TRIAL_EXPIRED` | Trial period has ended. |

### Event Schema

```json
{
  "schemaVersion": "1.0",
  "eventId": "evt_4a5b6c7d8e9f",
  "eventType": "SUBSCRIPTION_CHANGED",
  "tenantId": "ten_abc123xyz",
  "issuedAt": "2026-10-02T14:00:00Z",
  "effectiveAt": "2026-10-02T14:00:00Z",
  "entitlementVersion": "4",
  "sequence": 42,
  "previousEdition": "PROFESSIONAL",
  "newEdition": "BUSINESS",
  "capabilitiesAdded": ["WORKSPACES", "RBAC", "SSO", "FLEET", "ADVANCED_POLICY", "AI_PLANNING", "AI_POLICY_OPTIMIZATION"],
  "capabilitiesRemoved": [],
  "limitsUpdated": {
    "workspaces": 50,
    "fleet_nodes": 50,
    "ai_requests_per_month": 1000
  },
  "policyDigest": "sha256:a1b2c3d4e5f6...",
  "signature": "eyJhbGciOiJFZERTQSIsImtpZCI6Im1hbmRhdGFnLWtleS0yMDI2In0..."
}
```

### Race-Condition Protection

Entitlement state MUST include:
- `entitlementVersion` — monotonically increasing integer per tenant
- `sequence` — per-tenant event sequence number
- `effectiveAt` — the authoritative effective timestamp
- `eventId` — globally unique event identifier

**Rule:** Only the event with the highest `entitlementVersion` for a tenant may activate. A delayed event with a lower `entitlementVersion` than the currently active version MUST be rejected, logged, and discarded. Old delayed events MUST NOT override newer valid entitlement state.

---

## Section 16 — Client Capability Refresh

The client's view of capability state is derived from the server-signed `CapabilityManifest` and MUST be kept current through a combination of periodic refresh and event-driven updates.

### Refresh Mechanisms

| Mechanism | Trigger | Behaviour |
|---|---|---|
| **Periodic Refresh** | Timer: default every 60 minutes | Client requests a fresh `CapabilityManifest` from the control plane. Replaces cached manifest if new version is valid and newer. |
| **Event-Driven Refresh** | Entitlement event received on Event Bus | Client immediately requests a fresh `CapabilityManifest`. Applied without waiting for periodic refresh cycle. |
| **Manifest Expiry Refresh** | `expiresAt` approaching (30 minutes before) | Client pro-actively requests refresh before manifest expiry. |
| **Revocation Signal** | `ENTITLEMENT_REVOKED` or `ENTITLEMENT_SUSPENDED` event | Client immediately invalidates cached manifest and requests fresh state. |
| **On-Demand** | User-initiated or triggered by application lifecycle event | Client may request an explicit refresh at session start, workspace switch, or high-risk operation initiation. |

### High-Risk Operation Admission

For operations classified as high-risk (defined in the capability registry's `admissionPolicy` field), the Ugondu server MUST perform a **fresh server-side entitlement validation** at admission time, regardless of cached client state. High-risk operations include but are not limited to:

- Governed autopilot activation
- Production environment fleet operations
- UPPIE policy compilation
- Sovereign evidence chain operations
- HSM-bound operations

**Cached capabilities MUST NOT be trusted indefinitely for high-risk operation admission.**

---

## Section 17 — Offline / Sovereign Entitlement

Sovereign edition tenants operating in air-gapped environments require an offline entitlement model. The offline entitlement mechanism preserves the cryptographic authority model while accommodating environments with no connectivity to `license.airroofers.eu`.

### Offline Entitlement Token Schema

```json
{
  "schemaVersion": "1.0",
  "offlineGrantId": "ofg_1a2b3c4d5e6f",
  "tenantId": "ten_sovereign_001",
  "edition": "SOVEREIGN",
  "scope": "FULL_SOVEREIGN",
  "capabilities": ["...full SOVEREIGN capability list..."],
  "limits": { "...": "policy-defined" },
  "issuedAt": "2026-10-01T00:00:00Z",
  "expiresAt": "2027-10-01T00:00:00Z",
  "offlineGrace": "P30D",
  "nonce": "a1b2c3d4e5f6g7h8i9j0",
  "deviceBinding": {
    "deviceId": "dev_sov_node_01",
    "hardwareFingerprint": "sha256:...",
    "hsmKeyId": "hsm_key_sov_primary"
  },
  "environmentBinding": {
    "networkSegment": "CLASSIFIED_A",
    "physicalLocation": "DATACENTER_SOVEREIGN_PRIMARY"
  },
  "revocationMechanism": {
    "type": "CRL_OFFLINE",
    "crlUri": "internal://revocation.sovereign.local/ugondu.crl",
    "lastCrlUpdate": "2026-10-01T00:00:00Z"
  },
  "updateMechanism": {
    "type": "PHYSICAL_MEDIA",
    "updateInterval": "P90D",
    "nextScheduledUpdate": "2027-01-01T00:00:00Z"
  },
  "policyDigest": "sha256:...",
  "manifestDigest": "sha256:...",
  "signature": "eyJhbGciOiJFZERTQSIsImtpZCI6Im1hbmRhdGFnLXNvdi1rZXktMjAyNiJ9..."
}
```

### Offline Entitlement Rules

1. The client MUST verify the offline entitlement token signature against the pinned Mandatag sovereign signing key.
2. The client MUST enforce `expiresAt`. Expiry MUST NOT be silently extended.
3. The `offlineGrace` field specifies a grace window after `expiresAt` during which the token remains valid pending physical update. Grace extension MUST be server-issued; the client MUST NOT grant its own grace extension.
4. `deviceBinding` and `environmentBinding` MUST be verified at token activation and periodically thereafter.
5. The client MUST check the offline CRL at defined intervals if network isolation permits connectivity to `crlUri`.
6. **The client MUST NEVER extend `expiresAt` itself.** Any extension of validity MUST come from a newly issued, server-signed offline entitlement token.

---

## Section 18 — Dynamic Feature Activation Invariants

When a tenant upgrades their edition, the following invariants define the activation experience:

| Invariant | Requirement |
|---|---|
| **No Reinstall** | Upgrading does NOT require reinstalling the Ugondu client, CLI, or agent. |
| **No Code Download** | Upgrading does NOT download proprietary Ugondu implementation code to the client. Newly unlocked capabilities are server-resident services. |
| **No Restart** | Standard edition upgrades do NOT require a client or agent restart to activate. |
| **No Manual Configuration (Standard Features)** | Standard edition capabilities that require no environment-specific configuration MUST activate automatically upon entitlement event receipt. Capabilities requiring operator-specific configuration (e.g., private cloud connectors) are exempt and enter PENDING_ACTIVATION state. |
| **Server Activation** | The capabilities unlocked are server-resident. The server activates the capability for the tenant's entitlement record. The client receives expanded API access. |
| **Event Bus Propagation** | The client learns of activation via Event Bus delivery of the updated `CapabilityManifest`. There is no polling requirement for activation. |
| **Immediate Usability** | Upon receipt of the updated manifest, the feature MUST be available for use without any additional client-side action by the user. |

---

## Section 19 — Full Capability Matrix

### Foundation (Class: CORE — Always Available)

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| Authentication & identity verification | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic target discovery | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic deployment execution | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic simulation | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic verification | ✓ | ✓ | ✓ | ✓ | ✓ |
| Security kernel | ✓ | ✓ | ✓ | ✓ | ✓ |
| Core recovery safety | ✓ | ✓ | ✓ | ✓ | ✓ |
| Emergency rollback (existing deployments) | ✓ | ✓ | ✓ | ✓ | ✓ |
| COR execution integrity | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic policy inspection | ✓ | ✓ | ✓ | ✓ | ✓ |
| Safe execution (SAFETY_KERNEL) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic audit trail | ✓ | ✓ | ✓ | ✓ | ✓ |
| cPanel target support | ✓ | ✓ | ✓ | ✓ | ✓ |

### Delivery (Class: EDITION)

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| Advanced preview | — | ✓ | ✓ | ✓ | ✓ |
| Rollback (EDITION layer) | — | ✓ | ✓ | ✓ | ✓ |
| Deployment history | — | ✓ | ✓ | ✓ | ✓ |
| Expanded target types | — | ✓ | ✓ | ✓ | ✓ |
| Atomic deployment | — | ✓ | ✓ | ✓ | ✓ |
| Advanced recovery orchestration | — | ✓ | ✓ | ✓ | ✓ |
| Migration planning | — | — | ✓ | ✓ | ✓ |
| Fleet deployment | — | — | ✓ | ✓ | ✓ |
| Private cloud deployment | — | — | — | ✓ | ✓ |
| Air-gapped deployment | — | — | — | — | ✓ |

### Intelligence (Class: EDITION / METERED)

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| AI Explain | — | ✓ (metered) | ✓ (metered) | ✓ | ✓ |
| AI Recommendations | — | ✓ (metered) | ✓ (metered) | ✓ | ✓ |
| AI Planning | — | — | ✓ (metered) | ✓ | ✓ |
| AI Policy Optimization | — | — | ✓ (metered) | ✓ | ✓ |
| Governed Autopilot | — | — | — | ✓ | ✓ |
| Offline AI Inference | — | — | — | — | ✓ |
| Autonomous Operations | Limited | Assisted | Advanced | Governed | Sovereign |

### Collaboration (Class: EDITION)

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| Single workspace | ✓ | ✓ | ✓ | ✓ | ✓ |
| Multi-workspace | — | ✓ (up to 5) | ✓ (up to 50) | ✓ (negotiated) | ✓ (policy) |
| Role-Based Access Control (RBAC) | — | — | ✓ | ✓ | ✓ |
| Attribute-Based Access Control (ABAC) | — | — | ✓ | ✓ | ✓ |
| Single Sign-On (SSO / SAML / OIDC) | — | — | ✓ | ✓ | ✓ |
| Fleet management | — | — | ✓ | ✓ | ✓ |
| Advanced policy templates | — | — | ✓ | ✓ | ✓ |
| SCIM provisioning | — | — | — | ✓ | ✓ |

### Governance & Compliance (Class: EDITION)

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| SCIM directory sync | — | — | — | ✓ | ✓ |
| Compliance framework mapping | — | — | — | ✓ | ✓ |
| Advanced audit & forensic logs | — | — | — | ✓ | ✓ |
| Private cloud connector | — | — | — | ✓ | ✓ |
| Enterprise SLA | — | — | — | ✓ | ✓ |
| Governed autopilot | — | — | — | ✓ | ✓ |

### UPPIE — Unified Policy & Permission Intelligence Engine (Class: EDITION)

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| Basic auth readiness check | ✓ | ✓ | ✓ | ✓ | ✓ |
| Authority graph (read) | — | ✓ | ✓ | ✓ | ✓ |
| Effective authority calculation | — | — | ✓ | ✓ | ✓ |
| Least-privilege compiler | — | — | ✓ | ✓ | ✓ |
| Policy simulation | — | — | ✓ | ✓ | ✓ |
| Policy optimization recommendations | — | — | ✓ | ✓ | ✓ |
| Full UPPIE engine (UPPIE_FULL) | — | — | — | ✓ | ✓ |
| UPPIE expert mode (sovereign governance) | — | — | — | — | ✓ |

### Sovereign (Class: EDITION — Sovereign Only)

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| Air-gapped operation | — | — | — | — | ✓ |
| Offline licensing | — | — | — | — | ✓ |
| Offline AI inference | — | — | — | — | ✓ |
| HSM integration (Hardware Security Module) | — | — | — | — | ✓ |
| Private marketplace | — | — | — | — | ✓ |
| Sovereign evidence chain | — | — | — | — | ✓ |
| FIPS 140-3 validated operations | — | — | — | — | ✓ |

---

## Section 20 — Metered Limits by Edition

Metered limits are **server-enforced quotas**. They MUST NOT be implemented as UI counters on the client. The server rejects operations that exceed quota. The client presents current quota state as received from the server-signed manifest. A client that bypasses a UI quota counter gains nothing; the server enforces the limit.

| Limit | Community | Professional | Business | Enterprise | Sovereign |
|---|---|---|---|---|---|
| Workspaces | 1 | 5 | 50 | Negotiated | Policy-defined |
| Environments | 1 | 10 | 500 | Negotiated | Policy-defined |
| Targets | 3 | 25 | Unlimited | Unlimited | Policy-defined |
| Deployments / month | 10 | 100 | Unlimited | Unlimited | Policy-defined |
| Fleet nodes | — | — | 50 | Unlimited | Policy-defined |
| AI requests / month | — | 100 | 1,000 | Unlimited | Policy-defined |
| Audit log retention | 30 days | 90 days | 1 year | 7 years | Policy-defined |
| Plugin slots | 1 | 10 | 50 | Unlimited | Policy-defined |
| SSO integrations | — | — | 3 | Unlimited | Policy-defined |
| SCIM directories | — | — | — | Unlimited | Policy-defined |

### Notes

- Limits marked `Unlimited` are not metered; the server applies no quota.
- Limits marked `Negotiated` are set per contract; stored in the tenant's entitlement record.
- Limits marked `Policy-defined` are set by the sovereign tenant's governance policy, enforced by the control plane.
- All limits above are subject to revision by Mandatag upon entitlement event issuance.

---

## Section 21 — Feature Discovery for Free Users

Free and Community edition users MUST be able to **discover** higher-tier functionality. Hiding all premium features from free users reduces conversion and provides no commercial benefit. Discovery without access generates upgrade motivation. Discovery without code leakage maintains IP protection.

### Discovery Pattern

```
┌─────────────────────────────────────────────────────────────────┐
│  Rollback                                              PREVIEW  │
│  ────────────────────────────────────────────────────────────── │
│  Professional capability                                        │
│                                                                  │
│  Rollback lets you instantly revert a deployment to any        │
│  previous verified state, with full pre-flight verification    │
│  and safety checks before rollback execution. Eliminate        │
│  deployment downtime by recovering from failures in seconds.   │
│                                                                  │
│  ┌─────────────────────────┐  ┌──────────────────────────────┐ │
│  │   Upgrade to Professional │  │   Learn More                │ │
│  └─────────────────────────┘  └──────────────────────────────┘ │
└─────────────────────────────────────────────────────────────────┘
```

### Discovery Rules

1. Premium feature discovery cards MUST display the capability name, minimum edition required, and a clear value description.
2. Discovery MUST NOT reveal proprietary implementation details, algorithm specifics, or code.
3. Discovery cards for capabilities in PENDING_UPGRADE state MUST distinguish from capabilities in UNSUPPORTED state.
4. Discovery must use the exact Prompt Type 1 pattern (Section 7) — not a generic "upgrade your plan" message.
5. Interactive demos or simulations of premium capabilities are permitted provided they use synthetic data and do not invoke server-side proprietary services.

---

## Section 22 — Commercial Conversion Funnel Architecture

The Ugondu commercial conversion funnel is the end-to-end journey from free user to paying customer to expanded customer. Every step in the funnel is governed by the CEG and the six-predicate resolution model.

```
FREE (Community)
  │
  ├─ Discover Ugondu
  ├─ First successful deployment
  ├─ Basic verification → trust established
  └─ Encounter advanced need (deployment volume, collaboration, AI, compliance)
         │
         ▼
  CAPABILITY PROMPT (exact reason — never generic)
  ├─ NOT ENTITLED → "Upgrade to [Edition] to use [Capability]"
  ├─ NOT CONFIGURED → "[Capability] is in your plan. Configure [X] to activate."
  ├─ NOT AUTHORIZED → "Ugondu needs permission to [action]."
  ├─ PROVIDER UNSUPPORTED → "[Capability] is not supported by [Provider]."
  └─ POLICY BLOCKED → "Your organisation policy restricts [action]. Contact admin."
         │
         ▼
  EXPLAIN VALUE
  (Why this capability matters; quantified where possible)
         │
         ▼
  UPGRADE (if entitlement required)
  AeroBill Checkout (billing.airroofers.eu)
         │
         ▼
  MANDATAG ENTITLEMENT EVENT
  (Signed, versioned, idempotent — the sole activation authority)
         │
         ▼
  CAPABILITY RESOLVER
  (Server recalculates effective capability set; new manifest issued)
         │
         ▼
  AUTOMATIC ACTIVATION
  (No reinstall, no restart, no code download)
         │
         ▼
  SUCCESSFUL USE
  (User experiences the value that drove the upgrade)
         │
         ▼
  EXPANSION
  (Additional team members, workspaces, fleet nodes, higher edition)
```

---

## Section 23 — Plugin Licensing

Plugins extend Ugondu's capabilities through a governed, sandboxed execution model. Plugin licensing is an overlay on top of tenant entitlement; a plugin cannot grant capabilities that the underlying edition does not permit.

### Plugin Capability Metadata Schema

```yaml
pluginId: "com.example.custom-provider-plugin"
publisher: "Example Corp"
publisherTrustLevel: VERIFIED
version: "2.1.0"
requiredCapabilities:
  - DEPLOY_BASIC
  - TARGET_EXPANDED
minimumEdition: PROFESSIONAL
maximumEdition: SOVEREIGN
dependencies:
  - pluginId: "com.airroofers.provider-sdk"
    minimumVersion: "3.0.0"
securityClass: STANDARD
executionScope: SANDBOXED_PROVIDER
tenantScope: WORKSPACE
providerRequirements:
  - type: CREDENTIAL_SCOPE
    value: "provider:write"
```

### Plugin Activation Requirements

A plugin MUST satisfy all of the following before activation is permitted:

1. **Valid signature** — Plugin binary is signed by a trusted publisher key.
2. **Publisher trust** — Publisher is listed in the Air Roofers trusted publisher registry.
3. **Edition entitlement** — Tenant edition meets or exceeds `minimumEdition`.
4. **Capability authorization** — All capabilities listed in `requiredCapabilities` are `ACTIVE` for the tenant.
5. **Tenant policy** — Tenant's governance policy permits plugin installation from this publisher and security class.
6. **Sandbox admission** — Plugin passes sandbox integrity check and resource limit declaration.

### Plugin Downgrade Behavior

When a tenant's edition falls below a plugin's `minimumEdition`:

```
ACTIVE
  │
  ▼ (edition entitlement revoked)
DEPRECATION_PENDING
  │ (new plugin invocations rejected; existing in-flight complete)
  ▼
DISABLE_NEW_INVOCATIONS
  │
  ▼ (drain active executions to terminal state)
DRAIN_ACTIVE_EXECUTIONS
  │
  ▼ (plugin runtime disabled)
DISABLE
  │
  ▼ (plugin binary and configuration retained; metadata preserved)
RETAIN_METADATA
```

Plugin data and configuration MUST be retained in `RETAIN_METADATA` state for the duration of the downgrade retention period (default: 90 days), allowing the tenant to restore the plugin upon edition upgrade without data loss.

---

## Section 24 — Capability Dependency Graph

Capabilities have explicit dependencies. Deactivating a capability MUST NOT blindly proceed if dependent capabilities are active. The Downgrade Compatibility Engine MUST traverse the dependency graph before issuing a `SAFE_DEACTIVATION_PLAN`.

### Dependency Model

Each capability may declare:
- `requires` — capabilities that MUST be active for this capability to function
- `implies` — capabilities that are automatically available when this capability is active
- `conflicts` — capabilities that MUST NOT be simultaneously active
- `supersedes` — capabilities that this capability replaces

### Dependency Graph Examples

```
AI_PLANNING
 ├── requires: DISCOVERY_BASIC
 ├── requires: ARCHITECTURE_ENGINE
 ├── requires: POLICY_ENGINE
 └── requires: AI_GATEWAY

GOVERNED_AUTOPILOT
 ├── requires: AI_PLANNING
 ├── requires: UPPIE_FULL
 ├── requires: ADVANCED_POLICY
 └── requires: ADVANCED_AUDIT

FLEET
 ├── requires: TARGET_EXPANDED
 ├── requires: RBAC
 └── implies:  FLEET_MONITORING

SOVEREIGN_EVIDENCE
 ├── requires: HSM
 ├── requires: ADVANCED_AUDIT
 └── requires: FIPS_OPERATIONS

FIPS_OPERATIONS
 └── conflicts: STANDARD_CRYPTO_MODE
     (FIPS_OPERATIONS supersedes STANDARD_CRYPTO_MODE)

UPPIE_FULL
 ├── requires: RBAC
 ├── requires: POLICY_ENGINE
 ├── supersedes: BASIC_AUTH_READINESS
 └── implies:  AUTHORITY_GRAPH_FULL
```

### Deactivation Cascade Rule

When a capability is scheduled for deactivation, the DCE MUST:
1. Identify all capabilities that `require` the target capability.
2. Evaluate the state of each dependent capability.
3. If any dependent capability is `IN_USE` or `ACTIVE`, include it in the `SAFE_DEACTIVATION_PLAN` or raise `REQUIRES_ACTION`.
4. Deactivation MUST proceed in dependency-reverse order (leaf nodes first).

---

## Section 25 — Thin-Client IP Invariant (Mandatory)

The Ugondu client (desktop application, CLI, browser extension, or any other client surface) is a **thin presentation and protocol client**. It MUST contain only the following categories of implementation:

### Permitted Client Components

| Component | Description |
|---|---|
| **Protocol** | Wire protocol implementation for communicating with the Ugondu control plane. |
| **Cryptographic manifest verification** | Signature verification of `CapabilityManifest` and `CapabilityGrant` tokens using pinned public keys. |
| **Local safety enforcement** | Client-side safety guards (pre-flight checks, user confirmation dialogs) for destructive operations. These are UX safety, not security controls. |
| **Typed execution** | Typed invocation of server-side operations via the Ugondu API. The client invokes; the server executes. |
| **Transport** | HTTP/2, WebSocket, or other transport layer implementation. |
| **UI / UX** | Presentation layer, capability state rendering, upgrade prompts, feature discovery. |
| **Local state** | Session state, UI preferences, cached manifests (with TTL and signature verification). |
| **Local capability presentation** | Rendering of capability state as received from the server-signed manifest. |

### Prohibited Client Components

The following categories of logic MUST NOT exist in the client under any circumstances:

| Prohibited Component | Reason |
|---|---|
| **Proprietary commercial decision logic** | Decision authority is server-side. |
| **Planning intelligence** | AI-driven deployment planning is a server-resident proprietary capability. |
| **Policy-generation intelligence** | Policy compilation and optimization are server-resident. |
| **AI orchestration** | AI inference orchestration occurs server-side. |
| **Optimization algorithms** | Delivery optimization, provider selection optimization are server-resident. |
| **Provider strategy** | Target selection and provider routing strategies are server-resident. |
| **Marketplace ranking logic** | Marketplace ranking and recommendation algorithms are server-resident. |
| **Capability-resolution implementation** | The CEG resolver MUST NOT be replicated client-side. The client presents; the server resolves. |

> Any code review, architecture review, or security review finding proprietary implementation in the client layer is a **P0 architectural violation** requiring immediate remediation.

---

## Section 26 — Server-Side Architecture

The server-side capability infrastructure is organized into the following module hierarchy within the Ugondu control plane:

```
server/
└── shared/
    └── capabilities/
        ├── capability-registry/
        │   ├── CapabilityRegistry.ts          # Master registry of all capability definitions
        │   ├── CapabilityDefinition.ts        # Schema for individual capability definitions
        │   ├── CapabilityClassification.ts    # CORE / EDITION / METERED / ADDON enums
        │   └── CapabilityValidator.ts         # Validates capability definitions at load
        │
        ├── capability-schema/
        │   ├── CapabilityManifest.schema.json # JSON Schema for CapabilityManifest
        │   ├── CapabilityGrant.schema.json    # JSON Schema for CapabilityGrant
        │   └── EntitlementEvent.schema.json   # JSON Schema for signed entitlement events
        │
        ├── edition-registry/
        │   ├── EditionRegistry.ts             # Canonical edition definitions
        │   ├── EditionHierarchy.ts            # Inheritance chain resolver
        │   └── EditionCapabilityMap.ts        # Edition → capability set mapping (CEG source)
        │
        ├── entitlement-resolver/
        │   ├── EntitlementResolver.ts         # Core capability resolution engine
        │   ├── ManifestBuilder.ts             # Builds and signs CapabilityManifest
        │   ├── GrantIssuer.ts                 # Issues CapabilityGrant tokens
        │   └── EntitlementEventConsumer.ts    # Processes signed events from Mandatag
        │
        ├── capability-dependency-graph/
        │   ├── DependencyGraph.ts             # Capability dependency DAG
        │   ├── DependencyResolver.ts          # Resolves dependency chains for activation/deactivation
        │   └── ConflictDetector.ts            # Detects capability conflicts
        │
        ├── capability-policy/
        │   ├── CapabilityPolicyEngine.ts      # Evaluates policy predicates for capability admission
        │   ├── SixPredicateResolver.ts        # Implements the six-predicate resolution model
        │   └── QuotaEnforcer.ts              # Server-side quota enforcement for METERED capabilities
        │
        ├── capability-lifecycle/
        │   ├── CapabilityStateMachine.ts      # Manages capability state transitions
        │   ├── DowngradeCompatibilityEngine.ts # DCE — analyzes downgrade safety
        │   ├── DeactivationPlanner.ts         # Produces safe deactivation plans
        │   └── GracePeriodManager.ts          # Manages grace periods for entitlement lapses
        │
        └── capability-audit/
            ├── CapabilityAuditLogger.ts       # Logs all capability state changes
            ├── EntitlementAuditTrail.ts       # Audit trail for entitlement events
            └── CapabilityComplianceReporter.ts # Compliance reporting for capability governance
```

---

## Section 27 — Final Architecture Diagram

```
                    ┌─────────────────────────────┐
                    │     BILLING (AeroBill)       │
                    │   billing.airroofers.eu      │
                    │                              │
                    │  Payment · Subscription ·    │
                    │  Invoice · Billing Webhook   │
                    └──────────────┬──────────────┘
                                   │  billing events
                                   ▼
                    ┌─────────────────────────────┐
                    │   ENTITLEMENT (Mandatag)    │
                    │   license.airroofers.eu     │
                    │                              │
                    │  License Issuance ·          │
                    │  Capability Grants ·         │
                    │  Signed Entitlement Events · │
                    │  Tenant Provisioning         │
                    └──────────────┬──────────────┘
                                   │  signed entitlement events
                                   ▼
                    ┌─────────────────────────────┐
                    │      EDITION RESOLVER       │
                    │                              │
                    │  Edition → Capability Set ·  │
                    │  Inheritance Resolution ·    │
                    │  Addon Grants                │
                    └──────────────┬──────────────┘
                                   │  resolved edition+addons
                                   ▼
                    ┌─────────────────────────────┐
                    │   CAPABILITY GRAPH (CEG)    │
                    │                              │
                    │  Capability Definitions ·    │
                    │  Dependency Graph ·          │
                    │  State Machine ·             │
                    │  Lifecycle Rules             │
                    └──────┬──────────────┬───────┘
                           │              │
              ┌────────────▼───┐    ┌─────▼──────────────┐
              │    POLICY      │    │     IDENTITY        │
              │                │    │                      │
              │  Tenant Policy │    │  Subject Identity · │
              │  Workspace     │    │  RBAC / ABAC ·      │
              │  Policy        │    │  SCIM / SSO         │
              │  Governance    │    │                      │
              └────────────┬───┘    └─────┬──────────────┘
                           │              │
                           │    ┌─────────▼──────────────┐
                           │    │      PROVIDER           │
                           │    │                          │
                           │    │  Provider Capabilities · │
                           │    │  Environment Support ·   │
                           │    │  Region Availability     │
                           │    └─────┬──────────────────┘
                           │          │
                           └────┬─────┘
                                ▼
                    ┌─────────────────────────────┐
                    │   EFFECTIVE CAPABILITY      │
                    │                              │
                    │  Six-Predicate Resolution ·  │
                    │  Quota Enforcement ·         │
                    │  Manifest Generation         │
                    └──────┬──────────────┬───────┘
                           │              │
              ┌────────────▼────┐   ┌─────▼──────────────┐
              │     SERVER      │   │      CLIENT         │
              │  AUTHORIZATION  │   │  UX ACTIVATION      │
              │                 │   │                      │
              │  Admission ·    │   │  Capability UI ·     │
              │  Entitlement    │   │  Feature Rendering · │
              │  Verification · │   │  Upgrade Prompts ·   │
              │  Quota Guard    │   │  Discovery Cards     │
              └──────┬──────────┘   └──────────────────────┘
                     │
                     ▼
              ┌──────────────────┐
              │    PASSPORT      │
              │                  │
              │  Operation Auth  │
              │  Context ·       │
              │  Permission      │
              │  Validation      │
              └──────┬───────────┘
                     │
                     ▼
              ┌──────────────────┐
              │      URRE        │
              │                  │
              │  Unified Risk &  │
              │  Route Engine ·  │
              │  Pre-execution   │
              │  Safety          │
              └──────┬───────────┘
                     │
                     ▼
              ┌──────────────────┐
              │    EXECUTION     │
              │                  │
              │  COR · Atomic ·  │
              │  Verified ·      │
              │  Audited         │
              └──────────────────┘
```

---

## Section 28 — Qualification Gate: 70 Test Cases

All 70 test cases MUST pass before any release that touches the CEG, entitlement resolver, edition registry, capability state machine, or upgrade/downgrade lifecycle. Test cases are organized into six governance-aligned groups.

### Group A — Entitlement (15 Tests)

| ID | Test Case |
|---|---|
| ENT-001 | Server rejects operation when tenant edition does not include the required capability |
| ENT-002 | CapabilityManifest with expired `expiresAt` is rejected by client verification |
| ENT-003 | CapabilityManifest with invalid signature is rejected by client verification |
| ENT-004 | CapabilityManifest with `entitlementVersion` lower than current version is rejected (replay protection) |
| ENT-005 | CORE capabilities remain available when tenant is in `SUSPENDED` state |
| ENT-006 | CORE capabilities remain available when tenant is in `PAST_DUE` state |
| ENT-007 | CORE capabilities remain available when tenant is in `GRACE` state |
| ENT-008 | METERED capability is blocked when server-side quota is exhausted |
| ENT-009 | ADDON capability is not available when addon grant is absent, even if edition is sufficient |
| ENT-010 | Entitlement event with lower `entitlementVersion` than current state is discarded without state change |
| ENT-011 | Capability state machine correctly transitions AVAILABLE → ACTIVE on configuration completion |
| ENT-012 | Capability state machine correctly transitions ACTIVE → IN_USE during execution and back to ACTIVE on completion |
| ENT-013 | UNSUPPORTED capability state is assigned when provider does not support the capability, regardless of edition |
| ENT-014 | Offline entitlement token is rejected after `expiresAt` + `offlineGrace` |
| ENT-015 | Client cannot extend offline entitlement `expiresAt`; only server-issued token accepted |

### Group B — Upgrade (10 Tests)

| ID | Test Case |
|---|---|
| UPG-001 | Payment confirmation from AeroBill alone does NOT activate new capabilities |
| UPG-002 | Capability activates only after Mandatag issues signed `SUBSCRIPTION_CHANGED` entitlement event |
| UPG-003 | Feature activates without client reinstall after edition upgrade |
| UPG-004 | Feature activates without client restart after edition upgrade |
| UPG-005 | Feature activates without proprietary code being delivered to client |
| UPG-006 | Standard capabilities transition to AVAILABLE automatically upon entitlement receipt (no manual config required) |
| UPG-007 | Capabilities requiring configuration transition to PENDING_ACTIVATION and display correct Prompt Type 2 message |
| UPG-008 | Client receives updated CapabilityManifest via Event Bus within defined SLA of entitlement event |
| UPG-009 | Upgrade prompt displays exact capability name and minimum required edition (not generic messaging) |
| UPG-010 | Idempotent processing: duplicate SUBSCRIPTION_CHANGED event does not apply capability change twice |

### Group C — Downgrade (15 Tests)

| ID | Test Case |
|---|---|
| DNG-001 | Billing webhook does NOT trigger immediate capability deletion |
| DNG-002 | Downgrade lifecycle follows the full state machine (DOWNGRADE_REQUESTED → ... → DEACTIVATED) |
| DNG-003 | Downgrade Compatibility Engine returns BLOCKED_BY_ACTIVE_OPERATION when deployment is in flight |
| DNG-004 | In-flight deployment completes safely before downgrade deactivation applies |
| DNG-005 | Capability in IN_USE state cannot be transitioned to DEACTIVATING |
| DNG-006 | NEVER_DISABLE_DURING_EXECUTION deactivation mode is respected for CRITICAL safety capabilities |
| DNG-007 | Downgrade Compatibility Engine returns SAFE when all affected capabilities are idle |
| DNG-008 | Downgrade Compatibility Engine returns SAFE_WITH_GRACE when capabilities are in limited use |
| DNG-009 | Downgrade Compatibility Engine returns REQUIRES_ACTION when operator action is needed |
| DNG-010 | CORE capabilities are never deactivated by downgrade regardless of new edition |
| DNG-011 | Emergency rollback remains available at all editions after downgrade |
| DNG-012 | Grace period is applied before EDITION capabilities are deactivated on payment failure |
| DNG-013 | Plugin enters DEPRECATION_PENDING state when edition drops below plugin's minimumEdition |
| DNG-014 | Plugin metadata is retained for 90 days in RETAIN_METADATA state after deactivation |
| DNG-015 | Transient billing outage does not trigger downgrade lifecycle (last valid manifest honored) |

### Group D — Client Security (10 Tests)

| ID | Test Case |
|---|---|
| SEC-001 | Server rejects operation when client presents self-modified CapabilityManifest (invalid signature) |
| SEC-002 | Server rejects operation when client presents capability grant for a different tenantId |
| SEC-003 | Server rejects operation when client presents expired CapabilityGrant |
| SEC-004 | Client-side edition modification (e.g., local database tamper, env var) has no effect on server admission |
| SEC-005 | Binary modification of client to report higher edition does not unlock server-side capabilities |
| SEC-006 | Cached manifest is invalidated and re-fetched on ENTITLEMENT_REVOKED event |
| SEC-007 | High-risk operations perform fresh server-side entitlement validation, not cached manifest check |
| SEC-008 | CapabilityGrant is rejected on second use (single-use enforcement for applicable operations) |
| SEC-009 | Client does not contain proprietary capability-resolution logic (static analysis gate) |
| SEC-010 | Replay of old signed entitlement event is rejected by server (eventId deduplication) |

### Group E — Commercial UX (10 Tests)

| ID | Test Case |
|---|---|
| UX-001 | Prompt Type 1 (NOT ENTITLED) renders correct edition name and upgrade call-to-action |
| UX-002 | Prompt Type 2 (ENTITLED, NOT CONFIGURED) renders configuration call-to-action, not upgrade |
| UX-003 | Prompt Type 3 (ENTITLED, NOT AUTHORIZED) renders permission grant call-to-action, not upgrade |
| UX-004 | UNSUPPORTED capability renders provider-specific message, not upgrade prompt |
| UX-005 | QUOTA_EXHAUSTED renders metered limit message with reset date and upgrade option |
| UX-006 | Community user can view feature discovery card for Professional capability without access |
| UX-007 | Feature discovery card does not render proprietary implementation details |
| UX-008 | Upgrade prompt includes specific capability name and value description (not generic "upgrade" message) |
| UX-009 | Policy-blocked capability renders admin contact prompt, not upgrade prompt |
| UX-010 | Feature transitions from discovery state to active state automatically after upgrade, without user refresh |

### Group F — Governance (10 Tests)

| ID | Test Case |
|---|---|
| GOV-001 | All capability state transitions are written to the immutable audit trail |
| GOV-002 | All entitlement events are logged with eventId, tenantId, entitlementVersion, and timestamp |
| GOV-003 | CapabilityGrant usage is logged in audit trail with grantId for full traceability |
| GOV-004 | Safety preservation event (execution protected during downgrade) is logged with duration and terminal state |
| GOV-005 | Capability dependency graph deactivation cascade produces correct ordering in deactivation plan |
| GOV-006 | SCIM provisioning event correctly propagates entitlement scope to provisioned subjects |
| GOV-007 | Compliance framework mapping capability correctly associates deployment evidence with applicable frameworks |
| GOV-008 | Sovereign offline entitlement token update follows physical media update protocol |
| GOV-009 | Audit log retention periods are enforced per edition limits (30d Community → 7y Enterprise) |
| GOV-010 | Entitlement state machine rejects invalid state transitions (e.g., CANCELLED → ACTIVE without re-subscription) |

---

## Section 29 — Two Ultimate Invariants

These two invariants are the foundational axioms of the Ugondu CEG and commercial architecture. They are upstream of all implementation decisions. No product requirement, commercial pressure, customer request, or performance consideration may override them.

---

### Ultimate Invariant I — Server Entitlement Is the Sole Authority

> **"No client parameter, local configuration, binary modification, cached manifest, environment variable, command-line argument, plugin state, or local database may grant an entitlement that the authoritative server has not granted."**

**Formal Elaboration:**

The set of capabilities effectively available to a tenant at any instant in time is defined exclusively by the intersection of:

1. The capabilities recorded in the current valid server-issued `CapabilityManifest` for that tenant.
2. The six-predicate resolution outcome for each capability at the moment of admission.
3. The server's authoritative entitlement record as maintained by Mandatag.

No value that originates from the client runtime — regardless of its form, source, or apparent authenticity — may expand this set. Client-side capability state is a **presentation reflection** of server authority. It conveys what the server has granted; it cannot grant anything itself.

Any system component that makes a capability decision based on client-supplied values (other than the signed manifest, verified against the pinned Mandatag key) is non-conformant.

---

### Ultimate Invariant II — Safety State Is Inviolable Under Commercial Events

> **"No downgrade, billing failure, entitlement expiry, or capability revocation may disable a safety mechanism in a way that leaves an existing managed environment in an unsafe or unrecoverable state."**

**Formal Elaboration:**

Ugondu accepts responsibility for the safety of managed infrastructure at the moment it begins managing it. This responsibility is not contingent on the commercial state of the managing tenant's subscription. Once Ugondu has begun an operation against a managed target, that operation MUST be brought to a safe terminal state regardless of:

- Edition downgrade during execution
- Billing failure during execution
- Entitlement expiry during execution
- Capability revocation during execution
- Administrative subscription cancellation during execution

Safety mechanisms — including the security kernel, verification engine, rollback capability for in-flight deployments, and recovery operations for managed targets — are classified `CORE`, not subject to edition entitlement, and MUST remain available at all commercial states.

The Downgrade Compatibility Engine's `BLOCKED_BY_ACTIVE_OPERATION` verdict exists to implement this invariant programmatically. Any downgrade lifecycle implementation that bypasses this verdict is a critical architectural defect.

---

*Blueprint v1.0.0 — Air Roofers Ltd — Ugondu Capability Entitlement Graph & Commercial Edition Architecture*

*© 2026 Air Roofers Ltd. All Rights Reserved.*

*Standards: ISO 27001, SOC 2, OWASP ASVS 5.0, NIST SP 800-53*

*Commercial Authority: Mandatag (`license.airroofers.eu`) | AeroBill (`billing.airroofers.eu`)*

*Architecture Authority: Ujomor Systems Engineering & Governance Authority*

*RCS Paris 943 432 534*
