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


## Additional findings from final qualification review (2026-12-10)

### Naming ownership and collision safety

Ugondu is the authoritative naming allocator. A deterministic identity tuple (organization, product, environment, provider, account/tenant, region, parent scope, resource type, logical ID and deployment key) generates stable candidate names with a SHA-256 suffix. Provider/resource-specific profiles enforce case, character and length constraints. A durable registry must atomically reserve names; read-then-write checks are not concurrency-safe. Collision retries use deterministic attempt suffixes, persist the selected name and recompile the plan digest. Existing resources are never silently renamed or adopted without ownership proof.

### False-positive closure controls

The first implementation of the closure engine could mark Azure operations CLOSED without provider-native policy packs and could mark effective IAM as verified from static policy documents plus a Boolean. This is corrected: provider role-pack generation is required for every mutating role; AWS effective authority requires a current provider read-back receipt signed with the dedicated KMS asymmetric key using RSASSA_PSS_SHA_256 and bound to plan digest and role ARN; absent evidence is UNVERIFIED and blocks APPLY. The receipt key is held by the trusted provider adapter, not supplied by an application or user. Provider qualification remains unqualified until candidate-bound physical receipts exist; SSM managed-node discovery alone is not full AWS deployment qualification.

The first-use gate now requires a complete role pack set, assigned trust targets, prerequisites, rollback and read-back commands. Missing closure proofs are denied by the UPM gate.

**Qualification limitation:** concrete source adapters now exist: `DynamoDbResourceNameRegistry.ts` implements conditional durable reservation/tombstone operations, and `AwsLiveIamAttestationAdapter.ts` implements AWS CLI role/policy inspection, policy simulation and KMS asymmetric receipt signing. They have not yet been deployed and physically qualified against the target account. The live inspector explicitly marks unavailable session-policy, resource-policy, KMS-key-policy, SCP or AssumeRole-canary evidence incomplete; the closure engine must return `AUTHORITY_GAP` rather than issue a complete attestation. Source presence and unit tests are not physical-provider evidence.


### Attestation and authorization hardening

- Authority receipts use KMS `RSASSA_PSS_SHA_256`, not a process-shared HMAC secret. Set `UGONDU_AUTHORITY_ATTESTATION_KEY_ID`, `UGONDU_AUTHORITY_ATTESTATION_PUBLIC_KEY_PEM`, and the AWS region only after the asymmetric SIGN_VERIFY key and key policy have been provisioned and reviewed.
- The current AWS CLI inspector intentionally cannot attest: Organizations SCPs, session policy, resource policy, KMS key policy and AssumeRole canary coverage are not yet collected and are marked incomplete. The adapter returns `AUTHORITY_GAP` rather than issue a misleading receipt.
- UPM authorization seals bind the permission-closure proof, resource-name bindings, authorization ID and expiry. Tests reject tampering with each.
- The provider fabric applies the signed reserved name to the concrete provider config field before provisioning. Requested names are retained as logical evidence; unsupported config shapes fail closed.
- Aborted DynamoDB reservations are tombstoned, never deleted/recycled.


## 2026-12-11 root bootstrap and naming closure update

- Ugondu remains the naming authority as `ugondu-deployer`; the canonical profile catalogue supplies provider/resource constraints and the DynamoDB registry is the durable atomic reservation implementation.
- `ResourceNamingStrategy.createWithCollisionRecovery` preserves an owner-bound reservation after any provider outcome that may have committed. Only a confirmed provider name conflict with completed negative ownership read-back may tombstone and advance. Unavailable read-back or a successful create with unverified ownership fails closed without releasing the reservation.
- The bootstrap manifest now contains 48 required artifacts. The runtime/compiler dependencies `UniversalBootstrapTypes.ts` and `CanonicalPolicyRegistry.ts` were added after dependency-closure inspection found they were imported but not integrity-manifested.
- Runtime bundle loading now validates manifest shape, duplicate artifact IDs/paths, safe path containment, required artifact existence, entrypoint membership and critical runtime dependency coverage. The bundle schema requires both dependency-closure and ambiguous-create reservation invariants.
- The updated source and tests remain subject to exact-head CI completion, local fast-forward/test verification, fresh detached bundle signing and controlled AWS physical qualification.


## Scoped bootstrap entrypoint and transitive dependency closure — 2026-12-11

The second import-graph pass identified that the AWS live attestation adapter imports `PermissionClosureEngine.ts`, that the root bootstrap CLI imported the broad `@ugondu/capabilities` package barrel, and that `UniversalBootstrapRuntime.ts` imported the broad `@ugondu/shared` barrel. The bootstrap path has been narrowed and the signed scope expanded:

- `PermissionClosureEngine.ts` is now a required signed artifact.
- `aws-root-bootstrap.mjs` loads only the compiled `RootBootstrapEngine.js` and `AwsCliRootBootstrapTransport.js` modules through Node `createRequire`; it no longer imports the `@ugondu/capabilities` barrel.
- `UniversalBootstrapRuntime.ts` imports the narrow `@ugondu/shared/i18n` subpath rather than the shared package root.
- Dedicated `tsconfig.bootstrap.json` files and `build:bootstrap` workspace scripts compile the shared i18n module first and then the explicit bootstrap continuity dependency set. The root command is `npm run bootstrap:build`.
- The signed manifest binds the root lockfile, both workspace package manifests and TypeScript configs, scoped build configs, i18n source and all 12 locale dictionaries.
- The bundle now has 69 required artifacts and mandatory direct-entrypoint/scoped-build invariants. CI runs the scoped build as a separate Release Integrity step.

This closes the identified source/module-loading dependency gap. It does not replace exact-head CI, local fast-forward/testing, fresh detached production signing or live AWS physical qualification.


## Signature-before-load execution boundary — 2026-12-11

The detached bundle signature is now verified by the small Node-only CLI preflight before any compiled bootstrap module is imported. The preflight checks required manifest artifacts, safe paths, unique IDs/paths, entrypoint membership, the executing CLI's hash against its signed artifact, and the RSA-PSS/SHA-256 signature over the canonical digest. Only after success does the CLI rebuild the scoped bootstrap modules from the signed source using `npm run bootstrap:build`; the runtime verifies the signature again before provider mutation.

Artifact path ordering now uses code-point lexical ordering in both verifier implementations, avoiding locale-dependent digest differences between signing and deployment hosts. The CLI itself remains the minimal trusted bootstrap verifier: execute it from the immutable reviewed commit and verify that commit independently. A fresh detached signature must be generated for the new digest.


## Critical dependency-set enforcement before signature/build — 2026-12-11

The CLI preflight now carries an explicit reviewed set of 34 critical runtime/build/localization paths and refuses to proceed unless every one is present in the required signed artifact set. This check occurs before signature verification, scoped compilation or compiled-module loading. The same invariant is enforced by the bundle schema, runtime, standalone validator and regression tests. This prevents a signed but incomplete manifest from silently omitting a known required dependency.
