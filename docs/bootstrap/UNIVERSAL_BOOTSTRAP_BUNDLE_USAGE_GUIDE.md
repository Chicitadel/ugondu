# Ugondu Universal Bootstrap Bundle — Directory & Step-by-Step Usage Guide

**Bootstrap Bundle Directory:** [`.governance/platform/bootstrap/`](../../.governance/platform/bootstrap/)  
**Task ID:** `UG-UPLM-BOOTSTRAP-UNIVERSAL-001`  
**Core Principle:** *Pre-authorise by declared capability and prove 100% permission closure before client handoff or `APPLY` — never discover missing permissions mid-deployment.*

---

## 1. Bundle Directory Contents

| File | Purpose |
|---|---|
| [`universal-bootstrap-bundle.json`](../../.governance/platform/bootstrap/universal-bootstrap-bundle.json) | Canonical bundle manifest, invariants, execution order, and required outputs |
| [`universal-bootstrap-capabilities.json`](../../.governance/platform/bootstrap/universal-bootstrap-capabilities.json) | Provider capability registry (`aws`, `gcp`, `azure`, `kubernetes`, `vps_private_cloud`, `cpanel_directadmin_shared_hosting`, `generic_hosting`) |
| [`role-catalog.json`](../../.governance/platform/bootstrap/role-catalog.json) | Logical role definitions (`bootstrap_authority`, `runner_base`, `execution_role`, `iac_service_role`, `workload_runtime_role`, `dns_certificate_role`, `state_artifact_role`, `observer_verifier`) |
| [`policy-pack-contract.json`](../../.governance/platform/bootstrap/policy-pack-contract.json) | Policy safety invariants, quota limits (6144 chars), and fail-closed contract |
| [`aws-host-operations-capability-catalog.json`](../../.governance/platform/bootstrap/aws-host-operations-capability-catalog.json) | Scoped SSM Run Command & Route53 record lifecycle mappings |
| [`aws-ecs-ecr-discovery-policy.json`](../../.governance/platform/bootstrap/aws-ecs-ecr-discovery-policy.json) | Minimal read-only ECS/ECR discovery policy |
| [`gcp-bootstrap-profile.json`](../../.governance/platform/bootstrap/gcp-bootstrap-profile.json) | Plan-bound GCP Workload Identity Federation bootstrap contract |
| [`profiles/akpati-staging-deployment-profile.json`](../../.governance/platform/bootstrap/profiles/akpati-staging-deployment-profile.json) | Target-bound Akpati `eu-west-3` (`i-09d077ebb3f9dfa83`) profile template |
| [`schemas/`](../../.governance/platform/bootstrap/schemas/) | JSON Schema Draft 2020-12 validators for bundle, role catalog, and policy packs |

---

## 2. Step-by-Step Usage Guide

### Step 1: Validate Bundle Structural Integrity
Run the built-in bundle validator before any plan compilation:
```bash
npm run bootstrap:validate
npm run test:bootstrap-fail-closed
```
*(Note: `npm run bootstrap:validate:strict` intentionally exits with code `2` unless physical qualification receipts are present.)*

### Step 2: Resolve Target Parameters & Derive the Complete Operation Graph
Never use wildcards or `{{...}}` placeholders at runtime. Resolve account ID, region, instance ID, SSM document ARN, command SHA-256 digest, and Route53 hosted-zone/record scopes first, then compile the operation graph:
```ts
import { UniversalBootstrapRuntime, PermissionClosureEngine } from '@ugondu/capabilities';

const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
  provider: 'aws',
  accountId: '971671216490',
  region: 'eu-west-3',
  environment: 'staging',
  projectSlug: 'akpati',
  transactionId: 'tx-akpati-pr13',
  callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
  executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
  ssmOperations: [{
    instanceId: 'i-09d077ebb3f9dfa83',
    documentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiDeploy',
    commandDigestSha256: '<64-char-sha256>',
    requiresCommandDigestApproval: true,
  }],
  dnsOperations: [{
    hostedZoneId: '<VERIFIED_HOSTED_ZONE_ID>',
    recordName: 'staging.akpati.example',
    recordType: 'A',
    action: 'UPSERT',
  }],
});
```
If any operation is unmapped or any scope contains `{{...}}` or `*`, `graph.status` returns `'AUTHORITY_GAP'` (`exitCode: 1`) with zero mutations.

### Step 3: Resolve Ugondu-Owned Names Before Permission Closure
`derivePlanOperationGraph` now emits provider/resource-specific `resourceNameIntents` from the canonical naming profile catalogue. Reserve each intent through a durable atomic registry using `ResourceNamingStrategy.reserve(...)`, then call `UniversalBootstrapRuntime.applyNameReservationsToPlan(graph, receipts)` before generating policy packs. This binds collision-resolved names into a new plan digest. `PermissionClosureEngine` rejects APPLY if any required reservation is absent or mismatched. The AWS capability catalogue includes the DynamoDB atomic name-registry permission contract, but the durable registry adapter and table still require implementation and physical qualification. A collision produces a deterministic next candidate; an existing resource is never renamed or adopted without ownership proof. The registry adapter must be durable and strongly consistent; an in-memory or read-then-write registry is not production-qualified.

### Step 4: Prove Permission Closure & Generate Role-Partitioned Policy Packs
Run `PermissionClosureEngine.provePermissionClosure(...)` to:
1. Verify 100% operation-to-permission and lifecycle-stage coverage.
2. Generate strictly isolated policy packs per logical role (`execution_role`, `dns_certificate_role`, `iac_service_role`, `state_artifact_role`) — never mixing roles and never granting mutations to `runner_base` or `observer_verifier`.
3. Evaluate effective IAM authority across **identity policies**, **trust policy**, **permissions boundary**, **SCPs**, and **session policies**.
4. Produce either a **Delegated First-Use Bootstrap** transaction or a **Complete Operator Handoff** package (`noIncrementalAdjustment: true`).

### Step 5: First-Use Bootstrap or Complete Operator Handoff
- **Option A — Delegated Bootstrap (`professional` / `enterprise`)**: `bootstrap_authority` attaches the generated per-role policy packs, verifies effective read-back (`aws iam list-attached-role-policies` + `get-policy-version`), and revokes temporary bootstrap grants before workload `APPLY`.
- **Option B — Complete Operator Handoff (`community` or restricted environments)**: The operator applies all policy packs, trust prerequisites, and runtime prerequisites from `report.firstUseBootstrap` in a single pass. Client execution remains blocked until read-back verification succeeds.

### Step 6: Mandatory Pre-`APPLY` Gate
Every Ugondu deployment adapter must pass `UpmExecutionGate.assertPermissionClosureBeforeApply(proof, planDigest)` before entering `APPLY`. Any missing, unclosed, or digest-mismatched closure proof fails closed.

### Step 7: Provider Qualification Matrix
| Provider | Capability Closure | Physical Qualification Status |
|---|---|---|
| `aws` | AWS capability compilation and SSM managed-node discovery | `TARGET_DISCOVERY_VERIFIED_DEPLOYMENT_UNQUALIFIED` (IAM attestation, DNS scope, deployment, rollback and revocation remain unverified) |
| `gcp` | WIF bootstrap + provider operations | `BOOTSTRAP_VERIFIED_WORKLOAD_UNQUALIFIED` |
| `azure`, `kubernetes`, `vps_private_cloud`, `cpanel_directadmin_shared_hosting`, `generic_hosting` | Capability-operation closure supported | `UNQUALIFIED` (until physical staging receipts are recorded) |


## Final execution hardening (2026-12-10)

- The authorization signature covers the permission-closure proof, deployer physical-name bindings, authorization ID and expiry. A binding cannot be appended or changed after approval.
- The fabric applies the approved physical name to the concrete provider config field (`name` or `instanceName`) before handler validation and provider dispatch; unsupported resource shapes fail closed.
- Aborted DynamoDB reservations are tombstoned and never deleted/recycled. Re-provisioning after an abort receives the next deterministic collision suffix.
- AWS authority receipts use an asymmetric AWS KMS `RSASSA_PSS_SHA_256` signature verified against a pinned public key and key ID. The signer is a dedicated KMS key; the private key is not placed in Ugondu.
- Attestation is denied unless the read-back transport proves trust, identity policies, permissions boundary, Organizations SCPs, session policy, resource policies, KMS key policies, an AssumeRole canary and complete action/resource simulation. The current AWS CLI transport does not yet collect all these layers, so it deliberately returns `AUTHORITY_GAP`; no live authority receipt is issued from incomplete inspection.
