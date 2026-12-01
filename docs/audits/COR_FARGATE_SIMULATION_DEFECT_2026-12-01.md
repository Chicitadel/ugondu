# COR Finding UG-COR-FARGATE-001 — Synthetic AWS Fargate qualification path

**Date:** 2026-12-01  
**Affected product:** Ugondu — Universal Delivery Operating System  
**Affected repository:** `Chicitadel/ugondu`  
**Baseline:** `263715c8eeebbdd9722d4b0ae0de51ee23a4e0ac`  
**Observed qualification:** [GitHub Actions run 46668292847](https://github.com/Chicitadel/ugondu/actions/runs/46668292847)  
**Severity:** Critical — release certification integrity  
**Disposition:** Confirmed; synthetic success paths removed on this branch; genuine AWS implementation remains blocked/open.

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

## Remaining implementation required before COR release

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
