# Ugondu Permission Closure and First-Use Bootstrap

**Finding:** UG-UPLM-PERMISSION-CLOSURE-001  
**Date:** 2026-12-10  
**Status:** IMPLEMENTATION IN PROGRESS — runtime and physical qualification required

## Executive finding

Repeated mid-deployment permission discoveries are not solved by adding another broad static JSON policy. The present design has two gaps:

1. The capability registry describes service families, but does not prove every lifecycle operation (preflight, mutation, polling, verification, rollback, cleanup and evidence) has a permission mapping before client handoff.
2. The policy generator iterates over the entire operation graph when rendering a policy pack for one role. It does not filter operations by each operation's `targetRoleId`. This mixes permissions intended for different logical roles. This change adds role filtering and regression coverage.

## Mandatory architecture

Ugondu must distribute a **permission-closed deployment kit**, not merely a generic bootstrap JSON:

- **Capability catalogue:** exhaustive, versioned mappings for supported provider APIs, resource types, lifecycle operations, IAM resource types, condition keys, prerequisites, polling, verification and rollback.
- **Target-bound deployment profile:** resolves account/tenant, partition, region, resource IDs/ARNs, names, service principals, DNS zones/records, SSM documents, state backends, secret references and rollback targets before policy generation.
- **Operation graph:** generated from IaC, deployment manifests, plugins/adapters and declared operational tasks; every node maps to a capability, action, resource, role, lifecycle stage and compensating action.
- **Permission-closure proof:** fail before mutation if any operation, prerequisite, role, API action, resource type, region or rollback edge is unmapped or unresolved.
- **Per-role policy packs:** render and validate distinct packs for runner, execution, IaC service, DNS/TLS, state/artifact, workload runtime and verifier roles. Never merge all operation permissions into one selected role.
- **First-use bootstrap:** delegated bootstrap authority performs complete one-time role/trust/policy setup, reads back effective state and removes temporary bootstrap grants. Where delegated authority is unavailable, emit one complete operator handoff before the client is allowed to start. No piecemeal client-side policy adjustments.
- **Runtime guard:** runtime denials are diagnostics, not authorization discovery. Ugondu stops with typed `AUTHORITY_GAP`; it never self-escalates, widens permissions or asks the client to adjust a bundle mid-flight.

## Permission-closure acceptance invariant

For every planned operation, prove `operation × lifecycle-stage × provider-action × resource × logical-role × target-scope` is completely mapped and authorized before APPLY. Also prove no unplanned mutation is authorized.

## Akpati staging sample

Known target facts:

- AWS region: `eu-west-3`
- EC2 host: `i-09d077ebb3f9dfa83` (`akpati-staging-host`, `35.180.160.213`)
- Existing service revision: `3a5e9611`
- Candidate: PR `#13`, revision `238d26c4`
- Runtime secret references: `AKPATI_MANDATAG_API_KEY` and `AEROBILL_API_KEY`; values must never enter the bundle.

The profile intentionally leaves account ID, hosted-zone ID, exact record names, SSM document ARN/version and command digest unresolved. These must be resolved from authoritative target/configuration sources before policy rendering; inventing them would create false assurance.

### SSM scope

`ssm:SendCommand` must be granted against both the exact EC2 instance ARN and exact approved SSM document ARN. Prefer a fixed-purpose Ugondu document. If `AWS-RunShellScript` is used, exact instance boundary and human approval of command digest are mandatory because IAM cannot validate arbitrary shell payload semantics. `ssm:GetCommandInvocation` has no command-invocation resource ARN; use `Resource: "*"` only for this readback action, while adapter binds every read to exact returned CommandId and target InstanceId.

The target must already be a healthy SSM managed node. Instance-side SSM Agent, instance profile or Default Host Management Configuration and network connectivity are separate prerequisites; caller permissions do not create them automatically.

### Route 53 scope

Mutation is constrained to one verified hosted-zone ARN and exact normalized record names, record types and change verbs using Route 53 condition keys. Read current records before mutation, preserve a reversal snapshot, poll the change, then read the record set back. No wildcard hosted-zone or arbitrary-record mutation.

## First-use handoff contract

Before the first client operation, Ugondu must produce either:

1. delegated-bootstrap transaction that installs all role-specific policies/trust prerequisites, verifies readback, and revokes temporary bootstrap grants; or
2. one complete operator handoff containing every policy document, trust delta, prerequisite, command, digest, approval and readback check.

The client remains blocked until the complete set is verified. This is part of first deployment, not a later support request.

## COR qualification gates

1. Schema and cross-artifact validation of the complete bundle.
2. Unit/property tests proving all operations are mapped and role packs contain only assigned operations.
3. IAM policy semantic validation for action/resource compatibility, conditions, policy size and privilege escalation.
4. Effective-authority inspection including role trust, permission boundaries, SCPs, session policies and explicit denies.
5. Exact-target staging execution, health verification, DNS readback, rollback rehearsal and temporary-grant revocation.
6. Evidence bound to exact candidate SHA, bundle digest, policy digests, plan digest, account, region, principal, instance, command IDs and Route 53 change IDs.

A JSON schema pass or generated policy is not proof of effective permissions or live COR certification.

## AWS reference basis

- AWS Systems Manager Run Command resource scoping and managed-node prerequisites: https://docs.aws.amazon.com/systems-manager/latest/userguide/run-command-setting-up.html
- Systems Manager action/resource authorization reference: https://docs.aws.amazon.com/service-authorization/latest/reference/list_ssm.html
- Route 53 fine-grained record conditions: https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/specifying-conditions-route53.html

---

## Implementation & Verification Status (2026-12-10)

### Implemented Controls
1. **SSM & Route53 Capability Compilation (`UniversalBootstrapRuntime.ts`)**:
   - `derivePlanOperationGraph` now compiles `ssmOperations` (`ssm:SendCommand` scoped to exact EC2 instance ARN + approved SSM document ARN, plus isolated `ssm:GetCommandInvocation` readback) and `dnsOperations` (`route53:ChangeResourceRecordSets` with `ForAllValues:StringEquals` condition keys, separated from `route53:GetHostedZone`/`ListResourceRecordSets` and `route53:GetChange`).
   - Unresolved `{{...}}` placeholders or wildcard target scopes fail closed with `AUTHORITY_GAP`.
   - `resolveUniversalCapabilityAccess` fails closed on unknown capabilities (`UNKNOWN_BOOTSTRAP_CAPABILITY`).
2. **Machine-Verifiable Permission-Closure Engine (`PermissionClosureEngine.ts`)**:
   - `PermissionClosureEngine.provePermissionClosure` verifies 100% operation-to-permission coverage, lifecycle-stage coverage, logical role isolation, resource scope resolution, prerequisites/rollback, effective IAM authority (identity, trust, permissions boundary, SCPs, session policies, explicit denies, read-back verification), and emits either a `DELEGATED_BOOTSTRAP_TRANSACTION` or `COMPLETE_OPERATOR_HANDOFF` package (`noIncrementalAdjustment: true`).
   - Supports multi-provider closure (`aws`, `gcp`, `azure`, `kubernetes`, `vps_private_cloud`, `cpanel_directadmin_shared_hosting`, `generic_hosting`) while keeping `gcp` workload and `azure`/`kubernetes`/shared-hosting providers explicitly marked `UNQUALIFIED` until physically verified.
3. **Mandatory Pre-`APPLY` Gate (`server/engine-core/src/upm/policy-gate.ts`)**:
   - `UpmExecutionGate.assertPermissionClosureBeforeApply` and `UpmExecutionGate.evaluate` / `verifyAuthorization` enforce that no deployment adapter enters `APPLY` without a `CLOSED` permission-closure proof matching the plan digest.
4. **Usage Guide**:
   - Added [`docs/bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) linking [`.governance/platform/bootstrap/`](../../.governance/platform/bootstrap/).

### Verified AWS `eu-west-3` Live Probe (`2026-12-10`)
- `aws sts get-caller-identity`: Account `971671216490`, Caller `arn:aws:iam::971671216490:user/UgonduPhysicalTest`.
- `aws ec2 describe-instances --region eu-west-3 --instance-ids i-09d077ebb3f9dfa83`: `running`, IP `35.180.160.213`, `GitCommit: 3a5e961186d92ad0b57ce9a4725297b8ead05e0d`, `IamInstanceProfile: arn:aws:iam::971671216490:instance-profile/airroofers-staging-ec2-profile`.
- `aws ssm describe-instance-information --region eu-west-3 --filters Key=InstanceIds,Values=i-09d077ebb3f9dfa83`: `PingStatus: Online`, `AgentVersion: 3.3.5390.0`, `PlatformName: Amazon Linux 2023`.

### Remaining External Blockers (COR Qualification Pending Physical Execution)
- `UgonduPhysicalTest` received `AccessDenied` on `route53:ListHostedZones` and `iam:ListAttachedUserPolicies`.
- Because of those external IAM restrictions, Route53 hosted-zone ID, exact record names/types, pinned SSM document ARN, and live Akpati PR `#13` (`238d26c4`) staging deployment/rollback remain **BLOCKED** pending AWS IAM authorization for `UgonduPhysicalTest` or an authorized staging deployment role.

---

## Final COR Reassessment — 2026-12-10

### Additional confirmed defects

| Finding | Root cause | Corrective implementation | Remaining evidence |
|---|---|---|---|
| UG-COR-NAME-001 — deployment resource naming collisions | Resource names were derived from application slugs and provider wildcard patterns without a central ownership/reservation authority. | Added `ResourceNamingAuthority`: canonical multi-tenant identity, deterministic provider-safe candidates, stable hash suffixes, bounded collision retries, idempotent reservation and fail-closed registry contract. | Production durable registry adapter and full provider compiler binding remain unimplemented. |
| UG-COR-IAM-002 — unverified effective IAM could pass closure | `requireEffectiveIamReadback` was optional; the default accepted `UNVERIFIED`. | Closure now requires evaluation for every mutating role and verified effective IAM readback before `CLOSED`. | Actual AWS policy/trust/boundary/SCP readback and adapter evidence remain blocked by external IAM restrictions. |
| UG-COR-IAM-003 — trust policy semantics were incorrect | Trust policy was evaluated as an identity policy against a caller ARN in the Resource field; normal trust policies use Principal and omit Resource. | Added Principal matching and separate trust-policy evaluation. | Conditions outside the supported evaluator require provider-side authoritative evaluation; unsupported condition operators fail closed. |
| UG-COR-IAM-004 — policy conditions were not evaluated | Statement matcher ignored Condition, potentially treating a conditional allow as unconditional. | Added request-context evaluation for StringEquals, ArnEquals, ForAllValues:StringEquals and StringLike; unknown operators or missing context do not match. | Complete IAM condition-key/operator coverage and AWS IAM simulation/physical readback are still required for certification. |
| UG-COR-SCP-005 — SCP aggregation was too permissive | Multiple SCP documents were evaluated as one union of Allow statements. | Each supplied SCP document must independently allow the action; explicit deny remains terminal. | The adapter must supply the complete effective organization hierarchy and policy attachment context. |
| UG-COR-PROVIDER-006 — provider qualification was overstated | AWS was labelled `PHYSICAL_VERIFIED` solely because provider was AWS, despite blocked Route53/IAM and deployment/rollback. | AWS now defaults to `UNQUALIFIED`; provider name or probe alone cannot certify physical readiness. | Candidate-bound physical qualification receipt required. |
| UG-COR-UPM-007 — closure proof was optional at authorization | UPM only rejected a supplied bad proof; a missing proof could pass. | UPM now denies missing proof and requires complete lifecycle, naming reservation and effective IAM readback flags; authorization verification always asserts closure. | Proof sealing and end-to-end adapter propagation still need independent verification. |
| UG-COR-PROVIDER-008 — non-AWS policy generation was implied | Generic provider operation graphs could be marked closed without a provider-native policy renderer. | Non-AWS mutating providers now fail role-isolation closure until a real provider policy renderer exists. | GCP/other provider physical adapter qualification remains outstanding. |

### Implemented in this remediation branch

- New `ResourceNamingAuthority.ts` with provider-safe deterministic naming and atomic reservation interface.
- Naming regression suite for idempotency, collision handling and registry outage.
- Corrected effective-IAM condition matching, trust Principal semantics and SCP evaluation.
- Closure requires every mutating role to have verified readback; missing evaluation cannot produce `CLOSED`.
- AWS provider no longer self-asserts `PHYSICAL_VERIFIED`.
- UPM pre-APPLY gate requires closure, 100% operation and lifecycle coverage, Ugondu naming reservation and effective IAM readback.
- Bundle manifest and validator now require naming and effective-authority invariants.
- Usage guide and provider qualification matrix corrected.

### Residual critical blockers

1. No durable production naming registry adapter is implemented yet; only the contract/engine and in-memory test fixture exist.
2. Reserved names are not yet fully bound into all CloudFormation/Terraform/provider resource ARN builders; do not claim naming end-to-end closure.
3. Effective IAM readback remains a caller-provided boolean in the current evaluation input; a signed, candidate-bound AWS readback receipt and trusted adapter must replace this weak evidence contract.
4. Trust/condition evaluation is not a complete AWS IAM policy simulator. Unsupported condition keys/operators and resource-based/KMS key policy semantics must be delegated to authoritative provider evaluation and fail closed.
5. The AWS `UgonduPhysicalTest` principal still lacks Route53 hosted-zone discovery and IAM policy inspection rights, as recorded above.
6. No successful Akpati PR #13 deployment, health verification, DNS change, rollback rehearsal or temporary bootstrap grant revocation is evidenced.
7. No physical qualification receipts exist for GCP workload or Azure, Kubernetes, VPS, cPanel/DirectAdmin or generic shared hosting.

**Release disposition: PARTIALLY IMPLEMENTED — NOT COR CERTIFIED — RELEASE BLOCKED.**

### Additional final hardening

- SSM deployment and rollback now use distinct pinned document ARNs and distinct approved SHA-256 command digests. Both operations are included in the operation graph and digest; missing rollback document/digest or missing explicit approval is an authority gap.
- Wildcard detection now examines wildcard ARN patterns, not only the literal resource `*`. Only documented action-specific exceptions are accepted (SSM command invocation readback, Route 53 change-status readback, ACM certificate inventory, and ECR/ECS inventory); all other wildcard resource patterns block closure.
- Added an explicit `ROLLBACK` lifecycle stage and included per-operation lifecycle coverage in the plan digest.
- Added `PermissionClosureEngine.toApplyGateProofSummary(report)` as the canonical bridge to UPM; the gate requires the independently expected 64-character plan digest.
- Naming now includes resource-type-specific safe constraints for Azure Storage accounts, GCP project IDs, cPanel/DirectAdmin account names and AWS S3 global namespace scope. Unsupported provider-specific constraints remain fail-closed rather than silently generalized.
- Effective-IAM readback now also requires the adapter to assert that the complete applicable policy-layer inventory was inspected; this remains a trusted-adapter boundary, not a cryptographic receipt.

- CI governance run 1617 exposed a missing canonical `validate-policy-semantics-and-boundaries` execution-order token after the expanded lifecycle was introduced. The bundle order was corrected in the subsequent commit; the corrected head still requires a fresh exact-head CI run.

### Exact-scope and schema hardening

- Route 53 changes now require exactly one normalized record name, one record type and one change action per operation. Broader condition arrays, wildcard values and unresolved placeholders fail before policy generation.
- The bundle JSON Schema now requires the permission-closure, role-partition, Ugondu naming, atomic reservation, effective-IAM readback, provider qualification and APPLY-gate invariants.
- The AWS host capability catalogue now models deployment and rollback SSM documents as separate resource scopes with separately approved command digests.
- The naming authority now has an explicit supported-resource-type allowlist; unrecognized resource types fail with `RESOURCE_NAME_RULE_UNSUPPORTED` instead of receiving a generic name that might violate provider constraints.

### AWS preflight discovery closure

- Added a first-class `route53.hosted_zone_discovery` capability using `route53:ListHostedZonesByName` as a read-only `Resource: "*"` exception. The adapter must query the exact DNS name, accept only an exact zone-name match, record the returned hosted-zone ID, and then compile the final record mutation against that exact hosted-zone ARN. The broad `route53:ListHostedZones` action is not required for this workflow.
- SSM invocation verification now includes both `ssm:GetCommandInvocation` and `ssm:ListCommandInvocations`; AWS documents that GetCommandInvocation reports plugin-level status, while ListCommandInvocations reports command status for the managed node. Both actions lack resource-level IAM authorization, so runtime binds each read to the exact CommandId and InstanceId.
- The Akpati profile now includes the Route 53 zone-discovery preflight as an explicit first-use operation, not an undocumented operator guess.

### Secret-delivery closure

- Added a first-class Secrets Manager capability for `AKPATI_MANDATAG_API_KEY` and `AEROBILL_API_KEY`, with exact secret-ARN reads assigned to `workload_runtime_role` rather than the deployment runner.
- Customer-managed KMS access is separately scoped to the exact key ARN and constrained by `kms:ViaService` plus the exact `kms:EncryptionContext:SecretARN`; AWS-managed-key deployments omit the KMS grant.
- Permission closure now requires every `secretNamesRequired` entry to have a corresponding exact-ARN secret operation. Secret values are prohibited from bundle, plan, SSM command, logs and evidence.
- The Akpati profile contains only secret names and unresolved exact-ARN references. It does not contain API key values.


### UPM APPLY authorization binding

- `PermissionClosureEngine.provePermissionClosure` now requires a SHA-256 execution-IR binding in addition to the provider operation-graph digest. The canonical proof summary carries both digests.
- `UpmExecutionGate.evaluate` requires `requirePermissionClosure: true`, the expected operation-graph digest and a proof whose `executionIrHash` equals UPM's independently computed execution-IR hash. The authorization seal covers the proof and both digests.
- `ProvisioningEngine.executePlan` rejects generic authorizations without the closure flag and expected digest before provider preflight or mutation. A regression test proves generic authorization cannot bypass this APPLY gate.

### Latest exact-head CI evidence — 2026-12-10

- Candidate head: `166b5212013f64a14b462b61c0a47f826096b8cc`.
- Ugondu CI run 164: **SUCCESS** — monorepo workspace build, T03 tokenization audit, repository governance/anti-stub validation, T04 microservice compliance conformance and workspace tests.
- Ugondu Deployment Manifest Qualification run 526: **SUCCESS**.
- COR Certification run 1657 and CI/CD pipeline run 1775 were still in progress at the time of this record. The AWS Physical Qualification Gate was skipped because physical receipts/permissions were not available.
- No AWS policy, SSM command, DNS record or secret was changed by this repository implementation session.

### Remaining release blockers

1. Durable production naming-registry adapter and end-to-end binding of reserved names into every supported provider compiler/ARN builder. The current naming authority and in-memory collision tests are not a production registry.
2. Candidate-bound signed effective-IAM readback receipts from trusted provider adapters. Current readback booleans are not independent cryptographic evidence.
3. Full provider-side IAM evaluation for resource policies, KMS key policies and unsupported IAM policy constructs.
4. AWS caller `UgonduPhysicalTest` has not demonstrated `route53:ListHostedZonesByName` or IAM policy inspection access (`iam:ListAttachedUserPolicies` was denied in the supplied local execution record). The complete first-use operator handoff remains unapplied.
5. Akpati PR #13 physical deployment, exact hosted-zone discovery, DNS readback, health verification, rollback rehearsal and temporary-grant revocation.
6. GCP workload and Azure, Kubernetes, VPS, cPanel/DirectAdmin and generic-hosting physical qualification.

**Disposition: PARTIALLY IMPLEMENTED — NOT COR CERTIFIED — RELEASE BLOCKED.**
