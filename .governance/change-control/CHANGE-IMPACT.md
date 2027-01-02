# Governance change-impact record — Chicitadel/ugondu Stage 1 Re-Audit Reconciliation & AR-GOV-UGSP-001 Evidence Freshness Alignment

## Change identity and objective

- Change-ID: `AR-UGONDU-REAUDIT-RECON-2027-01-02`
- Base-Commit: `cf536602aa971cb1c2c9b567dd12dfd0e71c73a1`
- Candidate-Branch: `cor/ugondu-reaudit-reconciliation-2027-01-02`
- Prior Merged Baseline Record: PR #122 (`f3a2ca3c`, canonical `v1.8.0` / `AR-GOV-REV-001` / `AR-GOV-UGSP-001` rollout) received substantive independent approval from `@OlimpusCoder` and merged to `main` at `cf536602aa971cb1c2c9b567dd12dfd0e71c73a1`.
- Repository: `Chicitadel/ugondu` (`main`)
- Objective: Reconcile `docs/cor/UGONDU_RELEASE_REAUDIT_2026-12-31.md` with verified Waves A–C completion (`60eee24d`), PR #122 advancement (`cf536602`), live `support.airroofers.eu/docs/ugondu/changelog/` remediation (companion `Chicitadel/airroofers.eu` PR #112), and full disposition of all 53 closed legacy PRs (`#2`–`#116`); align `scripts/governance/evidence-freshness.mjs` with `AR-GOV-UGSP-001` so Stage 2 candidate-bound evidence PRs can update `.governance/change-control/CHANGE-IMPACT.md` without failing candidate-binding verification.

## Baseline and reuse analysis

- Reuses existing two-stage candidate-bound verification architecture in `scripts/governance/evidence-freshness.mjs` and `scripts/governance/verify-evidence-freshness.mjs` instead of rewriting or bypassing `verify_change_preservation.py`.
- Preserves `EVIDENCE_ONLY_PREFIXES` intact (`docs/governance/evidence/`, `docs/security/evidence/`, `docs/audit/`, `docs/audits/`, `docs/qualification/`) and adds only a single exact audit-record allowlist entry `EVIDENCE_ONLY_EXACT_PATHS = ['.governance/change-control/CHANGE-IMPACT.md']`.
- Preserves all application runtime code, server APIs, CLI binaries, policy packs, workflows, and existing qualification tests untouched.

## Behaviour and interface preservation

- All existing 27 evidence-freshness tests (`FRESH-001`..`FRESH-027`) continue passing with zero assertion removal or relaxation; new regression test `FRESH-028` proves that `.governance/change-control/CHANGE-IMPACT.md` is permitted post-candidate while all other `.governance/*` paths (such as `.governance/policies/no-production-stubs.yml`, `.governance/platform/*`, `.governance/state/*`, and arbitrary files in `.governance/change-control/`) remain strictly rejected with `Stale evidence`.
- Triggered high-risk and governance control paths covered by this change:
  - `scripts/governance/evidence-freshness.mjs`
  - `tests/qualification/evidence-freshness-change-impact.test.js`
  - `docs/cor/UGONDU_RELEASE_REAUDIT_2026-12-31.md`

## Rationale for replacement or large change

- After PR #122 merged `AR-GOV-UGSP-001` (`verify_change_preservation.py`) into `main`, any Stage 2 evidence-only PR updating `docs/security/evidence/live_ai_canary_receipt.json` or `docs/security/evidence/ai_model_qualification_report.json` matches the `/security/` control-path marker and must update `.governance/change-control/CHANGE-IMPACT.md` to pass the required `governance-preflight` check.
- Without explicitly allowing the exact `.governance/change-control/CHANGE-IMPACT.md` audit record in `scripts/governance/evidence-freshness.mjs`, Stage 2 evidence-only PRs would deadlock between `governance-preflight` and `verify-evidence-freshness.mjs`.
- Reconciling `docs/cor/UGONDU_RELEASE_REAUDIT_2026-12-31.md` in Stage 1 ensures the subsequent Stage 2 evidence-only PR seals the exact final `main` candidate without any post-evidence documentation drift.

## Verification and regression evidence

- Local verification executed on `cor/ugondu-reaudit-reconciliation-2027-01-02`:
  - `node --test tests/qualification/evidence-freshness.test.js` (`27/27 PASS`) and `node --test tests/qualification/evidence-freshness-change-impact.test.js` (`1/1 PASS`, `FRESH-028` fail-closed regression coverage for `.governance/*`, keeping all modified/created files well within the 500 LOC limit enforced by `validate-repository.mjs`).
  - `node scripts/governance/validate-repository.mjs`: `PASS` (`0` violations).
  - `npm run verify:attribution`: `PASS` (`0` prohibited phrases).
  - `node scripts/governance/verify-tokenization-t03.mjs`: `PASS` (`0` raw-string violations).
  - `verify_execution_governance.py --workspace` and `verify_change_preservation.py --base-ref origin/main`: `PASS`.
- Full exact-head GitHub Actions PR workflows (`Ugondu CI`, `CI/CD Pipeline`, `Universal Governance Enforcement`, `COR Certification`, `Deployment Manifest Qualification`) must pass prior to merge.

## Rollback and residual risk

- Rollback: revert this single Stage 1 pull request via standard Git revert; zero production services, credentials, database schemas, or deployed artifacts are modified.
- Residual risk: current `main` remains `NOT YET COR CERTIFIED` until this PR merges and Stage 2 (fresh candidate-bound evidence PR) + Stage 3 (protected AWS physical qualification, AWS KMS COR signing, Docker, and live `FED-007` federation on the exact resulting `main` SHA) complete.

## Independent review

- Prior PR #122 (`cf536602aa971cb1c2c9b567dd12dfd0e71c73a1`): `APPROVED` by `@OlimpusCoder` and merged on `2027-01-02`.
- Current Stage 1 PR (`cor/ugondu-reaudit-reconciliation-2027-01-02`): `PENDING` — substantive independent review by `@OlimpusCoder` (`>= 40` char body + `AR-GOV-REV-001` exact-head verification) is required prior to merge.
