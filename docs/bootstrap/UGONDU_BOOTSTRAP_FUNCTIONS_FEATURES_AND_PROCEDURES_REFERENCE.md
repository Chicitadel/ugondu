<!--
/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Bootstrap / Functions, Features & Procedures Reference
 * File           : UGONDU_BOOTSTRAP_FUNCTIONS_FEATURES_AND_PROCEDURES_REFERENCE.md
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-14
 * Last Modified  : 2026-12-14
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Standards      : AR-GOV-EXEC-001 v1.4.0 Section 6D / AR-DOC-COR-001 v1.0.0
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
-->

# Ugondu Universal Bootstrap — Functions, Features, Steps & Procedures Reference

**Status:** `UPDATED` — authored from the source at the branch head; **not yet independently reviewed** (`AR-DOC-COR-001` §4: `UPDATED` ≠ `VERIFIED`).  
**Intended use:** pre-launch documentation review. Every statement below was taken from a source file, manifest or recorded test/receipt in this repository. Where something is *not* implemented or *not* physically qualified, it is stated as such in §12–§13.  
**Companion documents:** [Usage guide](UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) · [Documentation impact register](../cor/UGONDU_DOCUMENTATION_IMPACT_REGISTER.md) · [Scope requalification](../audit/UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md) · [COR qualification ledger](../audit/UGONDU_COR_FINAL_RELEASE_QUALIFICATION_2026-12-10.md)

---

## 1. What the bootstrap bundle is, and the problem it addresses

**Problem.** In earlier Ugondu deployments, each new application revealed missing permissions only *during* the deployment, forcing the client to come back and adjust the IAM grant.

**Strategy implemented (plan-first permission closure).** Instead of shipping a fixed, hand-curated permission set, Ugondu:

1. compiles the *actual deployment plan* (CloudFormation template, Terraform resource list, DNS/SSM/ACM/CloudFront/provider operations) into an **operation graph**;
2. derives, for every operation, the exact provider actions, verification (read-back) actions, rollback actions and resource ARNs it needs;
3. **reserves every deployer-owned physical resource name first**, then binds those exact names into the ARNs;
4. renders **role-isolated policy packs** (one per mutating logical role) and validates them against a safety contract;
5. proves **operation-to-permission closure** *before* the client is handed anything or `APPLY` starts;
6. **stops with `AUTHORITY_GAP` and zero mutations** if any operation cannot be mapped, any scope is unresolved (`{{…}}`, `*`), or effective authority cannot be proven.

**What this does and does not guarantee.** Missing coverage is moved from *"discovered mid-deployment"* to *"rejected at plan time, before any mutation and before client handoff"*. It does **not** mean every conceivable resource type is already mapped — see §12 for the exact supported set and the known gaps. A resource type outside the compiler map produces `AUTHORITY_GAP` (`UNMAPPED_PLAN_OPERATION`) at planning, and extending the map is a source change plus a re-signed bundle.

---

## 2. End-to-end lifecycle

```mermaid
flowchart TD
  A["Verify signed bundle and standalone runtime"] --> B["Resolve target identity and naming authority"]
  B --> C["Verify caller and root bootstrap authority"]
  C --> D["Acquire fenced single-writer lease"]
  D --> E["Create or verify root registry, KMS keys"]
  E --> F["Signed root evidence receipt, revoke temporary grant, release lease"]
  F --> G["Derive operation graph from the plan"]
  G --> H["Atomically reserve all deployer-owned names"]
  H --> I["Bind reserved physical ARNs into the plan"]
  I --> J["Compile role-isolated policy packs and validate"]
  J --> K["Prove permission closure and effective IAM authority"]
  K --> L["Human approval of plan digest"]
  L --> M["Provider APPLY"]
  M --> N["Read-back, ownership proof, rollback evidence"]
```

**Registry self-dependency.** The naming registry cannot reserve its own name before it exists. `ROOT_BOOTSTRAP` therefore derives the root names (table, KMS aliases, role, policy) deterministically from the same naming catalogue, verifies exact owner metadata before adopting anything, and fails closed on a foreign collision. After the registry is `ACTIVE`, all ordinary resources use atomic reservation.

**Bundle lifecycle stages** (`UNIVERSAL_BOOTSTRAP_LIFECYCLE_STAGES`, 11): `DISCOVER → RESOLVE_TARGET → PLAN → VALIDATE → AUTHORIZE → APPROVE → APPLY → VERIFY → CERTIFY → FREEZE → HANDOFF`.  
**Policy-pack stages** (`POLICY_PACK_LIFECYCLE_STAGES`, 9): `derive → constrain → render → validate → review → install → read_back → execute → verify_and_revoke`.  
**Root-bootstrap stages** (`RootBootstrapLifecycleStage`): `EMPTY_TARGET → BUNDLE_AND_TARGET_PREFLIGHT → ROOT_AUTHORITY_VERIFICATION → ROOT_BOOTSTRAP → NORMAL_DEPLOYER_NAME_RESERVATION → COMPLETE_PERMISSION_CLOSURE → ROLE_POLICY_RENDERING_AND_APPROVAL → NORMAL_FIRST_USE_HANDOFF → APPLY → READBACK_AND_ROLLBACK_QUALIFICATION`.

---

## 3. Package inventory

Directory: [`.governance/platform/bootstrap/`](../../.governance/platform/bootstrap/)

| Artifact | Purpose |
|---|---|
| `universal-bootstrap-bundle.json` | Manifest: **74** required signed artifacts, **34** entrypoint mappings, **54** bundle invariants, **25**-step `execution_order`, required outputs, non-claims |
| `universal-bootstrap-capabilities.json` | Provider/capability registry for **7** providers; lifecycle; editions (`community`, `professional`, `enterprise`) |
| `role-catalog.json` (+ schema) | **8** logical roles |
| `policy-pack-contract.json` (+ `policy-pack.schema.json`) | Safety contract every generated pack is validated against |
| `resource-naming-profile-catalog.json` | `authority: ugondu-deployer`; **43** `DEPLOYER_ASSIGNED` profiles + **39** exemptions |
| `resource-naming-coverage-matrix.json` | **82** unique provider/resource classifications (43 + 39), per-provider summary |
| `aws-host-operations-capability-catalog.json` | `systems_manager.run_command`, `route53.record_change`, `dynamodb.atomic_resource_name_registry` |
| `aws-ecs-ecr-discovery-policy.json` | Read-only ECS/ECR inventory policy template |
| `gcp-bootstrap-profile.json` | Plan-bound GCP Workload Identity Federation bootstrap contract |
| `profiles/akpati-staging-deployment-profile.json` | Target-bound **sample** profile (not deployment authority; unresolved bindings stay `{{…}}`) |
| `schemas/*.schema.json` | JSON Schema 2020-12 for bundle, role catalogue, policy pack |

Policy templates: [`policy-packs/aws/cor/bootstrap/`](../../policy-packs/aws/cor/bootstrap/) — six root-bootstrap templates (execution-role policy, caller-activation, caller-provisioner, role trust policy, KMS signing-key policy, DynamoDB-encryption-key policy) plus a read-only discovery policy.

Executables: [`scripts/bootstrap/`](../../scripts/bootstrap/)

| Script | Role |
|---|---|
| `validate-bundle.mjs` | Structural/cross-artifact validator (explicitly **not** a qualification) |
| `pack-standalone-bundle.mjs` | Exports and signs the zero-dependency standalone package |
| `aws-root-bootstrap.mjs` | First-use `ROOT_BOOTSTRAP`, handoff rendering, expired-lease recovery |
| `aws-normal-deployer-plan.mjs` | Plan preview, name reservation, policy-pack compilation, S3 ownership qualification |
| `gcp-one-step-bootstrap.mjs` | GCP WIF bootstrap (`npm run bootstrap:gcp`) |

**Standalone package composition.** Signed manifest artifacts: **74**. Allowlisted runtime files: **14** = **11** compiled continuity modules (`AwsCliRootBootstrapTransport`, `AwsLiveIamAttestationAdapter`, `CanonicalPolicyRegistry`, `DynamoDbResourceNameRegistry`, `DynamoDbRootBootstrapLease`, `PermissionClosureEngine`, `ResourceNamingStrategy`, `RootBootstrapEngine`, `UniversalBootstrapCompiler`, `UniversalBootstrapRuntime`, `UniversalBootstrapTypes`) + **3** support files (`server/shared/dist/i18n.js`, `node_modules/@ugondu/shared/i18n.js`, `node_modules/@ugondu/shared/package.json`). The 14-file count is unrelated to the 34-entrypoint count. It is a **control-plane** package; it does not contain Ugondu's workload services or third-party SDKs.

---

## 4. Logical roles and permission model

| Role | May mutate | Purpose |
|---|:--:|---|
| `bootstrap_authority` | no | One-time/controlled approved-role setup; no self-escalation, no wildcard administrator |
| `runner_base` | no | Authenticate Ugondu client/CI, discover targets, narrow assume-role only |
| `execution_role` | yes | Applies only approved plan operations; permissions derived from the plan |
| `iac_service_role` | yes | Provider-native orchestrator (e.g. CloudFormation) role; separate from runner and runtime |
| `workload_runtime_role` | no | Identity of the deployed app; data-plane only |
| `dns_certificate_role` | yes | Route53 / ACM lifecycle; zone ownership proven, reversible changes |
| `state_artifact_role` | no | IaC state/artifacts/evidence; encrypted, locked, versioned |
| `observer_verifier` | no | Read-only read-back; verification failure blocks certification |

Enforced rules: `runner_base` and `observer_verifier` can never receive a mutation pack (`PROHIBITED_MUTATION_ROLE_BINDING`); administrator/wildcard defaults are rejected; `iam:PassRole` must be resource-scoped and carry `iam:PassedToService`.

---

## 5. Function reference

### 5.1 `UniversalBootstrapRuntime` (static)
| Function | Behaviour |
|---|---|
| `resolveRepositoryRoot(customRootDir?)` | Finds the root containing the bundle manifest (explicit dir, `cwd`, or relative to the module) |
| `loadUniversalBootstrapBundle(root?, {requireDetachedSignature?})` | Loads manifest, capabilities, roles, contract, schemas; enforces invariants, artifact shape, duplicate/path-containment checks, entrypoint membership, the required runtime-dependency list; verifies the detached signature when a trust anchor is set or signing is required (`NODE_ENV=production`, `UGONDU_REQUIRE_BUNDLE_SIGNATURE=true`) |
| `parseCloudFormationTemplateResources(template)` | Extracts logical id, type and properties (JSON or YAML-subset) |
| `derivePlanOperationGraph(input)` | Compiles CFN / Terraform / DNS / SSM / ACM / CloudFront / provider operations into operations, role bindings and `resourceNameIntents`; returns `READY` or `AUTHORITY_GAP` with a diagnosis. Accepts `customRootDir` so standalone runs use the signed naming catalogue |
| `applyNameReservationsToPlan(graph, receipts)` | Verifies each receipt against its intent, writes `deployerPhysicalName`, **rebinds AWS operation ARNs and `PassRole` targets to the reserved names**, recomputes `planDigest`, emits `resourceNameBindings` |
| `recompilePlanAfterProviderNameConflict(...)` | After a *negative* ownership read-back: tombstones the rejected reservation (`ABORTED`), reserves the next deterministic suffix, recompiles the plan digest and role packs (fails if the digest is unchanged) |
| `generatePlanBoundPolicyPack({graph, roleId, targetRoleArn, ...})` | Renders one role's policy documents (split to ≤ 6144 compact chars each, ≤ 10 documents), adds `PassRole` statements, tags scope with `PhysicalName=…`, validates against the contract |
| `validatePolicyPackAgainstContract(pack)` | Rejects over-broad actions, admin managed policies, oversize documents, unscoped `PassRole`, mutation roles `runner_base`/`observer_verifier` |
| `diagnoseBootstrapDenial(...)` | Classifies a raw denial (`SCP_DENY`, `PERMISSIONS_BOUNDARY_DENY`, `SESSION_POLICY_DENY`, `EXPLICIT_DENY_POLICY`, `TRUST_POLICY_DENY`, `RESOURCE_POLICY_DENY`, `KMS_KEY_POLICY_DENY`, `MISSING_PASS_ROLE`, `MISSING_SERVICE_LINKED_ROLE`, `WRONG_ACCOUNT_OR_REGION`, `IDENTITY_POLICY_MISSING`) into an `AuthorityGapDiagnosis` with remediation options |
| `resolveUniversalCapabilityAccess(capabilityId, edition)` | Edition-aware capability lookup; unknown capability → `UNKNOWN_BOOTSTRAP_CAPABILITY` |
| `computeBundleArtifactManifestDigest(root?)` / `verifyDetachedBundleSignature({...})` | Canonical manifest digest and RSASSA-PSS-SHA-256 (or Ed25519) verification |

### 5.2 `PermissionClosureEngine`
| Function | Behaviour |
|---|---|
| `provePermissionClosure({graph, roleArns, effectiveIamByRole, requireEffectiveIamReadback, runtimePrerequisites, secretNamesRequired})` | Gates: 100 % operation-to-permission coverage, role isolation, effective IAM authority, first-use bootstrap/handoff completeness. Result `CLOSED` or `AUTHORITY_GAP`; includes `qualificationStatus`, `wildcardExceptions` (only e.g. `ssm:GetCommandInvocation`), and a `firstUseBootstrap` package (`noIncrementalAdjustment`, trust prerequisites, rollback plan, read-back commands) |
| `evaluateEffectiveIamAuthority(...)` | Evaluates identity policies, trust, permissions boundary, SCPs, session policy; status `EFFECTIVE` / `AUTHORITY_GAP` / `UNVERIFIED`; requires a signed authority receipt |
| `resolveProviderQualificationStatus(provider)` | `aws` → `TARGET_DISCOVERY_VERIFIED_DEPLOYMENT_UNQUALIFIED`; `gcp` → `BOOTSTRAP_VERIFIED_WORKLOAD_UNQUALIFIED`; all others `UNQUALIFIED` |

### 5.3 `ResourceNamingStrategy`
| Function | Behaviour |
|---|---|
| `createCandidate(request, attempt)` | Deterministic name from organisation, product, environment, provider, account, region, parent scope, type, logical id and deployment key; profile-driven length/pattern/normalisation; length-prefixed uniqueness scope key; `ownerKey = owner:<identityDigest>`; attempt ≤ 32 |
| `reserve(request, registry, max=8)` | Atomic reservation with deterministic collision retry |
| `createWithCollisionRecovery(...)` | Full create path: reserve → **fresh plan-bound authorization** → provider create → **exact-owner read-back** → adopt/abort. Ambiguous failures keep the reservation (never released without proof) |
| `assertReservationMatches(receipt, request)` | Tamper/aliasing check of a receipt against its request |

Names are **immutable after create** and existing resources are **never renamed or adopted without ownership proof**.

### 5.4 Registry and lease adapters
- `DynamoDbResourceNameRegistry.reserveName / abortReservation` — conditional put (`attribute_not_exists(scopeKey)`), strongly consistent read-back, `ALREADY_RESERVED_BY_OWNER` idempotency, permanent `ABORTED` tombstones (never deleted/recycled).
- `AwsCliDynamoDbTransport` — `putItemIfAbsentOrOwned`, `getItemConsistent`, `markItemAbortedIfOwned`.
- `DynamoDbRootBootstrapLeaseAdapter` — acquire / renew-and-verify / release / recover-expired with monotonic `fencingGeneration`; recovery needs the stale token, generation, operator attestation and reason; never deletes or overwrites an unexpired lease.

### 5.5 `RootBootstrapEngine`
| Function | Behaviour |
|---|---|
| `deriveRootResourceNames(target)` | Deterministic table, signing/encryption KMS aliases, role, policy and grant names + `identityDigest` |
| `deriveRootBootstrapPolicyDigests(target)` | Renders the six templates for the exact target, canonicalises, SHA-256s them |
| `renderRootBootstrapOperatorHandoff(target)` | Produces the six rendered policy documents + digests for the administrator |
| `renderRootKmsKeyPolicyDocument / renderRootDynamoDbEncryptionKeyPolicyDocument` | Individual key policies |
| `execute(input, transport)` | Runs `ROOT_BOOTSTRAP` (see §7.3); returns `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION`, `AUTHORITY_GAP` or `ROOT_BOOTSTRAP_FAILED` with step records and recovery guidance |
| `recoverExpiredLease(input, transport)` | Audited lease recovery |

`AwsCliRootBootstrapTransport` implements the AWS CLI transport (describe/provision keys and table, PITR/encryption, minimum bootstrap authority with a 900-second tagged STS session, grant revocation, lease operations, KMS signing, orphan-key recovery by alias/tag inspection, fail-closed on ambiguity).

### 5.6 Other modules
- `UniversalBootstrapCompiler` — `CLOUDFORMATION_RESOURCE_MAP`, `computePlanDigest`, `buildAuthorityGapDiagnosis`, `validatePolicyPackAgainstContract`.
- `CanonicalPolicyRegistry` — canonical JSON, policy digests, role/pack registry, `verifyPolicyIntegrity`.
- `AwsLiveIamAttestationAdapter` — live IAM/STS/Organizations inspection and KMS-signed authority receipts; **deliberately returns `AUTHORITY_GAP`** where inspection layers are not collected (no receipt from incomplete inspection).

---

## 6. CLI reference

All CLIs: Node ≥ 20; **no credential flags** (`--access-key`, `--secret-key`, `--session-token` are rejected); AWS credentials come only from the AWS CLI credential chain; unreplaced placeholders (`YOUR_…`, `REPLACE_…`, `<…>`) exit `2` before any AWS call.

### 6.1 `npm` scripts
`bootstrap:build` (scoped TypeScript build of shared i18n + continuity) · `bootstrap:validate` · `bootstrap:validate:strict` (exits `2` without physical receipts) · `bootstrap:pack` · `bootstrap:aws-root` · `bootstrap:aws-plan` · `bootstrap:gcp` · `test:bootstrap-fail-closed` · `test:bootstrap-bundle` · `test:bootstrap:gcp`.

### 6.2 `pack-standalone-bundle.mjs`
`--out-dir <dir>` (must not contain/be inside the repo) · `--clean` · `--skip-build` · `--sign-kms-key-id <arn>` + `--sign-kms-region <r>` **or** `--sign-private-key-file <pem>` (mutually exclusive) · `--public-key-out <path>` (required for trust-anchor handoff; **must be outside** `--out-dir`). Output JSON: artifact counts, `sourceManifestDigest`, `runtimeManifestDigest`, `signingMode`, `signingPublicKeySha256`. Both detached signatures (`universal-bootstrap-bundle.sig`, `standalone-runtime-manifest.sig`) are self-verified before being written. Unsupported flags (e.g. the legacy `--output-dir`) fail.

### 6.3 `aws-root-bootstrap.mjs`
Modes: `bootstrap` (default) · `render-operator-handoff` · `recover-expired-lease`.

| Input | Flag / env |
|---|---|
| Account, region, environment, namespace | `--account-id` `--region` `--environment` `--organization-namespace` / `UGONDU_ROOT_BOOTSTRAP_*` |
| Caller, policy ARN, transaction | `--caller-principal-arn` `--bootstrap-authority-policy-arn` `--transaction-id` |
| Six approved digests | `--bootstrap-authority-policy-sha256` `--caller-activation-policy-sha256` `--caller-provisioner-policy-sha256` `--bootstrap-authority-trust-policy-sha256` `--root-kms-key-policy-sha256` `--root-dynamodb-encryption-key-policy-sha256` |
| Recovery | `--expected-stale-lease-token` `--expected-fencing-generation` `--operator-attestation` `--recovery-reason` |
| Handoff | `--handoff-out-dir` |
| Root | `--custom-root-dir` |

Trust: `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM` (out-of-band) and the detached signatures. Order enforced: signature verify → CLI-source hash check → (signed standalone runtime verify **or** scoped build) → module load. Exit: `0` success · `1` runtime/verification failure · `2` argument/input error.

### 6.4 `aws-normal-deployer-plan.mjs`
Modes: `preview-plan` (offline, no reservation) · `reserve-and-compile` · `qualify-s3-ownership`.

Inputs: `--account-id --region --environment --organization-namespace --project-slug --transaction-id --caller-principal-arn --execution-role-arn` (required), `--iac-service-role-arn`, `--cloudformation-template-file`, `--s3-logical-id`, `--validate-access-analyzer true|false`, `--retain-created-bucket true|false`, `--custom-root-dir`, `--out-dir` (**outside** the bundle). Env equivalents: `UGONDU_NORMAL_PLAN_*`.

Outputs in `--out-dir`: `preview-plan.json` or `plan-operation-graph.json`, `reservation-readbacks.json`, one `<role>-policy-pack.json` per mutating role, `normal-deployer-plan-manifest.json`.

Behaviour: verifies the root registry table (`ACTIVE`, key schema, KMS, at-rest encryption, PITR, deletion protection, resource-policy absence verified, owner digest) before any reservation; reserves each `DEPLOYER_ASSIGNED` name with consistent read-back; binds ARNs; compiles packs; optionally validates each document with IAM Access Analyzer (any `ERROR`/`SECURITY_WARNING` aborts). `qualify-s3-ownership` additionally creates a bucket under the reserved name, tags `UgonduIdentityDigest`, verifies region + tag read-back, repeats to prove idempotent adoption, and deletes with verified absence (unless retained). **It does not perform a workload `APPLY`.**

---

## 7. Procedures

### 7.1 Build and validate (source checkout)
`npm ci` → `npm run bootstrap:build` → `npm run bootstrap:validate` → `npm run test:bootstrap-fail-closed`. (Full PowerShell/Bash commands: usage guide Steps 1–2.)

### 7.2 Export, sign and distribute
Pack with a **dedicated release KMS CMK** (production) or an ephemeral RSA key (rehearsal only; shred immediately). Distribute the public key **out of band**. Draft key policy, signer role and procedure: [`release-signing/`](release-signing/README.md) (not applied anywhere; the KMS signing path is covered by mocked tests only). Never reuse the target account's evidence-signing key or a rehearsal key for release custody.

### 7.3 First-use `ROOT_BOOTSTRAP`
1. **Preflight** — verify signature, target identity, naming catalogue.
2. **Administrator pre-provisions** (rendered by `render-operator-handoff`): the bootstrap-authority role and hash-pinned managed policy, caller activation/provisioner policies, trust policy. The engine **never** creates roles or writes inline policies and never receives `iam:CreateRole`/`PutRolePolicy`/`PassRole`/`UpdateAssumeRolePolicy`.
3. Verify authority (digests match rendered templates, trust verified, no unexpected attachments).
4. Create/verify the DynamoDB registry; enable PITR and deletion protection; confirm `GetResourcePolicy` absence on two reads.
5. **Acquire the fenced lease before creating any KMS key or alias.**
6. Provision/verify two separate CMKs: `RSA_2048 SIGN_VERIFY` (evidence) and `SYMMETRIC_DEFAULT` (registry encryption); bind the registry to the symmetric key; read back.
7. Attach the exact policy to the role (temporary grant), assume it for a 900-second tagged session, sign the receipt (`RSASSA_PSS_SHA_256`), verify the signature against the returned public key.
8. **Revoke** the temporary grant (read back `AttachedPolicies: []`), release the lease with token read-back.
Lease TTL 1800 s. Pre-mutation fencing checks run before each mutating/privileged step.

### 7.4 Normal-deployer reservation and policy-pack compilation
`preview-plan` → review intents → `reserve-and-compile` → review packs → administrator attaches/approves packs → closure proof → approval of `planDigest` → `APPLY` (provider adapter) → read-back.

### 7.5 Provider name conflict
Create fails with a name conflict → **negative owner read-back required** → tombstone → next deterministic suffix → recompile plan digest **and** packs → fresh authority → retry (budget ≤ 8, hard cap 32). Positive owner match ⇒ idempotent adoption. Unavailable read-back ⇒ reservation preserved, operator reconciles.

### 7.6 Expired-lease recovery
Stop all workers → prove prior worker and STS session cannot mutate → preserve lease item/CloudTrail → operator approval → `--mode recover-expired-lease` → read back `RELEASED` and incremented generation. An expired lease is **never** auto-stolen.

### 7.7 Rollback and cleanup
Every operation carries rollback actions in its pack. Provider qualification must show reverse-dependency compensation and post-delete absence read-back (demonstrated for the S3 case).

---

## 8. Resource coverage compiled today (AWS)

**CloudFormation types mapped (21):** `EC2::VPC`, `InternetGateway`, `VPCGatewayAttachment`, `Subnet`, `RouteTable`, `Route`, `SubnetRouteTableAssociation`, `SecurityGroup`, `Instance`; `IAM::Role`, `IAM::InstanceProfile`; `S3::Bucket`; `ECR::Repository`; `ECS::Cluster`, `ECS::Service`, `ECS::TaskDefinition`; `RDS::DBInstance`; `Route53::RecordSet`; `CertificateManager::Certificate`; `CloudFront::Distribution`; `Budgets::Budget`.  
Role mapping: all network/compute/storage/container/database/IAM/budget → `iac_service_role`; Route53/ACM → `dns_certificate_role`; CloudFront → `execution_role`.

**Terraform types mapped (19):** `aws_vpc`, `internet_gateway`, `subnet`, `route_table`, `route`, `route_table_association`, `security_group`, `iam_role`, `iam_instance_profile`, `instance`, `s3_bucket`, `db_instance`, `ecr_repository`, `ecs_cluster`, `ecs_service`, `ecs_task_definition`, `route53_record`, `acm_certificate`, `cloudfront_distribution`; plus the S3/DynamoDB state-backend operation.

**Dedicated operation inputs:** `dnsOperations` (exact hosted zone, normalised names, record types, change verbs; unresolved `{{…}}`/`*` rejected), `ssmOperations` (exact instance, pinned document, command-digest approval), `acmCertificateRequest` (CloudFront ⇒ `us-east-1`, regional ⇒ stack region), `cloudFrontDistribution`, `terraformBackend`, generic `providerOperations`. ECS/ECR plans add an **isolated read-only inventory** statement (`ecr:DescribeRepositories`, `ecs:ListClusters`) kept separate from mutations.

**Provider catalogue (7):** `aws`, `azure`, `gcp`, `kubernetes`, `vps_private_cloud`, `cpanel_directadmin_shared_hosting`, `generic_hosting`. Naming coverage per provider (profiles + exemptions): aws 15+25 · gcp 7+3 · azure 6+3 · kubernetes 8+2 · vps_private_cloud 4+2 · cpanel_directadmin_shared_hosting 3+3 · generic_hosting 0+1.

---

## 9. Bundle invariants (54), grouped

- **Fail-closed core:** `fail_closed`, `unknown_or_missing_artifact_is_fatal`, `permission_denials_must_emit_AUTHORITY_GAP_and_stop`, `unsupported_or_unqualified_adapters_must_not_report_success`, `post_mutation_readback_and_evidence_required`, `master_and_protected_branches_must_not_be_mutated_directly`.
- **Closure & scoping:** `permission_closure_before_client_handoff`, `no_runtime_privilege_escalation_or_client_bundle_adjustment`, `runtime_permissions_must_not_exceed_approved_plan`, `account_tenant_region_namespace_and_resource_scope_must_be_bound_before_apply`, `policy_documents_must_be_partitioned_by_logical_role`, `policy_generation_must_be_deterministic`, `dry_run_and_policy_diff_required`, `approval_required_for_privilege_or_destructive_changes`, `secrets_must_not_be_serialized_into_bundle_or_ledger`, `every_role_must_reference_policy_profile`, `every_policy_profile_must_reference_provider_and_capability_ids`.
- **Naming:** `deployer_owns_resource_naming`, `atomic_name_reservation_before_apply`, `never_rename_existing_resources_automatically`, `every_planned_resource_requires_naming_profile_or_explicit_exemption`, `provider_side_name_conflicts_require_owner_verification_and_tombstones`, `unknown_provider_owner_must_never_be_adopted`, `provider_collision_retries_are_bounded_and_deterministic`, `provider_create_success_requires_exact_owner_readback`, `ambiguous_provider_create_failure_requires_owner_readback_before_abort_or_retry`, `ambiguous_provider_create_must_preserve_reservation`, `every_provider_create_attempt_requires_fresh_plan_bound_authority`, `provider_collision_retry_must_recompile_plan_and_policy_before_retry`.
- **Root bootstrap:** `root_bootstrap_resolves_empty_target_before_name_reservation`, `root_resource_adoption_requires_owner_identity_readback`, `root_bootstrap_temporary_privileges_must_be_revoked_on_all_failure_paths`, `root_bootstrap_must_not_create_roles_or_write_inline_policies`, `root_bootstrap_role_must_be_preprovisioned_and_trust_verified`, `root_bootstrap_policy_must_be_customer_managed_hash_pinned_and_target_scoped`, `caller_can_attach_only_the_exact_approved_root_policy`, `root_bootstrap_requires_single_writer_registry_lease`, `root_bootstrap_lease_release_requires_owner_token_readback`, `root_registry_requires_deletion_protection`, `root_signing_key_requires_rsa_sign_verify_key_policy_verification`, `root_signing_key_policy_must_be_target_role_and_algorithm_pinned`, `root_registry_resource_policy_must_be_verified_and_nonpublic`, `root_bootstrap_evidence_signature_must_verify_against_returned_public_key`, `assumed_root_bootstrap_role_is_kms_signer_only`, `root_policy_hashes_must_be_derived_from_validated_target_rendered_templates`, `root_caller_and_role_policy_hashes_must_be_derived_from_validated_target_rendered_templates`, `abstract_transport_contract_does_not_equal_physical_provider_implementation`.
- **Package integrity:** `bootstrap_runtime_dependencies_must_be_manifested`, `bootstrap_cli_uses_direct_bootstrap_entrypoints`, `bootstrap_build_uses_scoped_workspace_configs`, `bootstrap_cli_verifies_bundle_before_loading_runtime`, `bootstrap_build_runs_only_after_signature_verification`, `bundle_artifact_sort_is_locale_independent`, `bootstrap_cli_enforces_required_runtime_dependency_set`.

---

## 10. Failure and diagnostic catalogue

| Area | Representative codes |
|---|---|
| Bundle / trust | `BUNDLE_TRUST_ANCHOR_MISSING`, `BUNDLE_SIGNATURE_INVALID`, `BUNDLE_INVARIANT_VIOLATION`, `BUNDLE_MANIFEST_PATH_UNSAFE`, `BUNDLE_ENTRYPOINT_NOT_MANIFESTED`, `BUNDLE_CRITICAL_RUNTIME_DEPENDENCY_UNMANIFESTED`, `STANDALONE_RUNTIME_ARTIFACT_DIGEST_MISMATCH`, `STANDALONE_RUNTIME_UNEXPECTED_FILE`, `ROOT_BOOTSTRAP_CLI_SOURCE_MISMATCH`, `NORMAL_DEPLOYER_CLI_SOURCE_MISMATCH` |
| Plan / policy | `AUTHORITY_GAP`, `POLICY_PACK_VALIDATION_FAILED`, `PROHIBITED_MUTATION_ROLE_BINDING`, `NO_OPERATIONS_FOR_ROLE`, `MISSING_TARGET_ROLE_ARN`, `ROLE_SEPARATION_INVARIANT_VIOLATION`, `AWS_BUDGET_NAME_UNRESOLVED`, `ACCESS_ANALYZER_POLICY_REJECTED` |
| Naming | `RESOURCE_NAMING_PROFILE_MISSING`, `RESOURCE_NAMING_PROFILE_AMBIGUOUS`, `RESOURCE_NAME_RESERVATION_MISMATCH`, `RESOURCE_NAME_COLLISION_BUDGET_EXHAUSTED`, `RESOURCE_NAME_CREATED_OWNERSHIP_MISMATCH`, `RESOURCE_NAME_CREATED_OWNERSHIP_UNVERIFIED`, `RESOURCE_NAME_PROVIDER_OWNERSHIP_UNVERIFIED`, `RESOURCE_NAME_REAUTHORIZATION_REQUIRED`, `PROVIDER_CONFLICT_OWNERSHIP_READBACK_REQUIRED` |
| Registry / lease | `DYNAMODB_RESERVATION_READBACK_MISMATCH`, `DYNAMODB_BOOTSTRAP_LEASE_*`, `ROOT_BOOTSTRAP_LEASE_FENCING_LOST`, `ROOT_BOOTSTRAP_CONCURRENT_EXECUTION`, `ROOT_BOOTSTRAP_LEASE_RELEASE_FAILED` |
| Root bootstrap | `ROOT_AUTHORITY_INSUFFICIENT`, `ROOT_BOOTSTRAP_SIGNING_KEY_UNAVAILABLE`, `ROOT_BOOTSTRAP_CORRUPT_REGISTRY`, `ROOT_BOOTSTRAP_ENCRYPTION_OR_PITR_FAILED`, `ROOT_BOOTSTRAP_REVOCATION_FAILED`, `ROOT_BOOTSTRAP_AUTHORITY_SETUP_FAILED`, `ROOT_BOOTSTRAP_EVIDENCE_SIGNING_FAILED`, `ROOT_BOOTSTRAP_RESOURCE_OWNERSHIP_CONFLICT`, `ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS`, `ROOT_BOOTSTRAP_RESOURCE_POLICY_UNVERIFIED`, `ROOT_BOOTSTRAP_PREFLIGHT_FAILED` |
| CLI input | `ROOT_BOOTSTRAP_CLI_*`, `NORMAL_DEPLOYER_CLI_*`, `BOOTSTRAP_PACK_*` (including `*_PLACEHOLDER_NOT_REPLACED`, `*_PUBLIC_KEY_OUT_INSIDE_BUNDLE_FORBIDDEN`) |
| Attestation | `AWS_KMS_AUTHORITY_SIGNATURE_INVALID`, `ORGANIZATIONS_*` |

The full source list (72 distinct codes in `server/capabilities/src/continuity/`) is the authority; this table is representative, not exhaustive.

---

## 11. Evidence and receipts produced

Signed root receipt (`receiptDigest`, `signatureBase64`, `RSASSA_PSS_SHA_256`, `signingKeyId`, timestamp) · lease item (`fencingGeneration`, `leaseState`) · reservation receipts (`reservationId`, `receiptDigest`, `scopeKey`, `ownerKey`) · consistent registry read-backs · `planDigest` before/after binding · policy-pack digests · IAM Access Analyzer results · provider ownership read-back · teardown absence read-back · `AUTHORITY_GAP` diagnoses. Receipts carry no secret values.

---

## 12. Coverage limits and known gaps (read before launch)

1. **Closed-world plan compiler.** Only the types in §8 compile. Resource types named in the capability text (`ELB`, `Secrets Manager`, `CloudWatch`, `Backup`, `KMS` as workload resources) have **no CloudFormation/Terraform mapping in the compiler**, so a plan using them returns `AUTHORITY_GAP` at planning. `AWS::Logs::LogGroup` and `AWS::DynamoDB::Table` have naming profiles but **no compiler mapping**. Extending requires a source change, test, re-signed bundle.
2. **No workload `APPLY` in the standalone CLI.** `aws-normal-deployer-plan.mjs` reserves names, compiles/validates packs and (only for S3) proves provider ownership. Multi-resource provisioning adapters and live `AwsLiveIamAttestationAdapter` workload-role receipts are not physically qualified.
3. **Role ARN simplification.** In the CLI, `dns_certificate_role`, `state_artifact_role` and `workload_runtime_role` packs all target the supplied `--execution-role-arn`. Distinct per-role ARNs are not yet CLI inputs. The execution role must be an **administrator-provisioned execution role — not** the root bootstrap authority role (a KMS-signer only).
4. **Provider qualification.** Physical evidence exists only for AWS staging `971671216490 / eu-west-3` (root bootstrap, reservations, Access Analyzer, S3 ownership). `gcp` is bootstrap-only; `azure`, `kubernetes`, `vps_private_cloud`, `cpanel_directadmin_shared_hosting` are `UNQUALIFIED`; `generic_hosting` is probe-only and mutations return typed-unavailable.
5. **Trust root.** Release signing with a dedicated HSM/KMS CMK and out-of-band trust-root distribution is not yet in place; rehearsals used ephemeral keys.
6. **Akpati.** The profile is a template with unresolved bindings (SSM document ARN/digest, hosted zone, record names/types/verbs, rollback digests). The live cutover/rollback is not performed.
7. **Evidence provenance.** The AWS receipts recorded in the ledgers come from operator-run and workstation-run executions; they are not an independent third-party audit.

---

## 13. Qualification status matrix

| Capability | Source | Unit/CLI tests | Live AWS staging | Commercially qualified |
|---|:--:|:--:|:--:|:--:|
| Signed bundle + standalone runtime verification | ✔ | ✔ | ✔ | ✘ (production custody open) |
| Naming authority, 43/39/82 matrix | ✔ | ✔ | ✔ (AWS) | ✘ (6 providers open) |
| `ROOT_BOOTSTRAP`, lease fencing, recovery | ✔ | ✔ | ✔ | ✘ |
| Atomic reservation + ARN binding + packs | ✔ | ✔ | ✔ | ✘ |
| IAM Access Analyzer validation | ✔ | ✔ (mocked) | ✔ | ✘ |
| S3 ownership/adoption/teardown | ✔ | ✔ | ✔ | ✘ |
| Multi-resource workload APPLY | partial | partial | ✘ | ✘ |
| Effective-IAM attestation of workload roles | partial | ✔ (mocked) | ✘ | ✘ |
| Azure / Kubernetes / VPS / shared hosting / generic | profiles | ✔ | ✘ | ✘ |

---

## 14. Pre-launch review checklist

- [ ] Reviewer independent of the author confirms every §5–§8 statement against source.
- [ ] `npm run bootstrap:build && bootstrap:validate && test:bootstrap-fail-closed` pass on the exact release commit.
- [ ] Manifest counts match: **74** artifacts, **34** entrypoints, **14** runtime files.
- [ ] Release bundle signed with the dedicated production CMK; public key distributed out of band.
- [ ] Per-role execution/IaC/DNS role ARNs decided for each target (see §12.3).
- [ ] Target resource types checked against §8; any gap has an owner and a dated plan.
- [ ] Akpati profile placeholders resolved and approved before any cutover.
- [ ] Candidate-build screenshots `UG-001..UG-012` and diagrams captured; locale parity checked; publication verified.
- [ ] `PARTIAL — RELEASE BLOCKED` disposition re-evaluated only after §12 items 2, 4, 5 and 6 close.
