# Governance change-impact record — Chicitadel/ugondu Stage 2 Candidate-Bound Evidence Refresh (`7d86807e`)

## Change identity and objective

- Change-ID: `AR-UGONDU-STAGE2-EVIDENCE-7D86807E-2027-01-02`
- Base-Commit: `7d86807eb0ca0de6fd29b6fc074818f06b93bcd6`
- Candidate-Branch: `cor/wave-b-evidence-7d86807e`
- Prior Merged Baseline Record: Stage 1 PR #123 (`fb8d283c`) passed 5/5 exact-head workflows, received substantive independent `AR-GOV-REV-001` approval from `@OlimpusCoder`, and merged to `main` at `7d86807eb0ca0de6fd29b6fc074818f06b93bcd6` (alongside companion `Chicitadel/airroofers.eu` PR #112 merged at `f1feb3ea`).
- Repository: `Chicitadel/ugondu` (`main`)
- Objective: Refresh and cryptographically bind all four candidate-bound evidence artifacts (`live_ai_canary_receipt.json`, `ai_model_qualification_report.json`, `native-runner-evidence.json`, and `evidence-manifest.json`) to exact `main` candidate `7d86807eb0ca0de6fd29b6fc074818f06b93bcd6` with zero application source, config, script, or workflow changes.

## Baseline and reuse analysis

- Reuses Ugondu's established two-stage `CANDIDATE_PLUS_EVIDENCE_ONLY_DESCENDANT` sealing protocol (`generate-native-runner-evidence.mjs`, `generate-evidence-manifest.mjs`, `verify-evidence-freshness.mjs`) and the `EVIDENCE_ONLY_EXACT_PATHS` `AR-GOV-UGSP-001` alignment merged in PR #123 (`7d86807e`).
- Preserves all 7 evidence-manifest entries (including `config/qualification/target-matrix.json`, `UGONDU_UI_UX_PHYSICAL_DEVICE_SCORECARD_2026-12-19.md`, `commercial-federation-paid-refund-receipt.json`, and `admin_portal_provisioning_receipt.json`) and zero unproven claims.
- Zero runtime code, APIs, schemas, tests, or CI workflows are modified.

## Behaviour and interface preservation

- Runtime behaviour, contracts, APIs, CLI binaries, and test suites remain 100% identical to candidate `7d86807eb0ca0de6fd29b6fc074818f06b93bcd6`.
- Only the four candidate-bound evidence artifacts and this mandatory `AR-GOV-UGSP-001` change-impact record are modified between `7d86807eb0ca0de6fd29b6fc074818f06b93bcd6` and release HEAD.
- Triggered high-risk and security-evidence paths covered by this change:
  - `docs/security/evidence/live_ai_canary_receipt.json`
  - `docs/security/evidence/ai_model_qualification_report.json`
  - `docs/governance/evidence/native-runner-evidence.json`
  - `docs/governance/evidence/evidence-manifest.json`

## Rationale for replacement or large change

- Merging PR #122 (`cf536602`) and Stage 1 PR #123 (`7d86807e`) advanced `main` beyond the previously KMS-signed candidate `60eee24d`, invalidating the prior `evidence-manifest.json` bound to `248beb4f`.
- Fresh candidate-bound evidence bound to `7d86807eb0ca0de6fd29b6fc074818f06b93bcd6` is strictly required before dispatching Stage 3 protected AWS physical qualification and AWS KMS COR signing (`cor.yml` with `run_aws_physical_qualification=true`) on the resulting `main` SHA.

## Verification and regression evidence

- Exact-candidate live AI canary run `53346069229` on `7d86807e`: `PASS` (`HTTP 200` discovery & execution, `LIVE_SOVEREIGN`, 30 discovered / 14 qualified & active / 16 disabled / 0 pending).
- Exact-candidate `Ugondu CI/CD Pipeline` run `53346068936` on `7d86807e`: `PASS` (`linux/amd64` + `darwin/arm64` native thin-client runs verified).
- Local `npm run build` + `capture-native-run.mjs` on `7d86807e` (`win32/x64`): `262/262 PASSED` (`0` failures).
- Local `verify-evidence-freshness.mjs`, `validate-repository.mjs`, `verify:attribution`, and `verify_change_preservation.py --base-ref origin/main`: `PASS`.

## Rollback and residual risk

- Rollback: revert this evidence-only PR via standard Git revert; no runtime services, deployments, or credentials are changed.
- Residual risk: current `main` remains `NOT YET COR CERTIFIED` until this PR merges and Stage 3 (`cor.yml` AWS physical qualification + AWS KMS signing of `FINAL_COR_BUNDLE.json` + `ci.yml` Docker & live `FED-007`) completes on the resulting `main` SHA, and external Waves D–E gates remain explicitly tracked.

## Independent review

- Prior Stage 1 PR #123 (`7d86807eb0ca0de6fd29b6fc074818f06b93bcd6`): `APPROVED` by `@OlimpusCoder` and merged on `2027-01-02`.
- Current Stage 2 PR (`cor/wave-b-evidence-7d86807e`): `PENDING` — substantive independent review by `@OlimpusCoder` (`>= 40` char body + `AR-GOV-REV-001` exact-head verification) is required prior to merge.
