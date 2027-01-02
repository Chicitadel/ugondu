# Governance change-impact record — Chicitadel/ugondu v1.7.0 rollout

## Change identity and objective

- Change-ID: `AR-UGSP-ROLLOUT-UGONDU-2027-01-02`
- Base-Commit: `60eee24d8c5bd6f518263ffb210ad392721537ff`
- Candidate-Branch: `cor/governance-v1.7.0-rollout-2027-01-02`
- Requirement source: Air Roofers central governance directive (`AR-GOV-EXEC-001` v1.7.0, `AR-GOV-UGSP-001` v1.0.0) published on `Chicitadel/airroofers.eu@master` commit `f321cd6e07b675e4bdc96e53aa3bbb964cefae53`.
- Repository: `Chicitadel/ugondu` (`main`)
- Objective: Install the exact canonical `v1.7.0` always-on adapter, SHA-pinned central reusable CI workflow, cross-tool entrypoints, and independent `CODEOWNERS` governance coverage without modifying application source code.

## Baseline and reuse analysis

- Reuses exact canonical `.agent/rules/airroofers-universal-execution-governance.md` and `.github/workflows/reusable-governance-gate.yml@f321cd6e07b675e4bdc96e53aa3bbb964cefae53` from `Chicitadel/airroofers.eu@master` instead of duplicating verifier logic locally.
- Existing repository baseline `main` at `60eee24d8c5bd6f518263ffb210ad392721537ff` was inspected before creating this branch; existing product-specific files and `CODEOWNERS` rules were preserved.
- Zero application source files, APIs, database schemas, or product release artifacts are modified.

## Behaviour and interface preservation

- Existing application code, tests, product manifests, and non-governance CI workflows remain untouched.
- Governance workflow enforces live canonical preflight and full-history source-preservation, anti-bypass, and weakened-test checks on pull requests, pushes, scheduled drift runs, and manual dispatches.
- Triggered control paths covered by this change:
  - `.agent/rules/airroofers-universal-execution-governance.md`
  - `.github/CODEOWNERS`
  - `.github/copilot-instructions.md`
  - `.github/workflows/universal-governance-enforcement.yml`
  - `AGENTS.md`
  - `CLAUDE.md`

## Rationale for replacement or large change

- Following merge of `Chicitadel/airroofers.eu` PR #106 (`f321cd6e07b675e4bdc96e53aa3bbb964cefae53`), legacy (`< v1.7.0`) inline child governance adapters intentionally fail closed.
- Migrating to the exact canonical `v1.7.0` adapter and SHA-pinned reusable gate eliminates per-repository drift and enforces `AR-GOV-UGSP-001` controls uniformly across the ecosystem.

## Verification and regression evidence

- Exact-head GitHub Actions run triggered by this draft pull request executes live canonical verification (`verify_execution_governance.py --workspace`) and full-history change-preservation analysis (`verify_change_preservation.py`).
- Repository-specific rollout notes:
- RULESET_CHECK_CONTEXT: after independent approval and merge, update Ruleset `29316346` required status check context from `governance-preflight` to `governance-preflight / governance-preflight` (reusable workflow check name).
- No merge or certification is performed prior to green exact-head CI and independent review.

## Rollback and residual risk

- Rollback: revert this pull request as a single governance commit; no runtime code, credentials, data migrations, or deployments are altered.
- Residual risk: private-repository branch protection and required code-owner checks remain blocked by the GitHub Free personal account plan (`HTTP 403`) until upgraded to Pro or an Organization Team/Enterprise plan.

## Independent review

- Status: `PENDING` — independent review by `@OlimpusCoder` (or designated governance authority) bound to the exact candidate head SHA is required prior to merge.
