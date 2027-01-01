# Ugondu Editions and Capability Governance

**Catalogue version:** 1.2.0  
**Catalogue timestamp:** 2027-01-01T17:26:01.630Z  
**Canonical editions:** Community, Professional, Business, Enterprise, Sovereign (Government-only)

The public, crawlable 183-row matrix is published at [ugondu.airroofers.eu/editions/](https://ugondu.airroofers.eu/editions/) and the machine-readable source is [edition-capabilities.json](https://ugondu.airroofers.eu/edition-capabilities.json).

## Capability inventory

- Total catalogue rows: **183**
- Ugondu native runtime capabilities: **60**
- Central AeroBill/Mandatag edition entitlements: **18**
- Akpati Media Manager integration capabilities: **83**
- Akpati Extension / WordPress connector scope items: **22** (not currently included in any Ugondu edition)
- Akpati assurance controls: **3**
- Akpati assurance programmes: **6**

## Canonical editions

1. **Community** — foundational capabilities and entry-level deployment workflows.
2. **Professional** — professional deployment and media intelligence capabilities.
3. **Business** — workflow, knowledge and collaboration capabilities.
4. **Enterprise** — advanced governance, trust, enterprise and forensic capabilities.
5. **Sovereign** — Government-only sovereign and air-gapped capability profile.

The Sovereign edition is restricted to the Government legal class. Edition checkmarks mean entitlement eligibility, not provider production qualification or third-party runtime certification. The 18 central entitlement rows are distinct from the 60 native runtime capabilities and 83 Akpati Media Manager capability rows.

## Central platform edition entitlements

The matrix separately lists 18 commercial entitlement controls sourced from the canonical platform-core/AeroBill product catalogue: advanced reports, API access, audit export, audit logs, basic reports, community support, cross-agency governance, custom retention, integrations, policy controls, priority support, sovereign data residency, sovereign key control, SSO federation, standard support, team management, workflow automation and workspace access. These rows document edition eligibility and Mandatag entitlement mapping only; they do not prove that a provider adapter or connected service is production-qualified.

## Akpati Media Manager

The catalogue individually lists asset ingestion, two-phase uploads, SHA-256 deduplication, EXIF/IPTC metadata, transformations, asset lifecycle, folders, smart albums, version history, recycle/restore, cloud storage adapters, preview/CDN, RBAC, audit events, bulk operations, REST/GraphQL, AI scene/object recognition, multilingual OCR, speech-to-text, video keyframes, visual similarity, captioning, accessibility, knowledge graphs, workflows, collaboration, provenance, enterprise connectors, analytics, rights/ownership, DRP/DRX, storage mobility, security, forensics, visual memory, trust and sovereign policy capabilities.

The Akpati source commit audited for this catalogue is `d9c720269ac044a2b051ad5f51a5b3daf06f0d2b`. Its capability manifest marks the named phases FROZEN_VERIFIED and its policy registry marks six policy capabilities CERTIFIED internally. Those labels do not establish Ugondu COR certification or independently prove production runtime qualification. The Akpati README and backlog contain status discrepancies/open work and must be reconciled before external production claims.

## Akpati Extension / WordPress connector scope

The WordPress connector and generic extension domain are listed separately with no edition checkmarks. Source inspection found:
- WordPress plugin bootstrap is a scaffold.
- WordPress provider initialize/fetchLatest/shutdown are no-op or empty-result paths.
- Attachment validation, metadata extraction, canonical mapping, upload-event mapping and HMAC-SHA256 webhook verification have source implementations.
- Extension signature validation is currently a signature-presence check, not cryptographic verification.
- Dependency, permission and resource-limit metadata is declared, but runtime enforcement is not evidenced.
- Execution profiling is declared in the connector manifest but implementation was not found.

These items are not currently included in Ugondu editions and must not be marketed as production-ready integrations.

## Pricing and entitlements

- **Billing/pricing:** AeroBill server catalogue. The Ugondu site fetches live prices, currency, billing intervals and checkout URLs from the server. No local static amount or checkout fallback is permitted.
- **Licensing/entitlements:** Mandatag signed entitlement authority.
- **Qualification:** Provider and Akpati runtime stages remain separately evidence-gated.

## Source references

- [Akpati PRODUCT_CAPABILITIES.yaml](https://github.com/Chicitadel/akpati/blob/d9c720269ac044a2b051ad5f51a5b3daf06f0d2b/PRODUCT_CAPABILITIES.yaml)
- [Akpati Media README](https://github.com/Chicitadel/akpati/blob/d9c720269ac044a2b051ad5f51a5b3daf06f0d2b/domains/media/src/README.md)
- [Akpati capability policy registry](https://github.com/Chicitadel/akpati/blob/d9c720269ac044a2b051ad5f51a5b3daf06f0d2b/domains/media/src/commerce/capability-policy.registry.ts)
- [Akpati PRODUCT_BACKLOG.md](https://github.com/Chicitadel/akpati/blob/d9c720269ac044a2b051ad5f51a5b3daf06f0d2b/PRODUCT_BACKLOG.md)
- [Ugondu CEG matrix](https://github.com/Chicitadel/ugondu/blob/593def222882e7a63c1f488ba1b7dfc86030a48c/server/capabilities/src/edition-registry/CegCapabilityMatrix.ts)
