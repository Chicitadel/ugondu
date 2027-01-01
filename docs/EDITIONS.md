# Ugondu Editions and Capability Governance

**Catalogue version:** 1.2.1  
**Catalogue timestamp:** 2027-01-01T18:45:00.000Z  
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

The Akpati mainline source commit audited for this catalogue is `d9c720269ac044a2b051ad5f51a5b3daf06f0d2b`. Its historical July 2026 capability manifest marked the named phases `FROZEN_VERIFIED` while its Media README and `PRODUCT_BACKLOG.md` contained status discrepancies; those three records have been reconciled on [Akpati PR #41 commit `9741a5fae2f78ab2a47bf7b9c1a652848ec84b77`](https://github.com/Chicitadel/akpati/commit/9741a5fae2f78ab2a47bf7b9c1a652848ec84b77) to distinguish source-implemented modules from open production runtime and physical-device qualification gates. Those labels do not establish Ugondu COR certification or independently prove production runtime qualification.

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

- [Akpati PRODUCT_CAPABILITIES.yaml (mainline)](https://github.com/Chicitadel/akpati/blob/d9c720269ac044a2b051ad5f51a5b3daf06f0d2b/PRODUCT_CAPABILITIES.yaml)
- [Akpati Media README (mainline)](https://github.com/Chicitadel/akpati/blob/d9c720269ac044a2b051ad5f51a5b3daf06f0d2b/domains/media/README.md)
- [Akpati capability policy registry](https://github.com/Chicitadel/akpati/blob/d9c720269ac044a2b051ad5f51a5b3daf06f0d2b/domains/media/src/commerce/capability-policy.registry.ts)
- [Akpati PRODUCT_BACKLOG.md (reconciled on PR #41)](https://github.com/Chicitadel/akpati/blob/9741a5fae2f78ab2a47bf7b9c1a652848ec84b77/PRODUCT_BACKLOG.md)
- [Ugondu CEG matrix](https://github.com/Chicitadel/ugondu/blob/cor/ugondu-final-release-qualification-2026-12-31/server/capabilities/src/edition-registry/CegCapabilityMatrix.ts)
