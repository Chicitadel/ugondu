# Ugondu — Final COR Qualification Reconciliation

**Date:** 2026-12-02  
**Product:** Ugondu — Universal Delivery Operating System  
**Repository:** `Chicitadel/ugondu`  
**Canonical branch:** `main`  
**Verified remote HEAD at review:** `86455b5eba7d0c8dbf64c9a4e3e902a57fb75bcf`  
**Code candidate:** `83c6bc418814bc0a59bdbe3e1583b9a4b065450b`  
**Disposition:** `AWS PHYSICAL QUALIFICATION PASS / TECHNICAL COR SIGNATURE VALID / COMMERCIAL AND UNIVERSAL RELEASE BLOCKED`  
**Antigravity handover:** Not release-ready; do not hand over as certified.

## 1. Repository and change-control baseline

The canonical COR master prompt was loaded and applied. GitHub API verification established:

- `main` points to `86455b5eba7d0c8dbf64c9a4e3e902a57fb75bcf`.
- The candidate code SHA is `83c6bc418814bc0a59bdbe3e1583b9a4b065450b`; the later commits seal candidate-bound evidence.
- PRs #76–#81 are merged:
  - #76 fail-closed containment for the synthetic Fargate path.
  - #77 real Docker/ECR/ECS Fargate lifecycle and anti-stub guard.
  - #78 signed passport tenant binding regression.
  - #79 ECS failed Revision 2 deployment detection.
  - #80 and #81 ECS service drain/INACTIVE cleanup handling.
- Latest ordinary CI/CD run on the code candidate: [46806775653](https://github.com/Chicitadel/ugondu/actions/runs/46806775653), triggered by push. All 17 executed jobs succeeded; release publication was skipped for this non-tag run.
- Latest COR/AWS physical run: [46808020149](https://github.com/Chicitadel/ugondu/actions/runs/46808020149), triggered by workflow dispatch with physical AWS qualification enabled.

**Local synchronization limitation:** The user's local `D:\ujomor-platform\products\ugondu` checkout was not accessible from this execution environment. Its clean/synchronized status is not independently verified here. GitHub remote state is verified.

## 2. Verified COR and AWS physical evidence

Run `46808020149` completed with all three mandatory jobs successful:

| Job | Conclusion |
|---|---|
| COR Certification | SUCCESS |
| AWS Physical Qualification Gate | SUCCESS |
| COR Final Release Gate | SUCCESS |

The COR job log records:
- Exact candidate/evidence verification and freshness checks.
- Externally pinned AWS policy-pack signature verification.
- Fresh COR qualification and independent finalization.
- Final authority signature verification: `COR_SIGNATURE_VALID` for `86455b5eba7d0c8dbf64c9a4e3e902a57fb75bcf`.
- COR evidence artifact `ugondu-cor-evidence-86455b5eba7d0c8dbf64c9a4e3e902a57fb75bcf`.

The AWS physical job log records:
- AWS region `eu-west-3`.
- Physical infrastructure qualification and rollback.
- Real Docker image build, ECR authorization/push and digest retrieval.
- ECS Fargate Revision 1 task definition/service creation and stabilization.
- Deliberately invalid Revision 2 image digest and detection of failed deployment.
- Rollback to Revision 1 and observed stabilization.
- ECS service drain/cleanup.
- Residual scanner output: `SUCCESS: ZERO_RESIDUAL resources verified.`

The Fargate simulation defect from run `46668292847` is therefore remediated in source and physically exercised. The source and follow-up drain corrections are merged in PRs #77, #79, #80 and #81. The original defect record is updated in `docs/audits/COR_FARGATE_SIMULATION_DEFECT_2026-12-01.md`.

**Important qualification:** A new residual-scanner defect was found after this run. Its presence does not change the observed log output from run `46808020149`, but it means the scanner's general fail-closed behavior cannot yet be accepted as fully verified. See Finding `UG-COR-RESIDUAL-403-001`.

## 3. Candidate-bound AI and native-runner evidence

The committed evidence manifest binds to code candidate `83c6bc418814bc0a59bdbe3e1583b9a4b065450b` and records all listed test commands passed with no unproven evidence entries.

| Evidence | Verified result |
|---|---|
| Live AI mode | `LIVE_SOVEREIGN` |
| AI model discovery | 30 models |
| Qualified/active models | 20 |
| Disabled models | 10 (fail-closed) |
| Live AI canary | `LIVE_CANARY_PASS`, HTTP 200 discovery and execution |
| Native Windows qualification | 245/245 tests, 22 files, `win32/x64` |
| Linux/amd64 | Native Go thin-client CI scope |
| macOS/arm64 | Native Go thin-client CI scope only |

The native evidence explicitly records `universalClaim: false`. Linux/arm64 and macOS/amd64 are cross-compiled, not natively qualified. VS Code is experimental; JetBrains, Cursor, Windsurf and Neovim are unsupported/fail-closed.

## 4. Passport persistence status

The earlier `registeredPassports` process-local Map finding is superseded by the current `PortablePassportStore` and `PostgresPassportStoreAdapter` implementation.

On CI run `46806775653`, live PostgreSQL tests `PG-LIVE-001` through `PG-LIVE-006` passed (6/6), covering:
- Cross-process opaque and signed passport issue/retrieval.
- Concurrent writes and optimistic CAS.
- Cross-process revocation visibility.
- Process restart recovery.
- Connection interruption and fail-closed behavior.
- Tenant isolation and rollback.

**Deployment boundary:** The configured backend defaults to `FILESYSTEM`. Multi-instance/multi-host deployments must explicitly set `UGONDU_PASSPORT_STORAGE_BACKEND=POSTGRES` and supply `UGONDU_PASSPORT_PG_CONNECTION_STRING` or `DATABASE_URL`. The current GitHub evidence does not establish that this runtime setting is active in any deployed customer environment. Verify the actual target deployment before claiming multi-host passport consistency.

## 5. Confirmed new finding — residual scanner can misclassify authorization errors

**Finding ID:** `UG-COR-RESIDUAL-403-001`  
**Severity:** Critical — cleanup evidence integrity  
**Status:** Remediation submitted; CI and physical requalification pending.

### Root cause

In `scripts/ci/residual-scanner.ts`, the prior `isNotFound` classifier treated broad text matches including `403`, `400`, and `forbidden` as proof that a resource was absent. In addition, the ECS `DescribeServices` response's `failures` array was not inspected. A response containing `ACCESS_DENIED` or another unresolved reason could therefore be treated like an absent service.

### Remediation submitted on this branch

Branch: `fix/cor-residual-scanner-fail-closed-2026-12-02`

- Added `scripts/ci/aws-resource-lookup.ts`: only explicit AWS not-found codes or HTTP 404 count as absence.
- HTTP 403, HTTP 400, invalid request, generic message and unknown provider errors now remain scan failures.
- Added validation of ECS `DescribeServices.failures`: only `reason=MISSING` is accepted as absence; access denied, invalid parameter and other unresolved failures fail the scan.
- Added seven regression tests in `tests/qualification/residual-scanner-errors.test.mjs`, using Node's built-in test runner and `scripts/ci/aws-resource-lookup.cjs`.
- Added those tests to `npm run test:governance`.
- Updated the Fargate finding record and canonical Antigravity/dual-product guardrails with the current evidence and release boundaries.

**Verification status:** The initial TypeScript/ts-node harness failed with TS5109 and was removed; the regression suite now uses Node's built-in test runner with no ts-node dependency. The revised seven-test suite passed 7/7 in GitHub Actions run `46833620133` (Release Integrity & Governance Gates) on branch head `7b831019004aae6a852bd2f588208ff1904c3bdd`. The complete CI/CD and COR pull-request workflows are still in progress; the AWS physical gate is skipped on PRs and must be rerun after merge. The branch PR must pass CI, then the merged candidate must undergo a new AWS physical qualification and zero-residual scan. Do not mark this finding VERIFIED before those steps.

## 6. Commercial federation — historical pass, exact-candidate rerun required

Live AeroBill/Mandatag FED-007 passed in workflow-dispatch run `43730954456` on older candidate `805750e269f85450b5c8a3307b8f2aaaad0f1f0d` (7/7 tests, zero skipped in the live-gate execution).

The latest CI run `46806775653` was a push-triggered run. The live federation step is deliberately restricted to `workflow_dispatch`; its ordinary contract-test execution skipped FED-007 because the operator-dispatched staging environment was not provided to that job. The latest COR run `46808020149` does not include the live federation workflow.

Therefore the historical pass is not current exact-candidate evidence. Rerun the operator-dispatched live federation gate on the new final candidate, with confirmed non-charging staging endpoints and test tenant, before commercial release.

## 7. Provider and platform scope limitations

Current evidence does not support a universal provider/OS/IDE qualification claim.

| Target | Current evidence |
|---|---|
| AWS eu-west-3 | Physical qualification passed; residual scanner correction/requalification pending |
| DirectAdmin | Disposable per-operation receipts pending |
| cPanel | Disposable per-operation receipts pending |
| SSH/VPS | Disposable per-operation receipts pending |
| Kubernetes | Full lifecycle receipts pending |
| GCP / Azure | Unsupported/fail-closed |
| Windows/amd64 | 245/245 Node qualification suite |
| Linux/amd64 | Go thin-client CI scope |
| macOS/arm64 | Go thin-client CI scope only |
| Linux/arm64, macOS/amd64 | Cross-compiled only |
| VS Code | Experimental, not qualified |
| JetBrains, Cursor, Windsurf, Neovim | Unsupported/fail-closed |

Either complete the missing disposable-environment and native-runner qualification or explicitly scope these targets out of the release and all support claims.

## 8. Release and handover decision

### Passed
- Merged real AWS Fargate lifecycle implementation.
- Real AWS physical Fargate failure injection and rollback observed.
- COR workflow final gate and authority signature verified for the evidence descendant.
- Candidate-bound AI canary and model qualification evidence.
- Native Windows test suite.
- Live multi-process PostgreSQL passport tests.

### Still blocking commercial/universal handover
1. Merge and CI-verify the residual scanner correction.
2. Run new exact-candidate AWS physical qualification and strict zero-residual verification.
3. Rerun live AeroBill/Mandatag FED-007 on the exact final candidate.
4. Verify the deployed passport backend configuration for any multi-instance deployment.
5. Close or explicitly exclude unqualified provider, OS and IDE targets.
6. Verify local checkout synchronization and obtain accountable release-owner approval.

**Final decision:** The AWS physical qualification and technical COR signing path have passed on the current evidence candidate, but Ugondu is not yet fully commercially or universally release-qualified. Do not hand over to Antigravity as release-ready until every blocking item above is closed and the new exact candidate is requalified.
