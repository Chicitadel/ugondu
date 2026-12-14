<!--
/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : COR Release-Coupled Documentation Governance (Section 6D)
 * File           : UGONDU_DOCUMENTATION_IMPACT_REGISTER.md
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-13
 * Last Modified  : 2026-12-13
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Standards      : AR-GOV-EXEC-001 v1.4.0 / AR-DOC-COR-001 v1.0.0 / AR-DOC-COVERAGE-001 v1.0.0
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
-->

# Ugondu Product Documentation Onboarding & Section 6D Impact Register

**Register ID:** `UG-DOC-IMPACT-001`  
**Product ID & Canonical Name:** `ugondu` — **Ugondu — Universal Delivery Operating System**  
**Normative Authorities:** `AR-GOV-EXEC-001` v1.4.0 (Section 6D), `AR-GOV-UX-001` v1.0.2, `AR-DOC-COR-001` v1.0.0 (Sections 4 & 7.7), `AR-DOC-COVERAGE-001` v1.0.0, `AR-GOV-COR-001` v1.0.0  
**Execution ID:** `AR-EXEC-UGONDU-20261213-SECTION-6D-RECONCILIATION-10`  
**Overall Section 6D Gate Disposition:** **`BLOCKED` (`UPDATED` in repository; independent human reviewer sign-off, candidate-build `UG-001..UG-012` visual captures, public `support.airroofers.eu` publication, and central `AR-DOC-COVERAGE-001` promotion remain open)**

---

## 1. Product Onboarding Evidence (`AR-DOC-COVERAGE-001` Items 1–10)

| # | Onboarding Requirement | Verified Ugondu Record |
|---:|---|---|
| **1** | **Canonical repository, branches & roots** | Repository: `https://github.com/Chicitadel/ugondu` (`D:\ujomor-platform\products\ugondu`); Default branch: `main`; Active qualification branch: `fix/root-bootstrap-lease-expiry-safety-2026-12-11` (Draft PR `#86` -> `feat/universal-bootstrap-preflight-closure-2026-12-10` PR `#85`); Source roots: `client/` (Go CLI), `server/` (9 npm workspaces), `scripts/`, `.governance/`; Docs root: `docs/` and `README.md`. |
| **2** | **Product COR & architecture authorities** | `AR-GOV-COR-001` v1.0.0, `.governance/policies/no-production-stubs.yml` (`UG-COR-NO-STUBS-001`), `docs/uplm/UPLM_ADR.md`, `docs/uplm/UPLM_BASELINE.md`, `docs/cor/CERTIFICATION_BOUNDARIES.yaml`, `.governance/platform/bootstrap/universal-bootstrap-bundle.json`. |
| **3** | **Current build/version & baseline commit** | `@airroofers/ugondu-platform@1.0.0` (`node v24.17.0`, `npm 11.21.3`), Go thin-client `v1.0.0`, Universal Bootstrap Bundle `schema_version: 1.0.0` (`74` required signed artifacts, `34` entrypoints, `14` standalone runtime files; `sourceManifestDigest: 92ff679fed0cacf23fedf3a50c380066bd79f27317e42172282795d1251f4fe7`, `runtimeManifestDigest: bb8dc8b061ffbef2ba178e30719f12ac6e22557f988e31222b69297d0e709856`), synchronized from `7717928a4e7f66662bdcc2f72f2c76fb21c658ba`. |
| **4** | **Existing documentation & publication target** | Root overview: [`README.md`](../../README.md); Operator/developer guides: [`docs/guides/01-contributor-guide.md`](../guides/01-contributor-guide.md) through [`docs/guides/14-operator-runbook.md`](../guides/14-operator-runbook.md); Bootstrap guide: [`docs/bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md); Authentication guides: `docs/authentication/*.md`; Commercial/legal policies: `docs/commercial/*.md`; Qualification ledgers: [`docs/audit/UGONDU_COR_FINAL_RELEASE_QUALIFICATION_2026-12-10.md`](../audit/UGONDU_COR_FINAL_RELEASE_QUALIFICATION_2026-12-10.md) and [`docs/audit/UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md`](../audit/UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md). Target publication URL (`AR-DOC-COVERAGE-001`): `https://support.airroofers.eu/docs/` — **Status:** `NOT_YET_PUBLISHED_PUBLICLY` (release-blocked). |
| **5** | **Feature inventory & `DOC-IMPACT` register** | Documented in Sections 2 and 3 below covering all `AR-DOC-COR-001` Section 7.7 capability areas and every change on PR `#85` / PR `#86`. |
| **6** | **Supported locales & parity evidence** | `12` canonical runtime/CLI locales (`ar`, `de`, `en`, `es`, `fr`, `hi`, `it`, `ja`, `ko`, `pt`, `ru`, `zh`) across `locales/*.json`, `server/shared/locales/*.json` (all 12 manifested in `universal-bootstrap-bundle.json`), and `client/locales/*.json`. Verified by `node scripts/validate-locales.js` and `node scripts/governance/validate-repository.mjs` (`0` placeholder prefix violations). Public prose manual localization on `support.airroofers.eu` remains `BLOCKED / PENDING_PUBLICATION`. |
| **7** | **Screenshot & diagram asset manifest** | Documented in Section 4 below with exact SHA-256 for existing repository assets and honest `PENDING_CANDIDATE_CAPTURE` status for `AR-DOC-COR-001` Section 7.7 target assets (`UG-001..UG-012` and 4 architecture SVGs). Zero uncaptured files are claimed to exist. |
| **8** | **CI/release workflow integration** | `.github/workflows/universal-governance-enforcement.yml`, `.github/workflows/ci-cd.yml`, `.github/workflows/cor-certification.yml`, `.github/workflows/deployment-qualification.yml`, and `.github/workflows/gcp-bootstrap-safety.yml`. Dedicated automated Section 6D doc-impact CI check and central `AR-DOC-COVERAGE-001` transition (`DISCOVERED / PROPOSED_BRANCH_ONLY` -> `ENFORCED`) remain open. |
| **9** | **Always-on adapter & positive/negative tests** | `.agent/rules/airroofers-universal-execution-governance.md` (`SHA-256: 6d12d5a6b048b85403e792cec4a51872a2f2e633774d420d6fbf289999e919f2`, text-identical to `Chicitadel/airroofers.eu@master` (LF bytes); `Chicitadel/ugondu@main` stores the same text with CRLF, blob SHA-256 `77ddbffb374d44c2f5df9e2e50d46a2cbd7d5b3e2cc16280b3f625dfa13e57e8`, from merged PR `#89` commit `ff432c51164c6500ad96b3b956fa42161f0e253e`). **Negative runtime test (13 Dec 2026):** pre-sync v1.3.1 adapter returned `Exit Code 1` (`BLOCKED: Always-on adapter does not reference canonical product coverage register`) and halted all workspace writes. **Positive runtime test (13 Dec 2026):** post-sync v1.4.0 adapter returned `Exit Code 0` (`PASS: local governance documents, invocation adapter and mandatory gates verified`). |
| **10** | **Independent review & COR disposition** | Authoring status: **`UPDATED`** (`AR-DOC-COR-001` Section 4 prohibits treating `UPDATED` as `VERIFIED`). Independent reviewer: **`PENDING_INDEPENDENT_HUMAN_REVIEW`**. Product COR disposition: **`PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`**. |

---

## 2. `AR-DOC-COR-001` Section 7.7 Capability-to-Documentation Inventory

| Capability Domain (`AR-DOC-COR-001` §7.7) | Implementation Truth | Primary Repository Documentation | Status |
|---|---|---|---|
| CLI install, version & command surface (`deploy`, `resume`, `status`, `rollback`, `repair`, `plugin`, `locale`) | `tested` (Go cross-OS build + unit matrix; physical macOS/Linux host run pending) | [`README.md`](../../README.md), [`docs/guides/09-cli-guide.md`](../guides/09-cli-guide.md), [`docs/guides/10-cross-platform-guide.md`](../guides/10-cross-platform-guide.md) | `UPDATED` |
| Standalone zero-`npm` bootstrap packer, first-use `ROOT_BOOTSTRAP`, fenced lease recovery & normal-deployer reservation/ARN binding (`ugondu-deployer`) | `implemented` & `tested`; staging `971671216490/eu-west-3` root registry, KMS CMK separation, atomic DynamoDB reservations, IAM Access Analyzer validation, and S3 ownership/adoption/teardown physically verified | [`docs/bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md), [`docs/guides/09-cli-guide.md`](../guides/09-cli-guide.md), [`docs/guides/11-aws-operations-guide.md`](../guides/11-aws-operations-guide.md), [`docs/guides/13-release-guide.md`](../guides/13-release-guide.md), [`docs/guides/14-operator-runbook.md`](../guides/14-operator-runbook.md) | `UPDATED` |
| Authentication, OIDC/PKCE passport & signed recipe verification | `tested` (contract/unit/security suites) | `docs/authentication/*.md`, [`docs/guides/09-cli-guide.md`](../guides/09-cli-guide.md), [`docs/security/key-management.md`](../security/key-management.md) | `DOC_LOOKUP_DONE` |
| Repository provider matrix (`9` providers across `7` operations) | `detect..fetch`: `tested`; `webhook`/`deployment`: `implemented` or `unavailable` (honest labels in `README.md`) | [`README.md`](../../README.md), [`docs/guides/06-repository-provider-guide.md`](../guides/06-repository-provider-guide.md) | `DOC_LOOKUP_DONE` |
| DEISE environment twin drift analysis & Do-No-Harm repair | `tested` | [`docs/guides/02-architecture-guide.md`](../guides/02-architecture-guide.md), [`docs/guides/09-cli-guide.md`](../guides/09-cli-guide.md), [`docs/guides/14-operator-runbook.md`](../guides/14-operator-runbook.md) | `DOC_LOOKUP_DONE` |
| URRE durable execution recovery & replay protection | `tested` | [`docs/guides/02-architecture-guide.md`](../guides/02-architecture-guide.md), [`docs/guides/11-aws-operations-guide.md`](../guides/11-aws-operations-guide.md), [`docs/guides/14-operator-runbook.md`](../guides/14-operator-runbook.md) | `DOC_LOOKUP_DONE` |
| UPLM plugin lifecycle, signatures, quotas & container sandbox | `tested` | `docs/uplm/*.md`, [`docs/guides/07-plugin-developer-guide.md`](../guides/07-plugin-developer-guide.md), [`docs/guides/09-cli-guide.md`](../guides/09-cli-guide.md) | `DOC_LOOKUP_DONE` |
| Billing gateway, Mandatag entitlements & central AeroBill federation | `tested` locally; live upstream AeroBill B2B staging (`FED-007`) `BLOCKED` | [`README.md`](../../README.md), `docs/commercial/*.md`, [`docs/guides/14-operator-runbook.md`](../guides/14-operator-runbook.md) | `UPDATED` |
| Service health/live/ready/metadata, telemetry & incident runbooks | `tested` (`cor_level: "A"` synthetic grade prohibited by `UG-COR-NO-STUBS-001`) | [`README.md`](../../README.md), [`docs/guides/12-security-incident-guide.md`](../guides/12-security-incident-guide.md), [`docs/guides/14-operator-runbook.md`](../guides/14-operator-runbook.md) | `UPDATED` |
| 12-locale dictionary parity (`en, fr, es, de, it, pt, ru, zh, ja, ko, ar, hi`) | `tested` (`validate-locales.js` & `validate-repository.mjs`) | [`README.md`](../../README.md), [`docs/guides/09-cli-guide.md`](../guides/09-cli-guide.md), `locales/`, `server/shared/locales/`, `client/locales/` | `UPDATED` |

---

## 3. Candidate Change-to-Documentation Traceability Matrix (`AR-DOC-COR-001` §4)

**Candidate Baseline:** `7717928a4e7f66662bdcc2f72f2c76fb21c658ba` -> current branch head on `fix/root-bootstrap-lease-expiry-safety-2026-12-11` (PR `#86`, Draft)  
**Runtime / Environment:** `@airroofers/ugondu-platform@1.0.0`, `node v24.17.0`, `npm 11.21.3`, AWS staging `971671216490` (`eu-west-3`)

| Impact ID | Feature / Finding ID & Source | Affected Component / CLI | Updated Documentation (Audience) | Locale Impact | Tests & Evidence IDs | Reviewer & Status |
|---|---|---|---|---|---|---|
| `DOC-IMP-UG-001` | `UG-COR-BOOTSTRAP-PACK-008` / `UG-COR-BOOTSTRAP-KMS-HANDOFF-009` (PR `#86`) | `scripts/bootstrap/pack-standalone-bundle.mjs` (`--out-dir`, `--sign-kms-key-id`, `--public-key-out`, placeholder guards) | [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md), [`09-cli-guide.md`](../guides/09-cli-guide.md), [`13-release-guide.md`](../guides/13-release-guide.md) (Operator / Release Engineer) | CLI/JSON diagnostic codes; 12 runtime locales unchanged (`PASS`) | `tests/aws-root-bootstrap-cli.test.mjs` (`14/14` PASS) | Reviewer: *Pending independent human review* — **`UPDATED`** |
| `DOC-IMP-UG-002` | `UG-COR-LEASE-EXPIRY-001` / `UG-BOOTSTRAP-RECEIPT-002` (PR `#86`) | `scripts/bootstrap/aws-root-bootstrap.mjs`, `RootBootstrapEngine.ts`, `DynamoDbRootBootstrapLease.ts` (`fencingGeneration`, `recover-expired-lease`, KMS orphan recovery) | [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md), [`09-cli-guide.md`](../guides/09-cli-guide.md), [`11-aws-operations-guide.md`](../guides/11-aws-operations-guide.md), [`14-operator-runbook.md`](../guides/14-operator-runbook.md) (Operator / Cloud Admin) | 12 runtime locales unchanged (`PASS`) | `dynamodb-root-bootstrap-lease.spec.ts`, live `eu-west-3` Gen-8 receipt `f5da7390...` | Reviewer: *Pending independent human review* — **`UPDATED`** |
| `DOC-IMP-UG-003` | `UG-NAME-DEPLOYER-001` / `UG-BOOTSTRAP-RESERVATION-003` (PR `#86`) | `scripts/bootstrap/aws-normal-deployer-plan.mjs`, `UniversalBootstrapRuntime.ts` (`ugondu-deployer` `43/39/82` matrix, post-reservation exact ARN binding, S3 ownership read-back) | [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md), [`09-cli-guide.md`](../guides/09-cli-guide.md), [`11-aws-operations-guide.md`](../guides/11-aws-operations-guide.md), [`14-operator-runbook.md`](../guides/14-operator-runbook.md), [`README.md`](../../README.md) (Operator / Developer / Admin) | 12 runtime locales manifested in 74-artifact bundle (`PASS`) | `tests/aws-normal-deployer-plan-cli.test.mjs`, `normal-deployer-plan-binding.spec.ts`, live `eu-west-3` `tx-clean-normal-euwest3-20261212-01` | Reviewer: *Pending independent human review* — **`UPDATED`** |
| `DOC-IMP-UG-004` | `UG-BOOTSTRAP-SCOPE-001` (Re-audit count drift `71/33` vs `74/34`) | `.governance/platform/bootstrap/universal-bootstrap-bundle.json` (`74` required artifacts, `34` entrypoints, `14` runtime files) | [`UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md`](../audit/UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md), [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) (Auditor / Release Authority) | `NOT_APPLICABLE` (internal governance audit record) | `npm run bootstrap:validate` (`74` checked, `PASS`) | Reviewer: *Pending independent human review* — **`UPDATED`** |
| `DOC-IMP-UG-005` | `UG-SEC-003` / `UG-SEC-005` / `UG-BOOTSTRAP-DEPENDENCY-005` (PR `#86`) | `package.json` (`allowScripts`, dependency upgrades, `0` prod vulnerabilities; `RISK-DEP-GLOB-JEST29-2026-12-12`) | [`UGONDU_COR_FINAL_RELEASE_QUALIFICATION_2026-12-10.md`](../audit/UGONDU_COR_FINAL_RELEASE_QUALIFICATION_2026-12-10.md) (§63–66), [`UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md`](../audit/UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md) | `NOT_APPLICABLE` (build/dependency security posture) | `npm audit --omit=dev --json` (`0` vulnerabilities across `215` prod packages) | Reviewer: *Pending independent human review* — **`UPDATED`** |
| `DOC-IMP-UG-006` | `UG-GOV-6D-001` (`AR-GOV-EXEC-001` v1.4.0 Section 6D onboarding & stale `"cor_level":"A"` removal in Guide 14) | `.agent/rules/airroofers-universal-execution-governance.md`, [`14-operator-runbook.md`](../guides/14-operator-runbook.md), this register | [`14-operator-runbook.md`](../guides/14-operator-runbook.md), [`13-release-guide.md`](../guides/13-release-guide.md), [`README.md`](../../README.md), this register (All Engineering & Release Authorities) | 12 runtime locales unchanged (`PASS`); public prose translations `BLOCKED` | `verify_execution_governance.py --workspace` (`PASS`), `validate-repository.mjs` (`0` violations) | Reviewer: *Pending independent human review* — **`UPDATED`** |

| `DOC-IMP-UG-007` | `UG-DOC-REF-001` (pre-launch review request: document all functions, features, steps and procedures) and defect `UG-DOC-EXECROLE-001` (usage-guide examples targeted the KMS-signer-only root bootstrap role as the execution role) | Entire bootstrap control plane (runtime, compiler, closure engine, naming, registry/lease, root bootstrap, 5 CLIs) | New [`UGONDU_BOOTSTRAP_FUNCTIONS_FEATURES_AND_PROCEDURES_REFERENCE.md`](../bootstrap/UGONDU_BOOTSTRAP_FUNCTIONS_FEATURES_AND_PROCEDURES_REFERENCE.md); corrected normal-deployer examples in [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) (Reviewer / Operator / Developer) | `NOT_APPLICABLE` (internal bootstrap tooling) | Statements derived from source, manifests and recorded tests; manifest counts independently re-verified (`74` artifacts / `34` entrypoints / `14` runtime files) | Reviewer: *Pending independent human review* — **`UPDATED`** |

| `DOC-IMP-UG-008` | `UG-SIGN-CUSTODY-001` (production release-signing custody blocker) | Release signing procedure for `pack-standalone-bundle.mjs --sign-kms-key-id` | New draft [`docs/bootstrap/release-signing/`](../bootstrap/release-signing/README.md): key policy, signer trust policy, signer permissions, procedure (Release Engineer / AWS Administrator) | `NOT_APPLICABLE` | JSON syntax only; KMS signing path covered by mocked tests, **not** run against a real key; nothing applied to AWS | Reviewer: *Pending independent human review* — **`UPDATED`** (draft) |

---

## 4. Visual Evidence & Diagram Asset Manifest (`AR-DOC-COR-001` §6 & §7.7)

Per `AR-DOC-COR-001` Section 6 and `AR-DOC-COVERAGE-001`, a filename in a manifest is never evidence that an asset exists. Only verified on-disk repository assets list a SHA-256 hash; target candidate-build captures remain explicitly `PENDING_CANDIDATE_CAPTURE`:

| Asset ID | Repository Path / Target Convention | Classification | SHA-256 / Capture Status |
|---|---|---|---|
| `UG-BRAND-001` | `assets/brand/web/ugondu-logo.svg` | Public brand mark | **`71490c30cac361b09b0f9843f4b7dead33b795066bc3cb5f7624e3cc894e264a`** (`VERIFIED_ON_DISK`) |
| `UG-001..UG-012` | `docs/assets/ugondu/<release>/en/screenshots/UG-001-install-version.png` .. `UG-012-service-health-dashboard.png` | Candidate-build CLI & service screenshots | **`PENDING_CANDIDATE_CAPTURE` (`BLOCKED` for final release sign-off)** |
| `UG-DIAG-001..004` | `docs/assets/ugondu/<release>/diagrams/{UG-deployment-state-machine,UG-durable-recovery-flow,UG-plugin-trust-boundary,UG-service-topology}.svg` | Candidate-verified architecture SVGs | **`PENDING_CANDIDATE_CAPTURE` (`BLOCKED` for final release sign-off)** |

---

## 5. Open Documentation & Governance Blockers Preventing `VERIFIED` / `ENFORCED`

1. **Independent Human Documentation Review (`AR-GOV-EXEC-001` §6D.4 / `AR-DOC-COR-001` §4):** An independent reviewer other than the implementation author must review all `UPDATED` guides and transition `DOC-IMP-UG-001..006` from `UPDATED` to `REVIEWED` / `VERIFIED`.
2. **Candidate-Build Visual Captures & Public Portal Publication (`AR-DOC-COR-001` §7.7 & §10):** Capture genuine candidate-build screenshots (`UG-001..UG-012`) and architecture SVGs (`UG-DIAG-001..004`), complete 12-locale public manual localization, and publish public-safe documentation to `https://support.airroofers.eu/docs/`.
3. **Central Governance Repository Metadata Reconciliation (`Chicitadel/airroofers.eu` — external repository scope):**
   - `AR-GOV-EXEC-001` header declares `Version: 1.4.0`, while line 144 still cites `v1.3.1` and the `Version history` table ends at `1.3.1`.
   - `AR-DOC-COR-001` and `AR-DOC-COVERAGE-001` are published on `Chicitadel/airroofers.eu@master` but retain `Proposed` / `PROPOSED_BRANCH_ONLY` status headers, and Ugondu's row in `AR-DOC-COVERAGE-001` remains `DISCOVERED | PROPOSED_BRANCH_ONLY` until promoted via a central governance PR after independent review and CI doc-gate enforcement.
