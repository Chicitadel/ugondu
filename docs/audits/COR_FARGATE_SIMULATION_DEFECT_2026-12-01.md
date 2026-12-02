# COR Finding UG-COR-FARGATE-001 — Synthetic AWS Fargate qualification path

**Date:** 2026-12-01  
**Affected product:** Ugondu — Universal Delivery Operating System  
**Affected repository:** `Chicitadel/ugondu`  
**Baseline:** `263715c8eeebbdd9722d4b0ae0de51ee23a4e0ac`  
**Observed qualification:** [GitHub Actions run 46668292847](https://github.com/Chicitadel/ugondu/actions/runs/46668292847)  
**Severity:** Critical — release certification integrity  
**Disposition:** Original synthetic Fargate defect RESOLVED in merged PRs #77, #79, #80 and #81 and physically exercised in COR run `46808020149`. A separate residual-scanner fail-closed defect was found during the final re-audit and is tracked as `UG-COR-RESIDUAL-403-001` in the 2026-12-02 qualification report and remediation PR.

## Reproducible evidence

The AWS Physical Qualification Gate in run `46668292847` completed with `success`, but its Fargate job log recorded:

- ECS `DescribeServices` failed with `Cluster not found.`
- The provider emitted a warning that it was falling back to in-memory Fargate simulation state.
- The same fallback occurred while observing the second revision and after initiating rollback.
- The certification script printed a successful completion despite never observing a real ECS service.

The baseline provider also fabricated SHA-256 image digests and ECS ARNs, used an in-memory `fargateSimulationState`, returned success from an empty task-definition deletion method, and reported deployment/rollback success without invoking ECS lifecycle operations. The action registry contained additional fallback values, including a fixed synthetic ECR digest and fabricated ECS resource ARNs. The certification script monkeypatched task-definition and deployment methods and converted AWS errors into fabricated task-definition ARNs.

## Changes applied on this branch

1. Removed the provider's in-memory Fargate simulation state.
2. Made `describeServices` fail closed on AWS errors, ECS failure records, and missing service results. It no longer fabricates a service description.
3. Replaced fabricated image digests, ECS ARNs, no-op task-definition deletion, and simulated service/deployment/rollback behavior with explicit `FARGATE_PROVIDER_NOT_IMPLEMENTED` failures.
4. Removed certification-time monkeypatches and synthetic task-definition revision generation.
5. Removed swallowed `DescribeServices` errors from the certification polling loop.
6. Removed action-registry fallback values that previously allowed synthetic container image, ECR digest, task-definition ARN, service ARN, and deployment success. Missing provider methods now fail the action.

These changes are a **safety containment**, not a completed Fargate implementation. They intentionally prevent a false green qualification.

## Original remaining implementation list (superseded by the closure evidence below)

- Implement an actual Docker build using a controlled build context and immutable image tag.
- Authenticate to ECR using AWS SDK authorization, push the built image, and resolve the digest from ECR.
- Register real Fargate task definitions using approved execution/task roles, log configuration, CPU/memory, and the verified ECR image URI.
- Create, update, describe, wait for stability, and delete real ECS services using explicit approved subnet/security-group configuration.
- Deregister task definitions only after dependent services/tasks are retired.
- Implement rollback by observing ECS deployment/task-definition history, updating the service to the prior known-good revision, and verifying stabilization.
- Ensure all created resources are transaction-tagged and cleanup verifies zero residual resources without masking cleanup failures.
- Extend anti-stub governance checks to reject fabricated AWS ARNs/digests, no-op provider methods, synthetic in-memory cloud state, swallowed AWS errors, and action-registry fallback success.
- Add AWS SDK command-spy tests proving the real SDK operations are invoked, plus negative tests proving missing clusters/services, access-denied responses, and provider failures cannot pass.
- Run the full COR workflow against an environment with the required AWS roles, ECR permissions, ECS cluster/VPC networking, subnets, security groups, and Docker build support.

## Verification status

| Check | Result |
|---|---|
| Baseline main branch and candidate SHA | Verified via GitHub API |
| Run 46668292847 job conclusions | All three jobs reported success |
| Fargate AWS log | Confirmed missing cluster and simulation fallback |
| Source remediation | Applied to branch; not yet CI-tested |
| Local checkout synchronization | Not verifiable from this execution environment |
| Genuine AWS Fargate lifecycle | Not implemented / not qualified |
| COR release handover | **BLOCKED** |

## Release decision

Do not treat run `46668292847` or its signed COR artifact as proof of physical Fargate qualification. The run is invalid for this specific gate because the certification path simulated the cloud resource state after the real AWS API failed.

This branch must remain unmerged and the product must remain unreleased for COR purposes until the remaining implementation and independent AWS qualification above pass on a new exact candidate SHA.


## Closure evidence — 2026-12-02

The original Fargate simulation defect was fully replaced by real provider lifecycle operations after this finding was first contained.

### Merged implementation

- **PR #76** merged at `f90e8152a8391fb4b42e124f4ce06509737cb48e`: fail-closed containment; no simulation success path.
- **PR #77** merged at `07aa45f76bb3c626560eee65513508e3fae4191c`: real Docker CLI image build, ECR authentication/push/digest lookup, ECS task-definition and service lifecycle, deployment/rollback operations, SDK command-level tests and anti-stub checks.
- **PR #79** merged at `536d1f91f0b5f32bb5f011e33ba6e943ae15f295`: detects failed Revision 2 deployments using ECS deployment state.
- **PR #80** merged at `29ab439244d3d5ca0294bf838558a5eda7f0409f`: waits for ECS service `INACTIVE` before cluster deletion.
- **PR #81** merged at `83c6bc418814bc0a59bdbe3e1583b9a4b065450b`: extends the fail-closed service drain wait to 180 seconds.

### Physical qualification

- Candidate: `83c6bc418814bc0a59bdbe3e1583b9a4b065450b`.
- Evidence-only descendant / final COR signing head: `86455b5eba7d0c8dbf64c9a4e3e902a57fb75bcf`.
- COR run: [46808020149](https://github.com/Chicitadel/ugondu/actions/runs/46808020149).
- Verified job conclusions: `COR Certification=success`, `AWS Physical Qualification Gate=success`, `COR Final Release Gate=success`.
- The Fargate job log records real Docker build and ECR push, ECS Revision 1 service creation and stabilization, an intentionally invalid Revision 2 image digest, failed deployment detection, rollback to Revision 1, and cleanup.
- The AWS residual scan reported `SUCCESS: ZERO_RESIDUAL resources verified`.
- Final authority log reported `COR_SIGNATURE_VALID` for `86455b5eba7d0c8dbf64c9a4e3e902a57fb75bcf`.

### Re-audit qualification

The original synthetic Fargate implementation finding is closed. However, the same residual scanner was found to classify HTTP 403/400 errors as not-found and to ignore non-`MISSING` ECS DescribeServices failures. That separate defect can weaken cleanup proof and is being corrected in PR #82. The earlier zero-residual result remains an observed result from run 46808020149, but the scanner control itself must be requalified after PR #82 before relying on it as the final release assertion.

**Original finding status:** `RESOLVED — SOURCE MERGED AND PHYSICAL FARGATE QUALIFICATION PASSED`.

**Overall product release status:** still blocked by the separate residual-scanner fix and the external/portability gates recorded in the 2026-12-02 final qualification report.
