# Ugondu Capability Entitlement Graph (CEG) — Controlled Specification Extract

**Specification ID:** UG-CEG-001  
**Extract version:** 1.0.0  
**Source blueprint:** `ugondu_capability_entitlement_blueprint_v1_2026-10-02.md`, Blueprint v1.0 dated 2026-10-02  
**Source sections:** Section 2 (edition hierarchy), Section 19 (capability matrix), Section 20 (metered limits)  
**Product:** Ugondu  
**Status:** Version-controlled specification extract; changes require CEG governance review.

## Authority and scope

This file versions the authoritative edition hierarchy and the complete Section 19 and Section 20 material supplied from the local engineering blueprint for repository-level review, parity testing and implementation. The original 1,670-line blueprint remains the source document until its complete, approved transfer into a canonical repository is completed. This extract does not claim to reproduce Sections 1–18 or any other material not included here.

The CEG defines technical capability eligibility and quotas only. It does **not** define prices, billing plans, currency, subscription validity, discounts, commercial approval or payment terms. Those remain under the central AeroBill and Mandatag authorities.

## 1. Canonical edition hierarchy

`COMMUNITY (1) → PROFESSIONAL (2) → BUSINESS (3) → ENTERPRISE (4) → SOVEREIGN (5)`

- The five editions are distinct ranked identities. ENTERPRISE must never be collapsed into SOVEREIGN.
- OEM and MSP are commercial overlays on BUSINESS, ENTERPRISE or SOVEREIGN; they are not ranked editions.
- DEVELOPER maps to COMMUNITY.
- FREE is retained only as a deprecated compatibility alias for COMMUNITY.

## 2. Section 19 — Full capability matrix

### 2.1 Foundation — CORE, always available

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|:---:|:---:|:---:|:---:|:---:|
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
| Safe execution (`SAFETY_KERNEL`) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Basic audit trail | ✓ | ✓ | ✓ | ✓ | ✓ |
| cPanel target support | ✓ | ✓ | ✓ | ✓ | ✓ |

### 2.2 Delivery — EDITION

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|:---:|:---:|:---:|:---:|:---:|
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

### 2.3 Intelligence — EDITION / METERED

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|:---:|:---:|:---:|:---:|:---:|
| AI Explain | — | ✓ (metered) | ✓ (metered) | ✓ | ✓ |
| AI Recommendations | — | ✓ (metered) | ✓ (metered) | ✓ | ✓ |
| AI Planning | — | — | ✓ (metered) | ✓ | ✓ |
| AI Policy Optimization | — | — | ✓ (metered) | ✓ | ✓ |
| Governed Autopilot | — | — | — | ✓ | ✓ |
| Offline AI Inference | — | — | — | — | ✓ |
| Autonomous Operations | Limited | Assisted | Advanced | Governed | Sovereign |

### 2.4 Collaboration — EDITION

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|:---:|:---:|:---:|:---:|:---:|
| Single workspace | ✓ | ✓ | ✓ | ✓ | ✓ |
| Multi-workspace | — | ✓ (up to 5) | ✓ (up to 50) | ✓ (negotiated) | ✓ (policy) |
| Role-Based Access Control (RBAC) | — | — | ✓ | ✓ | ✓ |
| Attribute-Based Access Control (ABAC) | — | — | ✓ | ✓ | ✓ |
| Single Sign-On (SSO / SAML / OIDC) | — | — | ✓ | ✓ | ✓ |
| Fleet management | — | — | ✓ | ✓ | ✓ |
| Advanced policy templates | — | — | ✓ | ✓ | ✓ |
| SCIM provisioning | — | — | — | ✓ | ✓ |

### 2.5 Governance & Compliance — EDITION

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|:---:|:---:|:---:|:---:|:---:|
| SCIM directory sync | — | — | — | ✓ | ✓ |
| Compliance framework mapping | — | — | — | ✓ | ✓ |
| Advanced audit & forensic logs | — | — | — | ✓ | ✓ |
| Private cloud connector | — | — | — | ✓ | ✓ |
| Enterprise SLA | — | — | — | ✓ | ✓ |
| Governed autopilot | — | — | — | ✓ | ✓ |

### 2.6 UPPIE — Unified Policy & Permission Intelligence Engine — EDITION

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|:---:|:---:|:---:|:---:|:---:|
| Basic auth readiness check | ✓ | ✓ | ✓ | ✓ | ✓ |
| Authority graph (read) | — | ✓ | ✓ | ✓ | ✓ |
| Effective authority calculation | — | — | ✓ | ✓ | ✓ |
| Least-privilege compiler | — | — | ✓ | ✓ | ✓ |
| Policy simulation | — | — | ✓ | ✓ | ✓ |
| Policy optimization recommendations | — | — | ✓ | ✓ | ✓ |
| Full UPPIE engine (`UPPIE_FULL`) | — | — | — | ✓ | ✓ |
| UPPIE expert mode (sovereign governance) | — | — | — | — | ✓ |

### 2.7 Sovereign — EDITION, Sovereign only

| Capability | Community | Professional | Business | Enterprise | Sovereign |
|---|:---:|:---:|:---:|:---:|:---:|
| Air-gapped operation | — | — | — | — | ✓ |
| Offline licensing | — | — | — | — | ✓ |
| Offline AI inference | — | — | — | — | ✓ |
| HSM integration (Hardware Security Module) | — | — | — | — | ✓ |
| Private marketplace | — | — | — | — | ✓ |
| Sovereign evidence chain | — | — | — | — | ✓ |
| FIPS 140-3 validated operations | — | — | — | — | ✓ |

## 3. Section 20 — Metered limits by edition

| Limit | Community | Professional | Business | Enterprise | Sovereign |
|---|---:|---:|---:|---|---|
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

### 3.1 Normative quota semantics

The runtime representation is a tagged union, not an overloaded number, `null`, `Infinity` or string sentinel:

- `LIMITED(value)`: a non-negative integer cap.
- `UNLIMITED`: no edition-specific cap; global safety/fair-use controls still apply.
- `NEGOTIATED`: requires an approved contract-bound limit and approval reference.
- `POLICY_DEFINED`: requires a signed, verified sovereign policy resolution and digest.
- `NOT_INCLUDED`: the edition does not include the entitlement.

Unresolved `NEGOTIATED` and `POLICY_DEFINED` values fail closed. They must never be interpreted as unlimited. A dash in the matrix maps to `NOT_INCLUDED`, not a free unlimited value.

Audit retention is represented separately as a fixed ISO-8601 duration or `POLICY_DEFINED`. It is not a count quota.

Operational safeguards such as concurrent pipeline and worker ceilings are not defined by this Section 20 table. They remain separately governed operational guardrails and must not be silently substituted for CEG quotas.

## 4. Runtime implementation and qualification boundary

The repository implementation exposes the Section 19 entitlement eligibility matrix and Section 20 typed quota model. Eligibility is not implementation certification: a capability can be entitled by edition while remaining unavailable for release until its actual implementation, integration, security, physical-device/provider and operational qualification gates pass.

Mandatag remains the entitlement issuer and verifier. AeroBill remains the commercial billing and invoicing authority. Ugondu must not issue local licenses, infer commercial approval, create product-local invoices or activate an unapproved commercial plan.

## 5. Change control

Changes to edition identity, rank, capability eligibility, quota semantics or retention require:
1. An approved change to this CEG specification.
2. Synchronized runtime, registry, API-schema and documentation updates.
3. Positive and negative regression tests, including fail-closed unresolved-quota cases.
4. Mandatag contract compatibility evidence where signed manifests are affected.
5. Cross-product impact analysis for shared services.
6. Independent review and candidate-bound COR evidence.

