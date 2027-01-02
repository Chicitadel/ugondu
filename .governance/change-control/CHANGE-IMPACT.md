# Governance change-impact record — Chicitadel/ugondu v1.8.0 / AR-GOV-REV-001 rollout

## Change identity and objective

- Change-ID: `AR-GOV-REV-ROLLOUT-UGONDU-2027-01-02`
- Base-Commit: `60eee24d8c5bd6f518263ffb210ad392721537ff`
- Candidate-Branch: `cor/governance-v1.7.0-rollout-2027-01-02`
- Requirement source: Air Roofers central governance directive (`AR-GOV-EXEC-001` v1.8.0, `AR-GOV-REV-001` v1.0.0, `AR-GOV-UGSP-001` v1.0.0) published on `Chicitadel/airroofers.eu@master` commit `de4c65d9ae833a564de20431b1969952bc1fdedc`.
- Repository: `Chicitadel/ugondu` (`main`)
- Objective: Refresh the repository's draft governance rollout PR to exact canonical `v1.8.0` (including `AR-GOV-REV-001` independent review & evidence standard and schema URL), pin the central workflow to `de4c65d9ae833a564de20431b1969952bc1fdedc`, and align cross-tool pointers and `CODEOWNERS` with zero application source modifications.

## Baseline and reuse analysis

- Reuses exact canonical `.agent/rules/airroofers-universal-execution-governance.md` and central governance verification pinned to `Chicitadel/airroofers.eu@de4c65d9ae833a564de20431b1969952bc1fdedc` instead of duplicating verifier logic locally.
- Existing repository baseline `main` at `60eee24d8c5bd6f518263ffb210ad392721537ff` preserved; existing `CODEOWNERS` rules preserved on `ugondu`.
- Zero application source files, APIs, database schemas, or product release artifacts are modified.

## Behaviour and interface preservation

- Existing application code, tests, product manifests, and non-governance CI workflows remain untouched.
- Governance workflow enforces live canonical `v1.8.0` preflight, `AR-GOV-REV-001` review-evidence verifier self-test, and full-history source-preservation, anti-bypass, and weakened-test checks.
- Triggered control paths covered by this change:
  - `.agent/rules/airroofers-universal-execution-governance.md`
  - `.github/CODEOWNERS`
  - `.github/copilot-instructions.md`
  - `.github/workflows/universal-governance-enforcement.yml`
  - `AGENTS.md`
  - `CLAUDE.md`

## Rationale for replacement or large change

- Following merge of `Chicitadel/airroofers.eu` PR #107 (`de4c65d9ae833a564de20431b1969952bc1fdedc`), `master` requires `AR-GOV-EXEC-001` v1.8.0 and both `AR-GOV-REV-001` standard and schema URLs in adapters.
- Refreshing all 37 draft rollout PRs in lockstep prevents compatibility breakage and rolls out `AR-GOV-UGSP-001` + `AR-GOV-REV-001` together in a single reviewed PR per repository.

## Verification and regression evidence

- Exact-head GitHub Actions run executes live canonical verification (`verify_execution_governance.py --workspace`), `verify_review_evidence.py --self-test`, and full-history change-preservation analysis.
- Repository-specific notes:
- PUBLIC_CALLER_PIN: `ugondu` uses direct SHA-pinned central checkout to preserve exact `governance-preflight` check context for Ruleset `29316346`.
- No merge or certification is performed prior to green exact-head CI and substantive independent `AR-GOV-REV-001` review.

## Rollback and residual risk

- Rollback: revert this pull request as a single governance commit; no runtime code, credentials, data migrations, or deployments are altered.
- Residual risk: private-repository branch protection and required code-owner checks remain blocked by the GitHub Free personal account plan (`HTTP 403`) until upgraded to Pro or an Organization Team/Enterprise plan.

## Independent review

- Status: `PENDING` — substantive independent review by `@OlimpusCoder` (`>= 40` char body + `AR-GOV-REV-001` evidence JSON) bound to the exact candidate head SHA is required prior to merge.
