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

### Step 2: Reserve Ugondu-Controlled Resource Names\nEvery deployment first derives a non-mutating intent graph, then reserves all managed resource names through `ResourceNamingAuthority` before policy generation. The production implementation must use a durable atomic registry unique on provider scope + canonical resource identity and provider scope + allocated name. If the registry is unavailable or a collision cannot be resolved, stop before APPLY; never fall back to application-supplied names, random suffixes or provider auto-naming. The reservation proof must bind to the exact final plan digest, and the final provider operation graph must consume the reserved names rather than re-derive names from application slugs.\n\n### Step 3: Resolve Target Parameters & Derive the Complete Operation Graph
Never use wildcards or `{{...}}` placeholders at runtime. Resolve account ID, region, instance ID, both deployment and rollback SSM document ARNs and command SHA-256 digests, and Route53 hosted-zone/record scopes first, then compile the operation graph:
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
    rollbackDocumentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiRollback',
    rollbackCommandDigestSha256: '<64-char-sha256>',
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
Every Ugondu deployment adapter must convert the verified report with `PermissionClosureEngine.toApplyGateProofSummary(report)` and pass that summary plus the independently expected plan digest to `UpmExecutionGate.assertPermissionClosureBeforeApply(proof, planDigest)` before entering `APPLY`. Any missing, unclosed, or digest-mismatched closure proof fails closed.

### Step 7: Provider Qualification Matrix
| Provider | Capability Closure | Physical Qualification Status |
|---|---|---|
| `aws` | Capability mappings present; effective IAM, naming reservations and target deployment still require closure proof | `UNQUALIFIED` (Akpati physical deployment, DNS, IAM read-back and rollback are blocked) |
| `gcp` | WIF bootstrap + provider operations | `BOOTSTRAP_VERIFIED_WORKLOAD_UNQUALIFIED` |
| `azure`, `kubernetes`, `vps_private_cloud`, `cpanel_directadmin_shared_hosting`, `generic_hosting` | Capability-operation closure supported | `UNQUALIFIED` (until physical staging receipts are recorded) |


## 8. Naming authority and collision policy

Ugondu is the deployment naming authority. Application-provided names are treated as hints/metadata, not final cloud resource names.

The naming identity is the tuple:
`provider + providerScope(account/project/cluster/host) + organization + tenant + product + application + environment + component + resourceType`.

The naming service normalizes identifiers, derives a deterministic provider-safe candidate with a stable SHA-256 suffix, then atomically reserves it in the central registry. A collision with another canonical identity produces a deterministic alternate candidate; the registry is the final arbiter. Repeated reservation of the same identity is idempotent. Registry unavailability, exhausted collisions, invalid provider syntax or plan-digest mismatch fails closed.

A reservation proof must be bound to the exact operation-graph digest and included in the permission-closure report. The registry must persist reservations across deployments and support ownership verification, lease/retention policy, controlled release after deletion, rename migration and tombstones to prevent accidental reuse. Do not release a name until provider-side deletion and dependent-resource cleanup are verified.

## 9. Qualification truthfulness

Capability coverage, policy generation, an online SSM agent, or a successful dry-run is not physical COR qualification. Provider status remains `UNQUALIFIED` until a reviewed receipt proves deployment, integration, health, rollback, access revocation and evidence for the exact release candidate. No provider is marked physically verified by a static provider-name lookup.


**Implementation boundary:** the repository currently contains the naming authority contract and deterministic allocation engine. A production-backed atomic registry adapter and complete binding of every provider resource compiler to allocated names remain required before this control can be considered operationally complete. The test in-memory registry is test-only and is not a production authority.


Route 53 operations are decomposed to one exact normalized record name, one record type and one change action per operation. Multi-record or multi-action condition sets are rejected rather than widened. Resource naming rules are explicit per provider/resource type; an unlisted type stops at preflight with `RESOURCE_NAME_RULE_UNSUPPORTED` until a reviewed rule is added.


### AWS DNS discovery preflight
For a DNS zone whose ID is not yet known, compile and run the read-only `route53.hosted_zone_discovery` preflight using `route53:ListHostedZonesByName` with the exact requested DNS name. Select only an exact zone-name match, record its hosted-zone ID, and then compile the final record mutation against the pinned hosted-zone ARN. Do not grant `route53:ListHostedZones` merely to discover a single zone. SSM execution status readback must call both `GetCommandInvocation` and `ListCommandInvocations`, filtering every read by the exact transaction CommandId and managed InstanceId.


### Secret delivery
Resolve exact Secrets Manager ARNs before policy generation. Grant `DescribeSecret` and `GetSecretValue` only to `workload_runtime_role` for those exact ARNs. If a customer-managed KMS key is used, grant `kms:Decrypt` only on its exact key ARN with `kms:ViaService` bound to the regional Secrets Manager endpoint and `kms:EncryptionContext:SecretARN` bound to the exact secret. Secret values must never be embedded in the bundle, plan, SSM command payload, logs or evidence.


### UPM authorization binding
For an APPLY authorization, pass `requirePermissionClosure: true`, the exact operation-graph `expectedPlanDigest`, and `PermissionClosureEngine.toApplyGateProofSummary(report)` into `UpmExecutionGate.evaluate`. The summary must include the SHA-256 of the exact execution IR; UPM compares it with its own IR digest and includes the closure proof and digest in the authorization seal. `ProvisioningEngine.executePlan` rejects generic authorizations without this bound proof before provider preflight or mutation.


### Conditional KMS policy
If a secret uses the AWS-managed Secrets Manager key, omit the customer-managed KMS operations and their KMS policy statements. If a customer-managed key is used, resolve its exact key ARN and retain the per-secret `kms:ViaService` and `kms:EncryptionContext:SecretARN` conditions. Do not leave placeholders or grant a wildcard key.
