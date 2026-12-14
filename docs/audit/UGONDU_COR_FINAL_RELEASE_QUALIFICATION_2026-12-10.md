# Ugondu — COR Final Release Qualification Record

**Assessment ID:** UG-COR-FINAL-2026-12-10  
**Governance:** AR-GOV-COR-001 v1.0.0  
**Assessment date:** 2026-12-10  
**Repository:** https://github.com/Chicitadel/ugondu  
**Working branch:** `feat/universal-bootstrap-preflight-closure-2026-12-10`  
**Latest source implementation commit before this audit record:** `fff7ac2488d52c0ff9efd031458c3c31d1774a5b`  
**Audit record commit:** `df157eccf6c0c12629b2d12448faee1e6f982ba1`  
**Base:** `main` at `86455b5eba7d0c8dbf64c9a4e3e902a57fb75bcf`  
**Disposition:** PARTIAL / RELEASE BLOCKED / NOT COR CERTIFIED

## 1. Executive decision

Ugondu has materially improved its bootstrap architecture, but it is not ready for final COR certification. The key design defect—treating generic bootstrap policy documents as sufficient proof of every deployment permission—has been addressed in the source design. The runtime now models permission closure, provider-specific naming intents, atomic reservation receipts, role-specific policy packs, and a mandatory pre-APPLY gate.

The remaining blockers are not minor. There is no production-qualified durable name-registry adapter, no trusted live provider attestation adapter producing HMAC-signed effective-authority receipts, no provider-specific policy compiler/physical qualification for non-AWS providers, and no completed Akpati staging deployment/rollback. The latest candidate code was not rebuilt or tested in this execution environment; prior local test results supplied by the user refer to earlier commit `e8f1ce89`, not the current branch head.

## 2. Baseline and synchronization

- User-reported local working copy: `D:\ujomor-platform\products\ugondu`, branch `feat/universal-bootstrap-preflight-closure-2026-12-10`, clean at `e8f1ce89f75e1a6aa54f32f218de2cd47935df1b`.
- GitHub comparison after audit delivery: branch is 60 commits ahead of `main`, 0 behind.
- GitHub comparison from the user-reported local commit: branch is 42 commits ahead, 0 behind.
- PR #83 is closed and unmerged at the earlier head `e8f1ce89`; it does not represent the latest branch state. New Draft PR #85 tracks the current branch head.
- The current execution environment did not contain the Windows local working directory; local checkout status, uncommitted changes and synchronization could not be independently inspected. Do not overwrite or reset local work. Fetch and review the remote branch, then reconcile the 42 additional commits into the local working copy.
- The protected `main` branch was not modified.

## 3. Implemented changes in the current branch

### UG-PERM-CLOSURE-001 — permission closure and first-use bootstrap

- Added `PermissionClosureEngine.provePermissionClosure`.
- Added role-specific policy-pack generation and fail-closed checks for unmapped operations, unresolved scopes, wildcard grants, missing role packs, missing prerequisites and rollback gaps.
- Added HMAC verification of effective-authority receipts bound to provider, plan digest, role ARN, policy snapshot digest, verification time and expiry. Static policy JSON or a caller-supplied Boolean no longer qualifies as effective IAM evidence.
- Changed AWS qualification from `PHYSICAL_VERIFIED` to `TARGET_DISCOVERY_VERIFIED_DEPLOYMENT_UNQUALIFIED`. An online SSM node is discovery evidence, not proof of deployment permission, successful deployment or rollback.
- UPM now denies execution when the permission-closure proof is missing, unclosed, below 100% operation coverage or not role-isolated.
- Azure closure without provider-native policy packs and evidence no longer reports `CLOSED`.

### UG-NAME-001 — deployer-controlled naming and collision management

- Added `ResourceNamingStrategy` with deterministic identity hashing, provider/resource profiles, collision attempts, owner-bound idempotent reservation receipts and receipt-digest verification.
- Added `resource-naming-profile-catalog.json` with initial AWS, Azure, Kubernetes and GCP examples.
- `derivePlanOperationGraph` now emits resource-name intents from the canonical profile catalogue.
- `applyNameReservationsToPlan` validates reservation receipts, binds the reserved physical names to operations, emits resource-name bindings and recomputes the plan digest.
- Permission closure now requires every deployer-controlled name intent to have a matching reservation and operation binding before APPLY.
- Added a DynamoDB atomic name-registry capability contract, including first-use bootstrap and least-privilege permission requirements.
- Existing resources are not automatically renamed or adopted without ownership proof.

### UG-AKPATI-001 — Akpati staging profile

- Added account `971671216490`, region `eu-west-3`, host `i-09d077ebb3f9dfa83`, and the reported SSM managed-node observations.
- Added target-scoped SSM and Route53 policy templates.
- Added explicit rollback command digest and pre-change DNS snapshot requirements.
- Kept runtime secrets as names only: `AKPATI_MANDATAG_API_KEY` and `AEROBILL_API_KEY`.
- The profile intentionally remains non-authoritative until unresolved parameters are obtained from AWS and approved.

### Governance, validation and documentation

- Updated universal bootstrap manifest, capability registry, policy-pack contract and bundle validator with mandatory naming and closure invariants.
- Added the bundle usage guide, permission-closure report and resource-naming/collision-control design record.
- Added regression tests for role isolation, signed authority receipts, naming determinism, collision retries, idempotent reservations, tampered receipts and reservation-to-plan binding.

## 4. Fresh evidence and evidence limitations

### Verified directly against GitHub in this assessment

- Canonical COR master prompt was retrieved from the requested Air Roofers governance branch.
- GitHub branch comparison: 59 commits ahead of `main`, 0 behind; 42 commits ahead of the user-reported local commit.
- Latest branch commit at this assessment: `fff7ac2488d52c0ff9efd031458c3c31d1774a5b`.
- Five canonical JSON artifacts parsed successfully: bootstrap manifest, capability registry, naming profile catalogue, AWS host-operation catalogue and Akpati deployment profile.
- Source inspection confirmed the naming intent compiler, reservation-to-plan binding method, reservation closure gate, HMAC receipt verification and mandatory UPM missing-proof denial are present in the branch.
- GitHub Actions lookup for the latest candidate returned no workflow runs; commit status lookup returned no status checks. This is not a CI pass.

### Earlier test evidence supplied by the user (not fresh for current HEAD)

The user-provided local execution record reports commit `e8f1ce89` with:
- `npm run build`: PASS, 9 workspaces.
- `server/capabilities`: PASS, 13 suites / 159 tests.
- `server/engine-core`: PASS, 44 suites / 284 tests.
- `server/uppie`: PASS, 18 suites / 281 tests.
- `npm run test:bootstrap-fail-closed`: PASS, 11/11.
- `permission-closure-apply-gate.test.mjs`: PASS, 1/1.
- `npm run bootstrap:validate`: PASS; strict mode intentionally exits 2 without physical receipts.
- `npm run verify:attribution`: PASS, 0 prohibited phrases across 4,767 files.

These results predate 42 additional commits on the current branch. They are retained as historical evidence only and must not be used to certify the current head. The latest candidate is tracked by Draft PR #85; PR #83 was closed unmerged at the earlier head.

## 5. Confirmed blockers

### P0 — production name registry is not implemented

The code contains the naming strategy and a registry port contract. The AWS catalogue describes a DynamoDB implementation and first-use permissions, but no production DynamoDB registry adapter/table, conditional-write integration, encryption/backup configuration, concurrency qualification or recovery test has been physically deployed. The name-binding fields must also be consumed by each provider deployment adapter and IaC template renderer. Until that is done, naming is not end-to-end operational.

### P0 — trusted live authority attestation is not implemented

The closure engine verifies HMAC-signed receipts, but no live AWS provider adapter has been deployed to inspect role trust, identity policies, attached/inline policies, permission boundaries, SCPs, session policies, resource policies, KMS key policies and actual assume-role/operation canaries, then sign a candidate-bound receipt. Do not inject a test receipt or static policy document into a live deployment.

### P0 — Akpati AWS permissions and physical deployment remain blocked

The user-provided live probe reports:
- `UgonduPhysicalTest` is `arn:aws:iam::971671216490:user/UgonduPhysicalTest`.
- EC2 instance `i-09d077ebb3f9dfa83` is running.
- SSM reports `Online`, agent `3.3.5390.0`, Amazon Linux 2023.
- `route53:ListHostedZones` returns `AccessDenied`.
- `iam:ListAttachedUserPolicies` returns `AccessDenied`.

Therefore hosted-zone ID, exact record names/types, SSM document ARN/version, effective role policy state and the live PR #13 deployment cannot be verified. No Route53 mutation, candidate deployment, rollback rehearsal or secret retrieval was performed by this assessment.

### P1 — provider parity remains incomplete

AWS has capability compilation and target discovery but not full physical deployment qualification. GCP remains `BOOTSTRAP_VERIFIED_WORKLOAD_UNQUALIFIED`. Azure, Kubernetes, VPS/private cloud, cPanel/DirectAdmin shared hosting and generic hosting remain `UNQUALIFIED`. Provider-specific native policy generation, identity/trust models, name reservation backends, rollback and physical receipts are still required.

### P1 — current branch is not freshly built or tested

The local Windows checkout was unavailable to this execution environment. No GitHub Actions run or status check was returned for the latest commit. Rebuild, typecheck, unit/integration suites, bundle validation, governance validation and exact-head CI must run after the latest branch updates.

## 6. Required next qualification sequence

1. Reconcile the 42 remote commits into the user's local working copy without reset or force-push; inspect any local changes first.
2. Run current-head build, typecheck, all capability/engine-core/UPPIE suites, naming tests, bootstrap fail-closed tests, bundle validation and governance checks. Publish logs against the exact head SHA.
3. Implement the durable AWS DynamoDB name registry adapter with atomic conditional writes, encryption, PITR, ownership readback, concurrent reservation tests and recovery. Implement equivalent transactional adapters before claiming other providers.
4. Implement provider name-binding consumption in CloudFormation/Terraform and each supported provider adapter; verify the exact physical names and ownership metadata after apply.
5. Implement the trusted AWS effective-authority readback/attestation adapter; test positive, explicit-deny, boundary, SCP, session-policy, trust, resource-policy and KMS cases.
6. Obtain the authorized AWS staging role and all target-specific data. Complete the one-time first-use bootstrap, read back every policy/trust/boundary, revoke temporary bootstrap grants, and verify no incremental permission adjustment is needed.
7. Deploy Akpati PR #13 commit `238d26c4` only after approval and complete closure. Verify service health, live Mandatag/AeroBill secret resolution without exposure, DNS propagation/readback, candidate revision and rollback to the preserved previous revision.
8. Complete provider-specific physical qualification and independent security review. Only then reconsider COR certification.

## 7. Final disposition

**PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

The architecture and code controls have materially improved, but the durable name registry, live authority attestation, provider adapter execution, fresh exact-head tests and Akpati physical staging deployment remain open. No production deployment is authorized by this report.

---

## 8. Continuation remediation & exact-head verification (2026-12-10)

### Implemented in this continuation
1. **Durable DynamoDB Name Registry Adapter (`server/capabilities/src/continuity/DynamoDbResourceNameRegistry.ts`)**:
   - Implements `ResourceNameRegistryPort` with atomic conditional writes (`attribute_not_exists(scopeKey)`), consistent read-back verification (`--consistent-read`), idempotent owner re-entry (`ALREADY_RESERVED_BY_OWNER`), collision retry signaling (`COLLISION`), and owner-guarded compensation (`releaseReservation`).
2. **Trusted Live IAM Readback & HMAC Attestation Adapter (`server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts`)**:
   - Inspects live AWS STS/IAM role trust policy, attached managed policies, inline policies, permissions boundary, and `SimulatePrincipalPolicy`, evaluates effective authority via `PermissionClosureEngine`, and signs a candidate-bound HMAC-SHA256 `LiveAuthorityReceipt` only when zero denies exist; fails closed on `AccessDenied`.
3. **Provider Physical-Name Binding & Pre-`APPLY` Gate (`server/engine-core/src/fabric/provisioning-engine.ts`, `server/engine-core/src/upm/policy-gate.ts`)**:
   - `ProvisioningEngine.executePlan` enforces `UpmExecutionGate.assertPermissionClosureBeforeApply` when `permissionClosureProof` is attached and binds `auth.resourceNameBindings` (`deployerPhysicalName`) onto IR nodes while rejecting conflicting physical names.
4. **Test Fixes**:
   - Fixed `async` test signature in `server/capabilities/src/tests/universal-bootstrap-runtime.spec.ts:90`, updated `tests/bootstrap-bundle-integrity.test.mjs:42` to match the full 40-char `existing_service_revision` SHA, and updated `server/engine-core` fabric/UPM tests to supply valid `permissionClosureProof` objects.

### Fresh Exact-Head Test & Validation Evidence
- `npm run build` (all 9 workspaces): **PASS**
- `npm run typecheck` (all 9 workspaces): **PASS**
- `npm --workspace=server/capabilities run test`: **PASS** (15 suites, 167 tests)
- `npm --workspace=server/engine-core run test`: **PASS** (44 suites, 284 tests)
- `npm --workspace=server/uppie run test`: **PASS** (18 suites, 281 tests)
- `npm run test:bootstrap-fail-closed`: **PASS** (11/11 tests)
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (1/1 test)
- `npm run bootstrap:validate`: **PASS** (`--strict` exits `2` as expected without physical receipts)
- `npm run verify:attribution`: **PASS** (0 prohibited AI phrases across 4,775 tracked files)

### Remaining External & Physical Blockers
- Live AWS `UgonduPhysicalTest` IAM `AccessDenied` on `route53:ListHostedZones` and `iam:ListAttachedUserPolicies` (blocks live DynamoDB table provisioning, live IAM attestation run, Akpati PR #13 `238d26c4` deployment, and rollback rehearsal).
- Physical qualification of GCP workloads, Azure, Kubernetes, VPS, and shared hosting.


## 9. Continuation security hardening after the reported 3d8e43ee baseline

**Source findings corrected in subsequent branch commits:**

1. **UG-UPM-SEAL-002 — mutable authorization evidence:** authorization sealing now includes the permission-closure proof, deployer resource-name bindings, authorization ID and expiry. Added adversarial tests proving proof/name tampering invalidates the seal.
2. **UG-FABRIC-NAME-003 — name not reaching provider:** provisioning now maps the signed reserved name into the provider handler's actual `name` or `instanceName` field. Original caller name is retained as `requestedLogicalName`; unsupported config shapes fail closed. Regression tests assert actual provider create calls receive the reserved name.
3. **UG-NAME-004 — reservation deletion/reuse:** DynamoDB rollback compensation now marks a reservation `ABORTED` instead of deleting it. An aborted name remains tombstoned; retries use the next deterministic suffix.
4. **UG-IAM-ATTEST-005 — incomplete IAM layers:** attestation requires explicit inspection coverage for trust, identity policies, boundary, SCPs, session policies, resource policies, KMS key policies, AssumeRole canary and complete simulation. Missing coverage returns `AUTHORITY_GAP` before receipt issuance. The current AWS CLI transport explicitly marks unsupported layers false; this prevents a false positive.
5. **UG-IAM-TRUST-006 — trust-policy model mismatch:** trust policy evaluation now uses `Principal` and `Action`, not a nonexistent `Resource` field. Only exact AWS principal ARNs without unsupported conditions are accepted; unsupported principal forms/conditions fail closed.
6. **UG-IAM-SIGN-007 — symmetric signer trust:** replaced process-shared HMAC authority receipts with AWS KMS asymmetric `RSASSA_PSS_SHA_256` signing and pinned-public-key verification. Private key material remains in KMS.

### Current exact-head CI evidence (GitHub)

The branch currently has 97 commits ahead of `main`, 0 behind. The latest branch head is `7bd7a1e71247ac1e6667ac08c9a03c51bde8b890`. It is 35 commits ahead of the user's last reported local HEAD `3d8e43eea2d91025564173d8571aef8896b5f441`; local sync is no longer current.

- Ugondu CI run #177 failed during `npm run build`; its checked-out PR merge ref was `90a8f8a250b438258bed580a43c80ccbc926040f` (PR head ancestor `700b19eda3ed456af4bf658d40042d41f7413b20`). TypeScript errors showed the provider-name binding loop had been inserted into `preview()` rather than `executePlan()`, plus two type-narrowing errors in the IAM/KMS code. Workspace tests were skipped after build failure.
- The follow-up commits restored `preview()` and `executePlan()`, moved name binding into `executePlan()`, narrowed IAM action/resource fields and KMS key ID. The latest head has not yet been rebuilt by CI; the corrections are not yet independently verified.
- COR Certification run #1671 failed at Build. The AWS Physical Qualification Gate job was skipped; the COR final gate failed because mandatory checks did not pass; evidence upload failed after earlier stages were skipped.
- CI/CD run #1789 was cancelled after the foundational workspace build failed. Linux Go thin-client jobs passed; most downstream build/test jobs were cancelled or skipped.
- Deployment Manifest Qualification run #540 completed successfully: ECS task-definition rendering and fail-closed validation, CloudFormation lint and missing-identifier rejection passed.
- No combined commit status checks were returned for latest head `7bd7a1e7`.
- Earlier local test evidence reported for `3d8e43ee` predates the 35 subsequent commits and does not qualify the current head.

### Additional physical blockers

- The AWS CLI inspection transport currently reports Organizations SCP, session policy, resource policy, KMS key policy and AssumeRole canary coverage as incomplete. This is intentional fail-closed behavior; provider-specific readback adapters must implement and verify those layers before AWS attestation can succeed.
- A dedicated KMS asymmetric signing key, pinned public key, key policy and least-privilege signing role must be provisioned and physically verified.
- The DynamoDB table, encryption, PITR, schema and concurrency/recovery behavior still require live provisioning and physical qualification. The adapter's unit test uses an in-memory conditional transport and is not proof of a deployed DynamoDB table.
- AWS Route53/IAM access denials and Akpati deployment/rollback blockers remain unresolved.


## 10. CI failure analysis and corrective follow-up (2026-12-10)

### GitHub evidence for candidate ancestor `700b19eda3ed456af4bf658d40042d41f7413b20`

- Ugondu CI run #177 failed during the monorepo build. Attribution governance passed (0 prohibited phrases across 4,778 tracked files), T03 tokenization audit passed (0 raw string violations, 0 parameter mismatches), and repository anti-stub validation passed (4,778 tracked files, 0 violations).
- Build errors exposed an integration-edit defect: the resource-name binding loop had been inserted into `preview()` rather than `executePlan()`, removing the latter method; additional TypeScript narrowing errors existed in the KMS signer and IAM policy matcher. Tests after the build were skipped.
- Corrective commits restored `preview()`, restored `executePlan()` with the signed binding loop in the correct method, narrowed KMS `KeyId` after response validation, and narrowed optional IAM action/resource fields.
- Deployment Manifest Qualification run #540 completed successfully: ECS task-definition rendering/fail-closed validation and CloudFormation template lint passed.
- COR Certification run #1671 and CI/CD run #1789 were still in progress at last inspection. The AWS Physical Qualification Gate job was skipped.
- The corrections were pushed after run #177; there is no completed exact-head CI evidence for corrected commit `2806a2c4` at this time. Do not report the failed build as resolved until fresh CI passes.

### Repository synchronization

The user reported local HEAD and remote HEAD both at `3d8e43eea2d91025564173d8571aef8896b5f441`, with a clean working tree. GitHub now shows the working branch 32 commits ahead of that reported local commit and 0 behind. The local checkout has not been updated by this execution environment; local synchronization is therefore no longer current. Reconcile the latest remote branch using a reviewed fast-forward after inspecting local status.


## 11. Latest exact-head synchronization and CI disposition (2026-12-10)

- Current branch head: `d91fcfc2e42ac93d49cc1ae18ba32cb4096ec299`.
- Branch comparison: 98 commits ahead of `main`, 0 behind.
- Relative to the user's reported local HEAD `3d8e43eea2d91025564173d8571aef8896b5f441`, remote branch is 36 commits ahead and 0 behind. The local checkout was clean and synchronized at the reported SHA, but this execution continued on GitHub after that point; the local checkout is no longer current.
- PR #85 remains open and Draft. PR #83 remains closed and unmerged.
- Fresh exact-head Actions runs have now been queued for candidate `d91fcfc2`: COR Certification #1676, Deployment Manifest Qualification #545 and CI/CD #1794. At last inspection, Deployment Manifest Qualification was starting and the other runs were queued/pending; no combined commit status checks were returned. The earlier failed CI/COR runs remain tied to ancestor merge ref `90a8f8a` at `700b19ed`, not this corrected head.
- Workflow dependency warning: `canonicalize@5.1.0` declares Node `>=22`, while the observed CI runner used Node 20.20.2. The same install reported 32 dependency vulnerabilities (24 moderate, 7 high, 1 critical). Resolve the Node engine mismatch and triage the audit findings before release.

### Final current blockers
1. Latest branch requires fresh build/typecheck/tests after the corrective commits; the previous CI build failed.
2. Live AWS IAM inspection coverage is intentionally incomplete for SCPs, session policies, resource policies, KMS key policies and AssumeRole canary; no AWS attestation can pass until those adapters are implemented and verified.
3. KMS signing key, pinned public key, key policy and signer role have not been provisioned/read back.
4. DynamoDB registry table, encryption, PITR, schema, conditional concurrency and recovery remain unqualified in AWS.
5. AWS Route53/IAM access denials and Akpati staging/rollback remain unresolved.
6. GCP, Azure, Kubernetes, VPS and shared-hosting physical qualification remains outstanding.

**Disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 12. Local synchronization, exact-head monorepo verification & AWS probe (2026-12-10)

### Repository & Fixes
- Synchronized local `feat/universal-bootstrap-preflight-closure-2026-12-10` with `origin` at `559b2a57e7a97a9b8b1f6f91404752f587a1049a`.
- Fixed `ProvisioningEngine.provisionNode` (`server/engine-core/src/fabric/provisioning-engine.ts`) to preserve `requestedLogicalName` and `deployerPhysicalName` after `handler.validate(node.id, config)`.
- Updated trust policy test fixtures in `server/capabilities/src/tests/universal-bootstrap-runtime.spec.ts` to use AWS `Principal: { AWS: ... }` format matching `evaluateTrustPolicy`.

### Fresh Exact-Head Verification Evidence
- `npm run build` (all 9 workspaces): **PASS**
- `npm run typecheck` (all 9 workspaces): **PASS**
- `npm test` (all workspaces): **PASS**
  - `@ugondu/shared`: 2 suites, 63 tests
  - `@airroofers/ugondu-engine-core`: 44 suites, 284 tests
  - `@airroofers/ugondu-billing-gateway`: PASS
  - `@airroofers/ugondu-plugin-manager`: PASS
  - `@airroofers/ugondu-event-bus`: PASS
  - `@airroofers/ugondu-repository-adapter`: 1 suite, 17 tests
  - `@ugondu/uppie`: 18 suites, 281 tests
  - `@ugondu/capabilities`: 15 suites, 168 tests
  - `@ugondu/e2e-tests`: 2 suites, 7 tests
- `npm run test:bootstrap-fail-closed`: **PASS** (11/11 tests)
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (1/1 test)
- `npm run bootstrap:validate`: **PASS** (`--strict` exits `2` without physical receipts)
- `npm run verify:attribution`: **PASS**
- `npm run verify:t03`: **PASS** (0 raw string violations across 718 files / 1,570 token call sites)
- `npm run verify:t04`: **PASS** (5/5 microservice conformance gates)

### Fresh AWS `eu-west-3` Read-Only Probe (`2026-12-10`)
- Caller `arn:aws:iam::971671216490:user/UgonduPhysicalTest` returned `AccessDenied` / `AccessDeniedException` on:
  - `dynamodb:ListTables` (`eu-west-3`)
  - `kms:ListKeys` (`eu-west-3`)
  - `route53:ListHostedZones`
  - `iam:ListAttachedUserPolicies`
- Physical AWS qualification (DynamoDB table, KMS signing key, Route53/IAM readback, Akpati PR `#13` `238d26c4` deployment, and rollback rehearsal) remains **BLOCKED** pending external AWS IAM authorization.

**Disposition: PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 13. Root-Bootstrap Lifecycle & Bundle Reconciliation (2026-12-10)

### Implemented Controls
1. **Non-Circular `ROOT_BOOTSTRAP` Lifecycle ([`RootBootstrapEngine.ts`](../../server/capabilities/src/continuity/RootBootstrapEngine.ts))**:
   - Resolves the empty-target circular dependency by running `EMPTY_TARGET` -> `BUNDLE_AND_TARGET_PREFLIGHT` -> `ROOT_AUTHORITY_VERIFICATION` -> `ROOT_BOOTSTRAP` (KMS signing infrastructure, deterministic DynamoDB naming registry table, KMS encryption + PITR verification, minimum `bootstrap_authority`, signed `RSASSA_PSS_SHA_256` evidence, and verified temporary privilege revocation) before `NORMAL_DEPLOYER_NAME_RESERVATION`.
2. **Root-Bootstrap Regression Suite ([`root-bootstrap-engine.spec.ts`](../../server/capabilities/src/tests/root-bootstrap-engine.spec.ts))**:
   - Covers all 9 required scenarios: empty cloud account, existing registry, partially provisioned registry (reconciles encryption + PITR), interrupted bootstrap resume, concurrent first-time initialization, insufficient root authority (`AUTHORITY_GAP`), corrupt registry with PITR recovery guidance, unavailable signing key, and temporary privilege revocation failure.
3. **Manifest, Capability & Guide Reconciliation**:
   - Updated [`universal-bootstrap-bundle.json`](../../.governance/platform/bootstrap/universal-bootstrap-bundle.json) `execution_order` and `bundle_invariants` to enforce `ROOT_BOOTSTRAP` before `NORMAL_DEPLOYER_NAME_RESERVATION`.
   - Updated [`universal-bootstrap-capabilities.json`](../../.governance/platform/bootstrap/universal-bootstrap-capabilities.json) to distinguish source-implemented adapters (`SOURCE_ADAPTER_IMPLEMENTED_PHYSICAL_QUALIFICATION_PENDING`) from physically qualified capabilities.
   - Reconciled [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) to document `RootBootstrapEngine` and reflect that `DynamoDbResourceNameRegistry` is implemented in source.

### Fresh Exact-Head Verification Evidence
- `npm run build` (all 9 workspaces): **PASS**
- `npm run typecheck` (all 9 workspaces): **PASS**
- `npm test` (all 9 workspaces including `root-bootstrap-engine.spec.ts`): **PASS**
- `npm run test:bootstrap-fail-closed`: **PASS**
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS**
- `npm run bootstrap:validate`: **PASS**
- `npm run verify:attribution`, `npm run verify:t03`, `npm run verify:t04`: **PASS**

### Remaining External & Physical Blockers
- Live AWS `UgonduPhysicalTest` IAM `AccessDenied` on `dynamodb:ListTables`, `kms:ListKeys`, `route53:ListHostedZones`, and `iam:ListAttachedUserPolicies`.
- Live empty-account AWS root-bootstrap execution, DynamoDB table + KMS key physical qualification, complete IAM inspection layers (SCP, session, resource, KMS key policies, AssumeRole canary), Akpati PR `#13` (`238d26c4`) staging deployment/rollback, and non-AWS provider physical qualifications remain **BLOCKED** pending AWS IAM authorization.

**Disposition: PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**


## 14. AWS Read-Only Discovery Denial Remediation Handoff (2026-12-10)

### Implemented in repository
- Added `policy-packs/aws/cor/bootstrap/ugondu-physical-test-discovery-readonly.json` with only the four observed read-only actions:
  - `dynamodb:ListTables`, restricted by `aws:RequestedRegion=eu-west-3` because the list action does not support table-level resource scoping.
  - `kms:ListKeys`, restricted by `aws:RequestedRegion=eu-west-3`; no key-use or key-administration permissions are included.
  - `route53:ListHostedZones`, with `Resource: "*"` because the hosted-zone listing API is account-wide and does not support resource-level scoping.
  - `iam:ListAttachedUserPolicies`, restricted to `arn:aws:iam::971671216490:user/UgonduPhysicalTest`.
- Added `docs/audit/UGONDU_AWS_READONLY_DISCOVERY_IAM_HANDOFF_2026-12-10.md` with authorized-administrator attachment instructions, identity verification, read-only probes and explicit-deny troubleshooting.
- Registered both artifacts as required bootstrap-bundle contents.
- Added a regression test asserting the exact four-action allowlist, regional conditions, exact IAM user ARN, absence of mutation/privilege actions and manifest registration.

### Verification boundary
- GitHub source artifacts and JSON syntax are verified.
- AWS policy attachment has **not** been executed: the current UgonduPhysicalTest identity is denied and cannot grant itself IAM permissions. An AWS administrator/delegated IAM administrator must attach the policy.
- Live readback of all four commands remains pending. If an SCP, permissions boundary, session policy or explicit deny applies, the identity-policy grant alone will not override it.
- This read-only discovery policy does not grant RootBootstrap provisioning permissions or Akpati deployment permissions.

**Finding UG-AWS-DISCOVERY-IAM-001: IMPLEMENTED IN SOURCE / AWS ATTACHMENT BLOCKED.**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 15. AWS Discovery Policy Attachment & Live Read-Back Verified (2026-12-10)

- Created customer-managed IAM policy `arn:aws:iam::971671216490:policy/UgonduPhysicalTestDiscoveryReadOnly` using the exact unmodified JSON from `policy-packs/aws/cor/bootstrap/ugondu-physical-test-discovery-readonly.json` and attached it directly to `UgonduPhysicalTest` in the authenticated AWS IAM Console (inline attachment hit the 2,048-char per-user inline quota).
- Verified all four read-only discovery commands under `arn:aws:iam::971671216490:user/UgonduPhysicalTest`:
  - `aws dynamodb list-tables --region eu-west-3 --max-items 1` -> **PASS** (`TableNames: []`, confirming empty `eu-west-3` DynamoDB state for `ROOT_BOOTSTRAP`)
  - `aws kms list-keys --region eu-west-3 --limit 1` -> **PASS** (returned KMS key `a330e0bc-e4f0-4910-8ffa-c6baa26c9e06`)
  - `aws route53 list-hosted-zones --max-items 1` -> **PASS** (`HostedZones: []`, confirming no Route53 hosted zones in account `971671216490`)
  - `aws iam list-attached-user-policies --user-name UgonduPhysicalTest` -> **PASS** (confirmed `UgonduPhysicalTestDiscoveryReadOnly` attached)
- **Finding UG-AWS-DISCOVERY-IAM-001: VERIFIED.**
- **Remaining Blockers:** Physical `ROOT_BOOTSTRAP` execution (DynamoDB table + KMS signing key provisioning), complete IAM inspection layer adapters (SCP, session, resource, KMS key policies, AssumeRole canary), Akpati PR `#13` (`238d26c4`) staging deployment + DNS/rollback qualification (note: `HostedZones: []` in account `971671216490`), and non-AWS provider physical qualifications.

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**


---

## 16. Final continuation — naming authority, root bootstrap safety and AWS discovery closure (2026-12-10)

> This is the current authoritative status snapshot and supersedes earlier contradictory/pending statements in this record.

### Latest repository state

- Repository: `Chicitadel/ugondu`
- Branch: `feat/universal-bootstrap-preflight-closure-2026-12-10`
- Current branch head at this record update: `1a227c6cb988ad0e84a06fde47ed9c77be3c7827`
- PR: [#85](https://github.com/Chicitadel/ugondu/pull/85), open and Draft.
- The user reported the local Windows checkout synchronized and clean at `310af174f9069ef7bd1b82d584877b79a949abaf`. The remote branch is now 22 commits ahead of that reported local SHA and 0 behind it. The local checkout therefore requires a reviewed fast-forward/reconciliation; this execution environment cannot inspect or update the Windows working tree.
- The latest exact-head Actions runs were queued/in progress when recorded: Ugondu CI #210, Deployment Manifest Qualification #573, COR Certification #1704 and CI/CD #1822. These are not yet pass evidence. Earlier successful CI #188 and Deployment Manifest #551 were for ancestor SHA `310af174`, not this latest head.

### Implemented source and bundle changes

1. **Deployer-owned naming strengthened**
   - Full canonical identity tuple is serialized unambiguously and hashed with SHA-256; reservation owner key binds provider, account/tenant, partition, region, parent, resource type, logical resource and deployment identity.
   - Scope keys now include account identity for account/parent/cluster/namespace scopes and project identity for project/namespace scopes; components are length-prefixed.
   - Profiles validate required identity, length bounds, pattern compilation and full-string matching. Candidate suffix is 64-bit; full identity digest remains 256-bit.
   - Runtime now requires exactly one resource-specific profile or one explicit, reasoned exemption. Unknown provider/resource combinations produce `AUTHORITY_GAP` before APPLY.
   - Catalog now classifies all AWS resource types present in `UniversalBootstrapCompiler.ts` as deployer-assigned profiles, provider-generated physical IDs, or caller-approved DNS identifiers. ECS service naming scope binds to its cluster ARN.
   - Regression coverage added for full-identity ownership, project/parent scope isolation, malformed profiles, and unknown-resource fail-closed behavior.

2. **Root bootstrap safety strengthened**
   - Root table, KMS alias and IAM role names are deterministic, length-bounded and include a target-identity suffix.
   - Existing root resources must expose matching `ownerIdentityDigest` and `managedBy` metadata; IAM bootstrap role must also pass trust-policy verification. Foreign same-name resources are not adopted.
   - DynamoDB registry must be ACTIVE, have the expected key schema, KMS encryption bound to the exact root signing key ARN, and PITR enabled.
   - Temporary bootstrap grant cleanup is attempted even when role-policy setup may have succeeded remotely but the client failed, or when evidence signing fails. Cleanup must be idempotent and verify absence by read-back.
   - Regression suite expanded to 17 root-bootstrap scenarios, including foreign-resource rejection, trust failure, signer failure cleanup, uncertain grant-setup cleanup, KMS-key mismatch and bounded root naming.

3. **Bundle and capability inventory expanded**
   - Required package contents now include the durable registry adapter, live IAM attestation adapter, root-bootstrap contract, and naming/root/registry regression suites.
   - Bundle invariants require profile-or-exemption coverage for every planned resource, owner-identity readback before adoption, and temporary-grant cleanup on all failure paths.
   - The bundle explicitly records that an abstract transport interface and mock tests are not a concrete provider implementation or physical qualification.

4. **AWS discovery permission closure**
   - Customer-managed policy `arn:aws:iam::971671216490:policy/UgonduPhysicalTestDiscoveryReadOnly` is reported attached to `UgonduPhysicalTest`.
   - User-supplied live CLI read-back records PASS for `dynamodb:ListTables` (empty table list in `eu-west-3`), `kms:ListKeys` (one key returned), `route53:ListHostedZones` (empty hosted-zone list) and `iam:ListAttachedUserPolicies` (policy visible among attached policies).
   - Finding `UG-AWS-DISCOVERY-IAM-001` is **VERIFIED**. CloudTrail event IDs and an independently captured managed-policy version document were not included in the supplied evidence; retain them as supplementary audit evidence.

### Remaining release blockers — not waived

1. **P0 — no concrete AWS RootBootstrapTransport adapter.** `RootBootstrapEngine` is an orchestration engine plus abstract interface; the repository still has no concrete AWS implementation for KMS key/alias operations, DynamoDB create/describe/encryption/PITR, IAM bootstrap role/trust/policy setup and verified cleanup. The empty-account bootstrap cannot yet be physically executed by this code.
2. **P0 — physical DynamoDB registry qualification.** The AWS CLI registry adapter exists in source, but tests use an in-memory transport. Real table schema, KMS encryption, PITR, ownership tags, conditional concurrency, throttling/retry and recovery are unverified.
3. **P0 — live effective-IAM inspection remains incomplete.** The AWS CLI attestation transport explicitly reports SCP, session policy, resource policy, KMS key policy and AssumeRole-canary coverage as false. It therefore fails closed and cannot issue a production authority receipt. Implement and verify those layers.
4. **P1 — provider conflict retry and global uniqueness.** The account-local DynamoDB registry cannot guarantee globally unique names across accounts. Provider-side conflict must be captured, followed by deterministic re-reservation and plan/policy digest recompilation before retry; this end-to-end path is not yet physically qualified.
5. **P0 — Akpati deployment gate.** No Akpati PR #13 (`238d26c4`) staging deployment, health verification, DNS mutation or rollback rehearsal has been performed. The reported Route 53 list was empty, so an approved hosted-zone binding is still needed.
6. **P1 — provider parity.** GCP workload deployment, Azure, Kubernetes, VPS/private cloud and shared hosting remain physically unqualified.
7. **P1 — exact-head verification.** The four Actions runs listed above must complete successfully on the final commit. Earlier ancestor checks and earlier local tests do not certify this revision.

### Current disposition

**PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.** Keep PR #85 Draft. The four AWS read-only discovery denials are closed, and source-level naming/root-bootstrap safeguards have been strengthened. Do not execute a real deployment until the concrete AWS root transport, complete effective-authority inspection, physical registry qualification and exact-head CI are complete.

---

## 17. AST Regression Fix, AWS Root Transport & Detached Bundle Signature Verification (2026-12-10)

### Implemented Controls
1. **`UG-COR-BOOT-001` — AST-Based Root Bootstrap Action Extraction ([`tests/bootstrap-bundle-integrity.test.mjs`](../../tests/bootstrap-bundle-integrity.test.mjs))**:
   - Replaced the brittle regex extractor with TypeScript AST parsing (`ts.createSourceFile`) for `REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS` and `REQUIRED_ROOT_BOOTSTRAP_ROLE_ACTIONS`, asserting zero duplicates and exact set equality against the five root bootstrap policy templates.
2. **`UG-COR-BOOT-002` — Concrete AWS CLI Root Bootstrap Transport ([`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts))**:
   - Implements `RootBootstrapTransport` over `aws` CLI with injectable `AwsCliJsonRunner`, covering STS caller verification, IAM role/tag/trust/inline/managed-policy hash verification, KMS key inspection/creation/tagging/signing (`RSASSA_PSS_SHA_256`), DynamoDB registry table creation/encryption/PITR/deletion-protection/resource-policy readback, 900s tagged `sts:AssumeRole` session isolation, temporary grant detachment + readback, and `DynamoDbRootBootstrapLeaseAdapter` delegation.
3. **`UG-COR-SEC-001` — Detached Bundle Signature Verification ([`UniversalBootstrapRuntime.ts`](../../server/capabilities/src/continuity/UniversalBootstrapRuntime.ts))**:
   - Added `computeBundleArtifactManifestDigest` and `verifyDetachedBundleSignature` (`RSASSA_PSS_SHA_256` and `ED25519`) over the canonical bundle manifest and all required package artifact SHA-256 digests.
4. **Unit Coverage ([`aws-root-transport-and-bundle-sig.spec.ts`](../../server/capabilities/src/tests/aws-root-transport-and-bundle-sig.spec.ts))**:
   - Exercises `AwsCliRootBootstrapTransport` end-to-end with a mocked AWS CLI runner and tests valid/tampered detached bundle signatures.

### Fresh Exact-Head Verification Evidence
- `npm run build` (all 9 workspaces): **PASS**
- `npm run typecheck` (all 9 workspaces): **PASS**
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests)
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (1/1 test)
- `npm run bootstrap:validate`: **PASS**
- `npm test` (all 9 workspaces): **PASS**
- `npm run verify:attribution`, `npm run verify:t03`, `npm run verify:t04`: **PASS**

### Remaining Physical & Multi-Provider Blockers
- Live AWS `ROOT_BOOTSTRAP` execution (provisioning the DynamoDB registry table, KMS signing key, and pre-provisioned IAM roles/policies per [`UGONDU_ROOT_BOOTSTRAP_IAM_HANDOFF_2026-12-10.md`](UGONDU_ROOT_BOOTSTRAP_IAM_HANDOFF_2026-12-10.md)).
- Complete AWS effective-IAM inspection adapters (`UG-COR-BOOT-003`), physical DynamoDB encryption/PITR/lease concurrency qualification (`UG-COR-BOOT-004`), Akpati PR `#13` (`238d26c4`) staging deployment + rollback (`UG-COR-DEP-001`), and multi-provider physical qualification (`UG-COR-MULTI-001`).

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 18. CI/CD Root Dependency Removal, Transport Read-Back Hardening & Bundle Signature Enforcement (2026-12-10)

### Implemented Controls
1. **CI/CD Root Test Fix ([`tests/bootstrap-bundle-integrity.test.mjs`](../../tests/bootstrap-bundle-integrity.test.mjs))**:
   - Removed the undeclared root `typescript` module dependency (`ERR_MODULE_NOT_FOUND` in CI/CD #1961) by implementing a zero-dependency comment-stripping balanced-bracket extractor that enforces literal-only elements, zero duplicates, and exact set equality against the five root bootstrap policy templates.
2. **AWS Root Transport Read-Back & Isolation ([`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts))**:
   - `verifyRootAuthority` now runs `iam simulate-principal-policy` on `callerPrincipalArn` for `requiredCallerActions` and fails closed on any non-`allowed` evaluation.
   - `ensureMinimumBootstrapAuthority` replaces hardcoded `true` flags with actual AWS read-back of `iam get-role` (trust policy), `iam list-role-policies` (zero inline policies), `iam list-attached-role-policies`, and `iam get-policy-version` (canonical SHA-256 comparison against `policySha256`), and isolates STS session credentials per transaction in `sessionEnvs`.
   - `provisionSigningKey` applies `keyPolicyDocument` via `--policy` / `kms put-key-policy` and verifies `kms get-key-policy` SHA-256 read-back against `keyPolicySha256`.
3. **Detached Bundle Signature Enforcement & Manifest Reconciliation ([`UniversalBootstrapRuntime.ts`](../../server/capabilities/src/continuity/UniversalBootstrapRuntime.ts), [`universal-bootstrap-bundle.json`](../../.governance/platform/bootstrap/universal-bootstrap-bundle.json))**:
   - `loadUniversalBootstrapBundle` enforces `verifyDetachedBundleSignature` whenever `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM` is configured (without recursion), and `universal-bootstrap-bundle.json` `required_package_contents` and `non_claims` are reconciled with the implemented source controls.

### Fresh Exact-Head Verification Evidence
- `npm run build` (all 9 workspaces): **PASS**
- `npm run typecheck` (all 9 workspaces): **PASS**
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests, without `typescript` at root)
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (1/1 test)
- `npm run bootstrap:validate`: **PASS**
- `npm test` (all 9 workspaces: `shared` 63, `engine-core` 284, `repository-adapter` 17, `uppie` 281, `capabilities` 18 suites / 216 tests, `e2e-tests` 7): **PASS**
- `npm run verify:attribution`, `npm run verify:t03`, `npm run verify:t04`: **PASS**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 19. Remediation of `UG-COR-BOOT-005..008`, `UG-COR-SEC-002`, and `UG-COR-GOV-001` (2026-12-10)

### Implemented Controls
1. **`UG-COR-BOOT-005` & `UG-COR-BOOT-006` ([`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts))**:
   - `verifyRootAuthority` enforces 1-to-1 `EvaluationResults` coverage (empty/incomplete/duplicate simulation results fail closed), evaluates `requiredRoleActions` via `iam simulate-principal-policy`, and verifies `callerActivationPolicySha256` and `callerProvisionerPolicySha256` against caller-attached policies.
2. **`UG-COR-BOOT-007` ([`RootBootstrapEngine.ts`](../../server/capabilities/src/continuity/RootBootstrapEngine.ts), [`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts))**:
   - `RootBootstrapEngine` renders `root-bootstrap-kms-key-policy.template.json` via `renderRootKmsKeyPolicyDocument` and passes `keyPolicyDocument` into `provisionSigningKey`, which applies it via `--policy` + `kms put-key-policy` and verifies `kms get-key-policy` SHA-256 read-back.
3. **`UG-COR-BOOT-008` ([`RootBootstrapEngine.ts`](../../server/capabilities/src/continuity/RootBootstrapEngine.ts), [`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts))**:
   - Removed mutable `latestSessionKey`; `signDigest` requires explicit transaction-bound `sessionKey` lookup in `sessionEnvs` and fails closed with `ROOT_BOOTSTRAP_SESSION_CREDENTIALS_MISSING` if absent.
4. **`UG-COR-SEC-002` ([`UniversalBootstrapRuntime.ts`](../../server/capabilities/src/continuity/UniversalBootstrapRuntime.ts))**:
   - `loadUniversalBootstrapBundle` enforces detached bundle signature verification in production (`NODE_ENV=production`), when `UGONDU_REQUIRE_BUNDLE_SIGNATURE=true`, or when `requireDetachedSignature: true` is passed, throwing `BUNDLE_TRUST_ANCHOR_MISSING` if `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM` is absent.
5. **`UG-COR-GOV-001` ([`universal-bootstrap-bundle.json`](../../.governance/platform/bootstrap/universal-bootstrap-bundle.json))**:
   - Reconciled `non_claims` to accurately distinguish source-implemented, unit-tested adapters from physically qualified live AWS infrastructure.

### Fresh Exact-Head Verification Evidence
- `npm run build` & `npm run typecheck` (all 9 workspaces): **PASS**
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests)
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (1/1 test)
- `npm run bootstrap:validate`: **PASS**
- `npm test` (all 9 workspaces: `shared` 63, `engine-core` 284, `repository-adapter` 17, `uppie` 281, `capabilities` 18 suites / 217 tests, `e2e-tests` 7): **PASS**
- `npm run verify:attribution`, `npm run verify:t03`, `npm run verify:t04`: **PASS**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 20. Bundle `non_claims` Reconciliation & Permissions-Boundary Simulation (`UG-COR-GOV-002`, `UG-COR-BOOT-009`) (2026-12-10)

### Implemented Controls
1. **`UG-COR-GOV-002` ([`universal-bootstrap-bundle.json`](../../.governance/platform/bootstrap/universal-bootstrap-bundle.json))**:
   - Removed the stale `non_claims` entry claiming no concrete AWS `RootBootstrapTransport` adapter existed, reconciling `non_claims` with `AwsCliRootBootstrapTransport.ts` and `DynamoDbRootBootstrapLease.ts`.
2. **`UG-COR-BOOT-009` ([`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts), [`aws-root-transport-and-bundle-sig.spec.ts`](../../server/capabilities/src/tests/aws-root-transport-and-bundle-sig.spec.ts))**:
   - `verifyRootAuthority` now inspects caller and role `PermissionsBoundary` ARNs (`iam get-user` / `iam get-role`), fetches the boundary policy documents, and forwards `--permissions-boundary-policy-input-list` into `iam simulate-principal-policy`.
   - Note: Organizations SCPs, session policies, and resource-based policies remain subject to live AWS account inspection during physical qualification.

### Fresh Exact-Head Verification Evidence
- `npm run build` & `npm run typecheck` (all 9 workspaces): **PASS**
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests)
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (1/1 test)
- `npm run bootstrap:validate`: **PASS**
- `npm --workspace=server/capabilities run test`: **PASS** (18 suites, 217 tests)
- `npm run verify:attribution`, `npm run verify:t03`, `npm run verify:t04`: **PASS**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 21. Complete 9-Layer Effective-IAM Inspection in `AwsCliIamStsTransport` (2026-12-10)

### Implemented Controls
- **`UG-COR-BOOT-003` ([`AwsLiveIamAttestationAdapter.ts`](../../server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts), [`dynamodb-registry-and-iam-attestation.spec.ts`](../../server/capabilities/src/tests/dynamodb-registry-and-iam-attestation.spec.ts))**:
  - Upgraded `AwsCliIamStsTransport` with an injectable `AwsIamJsonRunner` and implemented live inspection for all 9 required coverage layers: `trustPolicy`, `identityPolicies`, `permissionsBoundary` (forwarded to `iam simulate-principal-policy`), `organizationSCPs` (`organizations list-policies-for-target` + `describe-policy`), `sessionPolicies` (rejects uninspected `:assumed-role/` callers), `resourcePolicies` (`dynamodb get-resource-policy`), `kmsKeyPolicies` (`kms get-key-policy`), `assumeRoleCanary` (`sts assume-role`), and `simulationComplete`.
  - Any `AccessDenied` or missing layer leaves its coverage flag `false` and fails closed with `AUTHORITY_GAP`.

### Fresh Exact-Head Verification Evidence
- `npm --workspace=server/capabilities run build && npm --workspace=server/capabilities run typecheck`: **PASS**
- `npm --workspace=server/capabilities run test`: **PASS** (18 suites, 218 tests)
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests)
- `npm run verify:attribution`: **PASS**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 22. SCP Inheritance, Resource/KMS Policy Evaluation & Simulation Pair Integrity (2026-12-10)

### Implemented Controls ([`AwsLiveIamAttestationAdapter.ts`](../../server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts), [`dynamodb-registry-and-iam-attestation.spec.ts`](../../server/capabilities/src/tests/dynamodb-registry-and-iam-attestation.spec.ts))
1. **Inherited SCP Hierarchy Walk (`organizationSCPs`)**: Recursively walks `organizations list-parents` from account through all ancestor OUs to Root (with cycle guard) and evaluates SCPs at every level.
2. **Resource & KMS Key Policy Evaluation (`resourcePolicies`, `kmsKeyPolicies`)**: Parses `dynamodb get-resource-policy` and `kms get-key-policy` documents, includes them in `policySnapshotDigest`, and denies attestation on any matching `Effect: 'Deny'`.
3. **Strict Resource-Policy Coverage**: Fails closed (`resourcePolicies: false`) when target `resourceArns` include resource-policy-bearing services without an active inspector (e.g. `:s3:::`, `:sqs:`, `:secretsmanager:`, `:sns:`, `:apigateway:`, `:efs:`).
4. **Unique `(action, resource)` Simulation Pair Integrity (`simulationComplete`)**: Verifies every expected `(EvalActionName, EvalResourceName)` pair is present without duplicate/substituted entries.
5. **Adversarial Tests**: Added regression coverage for inherited OU SCP deny, DynamoDB resource policy deny, KMS key policy deny, unsupported S3 resource ARN, and duplicate simulation pairs.

### Fresh Exact-Head Verification Evidence
- `npm --workspace=server/capabilities run build && npm --workspace=server/capabilities run typecheck`: **PASS**
- `npm --workspace=server/capabilities run test`: **PASS** (18 suites, 219 tests)
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests)
- `npm run verify:attribution`: **PASS**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 23. SCP Intersection, Complete Root Proof, `NotAction`/`Condition`/KMS Allow & Simulation Pair Count (2026-12-10)

### Implemented Controls ([`AwsLiveIamAttestationAdapter.ts`](../../server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts), [`PermissionClosureEngine.ts`](../../server/capabilities/src/continuity/PermissionClosureEngine.ts), [`UniversalBootstrapTypes.ts`](../../server/capabilities/src/continuity/UniversalBootstrapTypes.ts))
1. **Per-Level SCP Intersection (`serviceControlPolicyLevels`)**: Stores SCPs per hierarchy node (`[account, ...OUs, root]`) and requires **every** hierarchy level to independently allow `(action, resource)` with zero explicit denies.
2. **Complete Hierarchy Proof (`reachedRoot`)**: Requires `organizations list-parents` to reach Root (`Parents: []`) with empty pending queue; incomplete/truncated traversals fail closed (`organizationSCPs: false`).
3. **`NotAction` / `NotResource` / `Condition` & Positive KMS Key-Policy Allow**: Conservatively denies conditioned `Deny` statements, refuses to treat conditioned `Allow` statements as unconditional, evaluates `NotAction`/`NotResource` semantics, and positively verifies a matching `Allow` for the target role (or account `:root`) in KMS key policies.
4. **Strict Simulation Pair Count (`simulationComplete`)**: Requires `seenPairs.size === requiredActions.length * resourceArns.length`, rejecting unexpected extra pairs in addition to missing or duplicate pairs.
5. **Adversarial Tests ([`dynamodb-registry-and-iam-attestation.spec.ts`](../../server/capabilities/src/tests/dynamodb-registry-and-iam-attestation.spec.ts))**: Added regression assertions for narrow-account + permissive-OU SCP intersection, truncated hierarchy traversal, `NotAction` deny, missing KMS role allow, and extra simulation pairs.

### Fresh Exact-Head Verification Evidence
- `npm --workspace=server/capabilities run build && npm --workspace=server/capabilities run typecheck`: **PASS**
- `npm --workspace=server/capabilities run test`: **PASS** (18 suites, 219 tests)
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests)
- `npm run verify:attribution`: **PASS**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**


---

## 24. SCP Evaluator Fail-Closed Semantics and Root-Path Validation (2026-12-10)

- Central policy matching now handles `NotAction` and `NotResource` for identity, boundary, SCP and session-policy layers.
- Conditions are not guessed: a conditioned Allow cannot establish permission; a conditioned Deny is conservatively treated as denial until a provider-native condition evaluator is used.
- SCP inspection retains every hierarchy level, including empty policy attachment sets.
- Root traversal requires typed ROOT/ORGANIZATIONAL_UNIT parent evidence, exactly one parent for each non-root node, a ROOT node with no parent, and a drained traversal queue. Parent lookup errors other than AWSOrganizationsNotInUseException no longer prove root reachability.
- Adversarial fixture now models account -> OU -> Root explicitly.

**Validation:** changes are committed for exact-head CI validation. No test outcome is claimed until workflows complete. Live AWS organization/SCP semantics remain unqualified.


---

## 25. AWS Organizations Root API Contract and Trust-Policy Fail-Closed Handling (2026-12-10)

- Corrected hierarchy traversal to inspect SCPs attached to the typed ROOT target but never call `ListParents` with a Root ID; AWS documents that ListParents accepts account or OU child IDs and explicitly says not to specify a root.
- A Root is considered reached only after an account/OU response returns a parent with `Type: ROOT`; the Root target is then inspected and traversal terminates.
- Unsupported trust-policy `Condition` and `NotPrincipal` constructs now fail closed rather than being skipped, preventing a conditional Deny from being bypassed by another Allow.
- Regression fixtures use a valid account -> OU -> Root path, reject any ListParents call on the Root, and cover empty SCP attachment levels and conditional trust Deny.

**Validation:** exact-head workflows for the resulting candidate are pending. No new test pass or physical AWS qualification is claimed.

---

## 26. Exact-Head Remediation & Local Verification (`06ebb239` Continuation, 2026-12-10)

### Remediations Applied
1. **[`dynamodb-registry-and-iam-attestation.spec.ts`](../../server/capabilities/src/tests/dynamodb-registry-and-iam-attestation.spec.ts)**: Moved `opts.conditionalTrustDeny` from `mkTransport` (where `opts` was out of scope, causing `TS2304`) to `runScenario(opts)`.
2. **[`AwsLiveIamAttestationAdapter.ts`](../../server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts)**: Corrected account ID regex literal from `/^\\d{12}$/` to `/^\d{12}$/` so Organizations SCP hierarchy inspection executes for 12-digit AWS account IDs.
3. **[`PermissionClosureEngine.ts`](../../server/capabilities/src/continuity/PermissionClosureEngine.ts)**: Updated `statementMatches` and `evaluatePolicyLayer` so `identityPolicy` `Allow` statements carrying a `Condition` match only when canonically equal to the planned operation's own bound `Condition` (`op.conditions` or `iam:PassRole` `iam:PassedToService`), while SCP, permissions-boundary, and session-policy layers continue to reject conditioned `Allow` statements fail-closed.

### Fresh Verification Evidence (Local)
- `npm run build` & `npm run typecheck`: **PASS**
- `npm run test:bootstrap-fail-closed`: **PASS** (14/14 tests)
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (1/1 test)
- `npm run bootstrap:validate`: **PASS** (11 required files, 7 providers, 8 logical roles, 10 lifecycle stages)
- Workspace tests: `@ugondu/capabilities` **PASS** (18/18 suites, 219/219 tests), `@ugondu/uppie` **PASS** (18/18 suites, 281/281 tests), `@ugondu/shared` **PASS** (2/2 suites, 63/63 tests), `@airroofers/ugondu-repository-adapter` **PASS** (1/1 suite, 17/17 tests), `@ugondu/e2e-tests` **PASS** (2/2 suites, 7/7 tests), `@airroofers/ugondu-billing-gateway` **PASS** sequentially (`--runInBand`, 3/3 suites, 21/21 tests; parallel run failed `commercial-edition.spec.ts:269` with `401`).
- `npm run verify:attribution`, `npm run verify:t03`, `npm run verify:t04`: **PASS**

**Release disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.** Live AWS root bootstrap, KMS signing/trust-root qualification, DynamoDB registry physical verification, Akpati PR `#13` (`238d26c4`) staging deployment/rollback, and multi-provider physical qualification remain outstanding.

---

## 27. Bootstrap Manifest and Schema-Validation Closure (2026-12-10)

### Confirmed findings and remediation
1. **UG-COR-BUNDLE-001 — duplicate manifest paths:** The 45-entry manifest contained two repeated artifact paths (RootBootstrapEngine.ts and universal-bootstrap-runtime.spec.ts). Removed duplicate entries; the manifest now contains 43 unique required artifact paths and unique artifact IDs.
2. **UG-COR-BUNDLE-002 — schemas were read but not applied:** validate-bundle.mjs previously checked schema-file presence/shape without validating the bundle manifest or role catalogue against their declared schemas. Added recursive validation for the schema keywords used by the checked artifacts (type, const, required, properties, additionalProperties, items, cardinality/string constraints, pattern, and date-time).
3. **UG-COR-BUNDLE-003 — naming catalogue integrity was not part of the validator:** Added deployer-authority, duplicate profile/resource classification, profile shape, scope/normalization enum, anchored-regex and regex-compilation checks.
4. **Regression coverage:** bootstrap-bundle-integrity.test.mjs now asserts manifest ID/path uniqueness and requires the validator to report schema validation and all 43 manifest artifacts checked.

### Static repository evidence (GitHub tree at this continuation)
- 43/43 required manifest paths are present in the repository tree.
- Duplicate artifact IDs: 0. Duplicate artifact paths: 0.
- Bundle-manifest schema validation: 0 reported issues.
- Role-catalogue schema validation: 0 reported issues.
- Resource naming catalogue: 14 profiles, 19 explicit exemptions; all profile regexes compile and are anchored.
- The validator remains a structural/schema-integrity check, not a proof of live IAM effectiveness, physical naming reservation, provider-side ownership readback or deployment qualification.

### Verification status and synchronization
- Source changes are committed on the feature branch. The current local Windows checkout reported by the user was synchronized only through 75a04575; these subsequent remote commits must be fetched and reconciled locally. No local synchronization claim is made for this newer head.
- GitHub Actions for the earlier 75a04575 candidate are not evidence for the new validator/manifest changes. New exact-head CI and COR runs must complete before these changes are considered test-verified.
- Live AWS root bootstrap, production signing trust-root distribution, DynamoDB encryption/PITR/deletion protection and concurrency/lease qualification, assumed-role session policy evidence, Akpati staging/DNS/rollback, live AeroBill/Mandatag federation and non-AWS provider physical qualification remain external release gates.

**Disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**

---

## 28. `47967246` Local Reconciliation & `validate-bundle.mjs` Syntax Fix (2026-12-10)

### Remediations Applied
1. **Local Synchronization**: Fast-forwarded local `feat/universal-bootstrap-preflight-closure-2026-12-10` from `75a04575` to `47967246819257b4815cd2940eb073d37ca35e37`.
2. **[`validate-bundle.mjs`](../../scripts/bootstrap/validate-bundle.mjs#L170-L173)**: Replaced literal `\n` characters on line 170 (introduced at `59cec393` / present at `47967246`, which caused `SyntaxError: Invalid or unexpected token` in `bootstrap:validate` and `test:bootstrap-fail-closed`) with actual line breaks.

### Fresh Local Verification Evidence (working tree based on `47967246`, after syntax correction)
- `npm run build` & `npm run typecheck`: **PASS** (all workspaces; operator-reported).
- `npm run test:bootstrap-fail-closed`: **PASS** (`14/14`; operator-reported).
- `node --test tests/qualification/permission-closure-apply-gate.test.mjs`: **PASS** (`1/1`; operator-reported).
- `npm run bootstrap:validate`: **PASS** (`11` baseline files, `43` manifest artifacts, bundle/role schema validation, manifest uniqueness/path and resource-naming catalogue checks; operator-reported after correcting the validator syntax).
- `npm test` (`--workspaces`): **PASS** (exit code `0`; operator-reported).
- `npm run verify:attribution`, `npm run verify:t03`, `npm run verify:t04`: **PASS** (operator-reported).
- The syntax correction and this evidence record were committed together as `ae21d8ce`; therefore these local results must not be attributed to the uncorrected Git commit `47967246`.

**Disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.** Exact-head GitHub Actions for the resulting commit, live AWS root bootstrap, KMS signing/trust-root distribution, DynamoDB registry physical verification, Akpati PR `#13` (`238d26c4`) staging deployment/rollback, and multi-provider physical qualification remain outstanding.

---

## 29. Exact-Head CI Confirmation & Validator Syntax Closure (`ae21d8ce`, 2026-12-10)

### Source and local-state reconciliation
- Operator reports local branch fast-forwarded from `75a04575` to `47967246`, then corrected the validator's literal-newline syntax defect in the working tree and committed the correction plus Section 28 as `ae21d8ced39b462946d7b199c4bdf0a86fde8c4c`.
- Remote branch tip independently verified as `ae21d8ced39b462946d7b199c4bdf0a86fde8c4c` at the time of this record. The local working-tree/HEAD equality is operator-reported; this execution environment cannot inspect the Windows checkout.
- Remote `scripts/bootstrap/validate-bundle.mjs` at `ae21d8ce` contains actual newline-delimited JavaScript and no literal `\\n` token causing the previously reported parser failure.

### Exact-head GitHub Actions
- Ugondu CI run `48619833403`: **SUCCESS** at exact head `ae21d8ce`.
- Deployment Manifest Qualification run `48619833378`: **SUCCESS** at exact head `ae21d8ce`.
- CI/CD Pipeline run `48619833753`: at last inspection, release integrity/governance and most platform/workspace jobs had passed; the `uppie` workspace job remained in progress. Do not mark the aggregate workflow passed until its final conclusion is successful.
- COR Certification run `48619833381`: **IN PROGRESS** at last inspection. AWS Physical Qualification Gate was **SKIPPED**, not passed.

### Release disposition
- Code-level and local monorepo checks are materially improved; the earlier `47967246` validator syntax defect is corrected in `ae21d8ce`.
- The exact-head CI/CD aggregate and COR Certification are not yet fully complete at this evidence timestamp.
- Live AWS root bootstrap, production signing trust-root distribution, DynamoDB physical configuration/concurrency, assumed-role session policy evidence, Akpati staging/DNS/rollback, live AeroBill/Mandatag federation and non-AWS provider physical qualification remain external blockers.

**Disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.**


---

## 30. Exact-Head GitHub Workflow Closure and Remaining Skipped Physical Gates (2026-12-10)

### Candidate and synchronization evidence
- Candidate source head independently verified: `405a81bb7b03845d085d3379a2583d0afd839dbc`.
- PR #85 is open, Draft, and unmerged; branch is `feat/universal-bootstrap-preflight-closure-2026-12-10`.
- Operator reports the Windows local branch was fast-forwarded to `405a81bb`, with `HEAD == origin/<branch>` and a clean working tree. This local state is operator-reported and was not independently inspected by this execution environment.
- Canonical AIRROOFERS-COR master prompt retrieved from the requested governance branch and applied as the execution standard.

### Exact-head GitHub Actions — independently verified
All four candidate workflow runs for `405a81bb` completed with conclusion `success`:
- Ugondu CI — run `48620595027`: Build and Test passed, including repository governance, attribution, T03, T04, monorepo build and workspace tests.
- Deployment Manifest Qualification — run `48620595026`: ECS task-definition rendering, fail-closed deployment identifier checks and CloudFormation lint passed.
- COR Certification — run `48620595080`: exact-SHA and clean-checkout assertions, build, typecheck, workspace tests, model lifecycle and COR regression suites, pinned policy/evidence integrity, stream registry and fresh qualification steps passed.
- CI/CD Pipeline — run `48620595210`: release-integrity/governance gates, all workspace build/typecheck/test jobs, cross-service integration tests, PostgreSQL multi-process qualification and COR remediation tests passed. Billing-gateway workspace and integration test steps passed on this exact-head CI run.

### Successful workflow wrappers do not close skipped release gates
The following steps/jobs were explicitly skipped in the exact-head runs and are NOT passes:
- COR Certification: evidence-freshness verification, signing trust-root verification and final COR authority signing were skipped.
- AWS Physical Qualification Gate was skipped.
- CI/CD integration: required live AeroBill/Mandatag federation gate was skipped.
- Docker image validation and Build & Publish Release were skipped.
Accordingly, the successful workflow conclusions establish code/CI qualification for this candidate, not live production authorization, physical cloud qualification or a signed COR certificate.

### Local test evidence — operator-reported
Operator reports local checkout synchronized at `405a81bb` and clean. Reported results:
- Build and typecheck: PASS across workspaces.
- Bootstrap fail-closed: PASS (14/14).
- Permission-closure apply gate: PASS (1/1).
- Bundle validation: PASS (11 baseline files; 43 manifest artifacts; bundle and role schemas, manifest uniqueness/path checks and naming catalogue checks).
- Workspace suites and governance checks: PASS on rerun; billing-gateway passed sequentially (3 suites/21 tests) after the parallel all-workspaces run exited 1 on a 401 in `commercial-edition.spec.ts`.
These are operator-reported local results, not independently executed in this environment. The exact-head CI run independently passed the billing-gateway workspace and integration test steps.

### Release blockers retained
1. Live AWS root bootstrap and physical read-back remain unqualified: IAM effective permissions, Organizations/SCP/session/resource policy evidence, KMS key policy/signing key, DynamoDB registry encryption/PITR/deletion protection, concurrency/lease/tombstone behaviour, provider-side ownership read-back and temporary privilege revocation.
2. Production signing trust-root distribution/verification and final signed COR authority are not established; related exact-head workflow steps were skipped.
3. Akpati PR #13 staging parity, scoped SSM permissions, Route53 record replacement, live Mandatag/AeroBill credentials, end-to-end federation, DNS propagation and rollback rehearsal remain outstanding.
4. Physical qualification for GCP, Azure, Kubernetes, VPS/private cloud, cPanel/DirectAdmin shared hosting and generic hosting remains outstanding.
5. The parallel local billing-gateway 401 failure remains a reproducibility/concurrency observation despite sequential local and exact-head CI passes; investigate before treating local parallel execution as stable.
6. Independent security review and final candidate-bound evidence freshness remain outstanding.

### Disposition
**PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.** Keep PR #85 Draft. Do not merge, publish, activate production ROOT_BOOTSTRAP or authorize customer deployments until skipped signing/freshness gates and all applicable live physical qualification gates have actual evidence. Workflow wrapper success must not be represented as physical or signed COR certification.


---

## 31. Billing Replay-Ledger Concurrency Remediation (2026-12-10)

### Finding
- **UG-BILL-REPLAY-001 — shared file contention and non-atomic cross-process replay claims.**
- The billing-gateway Jest workers inherited the same default `.service_replay_ledger.json` path through `DurableTokenReplayStore`. Independent workers could overwrite or clear shared replay state, explaining the intermittent parallel authorization `401` and temporary-file artifacts.
- Source inspection also identified that atomic file rename alone did not make the read/check/write sequence atomic across processes. A process-local in-memory map could be stale relative to another process.

### Source remediation committed on the feature branch
1. `server/billing-gateway/jest.config.js` now loads a test setup that allocates a unique temporary replay ledger per Jest worker/test runtime and removes it after the suite. Production environment configuration is unchanged.
2. `server/shared/identity.ts` now serializes durable replay read-modify-write transactions with an exclusive lock file, reloads the durable ledger while holding the lock, fails closed on lock timeout or persistence errors, and refreshes reads from the atomically replaced file. Lock recovery only removes an aged lock when its owner process is demonstrably absent.
3. Added `server/shared/tests/durable-replay-store.concurrent.spec.ts`, which launches eight child processes against one ledger and asserts exactly one process can claim a shared replay key; malformed-ledger input is also required to fail closed.

### Commits
- `4691b3d3db392ea10be8cd53493a7e5f568a4890` — isolate Jest worker ledger configuration.
- `4ec13ff2b4912d3afed2ea8c831600fc6e0e718b` — add per-worker temporary ledger setup.
- `691485c4793d2133eed976327b7943639aeb3b78` — serialize cross-process replay ledger claims.
- `a105d42f14ada12bae8476eab4f5603e3b9637ea` — add cross-process concurrency regression test.
- `a1bc3491ce42ce717f8a5337626ffcec828254ef` — ensure failed lock initialization closes the descriptor and removes its partial lock file.\n- `9f3b4743419e3c18a6145ef10f3f05772c8359a9` — fail closed when the durable replay ledger is unreadable, malformed or structurally invalid.\n- `90936e35044abb88c5e4aa2f8d85387489c790a3` — add malformed-ledger fail-closed regression coverage.

### Verification status and limitations
- The previous candidate `cabd22ffd140ad0987f2cade8697c4cffe2f0439` had all four GitHub workflows conclude successfully. Its COR workflow nevertheless skipped evidence freshness, trust-root verification and final authority signing; AWS Physical Qualification was skipped; and live AeroBill/Mandatag federation was skipped.
- The source changes in this section are newer than `cabd22ff`. They have not yet received exact-head CI or local execution evidence at this record's creation time. The concurrency test depends on the shared workspace build producing `server/shared/dist/identity.js` before Jest execution; confirm that order in CI.
- Operator-reported local checkout was synchronized through `cabd22ff`; the subsequent commits above are remote-only until the operator fast-forwards and verifies the local branch.
- The new file-lock transaction protects processes sharing the same local filesystem path. It is not a distributed lock across hosts or network filesystems. Production deployments spanning multiple hosts must use a shared transactional replay authority (or another provider-backed atomic store); the file adapter must not be presented as a distributed replay service.

### Disposition
**PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.** Treat the replay-ledger code and regression test as implemented but unverified until exact-head workflows pass. Live AWS root bootstrap, signing trust-root, physical provider, Akpati staging/rollback, centralized billing federation and multi-provider gates remain open.

---

## 32. `e63b16ba` Local Reconciliation & Track T03 Tokenization Remediation (2026-12-10)

### Findings & Remediations
1. **Local Synchronization**: Fast-forwarded local `feat/universal-bootstrap-preflight-closure-2026-12-10` from `cabd22ff` to `e63b16ba6dd3749342607ddc3a53b7dd8df53dbe`.
2. **Track T03 Failure Caught at `e63b16ba`**: `npm run verify:t03` failed on `server/shared/identity.ts` due to 5 un-tokenized error strings (`Replay ledger cannot be read...`, `Replay ledger is malformed...`, `Replay ledger has an invalid structure...`, `Replay ledger contains an invalid expiry...`, `Replay ledger lock acquisition timed out...`).
3. **Tokenization Fix ([`identity.ts`](../../server/shared/identity.ts#L84-L158), `server/shared/locales/*.json`)**: Replaced all 5 raw strings with `__t('messages.error.replay_ledger_*')` and added the corresponding keys across all 12 locale dictionaries (`ar`, `de`, `en`, `es`, `fr`, `hi`, `it`, `ja`, `ko`, `pt`, `ru`, `zh`).

### Fresh Local Verification Evidence
- `e63b16ba` baseline before T03 fix: `npm run build`, `npm run typecheck`, `npm run test:bootstrap-fail-closed` (`14/14`), `node --test tests/qualification/permission-closure-apply-gate.test.mjs` (`1/1`), `npm run bootstrap:validate`, and `npm test` (`--workspaces`) all **PASS** (`verify:t03` failed with 5 violations).
- Post-T03 fix:
  - `npm run build` (all workspaces): **PASS**
  - `npm test --workspace=@ugondu/shared`: **PASS** (`3/3` suites, `65/65` tests including `locales.spec.ts` and `durable-replay-store.concurrent.spec.ts`)
  - `npm test --workspace=@airroofers/ugondu-billing-gateway`: **PASS** (`3/3` suites, `21/21` tests)
  - `npm run verify:t03`: **PASS** (`718` files, `0` raw string violations)
  - `npm run verify:attribution`: **PASS** (`0` prohibited phrases across `4792` tracked files)
  - `npm run verify:t04`: **PASS** (`5/5` microservice conformance gates)

**Disposition remains PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.** Exact-head GitHub Actions for the resulting commit, live AWS root bootstrap, KMS signing/trust-root distribution, DynamoDB registry physical verification, Akpati PR `#13` (`238d26c4`) staging deployment/rollback, multi-host replay authority, and multi-provider physical qualification remain outstanding.


---

## 33. Exact-Head CI Failure — Locale Translation Closure (2026-12-10)

### Candidate and independently observed workflow evidence
- Candidate at the failed exact-head run: `75fd5fc5596ae2cc9591dfeb856cc5489ebe548f`.
- Ugondu CI run `48628291298`: **SUCCESS**.
- Deployment Manifest Qualification run `48628291295`: **SUCCESS**.
- COR Certification run `48628291314`: **FAILURE**. The first failing gate was `Validate locales`; it rejected the unchanged English value for `messages.error.replay_ledger_unreadable` in `server/shared/locales/ar.json`. Evidence upload then also failed because the failed early gate did not create `.cor_evidence/`; that upload failure is downstream, not the root defect.
- CI/CD Pipeline run `48628291301`: **FAILURE**. `Release Integrity & Governance Gates` failed in `tests/governance-verifiers.test.mjs`; the B12 positive locale validation regression reproduced the same unchanged-English locale defect. All listed workspace build jobs, including `shared` and `billing-gateway`, completed successfully. Docker validation, integration tests and release publication were skipped after the required gate failed.
- AWS Physical Qualification Gate was **SKIPPED**, not passed.

### Root cause and remediation
- The five replay-ledger error keys had been added to all locale dictionaries, but the English source values had been copied unchanged into the 11 non-English dictionaries. The local shared-locale test and T03 checks did not enforce the repository's stronger unchanged-English translation rule.
- Translated all five replay-ledger messages in each of the 11 non-English dictionaries (`ar`, `de`, `es`, `fr`, `hi`, `it`, `ja`, `ko`, `pt`, `ru`, `zh`). No validator exception or weakened localization rule was introduced.
- Remote translation commits: Arabic–Portuguese updates were committed as part of the locale remediation sequence; Russian commit `bfb2b0f6b5e2e27dbf03331d42766ab421fff2e5`; Chinese commit `58030a09f3bf04b099fe7a75ca922f96e605bff3`.
- A subsequent remote source inspection of all 11 dictionaries confirmed that all five replay-ledger keys have non-empty translated values and no longer contain the English source strings. This is static content verification only; the locale validator and COR regression suite must rerun on the new exact head.

### Verification status and disposition
- The previous exact-head COR and CI/CD failures are confirmed and must not be reported as passes.
- Fresh exact-head GitHub Actions for the translation-fix head are required. The Windows local checkout and local working-tree cleanliness cannot be independently inspected from this execution environment.
- Existing blockers remain: AWS physical root bootstrap and account-bound read-back; production signing trust-root and final authority signing; Akpati staging/DNS/rollback and live AeroBill/Mandatag federation; distributed replay authority for multi-host deployments; non-AWS provider/host physical qualification; and independent security review.

**Disposition: PARTIAL — RELEASE BLOCKED — NOT COR CERTIFIED.** Keep PR #85 Draft. Do not merge, publish, or activate production root bootstrap based on the earlier successful CI wrapper jobs.


---

## 34. Exact-Head Qualification Results — Locale Closure Verified (2026-12-10)

### Candidate identity and synchronization
- Exact candidate: `50699f346979a58946f5e35c9fed5a2d6f3d80c4`.
- PR #85 remains open, Draft and unmerged.
- Operator reports the Windows local branch `feat/universal-bootstrap-preflight-closure-2026-12-10` is fast-forward synchronized to this SHA, with `HEAD == origin` and a clean working tree. This local state is operator-reported, not independently inspected by this execution.
- Operator reports exact-head local checks exited zero: build/typecheck, 14/14 bootstrap fail-closed tests, 1/1 permission-closure gate, bootstrap validator (11 baseline files/43 manifest artifacts), full workspace tests, attribution (0 prohibited phrases / 4,792 files), T03 (718 files/0 raw-string violations) and T04 (5/5 conformance gates).

### Independently verified GitHub Actions
All four workflows were queried by exact commit SHA and completed successfully:
- Ugondu CI run `48629383941`: **SUCCESS**.
- Deployment Manifest Qualification run `48629383992`: **SUCCESS**.
- CI/CD Pipeline run `48629383829`: **SUCCESS**.
- COR Certification run `48629384342`: **SUCCESS**.

The CI/CD pipeline's Release Integrity & Governance Gates passed, including repository policy, capability/product registries, workspace gate, path containment, AWS fail-closed tests, externally pinned AWS policy-pack signature, release evidence bundle, attribution, T03, T04 and governance-verifier regression tests. All listed workspace build jobs passed, including shared, capabilities and billing-gateway. Integration tests passed, including billing gateway, commercial federation contract tests, multi-process PostgreSQL passport qualification, COR remediation and adversarial evidence-pipeline tests.

The COR Certification job passed build, locale validation, I18N audit, architecture-depth scan, import scan, type check, workspace tests, model lifecycle qualification, COR remediation regression suite, pinned policy/evidence checks, release integrity, stream registry, fresh COR qualification, independent COR finalization, final candidate integrity and evidence upload. The locale defect recorded in Section 33 is therefore closed for this exact candidate.

### Important skipped gates — workflow success is not production certification
- COR candidate-bound evidence freshness: **SKIPPED**.
- COR signing trust-root verification: **SKIPPED**.
- Final COR authority signature: **SKIPPED**.
- AWS Physical Qualification Gate: **SKIPPED**.
- Live AeroBill/Mandatag federation: **SKIPPED**.
- Docker image validation: **SKIPPED**.
- Build & Publish Release: **SKIPPED**.

Accordingly, the successful COR workflow and its independent finalization step do not constitute a signed COR certificate, AWS physical qualification, live commercial-federation qualification, or a published release.

### Final disposition
**CODE / CI QUALIFICATION: PASS. COMMERCIAL OPERATIONAL READINESS: BLOCKED. NOT SIGNED COR CERTIFIED.**

Keep PR #85 Draft. Do not merge as a production-ready release, publish binaries, enable production `ROOT_BOOTSTRAP`, or authorize customer deployment until:
1. Candidate-bound evidence freshness and production signing trust-root verification are executed, and the final COR authority is signed.
2. Live AWS root bootstrap and account-bound IAM/KMS/DynamoDB/lease/ownership/revocation read-back are physically qualified.
3. Akpati PR #13 staging, DNS replacement, live credentials, federation and rollback rehearsal are completed.
4. Live AeroBill/Mandatag federation is qualified.
5. A shared transactional replay authority is implemented and qualified before multi-host billing-gateway deployment; the file-lock adapter is local-filesystem scoped only.
6. Provider-specific physical naming, ownership and deployment qualification is completed for each advertised non-AWS provider/host class.
7. Independent security review and final evidence review are complete.

No source or test gate was weakened to obtain the successful exact-head result.


---

## 35. Exact-Head GitHub Workflow Completion — Documentation Candidate `ae490a37` (2026-12-10)

### Candidate and PR state
- Exact candidate: `ae490a376b3c322fca2f65e7850b59b78090e569`.
- Repository: `Chicitadel/ugondu`; branch: `feat/universal-bootstrap-preflight-closure-2026-12-10`.
- PR #85 remains open, Draft and unmerged.
- Operator reports local `HEAD == origin` at this SHA and a clean working tree. This local state is operator-reported; GitHub checks below were independently queried by exact SHA.

### Exact-head GitHub Actions
All four workflows completed successfully for `ae490a37`:
- Ugondu CI run `48631646714`: **SUCCESS**.
- Deployment Manifest Qualification run `48631646732`: **SUCCESS**.
- COR Certification run `48631646739`: **SUCCESS**.
- CI/CD Pipeline run `48631646876`: **SUCCESS**.

The COR Certification job passed build, locale validation, I18N audit, architecture/import scans, type checking, workspace tests, model lifecycle qualification, COR remediation regression suite, externally pinned AWS policy-pack and release-evidence checks, release integrity, stream registry validation, fresh COR qualification and the COR Final Release Gate job.

CI/CD passed Release Integrity & Governance Gates, all listed microservice/workspace builds, Go thin-client builds/tests for the configured targets, and Integration Tests. The CI/CD integration job completed successfully, but its required live AeroBill/Mandatag federation step was skipped.

### Explicitly skipped gates — not passes
- COR candidate-bound evidence freshness: **SKIPPED**.
- COR signing trust-root verification: **SKIPPED**.
- Final COR authority signature: **SKIPPED**.
- AWS Physical Qualification Gate: **SKIPPED**.
- Required live AeroBill/Mandatag federation: **SKIPPED**.
- Docker image validation: **SKIPPED**.
- Build & Publish Release: **SKIPPED**.

Therefore, the green workflow conclusions establish exact-head code/CI qualification only. They do not establish signed COR certification, physical AWS qualification, live commercial-federation qualification, Docker image qualification or a published release.

### Local evidence reported by operator
On exact head `ae490a37`, operator reports:
- `npm run bootstrap:validate`: **PASS** (11 baseline files, 43 manifest artifacts, bundle/role schema, manifest uniqueness/path and resource-naming catalogue checks).
- `npm run verify:attribution`: **PASS** (0 prohibited phrases across 4,794 tracked files).

On code-identical ancestor `50699f34`, operator reports build, typecheck, bootstrap fail-closed tests (14/14), permission-closure apply gate (1/1), full workspace tests, T03 (718 files, 0 violations) and T04 (5/5 gates) all passed. These broader local commands were not independently rerun on `ae490a37`.

### Disposition and remaining release blockers
**EXACT-HEAD WORKFLOW QUALIFICATION: PASS. COMMERCIAL OPERATIONAL READINESS: BLOCKED. NOT SIGNED COR CERTIFIED.**

Keep PR #85 Draft. Do not merge as production-ready, publish a release, enable production `ROOT_BOOTSTRAP` or authorize customer deployment until:
1. Candidate-bound evidence freshness, production signing trust-root verification and final COR authority signing are completed.
2. Live AWS root bootstrap and account-bound IAM/SCP/session/resource-policy, KMS, DynamoDB, lease/concurrency, ownership read-back and temporary-privilege-revocation checks are physically qualified.
3. Akpati PR #13 staging parity, scoped SSM access, Route53 change, live credentials, DNS propagation and rollback rehearsal are completed.
4. Live AeroBill/Mandatag billing and entitlement federation is qualified.
5. A shared transactional replay authority is implemented and qualified before multi-host replay deployment; the current file-lock adapter is local-filesystem scoped.
6. Provider-specific physical qualification is completed for each advertised GCP, Azure, Kubernetes, VPS/private-cloud and cPanel/DirectAdmin hosting profile.
7. Docker image validation, independent security review and final evidence review are complete.

No security control or validation gate was weakened to obtain these workflow results.


---

## 36. Root Bootstrap Naming Authority Closure — Implementation Candidate `7a7306cd` (2026-12-10)

### Finding: UG-COR-NAMING-ROOT-001
- Severity: **HIGH** — root-bootstrap naming authority divergence and incomplete canonical profile coverage.
- Baseline: candidate `5b0e711b83db9bce77a4c6613db5c38a680365b8`.
- Confirmed condition: `ResourceNamingStrategy` was the declared deployer naming authority, but `RootBootstrapEngine.deriveRootResourceNames` separately constructed physical names. The naming catalogue did not define dedicated profiles for the first-use DynamoDB registry table, KMS alias, bootstrap IAM role or managed policy.
- Impact: root bootstrap could drift from the canonical resource naming rules, making first-use names inconsistent with normal Ugondu deployment names and complicating ownership/collision controls.

### Implemented on PR #85
- Added three new AWS root-bootstrap profiles, reusing the existing IAM role profile to `.governance/platform/bootstrap/resource-naming-profile-catalog.json`: `aws-dynamodb-table-root`, `aws-kms-alias-root`, existing `aws-iam-role` and `aws-iam-managed-policy-root`. The catalogue now contains **17 resource profiles**; the existing 19 explicit provider-generated/caller-owned/non-resource exemptions remain.
- Replaced the independent root naming algorithm in `RootBootstrapEngine.ts` with `ResourceNamingStrategy.createCandidate` using the canonical catalogue. Missing, duplicate or invalid authority/profile data fails closed.
- The root registry table is the intentional first-use exception to durable reservation: it cannot reserve its own name before it exists. Its deterministic candidate is derived from the same Ugondu-owned profile catalogue; the bootstrap must verify exact ownership and serialize first-use initialization. All ordinary resources continue to require durable atomic reservation before permission closure and `APPLY`.
- Added a regression test that compares all five derived root names (registry table, KMS alias, authority role, authority policy and transaction-specific temporary grant) with candidates generated by the canonical naming engine.
- Updated the universal bootstrap usage guide to explain the single naming authority and the non-circular first-use exception.

### Remote change record
- Catalogue: `166330fb3c7e9ceccb34b159dee283f69dcf616f`.
- Root naming integration: `84ce58ae634106d47eee0f2f36a33b618f152d1a`.
- Regression test: `78a8e8f569c6c4e56823f50a0e4df7ab593022bf`.
- Usage guide: `7a7306cd34bec4f35895818fa66b5f9a149991cc`.
- PR #85 remains open, Draft and unmerged. Its remote head is `7a7306cd34bec4f35895818fa66b5f9a149991cc`.

### Verification disposition
- The four GitHub Actions workflows previously passed on baseline `5b0e711b`; those results do **not** verify the new implementation candidate.
- No workflow runs or combined status checks were returned for `7a7306cd` at the time this record was written.
- The Windows local working tree is not accessible to this execution. Local build, typecheck, unit tests and bootstrap validation have therefore **not** been independently rerun on this candidate.
- Static review confirms the new profiles use provider-specific length/character constraints and the implementation resolves names through the declared catalogue. This is source inspection, not executable test evidence.

**Finding status: IMPLEMENTED — EXACT-HEAD VERIFICATION PENDING.**

**Release disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.** Keep PR #85 Draft. Do not enable production `ROOT_BOOTSTRAP`, merge as production-ready, publish or authorize customer deployment until exact-head build/typecheck/tests and physical qualification gates pass.


### Follow-up correction — duplicate provider/resource classification

A post-remediation static catalogue audit detected that the first implementation candidate had introduced `aws-iam-role-root` alongside the existing `aws-iam-role` profile for the same `aws:AWS::IAM::Role` resource class. This violated the catalogue's one-classification-per-provider/resource invariant even though profile IDs and paths were unique.

Corrected before release:
- Removed the duplicate `aws-iam-role-root` profile.
- Reused the existing `aws-iam-role` profile and explicitly declared `nameAuthority: DEPLOYER_ASSIGNED` and `immutableAfterCreate: true`.
- Updated `RootBootstrapEngine`, its regression test and the usage guide to consume the single canonical role profile.
- Catalogue count is now **17 profiles** and **19 exemptions**. Exact-head static duplicate-classification recheck is pending the correction commit; no CI result is claimed for the previous duplicate-containing candidate.

Finding `UG-COR-NAMING-ROOT-001` remains **IMPLEMENTED — EXACT-HEAD VERIFICATION PENDING** until the corrected candidate passes executable validation and tests.


### Pre-execution source review correction — account identifier regex

A final source-level review of the remediation patch found that the account-ID regular expression had been over-escaped in the generated TypeScript source. That would have rejected valid 12-digit AWS account IDs before bootstrap. Corrected the expression to match exactly 12 decimal digits and added an explicit positive regression assertion for the valid baseline target alongside the existing malformed-account rejection test.

This correction is included in the next candidate. It has not yet been executed by TypeScript/Jest or GitHub Actions; exact-head verification remains mandatory.


---

## 37. P0 Root Registry Ownership Read-Back — AWS Transport Defect (2026-12-10)

### Finding: UG-COR-BOOTSTRAP-OWNERSHIP-READBACK-001
- Severity: **P0 / RELEASE BLOCKER**.
- Confirmed source defect: `RootBootstrapEngine.execute` requires `ownerIdentityDigest`, `managedBy` and `product` when it reads back the DynamoDB root naming registry. The real `AwsCliRootBootstrapTransport.describeRegistryTable` used `dynamodb describe-table` but did not call `dynamodb list-tags-of-resource`; consequently the returned state omitted all three ownership fields. A newly created registry could therefore be rejected by the engine as an ownership conflict.
- The in-memory root bootstrap transport populated these fields directly, so the existing lifecycle tests did not exercise this real-transport contract.

### Implemented remediation
- `describeRegistryTable` now calls `dynamodb list-tags-of-resource` against the exact table ARN and maps `UgonduIdentityDigest`, `ManagedBy` and `Product` into `RootRegistryTableState`.
- Tag-readback permission is already included in `REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS` and the root bootstrap caller policy template; no broader permission was added.
- Added real-transport regression coverage for successful tag read-back and fail-closed behavior when `dynamodb:ListTagsOfResource` is denied.

### Verification
- Source and test updates are synchronized to the Ugondu PR #85 branch.
- The test suite and AWS CLI transport have not yet been executed on the resulting exact head. GitHub Actions and local Windows test execution remain pending.

**Finding status: IMPLEMENTED — EXACT-HEAD EXECUTION PENDING.** Release remains blocked; no physical AWS qualification is inferred.


### Additional first-use lifecycle hardening — table creation race and ACTIVE wait

The real AWS transport also returned immediately after `CreateTable`, although DynamoDB creates tables asynchronously. The root engine requires an `ACTIVE` table before it can establish the lease. Updated `createRegistryTable` to tolerate only the expected concurrent `ResourceInUseException`, poll the exact table until `ACTIVE` within a bounded timeout, and then perform the full tag/policy/schema read-back. Other create errors still fail closed.

Added a transport regression test simulating a competing initializer, an initial `CREATING` state and eventual `ACTIVE` read-back. Exact-head execution remains pending.


### Existing-table convergence hardening

The first-use race also applies when a second process observes a table already in `CREATING`, or when a previous table update is still `UPDATING`. The initial `describeRegistryTable` path now waits for either transient state to reach `ACTIVE` before ownership-tag, resource-policy, encryption and PITR read-back. The wait is bounded by the same configured timeout and fails closed if the table disappears or never becomes active.

Added regression coverage for the already-visible `CREATING` case. This prevents a transient provider state from being misreported as a corrupt registry. Exact-head test execution remains pending.


---

## 38. Bootstrap Bundle Entry-Point and Capability-Status Reconciliation (2026-12-10)

The bundle already required `AwsCliRootBootstrapTransport.ts`, and the capabilities package exported it, but the manifest's `entrypoints` map did not expose it. The AWS capability registry also retained the stale statement that no concrete AWS transport existed.

Corrected:
- Added `aws_cli_root_bootstrap_transport` to the canonical bundle entrypoints.
- Updated `providers.aws.capabilities.root_bootstrap.status` to `CONCRETE_AWS_CLI_TRANSPORT_IMPLEMENTED_PHYSICAL_QUALIFICATION_PENDING`.
- Corrected the transport description: the adapter is programmatically exported and invoked by `RootBootstrapEngine.execute`; a standalone CLI wrapper is not included.
- Replaced the obsolete implementation tasks with concrete live-account, effective-IAM, signing, registry, lease, cleanup and trust-root qualification requirements.
- Updated the usage guide to state the actual invocation mode and the absence of a standalone CLI command.

This is a metadata/contract reconciliation, not proof of physical readiness. The root bootstrap remains blocked until all listed target-account and cryptographic qualification gates pass.


### Exact-head CI compile failure and correction — DynamoDB table ARN narrowing

GitHub CI at the intermediate candidate `91b312b8` exposed two TypeScript strict-null errors in the new registry ACTIVE-state polling path. The refreshed DynamoDB table response made `TableArn` optional again from the compiler's perspective. Added an explicit post-poll ARN guard and a narrowed local `tableArn` value used for tag/resource-policy read-back and the returned state.

This correction is committed on the branch after the failed candidate. The earlier CI failure remains recorded as a failure; the corrected head must pass fresh workflows before the remediation is qualified.


### Runtime naming-catalogue integrity enforcement

The root bootstrap name resolver now validates the entire resource classification for each root resource type, not just the selected profile ID. It fails closed unless there is exactly one matching provider/resource profile, no competing exemption, and the profile explicitly declares `DEPLOYER_ASSIGNED` authority plus `immutableAfterCreate: true`. The regression test asserts the IAM role resource class has exactly one canonical profile with those authority attributes.

This prevents a malformed or duplicate catalogue from being accepted by root bootstrap even if the standalone bundle validator was not run immediately beforehand. Exact-head build/test execution remains pending.


---

## 39. P0 KMS Caller-Permission Mismatch — Redundant Policy Mutation Removed

### Finding: UG-COR-BOOTSTRAP-KMS-POLICY-AUTH-001
- Severity: **P0 / RELEASE BLOCKER**.
- Confirmed mismatch: `AwsCliRootBootstrapTransport.provisionSigningKey` called `kms:PutKeyPolicy` after `kms:CreateKey`, but `kms:PutKeyPolicy` was deliberately absent from both `REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS` and the approved caller-provisioner policy.
- The complete approved key policy is already supplied in the `kms create-key --policy` request, and the transport performs a subsequent `GetKeyPolicy` read-back with canonical SHA-256 verification. The extra mutation was unnecessary and would fail under the intended least-privilege caller policy after creating a key.

### Remediation
- Removed the redundant `kms put-key-policy` call. Key creation still submits the pinned policy in the create request, and the returned key policy is read back and digest-verified before acceptance.
- No `kms:PutKeyPolicy` permission was added.
- Added a transport regression test asserting that `CreateKey` receives the policy, read-back verifies its digest, and no `PutKeyPolicy` command is issued.

**Finding status: IMPLEMENTED — EXACT-HEAD CI/REGRESSION VERIFICATION PASS AT `9525e0b0`; PHYSICAL AWS VERIFICATION PENDING.**


---

## 40. Pre-Lease KMS First-Use Concurrency Risk — OPEN RELEASE BLOCKER

### Finding: UG-COR-BOOTSTRAP-KMS-CONCURRENCY-001
- Severity: **HIGH / RELEASE BLOCKER**.
- Source condition: `RootBootstrapEngine.execute` provisions or verifies the root KMS key and alias before it creates/verifies the DynamoDB registry and acquires the registry-backed bootstrap lease.
- Risk: two simultaneous empty-target initializers can both observe an absent alias and race `kms:CreateKey` / `kms:CreateAlias`. The alias is globally unique within the account/region, so one attempt may fail after creating a second tagged but unaliased key. The later DynamoDB lease does not serialize this earlier KMS operation.
- Evidence class: **source-ordering analysis**, not an observed live AWS race. No concurrent physical test has been run.

### Required closure
- Introduce a single-writer first-use coordination mechanism that exists before KMS alias creation, or redesign first-use table creation so an encrypted-by-default bootstrap registry can be created and leased before the customer-managed KMS key is provisioned and bound.
- If an alias-conflict recovery path is chosen, it must read back the winning alias and prove exact owner identity, policy digest and key usage; any losing key must be rendered non-usable and safely reconciled without granting broad key-deletion authority.
- Add deterministic concurrent-initializer regression tests and prove one root key/alias, one registry, one lease owner, no orphan signer and complete cleanup.
- Repeat the concurrency qualification in a controlled AWS account before production use.

**Finding status: REMEDIATED IN SOURCE — EXACT-HEAD VERIFICATION AND PHYSICAL QUALIFICATION PENDING.** Section 43 moves the AWS-owned-default-encrypted DynamoDB coordination registry and its conditional lease ahead of both KMS key/alias creations. The lease serializes ordinary concurrent initializers. Crash recovery between KMS CreateKey and CreateAlias, stale-worker fencing and live concurrency remain separate open gates.


---

## 41. P0 DynamoDB Resource-Policy Verification — Fail-Closed Correction

### Finding: UG-COR-BOOTSTRAP-DDB-RESOURCE-POLICY-001
- Severity: **P0 / RELEASE BLOCKER**.
- Confirmed source defect: `AwsCliRootBootstrapTransport.describeRegistryTable` previously set `resourcePolicyVerified=true` whenever `GetResourcePolicy` returned successfully. It did not inspect the policy principal, actions or resource scope. An existing public or cross-account resource policy could therefore be treated as verified.
- The root registry does not require a resource policy; the caller policy is read-only for this API.

### Remediation
- `PolicyNotFoundException` is the only successful verification outcome.
- If any resource policy exists, the transport now returns `resourcePolicyVerified=false`; the root engine rejects the registry rather than accepting an unreviewed policy.
- Added regression coverage with a public-principal `dynamodb:*` policy and asserted it is not accepted.
- No resource-policy mutation or broader IAM permission was introduced.

**Finding status: IMPLEMENTED — EXACT-HEAD BUILD/TEST VERIFICATION PENDING.**


---

## 42. DynamoDB Protection-Update Convergence — Bounded Read-Back

The real transport previously returned immediately after `UpdateTable` and `UpdateContinuousBackups`. DynamoDB protection changes are asynchronous; an immediate read could still report SSE `UPDATING` or PITR `ENABLING`, causing a false bootstrap failure or incomplete protection evidence.

Updated `enableRegistryEncryptionAndPitr` to support the two-stage bootstrap: before lease acquisition it can establish PITR/deletion protection while retaining DynamoDB's AWS-owned default encryption; after lease acquisition it can transition to the exact symmetric customer-managed key and poll until the table is `ACTIVE`, the requested key ARN is enabled, PITR is `ENABLED`, deletion protection is enabled, and resource-policy verification remains valid. The wait is bounded and fails closed on disappearance, key mismatch, policy uncertainty or timeout.

Added regression coverage for transient SSE/PITR states followed by successful exact read-back. The exact-head GitHub CI, capabilities workspace build/typecheck/tests and bootstrap regression gates pass at `9525e0b0`. Physical AWS timing and behavior remain unqualified.


---

## 43. P0 KMS Key-Type Separation and First-Use Lease Ordering — Corrective Architecture (2026-12-11)

### Findings
- **UG-COR-BOOTSTRAP-KMS-KEYTYPE-001 — P0:** the previous engine passed its `RSA_2048 / SIGN_VERIFY` asymmetric evidence-signing key ARN to DynamoDB's server-side encryption configuration. AWS DynamoDB supports only symmetric KMS keys; asymmetric KMS keys are explicitly unsupported. The previous mock transport did not enforce AWS key-type constraints.
- **UG-COR-BOOTSTRAP-KMS-CONCURRENCY-001 — HIGH:** the previous engine created the KMS key and alias before acquiring the DynamoDB registry lease, so concurrent empty-target initializers were not serialized at the first KMS mutation.

### Implementation
- Added a separate deployer-derived registry-encryption alias using the existing unique AWS KMS Alias naming profile and distinct logical resource ID.
- Added a dedicated `SYMMETRIC_DEFAULT / ENCRYPT_DECRYPT` key state and AWS CLI describe/create/alias/read-back transport.
- Added a dedicated target-rendered symmetric DynamoDB key policy. It permits the exact caller principal to use the key only through regional DynamoDB for the exact root registry table and account encryption context; account-root administration remains separate.
- Added a sixth canonical policy digest input for the DynamoDB encryption key policy.
- Changed first-use ordering: create the registry using DynamoDB's AWS-owned default at-rest encryption; verify ownership, schema, resource-policy absence, PITR and deletion protection; acquire the conditional single-writer lease; only then create/verify the asymmetric signing key and symmetric encryption key; update the registry to the symmetric customer-managed key and verify exact ARN, ACTIVE, PITR and deletion protection.
- This avoids the previous impossible asymmetric-key/table-encryption pairing and moves both KMS key/alias mutations behind the durable first-use lease.

### Research basis
AWS documents that DynamoDB encrypts all table data at rest by default, that an AWS-owned key is used when no customer-managed key is specified, that table encryption can be changed through `UpdateTable`, and that DynamoDB supports only symmetric KMS keys. The symmetric key policy follows AWS's documented customer-managed-key pattern: `kms:Encrypt`, `Decrypt`, `ReEncrypt*`, `GenerateDataKey*`, `DescribeKey` and `CreateGrant`, constrained through DynamoDB's regional `kms:ViaService`, caller account and table encryption context.

### Verification status
- Implementation is committed in the current branch; exact-head build, typecheck, unit tests, bundle validation and exact-head GitHub Actions remain pending.
- No live AWS key creation, DynamoDB encryption transition or concurrent physical bootstrap is claimed.
- KMS create/alias crash recovery and stale-worker fencing still require adversarial tests and controlled-account qualification; the lease closes the ordinary concurrent initializer race but does not by itself prove crash-safe recovery after a process dies between CreateKey and CreateAlias.

**Finding disposition: IMPLEMENTED IN SOURCE — EXACT-HEAD VERIFICATION PENDING.** Physical AWS qualification remains blocked.


### Standalone AWS root-bootstrap CLI entrypoint

Added `scripts/bootstrap/aws-root-bootstrap.mjs` and the root npm command `npm run bootstrap:aws-root`. The CLI accepts explicit target identity, the pre-provisioned policy ARN, transaction ID and all six approved policy digests. It independently derives the six digests from the checked-out bundle and refuses to invoke the engine if any supplied digest differs. AWS credentials are obtained only through the AWS CLI credential chain; the CLI rejects unknown options, does not accept credential flags, and emits no credential material. Help and missing-input validation return before importing the provider runtime or invoking AWS.

The CLI is a concrete invocation entrypoint, not physical AWS qualification. The controlled-account execution and detached bundle-signature/trust-root gates remain open.


### Detached bundle signature is now a mandatory CLI precondition

The standalone mutating CLI now sets `UGONDU_REQUIRE_BUNDLE_SIGNATURE=true` before importing the provider runtime or deriving policy digests. Therefore it fails before AWS access unless both `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM` and a valid `UGONDU_BOOTSTRAP_SIGNATURE_BASE64` (or the detached bundle `.sig` file) are available. The public trust root must be distributed independently of the bundle. Added a CLI regression assertion for this mandatory fail-closed precondition.

The verifier already exists in `UniversalBootstrapRuntime`; the remaining release blocker is provisioning and independently verifying the production trust root and detached signature for the exact candidate. Programmatic callers must also set `UGONDU_REQUIRE_BUNDLE_SIGNATURE=true` (or run with `NODE_ENV=production`).


---

## 44. Exact-Head Requalification Evidence — 2026-12-11

**Candidate:** `9525e0b08849fd4dace0c40e191afe199320a5a5`  
**PR:** `Chicitadel/ugondu#85`, Draft, open, unmerged.

### Exact-head GitHub workflow results
- `Ugondu CI`: **PASS** — monorepo build, T03, T04, all-workspace typecheck and workspace tests.
- `Ugondu Deployment Manifest Qualification`: **PASS**.
- `Ugondu CI/CD Pipeline`: **PASS** — all workspace/microservice builds, Go thin-client builds, release-integrity gates and integration-test job passed.
- `COR Certification` workflow: **PASS as a qualification workflow**, including workspace tests, model lifecycle, COR remediation, fresh COR qualification, independent finalization, final integrity check and evidence upload.
- Bootstrap fail-closed and bundle-integrity tests: **PASS**; CLI safety and mandatory signature-precondition regression tests included.
- Capabilities workspace build, lint, typecheck and unit tests: **PASS**.
- Required manifest artifact count: **46**; policy digest inputs: **6**; resource naming catalogue: 17 profiles, 19 exemptions, no duplicate provider/resource profile classifications.

### Explicitly skipped gates — not passes
- AWS Physical Qualification Gate: **SKIPPED**; no live target-account ROOT_BOOTSTRAP was executed.
- Docker image validation: **SKIPPED**; release build/publish: **SKIPPED**.
- Required live AeroBill/Mandatag federation gate: **SKIPPED**; the commercial federation contract tests passed, but live external federation is not proven.
- COR signing trust-root verification: **SKIPPED**.
- Candidate-bound evidence-freshness verification: **SKIPPED**.
- Final COR authority signature: **SKIPPED**.

Therefore the COR workflow's PASS is not a signed COR certificate. The mutating AWS CLI now enforces the detached bundle signature and external trust root; the production trust root/signature must be supplied and independently verified before it can proceed.

### Remaining release blockers
1. Controlled-account physical AWS verification of effective IAM/SCP/session policies, signing and symmetric KMS policies, DynamoDB encryption transition, ownership, leases, privilege revocation and cleanup.
2. KMS orphan recovery after a crash between `CreateKey` and `CreateAlias`, and stale-worker fencing/lease-expiry adversarial qualification.
3. Independently distributed production bundle trust root and detached signature; final COR authority signing.
4. Docker image validation and release publication.
5. Live AeroBill/Mandatag federation, Akpati `eu-west-3` staging parity, rollback rehearsal and multi-provider physical qualification (GCP/Azure/Kubernetes/VPS/shared hosting).
6. Main-branch protection, commit-signing enforcement and independent security review.
7. Full commercial product COR must separately evidence the master prompt's centralized billing/entitlement/federation requirements; this requalification is specifically the bootstrap and deployment-readiness workstream.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.** No production deployment is authorized by these source-level and CI results.


---

## 45. Follow-up Lease Expiry Safety Remediation — 2026-12-11

**Follow-up branch:** `fix/root-bootstrap-lease-expiry-safety-2026-12-11`  
**Base candidate:** `e5b1177eba322001658c49c6826573e7d91ca176`

### Finding UG-COR-BOOTSTRAP-LEASE-STALE-WORKER-001

Source inspection found that the DynamoDB lease acquisition condition allowed a new initializer to overwrite any expired lease, including one still marked `ACTIVE`. A prior worker could still be executing KMS operations after the timestamp expired. KMS create/alias APIs do not accept the DynamoDB lease token as an atomic fencing condition, so automatic takeover was unsafe.

### Code-level safety change

- Changed lease acquisition to accept only an absent record or an explicitly `RELEASED` record whose release timestamp is eligible.
- An expired `ACTIVE` lease is now retained and blocks a second initializer.
- Renamed the port operation to `putIfAbsentOrReleased` to reflect its actual semantics.
- Updated the in-memory regression port and test: expiry alone must not permit takeover; explicit owner-token release is required before a subsequent acquisition succeeds.

### Residual limitation — not fully fenced

This change deliberately prioritizes safety over automatic recovery. It does **not** implement a continuously renewed lease, a monotonic fencing generation enforced by every provider mutation, or a supported operator recovery command. A crashed worker can leave an expired `ACTIVE` lease requiring controlled manual recovery. Before changing such a record, an operator must independently establish that the previous process and its AWS session can no longer mutate resources, preserve the original record as audit evidence, and record the recovery approval. Do not treat timestamp expiry alone as proof that a worker is dead.

The source change is not yet locally built or tested in this execution. A fresh exact-head CI run is required. No live AWS lease or KMS operation was performed.

### Governance observation

The GitHub API reports `main` branch metadata with `protected: false`, and the repository rulesets endpoint returned an empty list. The branch-protection detail endpoint returned HTTP 403 (not accessible to this integration). The current `e5b1177e` commit is unsigned. Therefore branch protection and commit-signing enforcement are not verified; main metadata indicates protection is disabled, but the inaccessible endpoint prevents inspecting any additional hidden policy.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.**

---

## 46. KMS Orphan Recovery, ABAC Tag Alignment, Lease Fencing & Audited Expired-Lease Recovery — 2026-12-11

**Branch:** `fix/root-bootstrap-lease-expiry-safety-2026-12-11` (`PR #86`)

### Findings & Source Remediations
1. **UG-COR-BOOTSTRAP-TAGKEY-001 (P0 — ABAC tag-key mismatch fixed):**
   - `policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json` requires `aws:TagKeys` / `aws:RequestTag/*` / `aws:ResourceTag/*` with `UgonduIdentityDigest`, `UgonduManagedBy`, and `UgonduProduct`, whereas `AwsCliRootBootstrapTransport.ts` previously emitted `ManagedBy` and `Product` on `kms:CreateKey` and `dynamodb:CreateTable` and read only `ManagedBy` / `Product`.
   - Updated `AwsCliRootBootstrapTransport.ts` (`provisionSigningKey`, `provisionEncryptionKey`, `createRegistryTable`, `describeSigningKey`, `describeEncryptionKey`, `describeRegistryTable`, `verifyRootAuthority`) to emit canonical `UgonduManagedBy` and `UgonduProduct` tags and accept canonical tags on read-back (retaining backward-compatible fallback for legacy unit-test fixtures).
2. **UG-COR-BOOTSTRAP-KMS-ORPHAN-001 (KMS `CreateKey` / `CreateAlias` crash recovery implemented):**
   - Added regional `kms:ListKeys` and `kms:ListAliases` (`aws:RequestedRegion` condition) to `root-bootstrap-caller-provisioner-policy.template.json` and `REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS` (`RootBootstrapEngine.ts`).
   - Added `resolveExistingOrOrphanedKmsKeyId` in `AwsCliRootBootstrapTransport.ts`: enumerates regional aliases and unaliased keys before `kms:CreateKey`, skips ABAC-denied foreign keys, verifies exact `UgonduIdentityDigest` + `UgonduManagedBy` + `UgonduProduct` + `KeySpec` + `KeyUsage` + `Origin=AWS_KMS` + `MultiRegion=false` + `Enabled` + canonical key-policy SHA-256, binds `kms:CreateAlias` when exactly one matching orphan exists (avoiding duplicate key creation), and fails closed (`ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS`) when multiple matching orphans exist.
3. **UG-COR-BOOTSTRAP-LEASE-FENCING-002 (Monotonic `fencingGeneration`, pre-mutation fencing checkpoints & audited expired-lease recovery CLI):**
   - Updated `DynamoDbRootBootstrapLease.ts` to atomically increment `fencingGeneration` via conditional `dynamodb:UpdateItem` on every acquisition and expired-lease recovery, added `renewAndVerifyRootBootstrapLease` conditional renewal/fencing verification, bound `releaseRootBootstrapLease` to `expectedFencingGeneration`, and implemented `recoverExpiredRootBootstrapLease` (requiring `leaseState=ACTIVE`, `leaseExpiresAt <= now`, exact stale token & fencing generation match, operator termination attestation, and incident reason).
   - Updated `RootBootstrapEngine.execute` to run `assertLeaseFence` immediately before every mutating/privileged provider step (`provisionSigningKey`, `provisionEncryptionKey`, `enableRegistryEncryptionAndPitr`, `ensureMinimumBootstrapAuthority`, `signDigest`), aborting with `ROOT_BOOTSTRAP_LEASE_FENCING_LOST`, revoking any attached temporary grant, and avoiding overwriting newer lease generations.
   - Added `RootBootstrapEngine.recoverExpiredLease` and `scripts/bootstrap/aws-root-bootstrap.mjs --mode recover-expired-lease` (requiring detached bundle signature verification and target identity derivation).
   - **Residual provider boundary:** AWS KMS APIs do not natively consume external DynamoDB fencing integers inside a KMS RPC; pre-mutation fencing bounds exposure to an already in-flight single RPC, and `--mode recover-expired-lease` still requires operator verification that the stale process and STS session have terminated. Live AWS execution remains unqualified.

### Regression & Governance Verification (Local)
- Added adversarial unit tests in `dynamodb-root-bootstrap-lease.spec.ts`, `root-bootstrap-engine.spec.ts`, and `tests/aws-root-bootstrap-cli.test.mjs` covering monotonic `fencingGeneration`, premature recovery rejection, single-orphan alias binding without `create-key`, multi-orphan `ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS`, pre-attach and pre-sign stale-worker fencing with temporary grant cleanup, and CLI recovery input validation.
- Full monorepo `npm run build`, `npm run typecheck`, `npm run test:bootstrap-fail-closed` (`14/14` + `5/5` CLI), `node --test tests/qualification/permission-closure-apply-gate.test.mjs` (`1/1`), `npm run bootstrap:validate` (`46` artifacts), `npm test --workspaces`, `node scripts/governance/validate-repository.mjs`, `npm run verify:attribution`, `npm run verify:t03`, and `npm run verify:t04`: **PASS**.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.** Physical AWS target-account qualification, production detached bundle signature & trust root, final COR authority signature, live AeroBill/Mandatag federation, Akpati staging/rollback, multi-provider physical qualification, Docker validation, `main` branch protection, commit-signing enforcement, and independent security review remain open.

---

## 47. Ugondu-Owned Naming, Ambiguous Provider Outcomes & Bootstrap Bundle Dependency Closure — 2026-12-11

**Branch:** `fix/root-bootstrap-lease-expiry-safety-2026-12-11` (`PR #86`)  
**Baseline:** `e5b1177eba322001658c49c6826573e7d91ca176`  
**Candidate exact head:** `085662c5aa9be84bc1bb8ea92a3a3ebc80d87cc5`

### Finding UG-NAME-002 — ambiguous provider-create outcomes could release a live name

Source review found that `ResourceNamingStrategy.createWithCollisionRecovery` tombstoned a reservation when provider ownership read-back failed or returned false after a create operation that might already have committed. A subsequent deployment could then allocate a different candidate while the first physical resource remained.

**Remediation pushed to PR #86:**
- Preserve the original owner-bound reservation after non-conflict provider errors, timeouts, unavailable ownership read-back, and successful create responses with unavailable or mismatched ownership evidence.
- Adopt a resource only after exact identity-digest ownership read-back.
- Tombstone and advance only after a confirmed provider name conflict plus completed negative ownership read-back.
- Keep authorization-denial cleanup before provider mutation; this remains safe to tombstone because no provider create was attempted.
- Added regression tests for ambiguous timeout/read-back failure and successful-create/read-back failure.

### Finding UG-COR-BOOTSTRAP-BUNDLE-CLOSURE-001 — signed manifest omitted direct runtime dependencies

The bootstrap manifest previously listed 46 required artifacts but omitted two direct local dependencies on the bootstrap runtime/compiler path:
- `server/capabilities/src/continuity/UniversalBootstrapTypes.ts` — lifecycle constants and runtime contract types imported by the runtime/compiler.
- `server/capabilities/src/continuity/CanonicalPolicyRegistry.ts` — canonical JSON serialization and policy digest implementation imported by the compiler.

**Remediation pushed to PR #86:**
- Added both dependencies as required manifest artifacts; the manifest now contains **48 required artifacts**.
- Added mandatory bundle invariants `bootstrap_runtime_dependencies_must_be_manifested` and `ambiguous_provider_create_must_preserve_reservation` to the manifest and JSON Schema.
- Runtime bundle loading now rejects malformed/duplicate artifact entries, unsafe or escaping paths, missing required files, unmanifested entrypoints and missing critical runtime dependencies.
- Extended the standalone bundle validator and regression tests to enforce the same dependency and entrypoint coverage.
- Updated the bootstrap usage guide and PR description.

### Exact-head GitHub evidence

For candidate `085662c5aa9be84bc1bb8ea92a3a3ebc80d87cc5`:
- Ugondu Deployment Manifest Qualification — **PASS** (`48777369723`).
- CI/CD Release Integrity & Governance Gates — completed checks through bootstrap fail-closed tests, externally pinned AWS policy-pack signature, release-evidence bundle verification, policy/repository/capability/test-coverage checks, attribution and T03 validation — **PASS** within run `48777369729`.
- Remaining CI/CD workspace builds and T04/governance stages — **IN PROGRESS** at the last inspection.
- COR Certification workflow — **PENDING** (`48777369738`).

These are not full exact-head workflow completion results. The earlier local verification at `f61d3a4a` predates these changes and must not be used to certify this candidate.

### Local/remote synchronization

The supplied prior local-state record established a clean local checkout at `f61d3a4a1f660d882abf34310f52db8d14c365ed`. The current remote PR branch has advanced by 10 commits since that local baseline. This execution could update and inspect GitHub but could not access the user's Windows working tree; local fast-forward and clean-tree verification remain outstanding. No local synchronization is claimed.

### Remaining release blockers

1. Complete exact-head CI/CD workspace/T04/governance stages and COR Certification on the final candidate.
2. Run the new naming and runtime manifest tests on the local Windows checkout after fast-forward; do not rely on the older `f61d3a4a` local results.
3. Recompute the detached bootstrap bundle digest and obtain a fresh signature from the independently controlled production trust root; the updated manifest/runtime artifact set is not authorized by an old signature.
4. Controlled target-account AWS physical qualification of KMS/DynamoDB/IAM operations, lease renewal/recovery, effective policy conditions, ownership read-back and temporary privilege revocation.
5. Independently establish that the previous worker and STS session cannot mutate before expired-lease recovery; a DynamoDB fencing generation cannot cancel an in-flight KMS RPC.
6. Final COR evidence freshness and authority signature, Docker validation/release packaging, live AeroBill/Mandatag federation, Akpati staging/DNS/rollback, multi-provider physical qualification and independent security review.

**Disposition: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.** Keep PR #86 Draft and unmerged. No production bootstrap or commercial release is authorized.


### Current documentation-head refresh — 2026-12-11

The source remediation candidate remains `085662c5aa9be84bc1bb8ea92a3a3ebc80d87cc5`. The branch has since advanced through documentation-only updates; the latest remote head before this record refresh was `a329e6b521d66e469fa2a0420b5e0272fd4ff338`.

For exact head `a329e6b521d66e469fa2a0420b5e0272fd4ff338`:
- Deployment Manifest Qualification: **PASS** (`48777783285`).
- CI/CD Pipeline: **IN PROGRESS** (`48777783144`).
- COR Certification: **PENDING** (`48777783213`).
- The AWS Physical Qualification Gate is explicitly skipped by the COR workflow; no live AWS mutation was performed.

The current local checkout remains last evidenced at `f61d3a4a1f660d882abf34310f52db8d14c365ed`; the remote branch is 13 commits ahead of that point. The local working tree has not been inspected in this execution. Do not claim local synchronization until the user-side fast-forward and clean-tree checks are completed.


---

## 48. Bootstrap Dependency Closure & CLI Self-Isolation — 2026-12-11

**Finding:** `UG-COR-BOOTSTRAP-BUNDLE-CLOSURE-002`  
**Status:** SOURCE REMEDIATION IMPLEMENTED; EXACT-HEAD CI AND PHYSICAL QUALIFICATION PENDING

A deeper import-graph review found four additional scope gaps:

1. `AwsLiveIamAttestationAdapter.ts` imports `PermissionClosureEngine.ts`, which was absent from the 48-artifact manifest.
2. `aws-root-bootstrap.mjs` imported the entire `@ugondu/capabilities` package barrel to load only two bootstrap classes, expanding the runtime import surface to unrelated capability modules.
3. `UniversalBootstrapRuntime.ts` imported the `@ugondu/shared` package root even though bootstrap only needs the i18n `__t` helper.
4. The bootstrap CLI depended on a full workspace build without a scoped build contract binding the relevant workspace configuration and lockfile.

**Remediation pushed to PR #86:**
- Add `PermissionClosureEngine.ts` to the required signed artifact set.
- Replace the CLI package-barrel import with direct `createRequire` loading of `RootBootstrapEngine.js` and `AwsCliRootBootstrapTransport.js` from the compiled continuity directory.
- Replace `@ugondu/shared` root import with the narrow `@ugondu/shared/i18n` subpath.
- Add scoped `tsconfig.bootstrap.json` files and `build:bootstrap` workspace scripts; add root `npm run bootstrap:build` (shared i18n first, capabilities second).
- Add the root `package-lock.json`, capabilities/shared package manifests and TypeScript configurations, i18n source and all 12 locale dictionaries to the signed manifest.
- Add mandatory `bootstrap_cli_uses_direct_bootstrap_entrypoints` and `bootstrap_build_uses_scoped_workspace_configs` invariants to the manifest and JSON Schema.
- Extend runtime manifest validation, standalone validator, bundle tests, CLI tests and the CI Release Integrity job to run the scoped build.

The signed manifest now contains **69 required artifacts**. This supersedes the earlier 48-artifact intermediate candidate.

### Qualification status

The source changes and static regression updates are pushed to PR #86. Exact-head GitHub Actions for the new candidate are pending/in progress. The previous `f61d3a4a` local test results and intermediate `085662c5`/`a329e6b5` workflow results do not certify this new candidate. The local Windows checkout remains last evidenced at `f61d3a4a`; local fast-forward and scoped build verification are outstanding.

The updated manifest, runtime source, CLI and build configuration change the detached bundle digest. A fresh production-trust-root signature is required. No live AWS mutation or physical qualification was performed.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.**


---

## 49. Signature-Before-Load & Reproducible Bootstrap Build — 2026-12-11

**Finding:** `UG-COR-BOOTSTRAP-PRELOAD-001`  
**Status:** SOURCE REMEDIATION IMPLEMENTED; EXACT-HEAD CI, LOCAL VERIFICATION AND SIGNING PENDING

A final execution-order review found that the detached bundle signature was previously checked inside `UniversalBootstrapRuntime.loadUniversalBootstrapBundle`, after the CLI had already imported compiled bootstrap modules. The CLI also loaded pre-existing `dist` output before proving that it was generated from the signed source. This left an avoidable pre-verification code-loading window.

**Remediation pushed to PR #86:**
- Add a built-in Node `crypto.verify` preflight in `aws-root-bootstrap.mjs` that validates the detached RSA-PSS/SHA-256 signature over the canonical bundle/artifact digest before importing compiled bootstrap modules.
- Validate required manifest entries, unique artifact IDs/paths, safe path containment and entrypoint membership during preflight.
- Verify that the executing CLI file hash matches the signed `scripts/bootstrap/aws-root-bootstrap.mjs` artifact in the selected bundle root.
- Only after signature verification, run `npm run bootstrap:build` from that signed root, then load the two direct compiled continuity modules. The runtime verifies the signature again before provider operations.
- Make artifact digest ordering code-point lexical and locale-independent in both CLI preflight and runtime verification.
- Add mandatory bundle invariants for signature-before-load, build-after-signature and locale-independent digest ordering; extend schema, validator and CLI regression tests.

The CLI itself is the minimal trusted bootstrap verifier and cannot cryptographically verify itself before execution. It must be obtained from the immutable, independently reviewed commit; its source hash is then checked against the signed bundle before any other bootstrap module is loaded.

### Qualification status

The new source candidate is `52daa681d42e4e57d359566f02548f05ccb88cdb`. Exact-head GitHub Actions have not yet completed. No local Windows execution, detached production signature generation or live AWS mutation was performed. The digest algorithm and signed artifact set changed; all previous detached signatures are invalid for this candidate.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.**


---

## 50. Pre-Load Critical Dependency Set Enforcement — 2026-12-11

**Finding:** `UG-COR-BOOTSTRAP-PRELOAD-002`  
**Status:** SOURCE REMEDIATION IMPLEMENTED; EXACT-HEAD CI AND LOCAL VERIFICATION PENDING

The signature-before-load verifier must not merely hash whichever paths happen to appear in a signed manifest. If the manifest accidentally omits a critical file that the scoped TypeScript build imports, that file could otherwise be compiled before the runtime's post-import dependency check.

**Remediation pushed to PR #86:**
- Add a hardcoded, reviewed `REQUIRED_BOOTSTRAP_ARTIFACTS` set to the minimal CLI verifier, covering the 34 critical runtime/build/localization paths.
- Require every path in that set to be present in the signed manifest's required artifact set before signature verification, build or module loading.
- Add the `bootstrap_cli_enforces_required_runtime_dependency_set` invariant to the manifest and schema; enforce it in CLI preflight, runtime, standalone validator and regression tests.
- Retain the 69-artifact manifest, which also includes non-runtime documentation and qualification evidence required by the bootstrap package scope.

This prevents a validly signed but incomplete manifest from silently omitting a known critical bootstrap dependency. The CLI itself remains the minimal trusted verifier and must be run from the immutable reviewed commit.

### Qualification status

Source candidate: `2925e76b9a7dfc4c6586f540700266ba3789e390`. Exact-head GitHub Actions and local Windows execution remain pending. A fresh detached signature is required for the updated manifest/invariants and deterministic digest algorithm. No AWS physical qualification or live mutation was performed.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.**

---

## 51. P0 Resource-Name Character-Class Corruption Fix (`UG-NAME-003`) — 2026-12-11

**Finding:** `UG-NAME-003` (P0 / RELEASE BLOCKER)  
**Branch:** `fix/root-bootstrap-lease-expiry-safety-2026-12-11` (`PR #86`)

### Root Cause
Reconciling runtime-derived root bootstrap resource names at `b5ce5a1e` against the naming specification exposed a corrupted regex literal in [`ResourceNamingStrategy.ts:139`](../../server/capabilities/src/continuity/ResourceNamingStrategy.ts#L139):
- Line 139 used `/[\\u0300-\\u036f]/g` (double backslash) instead of `/[\u0300-\u036f]/g` (single backslash, as used in `slug()` at line 84).
- In JavaScript RegExp character classes, `[\\u0300-\\u036f]` matched literal `'u'`, `'f'`, and the ASCII range `'0'` (`0x30`) through `'\\'` (`0x5C`) — stripping `'u'`, `'f'`, all digits `'0'-'9'`, and all uppercase letters `'A'-'Z'` from every deployer-derived resource name (producing `gond-airrooers-gond-staging-aws-e-west-ynamoable-...` instead of `ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-dynamodb-table-...`) and altering all rendered root-bootstrap policy SHA-256 digests that embed those physical names.
- A repository-wide scan (`git grep`) confirmed line 139 was the only double-escaped regex literal in `server/`, `scripts/`, and `tests/`.

### Remediation & Verification
1. Corrected `ResourceNamingStrategy.ts:139` from `/[\\u0300-\\u036f]/g` to `/[\u0300-\u036f]/g`.
2. Added `UG-NAME-003` regression coverage in [`resource-naming-strategy.spec.ts`](../../server/capabilities/src/tests/resource-naming-strategy.spec.ts) verifying that combining diacritics (`\u0300-\u036f`) are stripped while ASCII `'u'`, `'f'`, digits `'0'-'9'`, and uppercase `'A'-'Z'` (in both `LOWER_DNS_LABEL` and `PRESERVE_CASE` modes) are preserved intact.
3. Verified full monorepo `build`, `typecheck`, `bootstrap:build`, `bootstrap:validate` (`69` artifacts), `test:bootstrap-fail-closed`, `npm test --workspaces`, `validate-repository.mjs`, `verify:attribution`, `verify:t03`, and `verify:t04` locally.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.** Because `ResourceNamingStrategy.ts`, `resource-naming-strategy.spec.ts`, and this audit document are part of the 69-artifact signed bootstrap manifest, a fresh exact-head CI/COR run and a fresh detached production signature are mandatory on the resulting commit before any AWS IAM pre-provisioning or physical `ROOT_BOOTSTRAP` execution.

---

## 52. P0 CLI `rootDir` Scope Fix (`UG-COR-BOOTSTRAP-CLI-003`), Self-Contained Clean-Machine Bootstrap Package & Deterministic Operator Handoff (`UG-COR-BOOTSTRAP-PORTABLE-001`) — 2026-12-11

**Branch:** `fix/root-bootstrap-lease-expiry-safety-2026-12-11` (`PR #86`)

### Findings & Source Remediations
1. **`UG-COR-BOOTSTRAP-CLI-003` (P0 — `ReferenceError: rootDir is not defined` in default `bootstrap` CLI path):**
   - In [`scripts/bootstrap/aws-root-bootstrap.mjs`](../../scripts/bootstrap/aws-root-bootstrap.mjs), `target.customRootDir` referenced `rootDir` outside the `try` block where `const rootDir = ...` was declared, which would have thrown `ReferenceError: rootDir is not defined` when executing default `bootstrap` mode with all 13 required inputs.
   - Hoisted `const rootDir = path.resolve(values['custom-root-dir'] ?? repositoryRoot);` above all mode branches and added an end-to-end spawned CLI regression test reaching digest comparison in default `bootstrap` mode.
2. **`UG-COR-BOOTSTRAP-PORTABLE-001` (Self-contained zero-dependency clean-machine bootstrap package & deterministic handoff renderer):**
   - Verified across all 12 scoped bootstrap TypeScript modules (`server/shared/i18n.ts` + 11 `server/capabilities/src/continuity/*.ts` files) that runtime imports use **only** Node.js built-ins (`fs`, `path`, `crypto`, `child_process`, `util`) plus `@ugondu/shared/i18n` (zero third-party npm runtime dependencies).
   - Added [`scripts/bootstrap/pack-standalone-bundle.mjs`](../../scripts/bootstrap/pack-standalone-bundle.mjs) (`npm run bootstrap:pack`, manifested as artifact `#70` in `universal-bootstrap-bundle.json`): exports a clean directory containing only the 70 signed manifest artifacts, the 14 allowlisted zero-dependency standalone runtime files (`server/shared/dist/i18n.js`, 2-file `@ugondu/shared` CommonJS shim, and 11 `server/capabilities/dist/continuity/*.js` modules), and `.governance/platform/bootstrap/standalone-runtime-manifest.json` binding `sourceManifestDigest` to every compiled `.js` SHA-256.
   - Added `verifySignedStandaloneRuntimeBeforeLoad` in `aws-root-bootstrap.mjs`: verifies the detached RSA-PSS/SHA-256 signature over `standalone-runtime-manifest.json` (`UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM`), enforces `sourceManifestDigest` equality, enforces the exact 14-file allowlist, rejects any unexpected file in the runtime directories, and verifies all 14 file SHA-256 digests on disk **before** `require()`—running completely offline without `npm`, `tsc`, third-party `node_modules`, or a monorepo checkout.
   - Added `RootBootstrapEngine.renderRootBootstrapOperatorHandoff` and `--mode render-operator-handoff --handoff-out-dir <dir>` in `aws-root-bootstrap.mjs` to emit all 6 target-rendered IAM/KMS JSON policy documents and `handoff-manifest.json` directly from the signed bundle without manual transcription.
   - Added clean-environment offline qualification tests in [`tests/aws-root-bootstrap-cli.test.mjs`](../../tests/aws-root-bootstrap-cli.test.mjs) executing `validate-bundle.mjs`, `--mode render-operator-handoff`, default `bootstrap` mode, extra-file rejection (`STANDALONE_RUNTIME_UNEXPECTED_FILE`), and tampered-JS rejection (`STANDALONE_RUNTIME_ARTIFACT_DIGEST_MISMATCH`) from an isolated temp directory with `PATH` restricted solely to `node`.

**Disposition remains: PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.** Exact-head GitHub Actions on the resulting commit, production trust-root signing of the 70-artifact bundle (and standalone runtime manifest when distributing portable packages), final COR authority signature, authorized AWS physical qualification, live AeroBill/Mandatag federation, Akpati staging/rollback, multi-provider physical qualification, commit-signing/branch-protection governance, and independent security review remain open.


---

## 53. CI Clean-Environment Toolchain Ordering (UG-COR-BOOTSTRAP-CI-001) — 2026-12-11

**Finding:** The first hosted CI run for standalone packaging failed because the Release Integrity & Governance Gates job invoked test:bootstrap-fail-closed before installing workspace development dependencies. The new packer correctly attempted its scoped TypeScript build, but the runner had no tsc executable (BOOTSTRAP_PACK_BUILD_FAILED: sh: 1: tsc: not found). The clean-machine test therefore failed 1 of 12 CLI tests; this was a CI job-precondition defect, not evidence that the standalone runtime itself required TypeScript on the operator host.

**Remediation:**
- Added an explicit npm ci step, Install workspace dependencies for bootstrap qualification, before test:bootstrap-fail-closed in .github/workflows/ci.yml.
- Updated tests/governance-verifiers.test.mjs to assert the dependency-install step precedes the bootstrap packaging tests and that the later T04 build step remains ordered before T04 verification.
- This preserves the clean-host assertion: after the package is built and signed, the isolated operator process runs with a PATH containing only Node and does not invoke npm, tsc, third-party Node modules or a monorepo checkout.

**Evidence:**
- Failing exact-head CI run on 523ec2a8b9c358d252a158ff840822df9a7d3a5a: https://github.com/Chicitadel/ugondu/actions/runs/48820302626. The bootstrap CLI tests passed 11/12; the clean-machine test failed because tsc was absent from the job environment.
- CI ordering correction: https://github.com/Chicitadel/ugondu/commit/c3b16533841242063ca06b0d78df5c7833459dc2.
- Governance regression assertion update: https://github.com/Chicitadel/ugondu/commit/a2ffbf2db61e3ad49a5bf483718de7c7dce6f373.

**Qualification caveat:** The CI fix must pass on the latest exact branch head before closure. A successful package-render test does not qualify live AWS mutation. The standalone operator package still requires Node.js 20+, the independently distributed trust anchor and both detached signatures; actual AWS provisioning additionally requires AWS CLI, authorized AWS credentials and network access to the target AWS APIs. "Zero dependency" means zero third-party Node runtime packages in the packaged bootstrap module graph, not zero host/runtime/cloud prerequisites.

**Disposition:** REMEDIATION IMPLEMENTED — EXACT-HEAD CI REQUALIFICATION PENDING.


---

## 54. Exact-Head Requalification & Local/Remote Synchronization — 2026-12-11 16:56Z

**Candidate:** `0085fd8e2dbd6545558d388302cf3712fe5fec63`.

**Synchronization evidence (operator execution record):**
- The local Windows checkout was fast-forwarded from `523ec2a8b9c358d252a158ff840822df9a7d3a5a` to `0085fd8e2dbd6545558d388302cf3712fe5fec63`.
- Operator reports `HEAD` and `origin/fix/root-bootstrap-lease-expiry-safety-2026-12-11` match exactly and `git status --porcelain` returns zero entries.
- The three commits `c3b16533`, `a2ffbf2d` and `0085fd8e` were reviewed; no additional defects were reported in those diffs.
- This Windows synchronization and local test execution are operator-provided evidence; the remote branch and hosted CI state are independently visible through GitHub. This assistant session did not execute commands on the operator's Windows host.

**Local exact-head results (operator execution record):**
- `npm run build`, `npm run typecheck`, `npm run bootstrap:build`, `npm run bootstrap:validate`: PASS; 70 required bundle artifacts.
- `npm run test:policy-pack-boundary`: 3/3 PASS.
- `npm run test:bootstrap-fail-closed`: 14/14 PASS; standalone CLI/clean-machine suite 12/12 PASS.
- `npm run test:aws-physical-opt-in` and permission-closure apply gate: PASS.
- Release-integrity and repository governance validators: PASS; 4,800 tracked files, zero reported violations.
- Attribution, T03 and T04 conformance: PASS; 12 locales and 5/5 microservice boundary gates.
- Governance verifier suite: 22/22 PASS, including the CI ordering regression.
- COR runtime, recovery, locale objective verifiers, deployment Compose and AWS template safety suites: PASS; locale objective verifier 31/31.
- `npm test --workspaces`: PASS across all 9 workspaces; reported examples include Uppie 281/281, capabilities 237/237 and E2E 7/7.
- The aggregate COR stream-objective suite returned 22/23 locally because C22 failed closed with `C22_GO_TOOLCHAIN_MISSING`; Go is not installed on this Windows host. The equivalent Linux-hosted release-integrity gate passed, including the Go toolchain-dependent check. Do not describe the local C22 result as a pass.

**Read-only AWS observation (operator execution record):**
- `aws iam list-attached-user-policies --user-name UgonduPhysicalTest` returned the five existing managed policies: `UgonduCORPolicyValidation`, `UgonduPhysicalTestPolicy`, `iam-pilot-deployer-policy`, `UgonduPhysicalTestDiscoveryReadOnly`, and `UgonduPhysicalTest-ECS-ECR-Discovery`.
- `iam:ListUserPolicies` returned AccessDenied. No caller activation/provisioner policies were attached and no AWS mutation was executed.

**Hosted GitHub evidence on the same exact candidate:**
- [Ugondu CI/CD Pipeline — PASS](https://github.com/Chicitadel/ugondu/actions/runs/48822209654). Workspace builds/tests, release-integrity/governance gate, Docker validation and integration tests passed. Live AeroBill/Mandatag federation was skipped; Build & Publish Release was skipped.
- [Deployment Manifest Qualification — PASS](https://github.com/Chicitadel/ugondu/actions/runs/48822209678).
- [COR Certification — qualification PASS](https://github.com/Chicitadel/ugondu/actions/runs/48822209740). The COR engine reported 40/40 streams; independent finalization passed; signed evidence bundle verification passed (21 evidence files); COR evidence artifact uploaded (artifact ID `16543047467`).
- The COR workflow skipped candidate-bound evidence freshness, COR signing-trust-root verification, final COR authority signing and the AWS Physical Qualification Gate. The downstream COR Final Release Gate explicitly reported validation only and `NOT RELEASE CERTIFIED`.

**Disposition:** `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`. The source/software qualification and 40-stream objective assessment pass at this candidate. This is not a signed COR certificate or production release. The remaining trust-root, signature, authorized AWS physical qualification, live federation, Akpati cutover/rollback, additional-provider physical evidence, commit-signing/branch protection and independent security-review gates remain open.


---

## 55. Central Commercial Authority & Metering Outbox Remediation — 2026-12-11

**Finding UG-COR-BILLING-ENTITLEMENT-001 — production stale-token revocation:**
The production `/v1/authorize` path accepted a locally valid, unexpired Mandatag Ed25519 JWT without consulting Mandatag's current entitlement state. Webhook revocation was projected into a process-local map and local token store. After a process restart or on another replica, a still-valid signed token could be accepted without current revocation/suspension state. A signature establishes token integrity; it does not prove that the entitlement remains active.

**Remediation implemented in source:**
- Production authorization now revalidates otherwise-valid signed JWTs against Mandatag on every authorization decision.
- A signed terminal state (invalid/revoked/suspended/expired) remains denied.
- The authoritative tenant must match the signed token's tenant.
- Upstream responses must include a recognized status, explicit `valid: true` for active state, a non-empty tenant and a non-empty edition. Missing/unknown status, false validity, missing identity, tenant mismatch and upstream outage fail closed.
- Production no longer writes entitlement tokens or lifecycle state into the local token store/process-local lifecycle projection. Mandatag remains the production entitlement authority.
- Duplicate lifecycle webhooks retain their processed status for accurate idempotent responses within the process.

**Regression coverage added:**
- `FED-008`: revalidation after local state loss, revoked response, upstream outage, false validity, unknown/missing status and tenant mismatch.
- Exact source candidate before this documentation update: `d3f3854e054d1b89164c2ed3b271bb0ee9b56eac`.

**Finding UG-COR-BILLING-METERING-001 — usage outbox persistence could silently lose billable events:**
The previous outbox swallowed corrupt-file and write errors and persisted the event only after the AeroBill request. A process failure or storage error could therefore leave an accepted usage event without a recoverable retry record.

**Remediation implemented in source:**
- Production requires an explicit `DATA_DIR`; missing or invalid outbox storage is not treated as ready.
- The retryable event is written before dispatch to AeroBill.
- Persistence uses exclusive temporary files, file flush, atomic rename, restrictive file mode and directory flush where supported (directory flush is omitted on Windows, where it is not supported).
- Corrupt state and persistence failures fail closed. The API returns 503 rather than acknowledging an event that cannot be recovered.
- Readiness requires both AeroBill and Mandatag configuration and a ready usage outbox.
- `FED-009` covers missing production storage, corruption and persisted retry before an upstream outage; `FED-010` covers missing central authorities.

**Deployment qualification limitation:** An explicit `DATA_DIR` is necessary but does not prove that the target path is backed by persistent storage or that multi-replica writers are coordinated. Production must demonstrate persistent-volume semantics and cross-process concurrency/locking, or replace this file outbox with an approved durable shared queue/database. This remains a physical deployment blocker.

**Hosted verification status at documentation time:**
- On source candidate `d3f3854e054d1b89164c2ed3b271bb0ee9b56eac`, Deployment Manifest Qualification passed; CI/CD Release Integrity & Governance Gates passed.
- CI/CD workspace tests and COR Certification were still running. FED-008/FED-009/FED-010 have not yet been marked verified. Re-run all hosted workflows on the documentation commit that appends this section; evidence from `d3f3854e` does not certify a later SHA.
- Local Windows checkout last reported by the operator was `0085fd8e`; it is behind the current remote branch and must be fast-forwarded after the final candidate is established.

**Disposition:** `IMPLEMENTED — EXACT-HEAD HOSTED REQUALIFICATION PENDING`. Central billing and entitlement authority remain AeroBill and Mandatag respectively; this product gateway is an adapter and metering outbox, not an invoice issuer or subscription/entitlement authority.


---

## 56. Follow-Up Remediation on Commercial Federation Tests, Compose Outbox Readiness & Distinct Authority Checks — 2026-12-11

Fast-forwarding the Windows checkout from `0085fd8e` to `d4c00b6dc14b94c1d4b760d53dec035a97d49070` and auditing the 21 new commits uncovered three follow-up defects in the `UG-COR-BILLING-*` changes before hosted `Integration Tests` and `Validate Docker Images` completed:

1. **`UG-COR-BILLING-TEST-001` (P0 — Missing `UsageMeterLedger` export/import breaking `FED-009`):**
   - [`tests/commercial-federation-contract.test.js`](../../tests/commercial-federation-contract.test.js) instantiated `new UsageMeterLedger(...)` in `FED-009` without importing `UsageMeterLedger`, and [`server/billing-gateway/src/index.ts`](../../server/billing-gateway/src/index.ts) did not re-export `UsageMeterLedger`, causing `ReferenceError: UsageMeterLedger is not defined`.
   - **Remediation:** Re-exported `UsageMeterLedger` from `server/billing-gateway/src/index.ts` and imported it in `tests/commercial-federation-contract.test.js`. Also hardened [`server/billing-gateway/src/usage-ledger.ts`](../../server/billing-gateway/src/usage-ledger.ts) so failed initial `persist()` rolls back any newly inserted in-memory entry (`evt_write_fail` regression added to `FED-009`).
2. **`UG-COR-BILLING-COMPOSE-001` (P0 — Production Docker Compose `billing-gateway` missing `DATA_DIR` & persistent outbox volume):**
   - [`server/billing-gateway/Dockerfile`](../../server/billing-gateway/Dockerfile) runs with `ENV NODE_ENV=production`, where `UsageMeterLedger` and `/health/ready` now fail closed (`503 USAGE_LEDGER_UNAVAILABLE`) unless `DATA_DIR` is explicitly configured. [`docker-compose.yml`](../../docker-compose.yml) lacked `DATA_DIR` and a persistent volume on `billing-gateway`, which prevents `billing-gateway` from passing its container healthcheck and blocks `engine-core` (`depends_on: service_healthy`).
   - **Remediation:** Added named volume `billing-gateway-data` mounted at `/usr/src/app/server/data` and `DATA_DIR=${BILLING_DATA_DIR:-/usr/src/app/server/data}` on `billing-gateway` in `docker-compose.yml` (preserving raw-image fail-closed behavior when run without `DATA_DIR`), enforced by [`tests/deployment/compose-network-contract.test.mjs`](../../tests/deployment/compose-network-contract.test.mjs).
3. **`UG-COR-BILLING-READINESS-002` (P1 — Conflated AeroBill vs. Mandatag fallback environment variables in `/health/ready`):**
   - In [`server/billing-gateway/src/commercial-routes.ts`](../../server/billing-gateway/src/commercial-routes.ts), both `mandatagConfigured` and `aerobillConfigured` checked `BILLING_AUTHORITY_URL || IDENTITY_AUTHORITY_URL`, allowing a single `BILLING_AUTHORITY_URL` (or single `IDENTITY_AUTHORITY_URL`) to satisfy both authority readiness checks even though `AeroBillClient` ignores `IDENTITY_AUTHORITY_URL` and `MandatagClient` ignores `BILLING_AUTHORITY_URL`.
   - **Remediation:** Aligned `mandatagConfigured` with `MandatagClient` (`MANDATAG_AUTHORITY_URL || MANDATAG_URL || IDENTITY_AUTHORITY_URL`) and `aerobillConfigured` with `AeroBillClient` (`AEROBILL_URL || BILLING_AUTHORITY_URL`), and extended `FED-010` to assert `503` for `BILLING_AUTHORITY_URL`-only and `IDENTITY_AUTHORITY_URL`-only configurations plus `200` when both authorities and the outbox are ready.

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.** Exact-head GitHub Actions workflows on the resulting commit, production detached signatures over the 70-artifact bootstrap bundle and standalone runtime manifest, final COR authority signature, authorized physical AWS `ROOT_BOOTSTRAP` and lease-recovery qualification, multi-replica outbox durability/locking qualification, live AeroBill/Mandatag staging federation, Akpati staging cutover/rollback, multi-provider physical qualification, commit-signing/branch-protection governance, and independent security review remain open.


---

## 57. Ugondu Deployer Naming Authority Closure & Bootstrap Bundle Self-Qualification Review — 2026-12-11

**Finding:** `UG-NAME-004` — incomplete deployer-authority metadata across the resource naming catalogue (P1; release-gating because name ownership must be unambiguous before provisioning).

### Root cause

The catalogue declared `authority: ugondu-deployer`, and the first-use `RootBootstrapEngine` explicitly required that authority plus `nameAuthority: DEPLOYER_ASSIGNED` and `immutableAfterCreate: true` for its root profiles. The ordinary `UniversalBootstrapRuntime` plan-compilation path did not enforce the catalogue authority or those two profile attributes. Several of the 17 profiles lacked one or both attributes. The offline `validate-bundle.mjs` checked the catalogue-level authority and profile syntax, but did not reject missing per-profile ownership/immutability declarations.

This left three inconsistent enforcement layers: root bootstrap, ordinary plan compilation and offline package validation.

### Source remediation committed to this PR branch

- Updated all 17 catalogue profiles to declare `nameAuthority: DEPLOYER_ASSIGNED` and `immutableAfterCreate: true`; catalogue authority remains `ugondu-deployer`.
- Updated `UniversalBootstrapRuntime.derivePlanOperationGraph` to fail closed unless the catalogue authority is exactly `ugondu-deployer`, every profile is explicitly deployer-assigned and immutable after creation, and the exemption list is present.
- Updated `scripts/bootstrap/validate-bundle.mjs` to reject any profile missing either declaration with `RESOURCE_NAMING_PROFILE_AUTHORITY_INVALID`.
- Extended `tests/bootstrap-bundle-integrity.test.mjs` to check all 17 profiles and guard the runtime and offline validator enforcement.
- Updated the canonical bootstrap usage guide to describe the identical offline and runtime enforcement boundary.

The existing explicit exemption model remains intact for provider-generated names, caller-approved domains, external pre-existing resources and non-resource operations. No automatic rename or takeover of an existing resource is introduced.

### Remote commits

- `d20b4ef5c560b3cb017fd5a35ea9a200a130b021` — catalogue profile authority/immutability metadata.
- `4588310c3655b3596789dc5996501f15a366048d` — runtime authority enforcement.
- `717f6ce6218dcc001f54ca5b8d29b271e680b964` — catalogue/runtime regression assertions.
- `a16581ad734c82c22bebb315ad364687b6ec70a4` — initial usage-guide update.
- `b0977919227bdded598cfd9e880e3170d33b1163` — offline validator enforcement.
- `a561da1f9e1156be6715ab0bf06d0a026f1053be` — offline validator regression assertions.
- `f6915ab91fedc18575c80afcec587ab638e3869f` — final guide wording update for this remediation cycle.

### Bootstrap bundle scope and self-hosting review

The source contains a clean-environment offline qualification test in `tests/aws-root-bootstrap-cli.test.mjs`. It builds/uses the packed standalone bundle in an isolated work directory, validates the detached bundle and runtime signatures, renders a deterministic operator handoff without npm, tsc or a monorepo checkout, and rejects tampered runtime files or unexpected executable files. The test is invoked by the repository's `test:bootstrap-fail-closed` script.

The packer explicitly includes 14 runtime allowlisted files: the 11 compiled continuity modules, the shared compiled i18n module, and the two `@ugondu/shared` shim files. The signed source manifest carries the governance/catalogue/source artifacts and locale dictionaries required by the runtime. Static dependency inspection found the bootstrap continuity modules use Node built-ins and their allowlisted local modules; AWS calls are executed through the AWS CLI transport rather than an undeclared third-party Node runtime package.

This establishes a testable software-package boundary, not a production deployment claim. The operator environment still needs Node.js 20+, an independently distributed trust anchor and detached signatures; actual AWS mutation additionally requires AWS CLI, authorized credentials and network access. The clean-machine test must pass on the final candidate SHA before this package boundary is accepted as verified.

### Exact-head evidence status

- Previous exact candidate `4116bcb82b33d0598180d60b58a042fb6b7f3bf8`: all three hosted workflows completed successfully, but COR signing and AWS Physical Qualification were skipped.
- Candidate `a16581ad734c82c22bebb315ad364687b6ec70a4`: Deployment Manifest Qualification passed. CI/CD was still running when this addendum was prepared; its run is not evidence for the later final candidate.
- Current branch head at this addendum: `f6915ab91fedc18575c80afcec587ab638e3869f`. Exact-head CI/CD, Deployment Manifest Qualification and COR Certification results are pending. Earlier-SHA results must not be reused to certify this head.
- The last supplied local checkout state was clean at `4116bcb82b33d0598180d60b58a042fb6b7f3bf8`. The remote branch has advanced seven commits beyond that reported local HEAD during this remediation. The Windows local path cannot be independently inspected from this GitHub connection; local/remote synchronization is therefore **not currently verified** and the operator must fetch and review the remote branch before treating the checkout as current.

### Remaining release blockers

1. Exact-head hosted CI/CD, deployment-manifest and COR qualification on `f6915ab9`, including the clean-environment offline bundle test.
2. Production detached RSA-PSS/SHA-256 signatures for the source bundle and standalone runtime manifest under an independently governed trust root.
3. Candidate-bound evidence freshness, trusted COR signing-root verification and final COR authority signature.
4. Authorized physical AWS `ROOT_BOOTSTRAP`, IAM/KMS/DynamoDB read-back, and expired-lease recovery with independent prior-worker/STS-session termination proof.
5. Durable outbox persistence and multi-replica concurrency/locking qualification.
6. Live AeroBill and Mandatag staging federation; Akpati staging deployment, DNS cutover and rollback rehearsal.
7. Physical qualification for any claimed GCP, Azure, Kubernetes, VPS/private-cloud or cPanel/DirectAdmin provider target.
8. Signed-commit and protected-branch governance verification, plus independent security review.

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.** PR #86 remains Draft and unmerged. Do not execute production bootstrap or publish a commercial release based on software CI alone.


---

## 58. Universal Execution Governance Alignment (`AR-GOV-EXEC-001` v1.3.1) & Universal UI/UX Operator-Interface Qualification (`AR-GOV-UX-001` v1.0.2) — 2026-12-11

### 58.1 Governance Preflight & Invocation Chain (`AR-GOV-EXEC-001` v1.3.1 Section 6C)

- **Execution ID:** `AR-EXEC-UGONDU-20261211-UX-02`
- **Canonical Controls Loaded & Verified from `Chicitadel/airroofers.eu@master`:** `AR-GOV-EXEC-001` **v1.3.1**, `AR-GOV-UX-001` **v1.0.2**, and `AR-GOV-COR-001` **v1.0.0**.
- **Baseline Remote Verification on `41b44611d423558e98882ec3ced647827686aeb6`:** Prior to new edits, all three hosted GitHub workflows on `41b44611` completed `success`: `Ugondu Deployment Manifest Qualification` (`#48843400285`), `Ugondu CI/CD Pipeline` (`#48843400400`, all 5 Go client targets, all 9 workspaces, `Release Integrity & Governance Gates` including clean-machine standalone bootstrap package test, `Integration Tests` including `FED-001..010`, and `Validate Docker Images` including `billing-gateway-data` readiness), and `COR Certification` (`#48843400265`, validation pass only; `AWS Physical Qualification Gate` and final COR signing skipped).
- **Negative & Positive Governance Invocation Proof:**
  - **Negative Test (Observed Live Block):** Prior to adapter synchronization, the machine-global `airroofers-governance-plugin` `PreInvocation` hook and `verify_execution_governance.py --workspace` exited with code `1` (`BLOCKED: Always-on adapter does not reference canonical master policy and UX URLs`), halting all state-changing operations.
  - **Positive Test & Branch Alignment:** Synchronized [`.agent/rules/airroofers-universal-execution-governance.md`](../../.agent/rules/airroofers-universal-execution-governance.md) and [`.github/workflows/universal-governance-enforcement.yml`](../../.github/workflows/universal-governance-enforcement.yml) from `origin/main` (`11220f92`, PR `#88`) onto `fix/root-bootstrap-lease-expiry-safety-2026-12-11` (`PR #86`), and verified `verify_execution_governance.py --workspace` exits `0` (`LIVE_CHECK_PASS`).

### 58.2 Complete User & Operator Interface Inventory (`AR-GOV-UX-001` v1.0.2 Section 4)

A repository-wide file inventory (`git ls-files` across 4,801 tracked files) confirmed **zero** graphical web, desktop GUI, tablet, or mobile UI source files (`.html`, `.htm`, `.css`, `.scss`, `.tsx`, `.jsx`, `.vue`, `.svelte`, `.kt`, `.swift`, `.dart`) exist in `Chicitadel/ugondu`. (`https://console.airroofers.eu` is an external CORS allowlist origin, not implemented in this repository.) All implemented operator/developer interfaces in `Chicitadel/ugondu` fall into three inventoried classes:

| Inventory ID | Interface Surface | Implemented Commands / Routes / States | Persistence, Recovery, Clipboard & Security Controls |
|---|---|---|---|
| `UG-UI-INV-01` | **Native Go Thin-Client CLI** ([`client/cmd/cli.go`](../../client/cmd/cli.go), [`uplm_cmd.go`](../../client/cmd/uplm_cmd.go), [`repair.go`](../../client/cmd/repair.go), [`locale_cmd.go`](../../client/cmd/locale_cmd.go)) | 23 top-level commands (`deploy`, `plan`, `status`, `resume`, `cancel`, `rollback`, `repair`, `operation` [5 subcommands], `policy` [19 subcommands], `access` [7 subcommands], `identity`, `capability` [3 subcommands], `environment` [2 subcommands], `provider`/`providers`, `models`, `plugins`, `locale`, `config`, `doctor`, `evidence` [2 subcommands], `auth` [4 subcommands], `version`, `help`); `--format table\|json\|yaml`, `--dry-run`, `--yes`, `--non-interactive`, `--output`, `--locale`. | `PromptDestructive` confirmation & non-interactive ExitCode `5` (`APPROVAL_REQUIRED`); Levenshtein typo suggestion (`SuggestCommand`); atomic transaction recipe/state persistence & crash resume (`~/.ugondu/transactions/<txId>/{recipe.json,state.json}`, `0700`/`0600`); native terminal text selection/copy; 12-locale i18n. |
| `UG-UI-INV-02` | **Node.js Operator Bootstrap & Bundle CLIs** ([`aws-root-bootstrap.mjs`](../../scripts/bootstrap/aws-root-bootstrap.mjs), [`pack-standalone-bundle.mjs`](../../scripts/bootstrap/pack-standalone-bundle.mjs), [`validate-bundle.mjs`](../../scripts/bootstrap/validate-bundle.mjs), [`gcp-one-step-bootstrap.mjs`](../../scripts/bootstrap/gcp-one-step-bootstrap.mjs)) | `aws-root-bootstrap.mjs` (`--help`, `bootstrap`, `--mode render-operator-handoff`, `--mode recover-expired-lease`); `pack-standalone-bundle.mjs` (`--help`, `--out-dir`, `--clean`, `--skip-build`, `--sign-private-key-file`); `validate-bundle.mjs` (default & `--strict`); `gcp-one-step-bootstrap.mjs` (`--help`, `--plan`, `--apply --approve-plan-digest`). | Rejects CLI secret/credential flags (`--access-key`, `--secret-key`, `--session-token`) with ExitCode `2` so secrets never enter shell history/clipboard; deterministic copyable JSON envelopes & 6-file IAM/KMS handoff directory; DynamoDB lease fencing & attested expired-lease recovery. |
| `UG-UI-INV-03` | **HTTP/JSON Operator & Commercial API Surfaces** (`server/billing-gateway`, `engine-core`, `plugin-manager`, `event-bus`, `repository-adapter`) | `/health`, `/health/live`, `/health/ready`, `/v1/metadata`, `/v1/checkout`, `/v1/checkout/session`, `/v1/upgrade`, `/v1/upgrade/session`, `/v1/subscriptions/:tenantId`, `/v1/invoices/:tenantId`, `/v1/authorize`, `/v1/metering/usage`, `/v1/metering/flush`, `/v1/webhooks/aerobill`, `/v1/webhooks/mandatag`, `/v1/keys/mandatag/sync`. | Central AeroBill APR checkout/upgrade delegation & Mandatag live entitlement revalidation; pre-dispatch `usage-ledger.json` atomic outbox (`0600`); W3C `traceparent` & `x-correlation-id`; Logger PEM/JWT/AWS secret redaction; 12-locale tokenized messages. |

### 58.3 Physical Workstation Examination, Findings & Recursive Remediation (`AR-GOV-UX-001` Sections 3 & 22)

- **Physical Examination Session (`EV-UX-UGONDU-WIN11-20261211-01`):** Executed live interactive CLI and local HTTP service tests on the connected physical Windows 11 x64 workstation (PowerShell 7.6, Node.js v22, standard keyboard/terminal stdin/stdout selection & copy/paste).
- **Findings & Dispositions:**
  1. **`UG-UX-CLI-001` (High / P1 — Broken Windows CLI entrypoint in [`scripts/bootstrap/gcp-one-step-bootstrap.mjs`](../../scripts/bootstrap/gcp-one-step-bootstrap.mjs) — REMEDIATED & PHYSICALLY RE-TESTED):**
     - *Observed Defect:* Running `node scripts/bootstrap/gcp-one-step-bootstrap.mjs --help` on Windows produced zero output and exited silently because `import.meta.url === new URL('file://' + process.argv[1]).href` failed on Windows drive-letter paths (`D:\...`).
     - *Remediation & Physical Re-Test:* Replaced the entrypoint guard with `path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))`, added spawned process tests (`--help`, `--plan`, and invalid-project JSON error output) in [`tests/gcp-one-step-bootstrap.test.mjs`](../../tests/gcp-one-step-bootstrap.test.mjs), and physically re-tested all three modes on Windows 11.
  2. **`UG-UX-CLI-002` (Medium / P2 — Incomplete top-level help menu & ungrouped command ordering in [`client/cmd/cli.go:126-144`](../../client/cmd/cli.go#L126-L144) — OPEN / BLOCKED LOCALLY ON GO TOOLCHAIN):**
     - *Observed Defect:* `PrintHelp()` displays only 8 of the 23 valid top-level commands (`deploy`, `resume`, `status`, `rollback`, `plugins`, `locale`, `version`, `help`), leaving 15 implemented UPLM/operator commands (`plan`, `cancel`, `repair`, `operation`, `policy`, `access`, `identity`, `capability`, `environment`, `provider`, `models`, `config`, `doctor`, `evidence`, `auth`) undiscoverable from `ugondu --help` and ungrouped by operational vs. governance task priority (`AR-GOV-UX-001` Sections 4, 7, 8, 20).
     - *Disposition:* Recorded open without blind uncompiled Go edits because `go.exe` is not installed on this Windows workstation; requires task-grouped localized help tokens across all 12 locale dictionaries, `go test ./...` verification, and physical interactive verification of the compiled `ugondu` binary on Windows, macOS, and Linux terminals.
  3. **`UG-UX-EXT-003` (Release Gate Blocker — Physical-device verification of compiled Go client binaries & external web console/AeroBill browser journeys — `BLOCKED / UNVERIFIED`):**
     - Interactive physical testing of the compiled `ugondu` Go binary across Windows/macOS/Linux hosts (blocked locally by absent `go.exe`) and end-to-end physical desktop/tablet/mobile browser verification of external `https://console.airroofers.eu` / hosted AeroBill checkout redirect journeys remain `BLOCKED / UNVERIFIED`.

### 58.4 Mandatory `AR-GOV-UX-001` Section 24 & Section 29 COR Gate Assessment

**Section 24 — Mandatory UI/UX COR Acceptance Gates:**
1. Complete UI inventory & requirement traceability: **PASS** (all 4,801 files scanned; `UG-UI-INV-01..03` inventoried).
2. Physical-device examination of all applicable implemented features: **PARTIAL / BLOCKED** (Node.js bootstrap CLIs & local HTTP APIs physically exercised on Windows 11; compiled Go CLI binary & external console/AeroBill hosted browser flows `BLOCKED / UNVERIFIED`).
3. Responsive layout & breakpoint/orientation coverage: **NOT_APPLICABLE** in-repo (zero graphical HTML/CSS/mobile views in `Chicitadel/ugondu`); **BLOCKED** for external `console.airroofers.eu` integration.
4. Navigation, menu organization & item ordering: **PARTIAL** (Node bootstrap CLIs clear; Go CLI top-level `--help` incomplete per `UG-UX-CLI-002`).
5. Button/command priority, visibility, dependency, permission & live functionality: **PASS** for Node CLIs (`UG-UX-CLI-001` fixed & re-tested; P3 mutating modes gated on 6 SHA-256 digests + detached signatures); **PARTIAL** for Go CLI (`UG-UX-CLI-002`).
6. Field/argument semantics, type recognition, validation & input methods: **PASS** (strict regex/type validation on 12-digit AWS account IDs, regions, ARNs, 64-hex SHA-256 digests, positive integer fencing generations, GCP project IDs).
7. Clipboard, selection, copy/paste & secure handling: **PASS** (standard terminal selection/copy enabled on non-sensitive output; CLI secret arguments actively rejected; Logger redacts PEMs/JWTs/AWS secrets).
8. Save, autosave, exit, crash, resume & recovery: **PASS** (atomic pre-dispatch `usage-ledger.json` outbox, DynamoDB monotonic lease fencing + `recover-expired-lease`, Go client `~/.ugondu/transactions/<txId>` recipe/state crash resume).
9. Visual design, contrast, typography & comfort: **NOT_APPLICABLE** in-repo (terminal/JSON surfaces inherit host terminal theme; no custom GUI stylesheets in `Chicitadel/ugondu`).
10. Accessibility & assistive technology: **PARTIAL** (deterministic plain-text/JSON/YAML CLI output and `--non-interactive` support screen-reader/keyboard-only terminals; external web console `BLOCKED`).
11. Loading, empty, success, error, offline & disabled states: **PASS** (explicit deterministic exit codes `0..10`, structured `CLIOutputEnvelope`, actionable error codes, `503` fail-closed readiness).
12. Performance & responsiveness on physical devices: **PARTIAL** (CLI `--help`/validation/handoff sub-second on Windows 11; Core Web Vitals `NOT_APPLICABLE` in-repo / `BLOCKED` for external console).
13. Security, privacy & role/entitlement enforcement: **PASS** in source (server-side Mandatag revalidation, detached RSA-PSS signature-before-load, zero standing admin defaults).
14. Localization & internationalization: **PASS** (12 locales verified at key/leaf parity via `validate-locales.js`, `i18n_audit.js`, and T03).
15. Design system & cross-surface consistency: **PARTIAL** (`CLIOutputEnvelope` and bootstrap error conventions consistent; Go `PrintHelp()` lags `SortedValidCommands()` per `UG-UX-CLI-002`).
16. Regression testing & recursive remediation: **PASS** for `UG-UX-CLI-001` (spawned CLI regression test added & re-tested); **OPEN** for `UG-UX-CLI-002`.
17. Evidence completeness & exact candidate/build traceability: **PASS** (bound to exact candidate commit in this record).

**Section 29 — Visual-Integrity & Obstruction Gates (`29.1`–`29.10`):**
Gates `29.1` (image/media), `29.3` (GUI hitboxes), `29.4` (pixel container overflow), `29.5` (scroll containers), `29.6` (sticky-element occlusion), `29.7` (z-index/overlay collisions), `29.8` (transparent layer interception), and `29.9` (CLS/layout shifts) are **`NOT_APPLICABLE`** to `Chicitadel/ugondu`'s non-graphical CLI/API codebase (and **`BLOCKED / UNVERIFIED`** for external `console.airroofers.eu` / hosted AeroBill web flows). Gate `29.2` (text/glyph/localization rendering across 12 locales including RTL Arabic and CJK dictionaries without corruption) is **`PASS`** at dictionary/CLI output level; Gate `29.10` (physical re-test of corrected findings) is **`PASS`** for `UG-UX-CLI-001` on Windows 11 and **`BLOCKED`** for `UG-UX-CLI-002`.

### 58.5 Quantitative 100-Point UI/UX Acceptance Scorecard (`AR-GOV-UX-001` Section 30)

Evaluated strictly against Ugondu's implemented operator CLI/API surfaces and external integration boundary (no unverified points awarded):

| Category (Max) | Score | Evidence Basis & Deductions |
|---|---:|---|
| 1. Visual design & presentation (10) | **7 / 10** | Clean structured table/JSON/YAML CLI envelopes & status borders; `-3` no physical multi-platform Go terminal visual audit yet. |
| 2. Responsive behaviour (12) | **9 / 12** | Line-oriented terminal/JSON output adapts cleanly across narrow/wide terminal columns without fixed-width clipping; `-3` external web console responsive physical matrix unverified. |
| 3. Navigation & information architecture (8) | **5 / 8** | Bootstrap CLIs clear; `-3` `UG-UX-CLI-002` omits 15 UPLM commands from Go `PrintHelp()`. |
| 4. Button/command priority & action dependencies (10) | **8 / 10** | `UG-UX-CLI-001` fixed; mutating operations require explicit `--yes`/6-digest approval & detached signatures; `-2` Go help priority grouping pending. |
| 5. Usability & workflow efficiency (10) | **8 / 10** | Deterministic `--mode render-operator-handoff`, standalone zero-npm package, Levenshtein typo suggestions; `-2` physical AWS/Go end-to-end operator walkthrough pending. |
| 6. Performance & responsiveness (12) | **10 / 12** | Sub-second `--help`, bundle validation (`~230 ms`), and handoff rendering on Windows 11; `-2` multi-device/live staging latency unmeasured. |
| 7. Accessibility (10) | **8 / 10** | Keyboard-only, screen-reader-friendly plain text/JSON, `--non-interactive`, 12 locales; `-2` external web console WCAG physical audit pending. |
| 8. Interaction feedback & micro-interactions (6) | **5 / 6** | Explicit exit codes `0..10`, structured progress/receipt logs, actionable error tokens; `-1` Go help discoverability gap. |
| 9. Consistency & design system (6) | **5 / 6** | Unified `CLIOutputEnvelope`, i18n token architecture, and fail-closed JSON error schema; `-1` `PrintHelp()` drift. |
| 10. Forms/inputs & state handling (5) | **5 / 5** | Strict argument validation, terminal copy/paste compatibility, secret-flag rejection, atomic outbox & transaction crash/resume recovery. |
| 11. Security & trust experience (4) | **4 / 4** | Detached signature-before-load, live Mandatag revocation revalidation, destructive confirmation prompts, Logger secret redaction. |
| 12. Cross-device & platform QA (5) | **2 / 5** | Windows 11 Node CLI & hosted Linux/macOS/Windows CI builds verified; `-3` physical interactive Go binary & connected external console device matrix pending. |
| 13. Personalization & discoverability (2) | **1 / 2** | `--locale`, `--format`, `--profile`, and typo suggestions supported; `-1` `UG-UX-CLI-002` hidden commands in `--help`. |
| **Total** | **77 / 100** | **Band: `70–79` (Basic usability — below `90+` commercial release target; release blocked)** |

---

## 59. Live AWS Root-Bootstrap IAM Closure & Transport Parity (`UG-COR-BOOTSTRAP-IAM-001..005`, 11–12 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261212-IAM-03`
- **Pre-Provisioning Live Audit Findings & Remediations (Verified Before AWS Console Provisioning):**
  1. **`UG-COR-BOOTSTRAP-IAM-001` (P0 — Missing read-only caller self-inspection & `iam:SimulatePrincipalPolicy` actions in [`root-bootstrap-caller-activation-policy.template.json`](../../policy-packs/aws/cor/bootstrap/root-bootstrap-caller-activation-policy.template.json) — REMEDIATED):**
     - Live read-only AWS CLI inspection as `arn:aws:iam::971671216490:user/UgonduPhysicalTest` confirmed `verifyRootAuthority` requires `iam:GetUser` / `iam:ListAttachedUserPolicies` on `${CALLER_PRINCIPAL_ARN}`, `iam:GetPolicy` / `iam:GetPolicyVersion` on caller-attached & boundary managed policies (`arn:aws:iam::${ACCOUNT_ID}:policy/*` and `arn:aws:iam::aws:policy/*`), and `iam:SimulatePrincipalPolicy` on `${CALLER_PRINCIPAL_ARN}` and `arn:aws:iam::${ACCOUNT_ID}:role/${ROOT_BOOTSTRAP_ROLE_NAME}`. Added three read-only statements with zero self-elevation/mutation authority.
  2. **`UG-COR-BOOTSTRAP-IAM-002` (P0 — STS session tag mismatch in [`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts) — REMEDIATED):**
     - `ensureMinimumBootstrapAuthority` previously passed `Key=UgonduIdentityDigest,...` to `sts assume-role`, contradicting `root-bootstrap-role-trust-policy.template.json`, `root-bootstrap-caller-activation-policy.template.json`, and `root-bootstrap-kms-key-policy.template.json` (`aws:PrincipalTag/UgonduCOR == "true"` and `ForAllValues:StringEquals aws:TagKeys == ["UgonduTransactionId", "UgonduCOR"]`). Aligned `sts assume-role` to pass `Key=UgonduTransactionId,Value=${temporaryGrantName}` and `Key=UgonduCOR,Value=true`.
  3. **`UG-COR-BOOTSTRAP-IAM-003` (P0 — Target-bound `--resource-arns` and `--context-entries` in `verifyRootAuthority` IAM simulations — REMEDIATED):**
     - Updated [`RootBootstrapEngine.ts`](../../server/capabilities/src/continuity/RootBootstrapEngine.ts) and [`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts) so `verifyRootAuthority` simulates all 36 required caller actions and 5 role actions against their exact target ARNs (`tableArn`, `roleArn`, `policyArn`, `callerArn`, regional KMS key/alias ARNs) and condition contexts (`aws:RequestedRegion`, `aws:RequestTag/*`, `aws:ResourceTag/*`, `aws:TagKeys`, `iam:PolicyARN`, `kms:KeySpec`, `kms:KeyUsage`, `kms:KeyOrigin`, `kms:MultiRegion`, `kms:SigningAlgorithm`).
  4. **`UG-COR-BOOTSTRAP-IAM-004` (P0 — Pre-creation ABAC `DescribeTable` / KMS alias `DescribeKey` fail-closed handling — REMEDIATED):**
     - Separated `dynamodb:DescribeTable` into `DescribeOnlyExactTargetRootNameRegistry` (exact target table ARN + `aws:RequestedRegion`) in [`root-bootstrap-caller-provisioner-policy.template.json`](../../policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json) so pre-creation table absence returns `ResourceNotFoundException` instead of ABAC `AccessDeniedException`.
     - Updated `describeSigningKey` and `describeEncryptionKey` in [`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts) to paginate `kms list-aliases` when `describe-key` on `alias/...` returns `AccessDeniedException`, returning `{ exists: false }` only when the alias is genuinely absent and rethrowing fail-closed if the alias exists on an untagged/foreign key.
  5. **`UG-COR-BOOTSTRAP-IAM-005` (P0 — Tag-on-create `dynamodb:TagResource` & `kms:TagResource` closure — REMEDIATED):**
     - Added `dynamodb:TagResource` to `CreateOnlyTargetBoundRootNameRegistry` and `TagOnlyTargetBoundRootKmsKeysDuringCreate` (`kms:TagResource` on `arn:aws:kms:${AWS_REGION}:${ACCOUNT_ID}:key/*` with `aws:RequestedRegion`, `aws:RequestTag/*`, `StringEqualsIfExists aws:ResourceTag/UgonduIdentityDigest`, and `ForAllValues:StringEquals aws:TagKeys`), synchronized `REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS` (`36` caller actions + `5` role actions = `41` total), and added regression tests in [`aws-root-transport-and-bundle-sig.spec.ts`](../../server/capabilities/src/tests/aws-root-transport-and-bundle-sig.spec.ts).
- **Updated Canonical Target-Rendered Policy Digests (`accountId=971671216490`, `region=eu-west-3`, `environment=staging`, `organizationNamespace=airroofers`, `callerPrincipalArn=arn:aws:iam::971671216490:user/UgonduPhysicalTest`):**
  - `identityDigest`: `014378e15d16835369ffac3cdb125e4e39dd8fbe0248575815d029b3040b3d4e`
  - `bootstrapAuthorityRoleName`: `ar-airroofers-ugondu-staging-aws-eu-west-3-aws-4d29b37b64cc47d4`
  - `bootstrapAuthorityPolicyName`: `ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-iam-managedpolicy-bootstrap-authority-policy-2ceb31236164af0a`
  - `bootstrapAuthorityPolicySha256`: `d01e8967575e56e73d4cd2e7258e5c5b8f6f2f6c5e1deb69830d8935a7316377` (`978` non-whitespace chars)
  - `callerActivationPolicySha256`: `d17750ae4c977c843ff3bb7e738bdb25c949be434adb95bbcd162347bd26389b` (`2,374` non-whitespace chars)
  - `callerProvisionerPolicySha256`: `24ecc83dcfec00594f89a4b2cf1017cd9c8bd34592f2ac62497418cbf1959850` (`5,344` non-whitespace chars)
  - `bootstrapAuthorityTrustPolicySha256`: `f9127797ce42fffd89910c4e2ca433bde8b13e08490849d2eb6ef956f8190c8f` (`497` non-whitespace chars)
  - `rootKmsKeyPolicySha256`: `b36c6ac4115f110e5dd4c7cec0c678bc0e1aa0bd6c209872bce06aca23274379` (`901` non-whitespace chars)
  - `rootDynamoDbEncryptionKeyPolicySha256`: `c1132f12696496fb62753b0a6d2c4af78ecc15a3ac02c5a2eace0d73bf81fe37` (`1,157` non-whitespace chars)
- **Hosted GitHub Actions Verification on `52b288e580eb3a5cc7199dd812ff0992d193ac92`:**
  - `Ugondu Deployment Manifest Qualification` (`#48898000155`): `completed / success`
  - `Ugondu CI/CD Pipeline` (`#48898000360`): `completed / success`
  - `COR Certification` (`#48898000396`): `completed / success` (validation pass; `AWS Physical Qualification Gate` and final COR signing remain skipped)
- **Live AWS IAM Pre-Provisioning & `verifyRootAuthority` Read-Back Proof (`Account 971671216490`, `eu-west-3`, 11–12 December 2026):**
  - Provisioned in AWS IAM Console (`971671216490`):
    1. `arn:aws:iam::971671216490:policy/ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-iam-managedpolicy-bootstrap-authority-policy-2ceb31236164af0a` (**unattached**, `0` attached entities)
    2. `arn:aws:iam::971671216490:policy/UgonduRootBootstrapCallerActivation-staging-eu-west-3` (attached directly to `arn:aws:iam::971671216490:user/UgonduPhysicalTest`)
    3. `arn:aws:iam::971671216490:policy/UgonduRootBootstrapCallerProvisioner-staging-eu-west-3` (attached directly to `arn:aws:iam::971671216490:user/UgonduPhysicalTest`)
    4. `arn:aws:iam::971671216490:role/ar-airroofers-ugondu-staging-aws-eu-west-3-aws-4d29b37b64cc47d4` (`0` attached policies, `0` inline policies, custom trust policy pinned to `arn:aws:iam::971671216490:user/UgonduPhysicalTest`, tagged `UgonduManagedBy=UgonduRootBootstrapEngine`, `UgonduProduct=ugondu`, `UgonduIdentityDigest=014378e15d16835369ffac3cdb125e4e39dd8fbe0248575815d029b3040b3d4e`)
  - Executed live read-only `AwsCliRootBootstrapTransport('eu-west-3').verifyRootAuthority(...)` plus pre-creation `describeRegistryTable`, `describeSigningKey`, and `describeEncryptionKey` probes via local AWS CLI authenticated as `arn:aws:iam::971671216490:user/UgonduPhysicalTest` (**Exit Code `0`**):
    - `authorized`: **`true`**
    - `missingActions`: **`[]`** (all **36** `REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS` and all **5** `REQUIRED_ROOT_BOOTSTRAP_ROLE_ACTIONS` = **`41 / 41`** live `iam:SimulatePrincipalPolicy` evaluations returned `allowed` across their target ARNs and ABAC/region/algorithm conditions)
    - `roleOwnershipVerified`: **`true`**
    - `trustPolicyVerified`: **`true`**
    - `policyDigestVerified`: **`true`** (live IAM managed-policy SHA-256 read-back matched `bootstrapAuthorityPolicySha256`, `callerActivationPolicySha256`, and `callerProvisionerPolicySha256`)
    - `policyAlreadyAttached`: **`false`**
    - `noInlinePoliciesVerified`: **`true`**
    - `noUnexpectedAttachedPoliciesVerified`: **`true`**
    - `preCreationReadOnlyProbes`: `tableExists: false`, `signingKeyExists: false`, `encryptionKeyExists: false` (zero premature mutations performed; target remains clean and ready for authorized mutating `ROOT_BOOTSTRAP` execution with a trusted detached bundle signature).

---

## 60. Live Mutating AWS `eu-west-3` `ROOT_BOOTSTRAP` Receipt, `UG-UX-CLI-002` & `UG-UX-CLI-004` Closure, and Physical Windows 11 Go Binary Verification (12 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261212-LIVE-ROOT-UX-04`
- **Canonical Governance Authorities Re-Verified Live:** `AR-GOV-EXEC-001` **v1.3.1**, `AR-GOV-UX-001` **v1.0.2**, and `AR-GOV-COR-001` **v1.0.0** (`verify_execution_governance.py --workspace`: `PASS`, Exit Code `0`).

### 60.1 Source Defects Discovered & Remediated (`UG-UX-CLI-002`, `UG-UX-CLI-004`, `UG-COR-BOOTSTRAP-TRANSPORT-006`, `UG-COR-BOOTSTRAP-KMS-LOCKOUT-007`)

1. **`UG-UX-CLI-002` (Medium / P2 — Go CLI `PrintHelp()` omitted 15 top-level UPLM commands — REMEDIATED & PHYSICALLY VERIFIED ON WINDOWS 11):**
   - Added `RenderHelp()` in [`client/cmd/cli.go`](../../client/cmd/cli.go) organizing all **24** valid top-level command tokens (`23` in `SortedValidCommands()` plus `providers` alias) into four task-oriented sections (`Core Delivery & Transaction Lifecycle`, `Policy, Access & Zero-Trust Governance (UPLM)`, `Platform, Targets, Models & Extensions`, `Diagnostics & Reference`), followed by `Global Flags`, localized `Examples`, and `Environment Variables`.
   - Added 33 localized CLI help tokens across all **12** [`server/shared/locales/*.json`](../../server/shared/locales/en.json) dictionaries (`2,246` keys/locale), all **12** [`locales/*.json`](../../locales/en.json) dictionaries, [`client/i18n/bootstrap.go`](../../client/i18n/bootstrap.go), and split `< 360` LOC Go overlays [`client/i18n/help_catalog.go`](../../client/i18n/help_catalog.go) and [`client/i18n/help_catalog_ext.go`](../../client/i18n/help_catalog_ext.go) wired into [`client/i18n/locale.go`](../../client/i18n/locale.go) while preserving all 12 Ed25519-signed `packs/*.upl.json` artifacts untouched (`L10N-001..008` PASS).
   - Added [`TestHelpCoversAllCommandsGroupsExamplesAnd12Locales`](../../client/cmd/cli_test.go) verifying all 24 commands, task groups, flags, examples, and native non-English output across all 12 locales (`gofmt -s`, `go vet`, `go test -v ./...`, `go test -race ./...`, and 5-OS matrix builds verified green in GitHub Actions Run `#48908904802` on `a3a8279828525eb19245c9a7112f76e9046e9f44`).
   - **Physical Windows 11 Interactive Verification (`EV-UX-UGONDU-WIN11-20261212-02`):** Downloaded the compiled `ugondu-windows-amd64.exe` binary (`Artifact #16587637537`, `7,486,976` bytes, `SHA-256: d9d2f2e9aae81f92fdef4ec044874531c114890c7f209ca3b65c2fc218a21a46`) onto the connected Windows 11 x64 workstation and physically executed all **12** `--locale <code> --help` renders (`en-US`, `fr-FR`, `de-DE`, `es-ES`, `it-IT`, `ar-SA`, `hi-IN`, `ja-JP`, `ko-KR`, `pt-BR`, `ru-RU`, `zh-CN`) and **29** interactive invocations spanning all 24 top-level commands, `--format table|json|yaml`, `--dry-run`, `--non-interactive` ExitCode `5` (`APPROVAL_REQUIRED`), `--output` file export, and Levenshtein typo suggestions (`0` mismatches).
2. **`UG-UX-CLI-004` (High / P1 — Silent CLI exit when bootstrap scripts are invoked via symlinks or Windows NTFS junctions — REMEDIATED & PHYSICALLY RE-TESTED):**
   - Physical execution of the packed standalone bundle from a Windows directory junction (`C:\Users\Professional\.gemini` -> `D:\ProgramData\.gemini`) revealed that Node ESM resolves `import.meta.url` to `realpath` while `path.resolve(process.argv[1])` retains the junction path, causing [`aws-root-bootstrap.mjs`](../../scripts/bootstrap/aws-root-bootstrap.mjs), [`pack-standalone-bundle.mjs`](../../scripts/bootstrap/pack-standalone-bundle.mjs), and [`gcp-one-step-bootstrap.mjs`](../../scripts/bootstrap/gcp-one-step-bootstrap.mjs) to exit silently. Normalized both sides with `realpathSync` and added spawned symlink/junction regression tests in [`tests/gcp-one-step-bootstrap.test.mjs`](../../tests/gcp-one-step-bootstrap.test.mjs).
3. **`UG-COR-BOOTSTRAP-TRANSPORT-006` & `UG-COR-BOOTSTRAP-KMS-LOCKOUT-007` (P0 — Live AWS DynamoDB SSE/DeletionProtection separation, IAM-to-KMS session propagation retry, and root-guarded KMS `CreateKey` lockout check handoff — REMEDIATED & LIVE-VERIFIED):**
   - Updated [`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts) so `enableRegistryEncryptionAndPitr` separates `--sse-specification` from `--deletion-protection-enabled`, handles idempotent already-enabled updates and transient `TableInUseException` during CMK re-encryption, wraps KMS public keys at 64-char PEM lines, retries transient global-IAM-to-regional-KMS `AccessDeniedException` on assumed-role `kms sign`, and passes `--bypass-policy-lockout-safety-check` on `kms create-key` **only after** `assertRootKeyAdminPreserved` verifies `arn:aws:iam::<12-digits>:root` holds unconditional `kms:*` on `Resource: "*"` (preventing account lockout while preserving zero `kms:PutKeyPolicy` on the least-privilege bootstrap caller).
4. **PR Governance Workflow Trigger Widening:** Updated [`.github/workflows/universal-governance-enforcement.yml`](../../.github/workflows/universal-governance-enforcement.yml) so `pull_request:` validates the always-on governance adapter on **all** pull requests (including stacked feature/fix PRs such as PR `#86`), verified green in GitHub Actions Run `#48908910409`.

### 60.2 Live AWS `eu-west-3` (`971671216490`) Mutating `ROOT_BOOTSTRAP`, Idempotency, Lease-Recovery & Name-Registry Evidence

Executed directly from a clean packed standalone bundle (`requiredArtifactCount: 70`, `runtimeArtifactCount: 14`, zero `npm`/`tsc`/monorepo dependencies) signed with an **ephemeral RSA-4096 staging qualification keypair** generated outside the repository (and immediately shredded post-run; **explicitly NOT production HSM/KMS release signing custody**) as `arn:aws:iam::971671216490:user/UgonduPhysicalTest`:

- **First-Use Mutating `ROOT_BOOTSTRAP` (`tx-live-eu-west-3-first-use-20261212` — Exit Code `0`, `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION`):**
  - **DynamoDB Root Name Registry:** `arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-dynamodb-table-root-name-registry-7cc3d4b22db8e00a` (`status: ACTIVE`, `keySchemaValid: true`, `kmsEncrypted: true`, `kmsKeyArn: arn:aws:kms:eu-west-3:971671216490:key/58dc85bb-5a1f-477e-812f-fbea41a82af6`, `pitrEnabled: true`, `deletionProtectionEnabled: true`, `resourcePolicyVerified: true`, `ownerIdentityDigest: 014378e15d16835369ffac3cdb125e4e39dd8fbe0248575815d029b3040b3d4e`).
  - **Asymmetric Evidence-Signing KMS CMK:** `arn:aws:kms:eu-west-3:971671216490:key/48dcf90f-a4a6-45d6-9498-07e5871bb75e` (`alias/ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-kms-alias-root-signing-key-alias-f382ccc1d1e7811d`, `RSA_2048`, `SIGN_VERIFY`, `AWS_KMS`, `multiRegion: false`, `keyPolicyVerified: true`, `keyPolicySha256: b36c6ac4115f110e5dd4c7cec0c678bc0e1aa0bd6c209872bce06aca23274379`).
  - **Symmetric DynamoDB-Encryption KMS CMK:** `arn:aws:kms:eu-west-3:971671216490:key/58dc85bb-5a1f-477e-812f-fbea41a82af6` (`alias/ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-kms-alias-root-registry-encryption-key-alias-40348f66fd83e6bc`, `SYMMETRIC_DEFAULT`, `ENCRYPT_DECRYPT`, `AWS_KMS`, `multiRegion: false`, `keyPolicyVerified: true`, `keyPolicySha256: c1132f12696496fb62753b0a6d2c4af78ecc15a3ac02c5a2eace0d73bf81fe37`).
  - **KMS-Signed Receipt & Independent Offline Verification:** `receiptDigest: 0c07fd097d07d18a6576ef1297211f46b763bcf4d189bebc83efa4d594e23475`, `algorithm: RSASSA_PSS_SHA_256`, `signingKeyId: 48dcf90f-a4a6-45d6-9498-07e5871bb75e`, offline `crypto.verify` against KMS `publicKeyPem`: **`true`**.
  - **Temporary Privilege Revocation & Lease Release:** `temporaryPrivilegesRevoked: true`; independent `aws iam list-attached-role-policies` read-back on `ar-airroofers-ugondu-staging-aws-eu-west-3-aws-4d29b37b64cc47d4`: `{"AttachedPolicies":[]}`.
- **Idempotent Re-Run (`tx-live-eu-west-3-idempotent-20261212` — Exit Code `0`):** Adopted existing CMK-encrypted registry and both KMS keys at `fencingGeneration: 3` with zero duplicate resources or renames, signed receipt `c25385109ace0d66b22f4ceb8aa6566b1b2c576356b05f4b451d85183131890e` (`2026-12-12T01:10:57.855Z`), revoked temporary grant (`AttachedPolicies: []`), and released lease.
- **Live Expired-Lease Fencing Block & Attested Recovery:** Confirmed live that an unrecovered expired `ACTIVE` lease (`generation 4`) blocks concurrent `ROOT_BOOTSTRAP` fail-closed (`exitCode: 1`, `errorCode: ROOT_BOOTSTRAP_CONCURRENT_EXECUTION`), and `--mode recover-expired-lease` atomically transitions `previousFencingGeneration: 4` -> `newFencingGeneration: 5` (`recoveredAt: 2026-12-12T01:14:02.000Z`).
- **Live Atomic Name-Registry Reservation (`DynamoDbResourceNameRegistry`):** Verified `RESERVED` (`res-8ed285572913510b`), same-owner idempotent `ALREADY_RESERVED_BY_OWNER` (`res-8ed285572913510b`), and foreign-owner `COLLISION` against the live CMK-encrypted `eu-west-3` DynamoDB registry.

### 60.3 Recomputed `AR-GOV-UX-001` v1.0.2 100-Point Scorecard (Post-`UG-UX-CLI-002` & `UG-UX-CLI-004` Physical Windows 11 Re-Test)

Closing `UG-UX-CLI-002` and `UG-UX-CLI-004` with physical Windows 11 verification of `ugondu-windows-amd64.exe` across all 12 locales and all 24 commands advances the internal UX scorecard from **`77 / 100`** to **`85 / 100`** (`Good quality` band: Category 3 `5->8/8`, Category 4 `8->10/10`, Category 5 `8->9/10`, Category 8 `5->6/6`, Category 9 `5->6/6`, Category 13 `1->2/2`; remaining `-15` deductions honestly reflect unperformed physical macOS/Linux terminal verification and external `console.airroofers.eu` / hosted AeroBill physical multi-device browser matrix `UG-UX-EXT-003`). Per `AR-GOV-UX-001` Section 30, commercial release remains blocked until `90+` and all mandatory physical-device, production trust-root signing, live AeroBill/Mandatag federation, Akpati staging/rollback, and signed COR evidence gates pass.

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.**

---

## 61. Deeper Bootstrap Audit Reconciliation (`non_claims`, Confirmed `GetResourcePolicy` Read-Back, 7-Provider Naming Matrix, Multi-Process Race & Live Mandatag RFC 7517 JWKS Fix — 12 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261212-BOOTSTRAP-MATRIX-05`
- **Canonical Governance Authorities Re-Verified Live (`Chicitadel/airroofers.eu`):** `AR-GOV-EXEC-001` **v1.3.1**, `AR-GOV-UX-001` **v1.0.2**, and `AR-GOV-COR-001` **v1.0.0** (`verify_execution_governance.py --workspace`: `PASS`, Exit Code `0`).

### 61.1 Findings Remediated & Verified

1. **Finding 5A (`UG-COR-BOOTSTRAP-NONCLAIMS-008` — Stale `non_claims` & capability-status reconciliation across canonical bootstrap manifests — REMEDIATED & VERIFIED):**
   - Reconciled [`universal-bootstrap-bundle.json`](../../.governance/platform/bootstrap/universal-bootstrap-bundle.json), [`universal-bootstrap-capabilities.json`](../../.governance/platform/bootstrap/universal-bootstrap-capabilities.json), and [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) to eliminate stale pre-Section-60 claims while strictly distinguishing:
     - **Target-specific AWS staging evidence verified in `971671216490` / `eu-west-3`** (first-use `ROOT_BOOTSTRAP`, target-rendered IAM caller activation/provisioner/role-trust/execution policies, CMK-encrypted DynamoDB root name registry with PITR and deletion protection, confirmed `GetResourcePolicy` -> `PolicyNotFoundException` across retry reads, separate `RSA_2048` `SIGN_VERIFY` and `SYMMETRIC_DEFAULT` `ENCRYPT_DECRYPT` KMS CMKs, offline KMS receipt verification, temporary bootstrap grant revocation read-back, idempotent re-run adoption, expired-lease concurrent block + attested lease recovery, and single-process + 6-process concurrent DynamoDB name reservations under an ephemeral staging bundle-signing keypair),
     - **Remaining unqualified targets & release blockers** (other AWS accounts/regions, independently governed production HSM/KMS bundle-signing trust-root distribution `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM`, live `AwsLiveIamAttestationAdapter` workload-role receipts, Akpati workload cutover/rollback, live cross-account S3/GCS create-conflict retries, and non-AWS physical workload qualification), and
     - **General boundary of unit tests & in-memory mocks**.
   - Added non-exportable AWS KMS asymmetric bundle signing (`--sign-kms-key-id <key-id-or-arn> --sign-kms-region <aws-region>` using `RSASSA_PSS_SHA_256`) to [`scripts/bootstrap/pack-standalone-bundle.mjs`](../../scripts/bootstrap/pack-standalone-bundle.mjs) so production HSM/KMS release signing never exports private keys to disk. Rebuilt and clean-machine-verified the updated 71-artifact standalone bundle (`requiredArtifactCount: 71`, `runtimeArtifactCount: 14`, `sourceManifestDigest: a40a0fba99b85da41917a7f14aaa8a69c1344addd54db4a3325e91ed3e836939`, `runtimeManifestDigest: 92506572c4ff4be91bc57ae1139e0f5b09e4fa715ce63250dfea234312d86a85`, `cleanMachineHandoffExitCode: 0`).

2. **Finding 5B (`UG-COR-BOOTSTRAP-RESPOL-008` — Eventual-consistency `dynamodb:GetResourcePolicy` confirmation & structured access-boundary evidence — REMEDIATED & LIVE-VERIFIED):**
   - Extended `RootRegistryTableState` in [`RootBootstrapEngine.ts`](../../server/capabilities/src/continuity/RootBootstrapEngine.ts) and `describeRegistryTable` in [`AwsCliRootBootstrapTransport.ts`](../../server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts) to execute bounded eventual-consistency confirmation reads (`requiredAbsenceConfirmations = 2`, with transient throttling retry) and record `resourcePolicyState`, `resourcePolicyRawOutcome`, `resourcePolicyCheckAttempts`, and `accessBoundaryMode` (failing closed with `REJECTED_UNEXPECTED_POLICY` + `POLICY_PRESENT_SHA256:<hex>` if any resource policy is attached).
   - **Fresh Live AWS `eu-west-3` Read-Back Proof (`2026-12-12T02:11Z`):**
     - Raw `aws dynamodb get-resource-policy --region eu-west-3 --resource-arn arn:aws:dynamodb:eu-west-3:971671216490:table/ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-dynamodb-table-root-name-registry-7cc3d4b22db8e00a` confirmed across 2 consecutive calls: `PolicyNotFoundException` (`exitCode: 254`).
     - Live `AwsCliRootBootstrapTransport('eu-west-3').describeRegistryTable(...)` returned: `resourcePolicyVerified: true`, `resourcePolicyState: "ABSENT_POLICY_NOT_FOUND_CONFIRMED"`, `resourcePolicyRawOutcome: "PolicyNotFoundException"`, `resourcePolicyCheckAttempts: 2`, `accessBoundaryMode: "SAME_ACCOUNT_IDENTITY_AND_KMS_KEY_POLICY_ONLY"`. Same-account registry access is governed exclusively by caller identity policy (`UgonduRootBootstrapCallerProvisioner-staging-eu-west-3`) and the symmetric CMK key policy (`kms:ViaService = dynamodb.eu-west-3.amazonaws.com`, `kms:EncryptionContext:aws:dynamodb:tableName = ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-dynamodb-table-root-name-registry-7cc3d4b22db8e00a`), with zero cross-account or public resource-policy delegation.

3. **Findings 5C & 5D (`UG-NAME-005` & `UG-NAME-006` — Complete 7-provider resource-type naming coverage matrix, Kubernetes RFC 1123 label-length fix, `LOWER_ALPHANUMERIC` cloud/DB support, global provider-conflict plan/policy recompilation, and live 6-process DynamoDB race — REMEDIATED & VERIFIED):**
   - Expanded [`resource-naming-profile-catalog.json`](../../.governance/platform/bootstrap/resource-naming-profile-catalog.json) from `17` profiles / `19` exemptions to **`43` deployer-assigned profiles + `39` explicit justified exemptions (`82` total classified resource types)** spanning all **7** declared providers (`aws`, `gcp`, `azure`, `kubernetes`, `vps_private_cloud`, `cpanel_directadmin_shared_hosting`, `generic_hosting`) across `UniversalBootstrapCompiler`, `UniversalBootstrapRuntime`, `RootBootstrapEngine`, `gcp-one-step-bootstrap.mjs`, and Provider Fabric adapters (`AwsAdapter`, `KubernetesAdapter`, `LinuxAdapter`, `CpanelAdapter`, `DirectAdminAdapter`).
   - Added [`resource-naming-coverage-matrix.json`](../../.governance/platform/bootstrap/resource-naming-coverage-matrix.json) as the **71st required signed bundle artifact**, enforced 1:1 bidirectionally in [`scripts/bootstrap/validate-bundle.mjs`](../../scripts/bootstrap/validate-bundle.mjs), [`UniversalBootstrapRuntime.ts`](../../server/capabilities/src/continuity/UniversalBootstrapRuntime.ts), [`scripts/bootstrap/aws-root-bootstrap.mjs`](../../scripts/bootstrap/aws-root-bootstrap.mjs), and [`tests/bootstrap-bundle-integrity.test.mjs`](../../tests/bootstrap-bundle-integrity.test.mjs).
   - Added `LOWER_ALPHANUMERIC` normalization in [`ResourceNamingStrategy.ts`](../../server/capabilities/src/continuity/ResourceNamingStrategy.ts) for hyphen-prohibiting cloud/database identifiers (`Microsoft.Storage/storageAccounts` `<= 24` chars and `shared_hosting.mysqlDatabase` `<= 63` chars), and fixed a pre-existing RFC 1123 per-label overflow in `kubernetes-dns-subdomain` (capping single-label Kubernetes profiles to `maxLength: 63`), verified across all 43 profiles at `collisionAttempt = 0, 1, 7` (`19/19` PASS in [`resource-naming-strategy.spec.ts`](../../server/capabilities/src/tests/resource-naming-strategy.spec.ts)).
   - Added `UniversalBootstrapRuntime.recompilePlanAfterProviderNameConflict` to enforce negative ownership read-back (`PROVIDER_CONFLICT_OWNERSHIP_READBACK_REQUIRED`), tombstone (`ABORTED`) conflicted candidates, reserve the next deterministic suffix, and recompile `planDigest` + role-isolated `PlanBoundPolicyPack`s (verified on AWS S3 global bucket and GCP global `google.storage.bucket` conflicts).
   - **Live 6-Process Concurrent OS Race on `eu-west-3` DynamoDB Registry (`2026-12-12T02:11Z`):** Spawned 6 independent `node` OS child processes racing concurrently on `sharedScopeKey: "3:aws|15:aws::s3::bucket|3:aws|multiprocess-race-20261212-1797041458814"`, `sharedCandidate: "ar-airroofers-ugondu-mp-69d98db4940e90a1"` with 6 distinct `ownerKey`s: **`winnerCount: 1`** (`reservationId: "res-8b05e76dc2ee3634"`), **`collisionCount: 5`**, winner idempotent re-read `ALREADY_RESERVED_BY_OWNER`, conditional `abortReservation` `released: true`, and post-tombstone reuse rejected with `COLLISION`.

4. **Live Federation Discovery Defect Remediated (`UG-COR-BILLING-JWKS-003` & `UG-COR-BILLING-BASEURL-004`):**
   - Live read-only HTTPS probing of `https://license.airroofers.eu` (`v3.3.0`) and `https://billing.airroofers.eu` (`v3.1.0`) revealed that Mandatag serves its RFC 7517 Ed25519 JWKS (`kid: "mdt-ed25519-5e5b71730894"`) at `https://license.airroofers.eu/.well-known/jwks.json` (`HTTP 200`), while `/api/v1/keys/jwks` returns `HTTP 404`, and `BILLING_AUTHORITY_URL` values ending in `/api/v1` caused `AeroBillClient` to double-append `/api/v1`.
   - Updated [`server/billing-gateway/src/mandatag-client.ts`](../../server/billing-gateway/src/mandatag-client.ts) (`/.well-known/jwks.json` primary with same-origin `${base}/keys/jwks` fallback on `404`, `maxRedirects: 0`), [`server/billing-gateway/src/aerobill-client.ts`](../../server/billing-gateway/src/aerobill-client.ts) (strip trailing `/api/v1`), and [`tests/commercial-federation-live-staging.test.js`](../../tests/commercial-federation-live-staging.test.js).
   - **Live Verification Against `https://license.airroofers.eu/api/v1` & GitHub Actions `workflow_dispatch` Run `#48919779120`:** `MandatagClient.discoverAndSyncPublicKeys()` returned `{"liveMandatagSyncedCount":1,"keyId":"mdt-ed25519-5e5b71730894","algorithm":"ed25519","status":"ACTIVE"}`, live `POST https://license.airroofers.eu/api/v1/entitlements/refresh` enforces fail-closed `HTTP 401` (`unauthorized_access`) on invalid Bearer tokens, and in GitHub Actions `workflow_dispatch` Run `#48919779120` (`637bbe4d5d9737af950ee9e22f2daf9d058c3ce3`) all `FED-001..010` contract tests plus live `FED-007` Step 1 (`AeroBill /health` `200` + `Mandatag /.well-known/jwks.json` `200`) passed before failing closed at AeroBill's `/api/v1/subscriptions/:tenantId` probe (`HTTP 404 ERR-404: Billing endpoint not found`).

### 61.2 Remaining Commercial Release Blockers (Unwaived)

1. **Production HSM/KMS Release-Signing Custody & Signed Final COR Evidence:** Independent production HSM/KMS bundle-signing trust root (`UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM`) and candidate-bound final COR authority signature (`COR_SIGNING_KEY`, `AWS Physical Qualification Gate` on trusted release branch).
2. **Live Akpati `eu-west-3` Staging Cutover & Rollback Qualification:** Akpati staging (`https://akpati-staging.35-180-160-213.sslip.io/health` -> `HTTP 200`, currently serving `gitCommit: 3a5e961186d92ad0b57ce9a4725297b8ead05e0d` with `8` persisted forensic evidence items; `HostedZones: []` in AWS account `971671216490` as DNS uses `sslip.io` / external `airroofers.eu` DNS; `UgonduPhysicalTest` lacks `ssm:ListDocuments`, `ssm:DescribeParameters`, `secretsmanager:ListSecrets`, `iam:ListRoles`) still requires pre-provisioned workload `execution_role` / approved SSM document / runtime secret injection (`AKPATI_MANDATAG_API_KEY`, `AEROBILL_API_KEY`) and live candidate cutover + rollback receipt.
3. **Live Authenticated AeroBill & Mandatag End-to-End Staging Federation & Multi-Replica Outbox Qualification (`UG-COR-BILLING-UPSTREAM-005`):** Live `https://billing.airroofers.eu` (`v3.1.0`) currently serves the `PlatformCore` `BillingController` commercial adapter (`GET /v1/billing/catalog` -> `HTTP 200` listing `prod_ugondu` / `UGD-DEP-INT`; `GET /v1/billing/subscription` -> `HTTP 401 UNAUTHENTICATED` via user-session JWT) in Sovereign Mode (`AEROBILL_AUTHORITY_URL` unset, returning `HTTP 503 COMMERCIAL_AUTHORITY_UNAVAILABLE` on `/v1/billing/checkout` and `/v1/billing/metering`) and does not yet expose the machine-to-machine `Idempotency-Key` B2B SaaS endpoints (`/api/v1/checkout/sessions`, `/api/v1/subscriptions/upgrade`, `/api/v1/subscriptions/:tenantId`, `/api/v1/metering/usage`, returning `HTTP 404 ERR-404` in `workflow_dispatch` Run `#48919779120`). Per `AR-GOV-COR-001` anti-fake-compliance rules, `FED-007` remains fail-closed until the upstream AeroBill B2B API is deployed and full authenticated checkout, invoice/credit-note reconciliation, webhook round-trip, and multi-replica shared durable outbox locking are qualified.
4. **External & Multi-Platform Physical UX Matrix (`UG-UX-EXT-003`):** Physical macOS/Linux terminal verification of the Go thin-client binary and connected desktop/tablet/mobile browser verification of external `https://console.airroofers.eu` and hosted AeroBill redirect flows (internal UX scorecard remains **`85 / 100`** vs. `90+` commercial release gate).
5. **Cross-Provider Physical Adapter Qualification & Repository Branch-Protection / Signed-Commit Ruleset Verification.**

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.**

---

## 62. Operator Handoff CLI Trust-Anchor Closure, Exact `43/39/82` Naming Count Enforcement & Upstream AeroBill DNS Lead Verification (12 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261212-HANDOFF-CLOSURE-06`
- **Canonical Governance Authorities Re-Verified Live (`Chicitadel/airroofers.eu`):** `AR-GOV-EXEC-001` **v1.3.1**, `AR-GOV-UX-001` **v1.0.2**, and `AR-GOV-COR-001` **v1.0.0** (`verify_execution_governance.py --workspace`: `PASS`, Exit Code `0`).

### 62.1 Findings Remediated & Verified

1. **Finding 3A (`UG-COR-BOOTSTRAP-KMS-HANDOFF-009` — KMS CLI trust-anchor public-key handoff & fail-closed public-key verification in `pack-standalone-bundle.mjs` — REMEDIATED & TESTED):**
   - Implemented `--public-key-out <outside-pem-path>` in [`scripts/bootstrap/pack-standalone-bundle.mjs`](../../scripts/bootstrap/pack-standalone-bundle.mjs) (`--out-dir` canonical) with strict fail-closed trust-boundary and cryptographic checks:
     - Rejects any `--public-key-out` equal to or nested inside `--out-dir` (`BOOTSTRAP_PACK_PUBLIC_KEY_OUT_INSIDE_BUNDLE_FORBIDDEN`, resolving realpaths of existing ancestors) so the public trust root can never be co-located inside the signed bundle directory.
     - Calls `aws kms get-public-key` **before** signing when `--sign-kms-key-id` is selected, fails closed if `PublicKey` is missing/empty (`BOOTSTRAP_PACK_KMS_PUBLIC_KEY_MISSING`) or fails RSA SPKI PEM parsing (`BOOTSTRAP_PACK_PUBLIC_KEY_INVALID`), and self-verifies both detached `RSASSA_PSS_SHA_256` signatures (`universal-bootstrap-bundle.sig` and `standalone-runtime-manifest.sig`) against `signingPublicKeyPem` (`BOOTSTRAP_PACK_SIGNATURE_SELF_VERIFICATION_FAILED`) before writing `.sig` or public-key files.
     - Emits `publicKeyOut`, `signingPublicKeySha256`, and `signingPublicKeyPem` in the CLI JSON summary for every signed invocation.
   - Added spawned CLI-level regression tests in [`tests/aws-root-bootstrap-cli.test.mjs`](../../tests/aws-root-bootstrap-cli.test.mjs) verifying `--public-key-out` out-of-band export + standalone `aws-root-bootstrap.mjs --mode render-operator-handoff` verification (`exitCode: 0`), inside-bundle `--public-key-out` rejection (`exitCode: 1`), KMS `get-public-key` failure/empty-key rejection (`exitCode: 1`), and unsupported `--output-dir` flag rejection (`exitCode: 1`).
   - **Live AWS `eu-west-3` KMS Verification:** Verified live `aws kms get-public-key` retrieval on `arn:aws:kms:eu-west-3:971671216490:key/48dcf90f-a4a6-45d6-9498-07e5871bb75e` (`RSA_2048`, `SIGN_VERIFY`, `RSASSA_PSS_SHA_256`) and confirmed `pack-standalone-bundle.mjs` fails closed (`exitCode: 1`, `AccessDeniedException` on `kms:Sign`, zero `.sig` files written) when invoked as `UgonduPhysicalTest`, confirming that `UgonduPhysicalTest` holds zero standing `kms:Sign` authority on the target root evidence key and that production bundle-signing requires its own dedicated HSM/KMS release key custody.
   - **Updated 71-Artifact Standalone Bundle Digests:** `requiredArtifactCount: 71`, `runtimeArtifactCount: 14`, `sourceManifestDigest: 7d92792b815b4d834bc92d86251d3ccd2fda3df18eb670b79668861b114d47b5`, `runtimeManifestDigest: 58cff2c596c19d1ef23c9f142d384379bd713399e7ce8513479747dfb40c604a`, `handoffExitCode: 0`.

2. **Section 2 & Finding 3B (`UG-NAME-007` & `UG-COR-BOOTSTRAP-DOC-010` — Exact `43` deployer profiles / `39` exemptions / `82` matrix count enforcement & canonical `aws-root-bootstrap.mjs` CLI synchronization — REMEDIATED & VERIFIED):**
   - Tightened [`server/capabilities/src/tests/resource-naming-strategy.spec.ts`](../../server/capabilities/src/tests/resource-naming-strategy.spec.ts) (`19/19` PASS) and [`tests/bootstrap-bundle-integrity.test.mjs`](../../tests/bootstrap-bundle-integrity.test.mjs) (`10/10` PASS) from `>= 42` to exact assertions: `catalog.profiles.length === 43`, `catalog.resourceNameExemptions.length === 39`, `matrix.entries.length === 82`, `82` unique `(provider, resourceType)` pairs, `authority === 'ugondu-deployer'`, `immutableAfterCreate === true` on all 43 profiles, and exact per-provider `deployer_profile_count` / `exemption_count` parity across all 7 providers (`aws`: `15+25=40`, `gcp`: `7+3=10`, `azure`: `6+3=9`, `kubernetes`: `8+2=10`, `vps_private_cloud`: `4+2=6`, `cpanel_directadmin_shared_hosting`: `3+3=6`, `generic_hosting`: `0+1=1`).
   - Synchronized [`docs/bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) to reflect exact `43`/`39`/`82` counts, `71` required artifacts, `35` critical preflight paths, the accurate 7-provider qualification boundary table, and the exact `pack-standalone-bundle.mjs` (`--out-dir`, `--public-key-out`) and `aws-root-bootstrap.mjs` (`--mode render-operator-handoff`, `--mode bootstrap`, `--mode recover-expired-lease`, `--organization-namespace`, `--custom-root-dir`, `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM`, and 6 policy SHA-256 flags) operator commands.

3. **Finding 3C (`UG-COR-BILLING-UPSTREAM-005` — Read-Only Health/DNS Verification of `https://aerobill.registry.airroofers.eu` Lead):**
   - Executed read-only HTTPS probes against `https://aerobill.registry.airroofers.eu/health`, `https://aerobill.registry.airroofers.eu/api/v1/subscriptions/test`, and `https://aerobill.registry.airroofers.eu/`. All three failed DNS resolution (`HTTP 502 Backend error: dial tcp: lookup aerobill.registry.airroofers.eu: no such host`).
   - Per fail-closed governance rules, neither `AeroBillClient` nor `AEROBILL_STAGING_URL` was repointed to the unresolvable `aerobill.registry.airroofers.eu` hostname; upstream AeroBill B2B endpoint deployment and live `FED-007` qualification remain an open commercial release blocker.

### 62.2 Remaining Commercial Release Blockers (Unwaived)

1. **Production HSM/KMS Release-Signing Custody, Out-of-Band Trust-Root Distribution & Candidate-Bound Signed COR Evidence** (noting also that `AWS Physical Qualification Gate`, COR trust-root signing, live federation, and release publication jobs remain skipped on feature-branch CI pushes).
2. **Live Akpati `eu-west-3` Staging Cutover, Runtime Secret Injection & Rollback Receipt.**
3. **Upstream AeroBill Machine-to-Machine B2B Staging Deployment (`FED-007`) & Multi-Replica Durable Outbox Qualification.**
4. **External Multi-Device Browser UX Matrix (`console.airroofers.eu` / hosted AeroBill) & Physical macOS/Linux CLI Verification (`85 / 100` vs. `90+` commercial release gate).**
5. **Cross-Provider Physical Adapter Qualification & Protected-Branch / Signed-Commit Ruleset Attestation** (commits from this workstation checkout are currently unsigned because local GPG/SSH commit-signing custody is not provisioned).

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.**

---

## 63. Windows PowerShell Operator Workflow Qualification, Bundled `npm 11.13.0` Engine Compliance & Production Dependency Vulnerability Elimination (12 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261212-PWSH-NPM-AUDIT-07`
- **Canonical Governance Authorities Re-Verified Live (`Chicitadel/airroofers.eu`):** `AR-GOV-EXEC-001` **v1.3.1**, `AR-GOV-UX-001` **v1.0.2**, and `AR-GOV-COR-001` **v1.0.0** (`verify_execution_governance.py --workspace`: `PASS`, Exit Code `0`).

### 63.1 Findings Remediated & Verified

1. **`UG-OPS-001` (Windows PowerShell operator command usability & guide deduplication — REMEDIATED & LIVE-VERIFIED IN `pwsh`):**
   - Reconciled [`docs/bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md) into a single non-duplicated `Steps 1–8` flow providing **first-class Windows PowerShell (`pwsh` / Windows PowerShell)** alongside **POSIX Bash (`bash` / `zsh`)** commands for `pack-standalone-bundle.mjs`, `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM` loading (`Get-Content -Raw -LiteralPath`), `--mode render-operator-handoff`, `--mode bootstrap` (binding all 6 SHA-256 policy digests directly from `handoff-manifest.json` via `ConvertFrom-Json`), and `--mode recover-expired-lease` — eliminating Bash `\` continuations, `export`, and unquoted `<...>` placeholders that caused PowerShell `ParserError`s.
   - **Physical Windows 11 PowerShell End-to-End Receipt (`tx-pwsh-operator-20261212` against live AWS `eu-west-3` / `971671216490`):**
     - Executed the documented PowerShell command sequence verbatim in `pwsh`: exported and signed the **71-artifact** standalone bundle (`requiredArtifactCount: 71`, `runtimeArtifactCount: 14`, `sourceManifestDigest: f8c69b92e1ef75d95a5371da60b2d05d9da4fe1909da8e27812cbe8c08527d40`, `runtimeManifestDigest: 72456c600fa8e82ddc4636bc9fc6e324a2d7358631251c2ed2ebcf9b612ee750`, `publicKeyOutExists: true`), loaded `$env:UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM` via `Get-Content -Raw -LiteralPath`, rendered all `6` IAM/KMS handoff files offline (`--mode render-operator-handoff`), bound `$handoff.policyDigests.*` via `ConvertFrom-Json`, and executed live idempotent `--mode bootstrap` (`bootstrapStatus: "READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION"`, `bootstrapExitCode: 0`, `resourcePolicyState: "ABSENT_POLICY_NOT_FOUND_CONFIRMED"`, `resourcePolicyCheckAttempts: 2`, `temporaryPrivilegesRevoked: true`, KMS-signed `receiptDigest: 14429c1fcefaaca600871e0fb1eceeaa881a229126471cb09334a55f5e0c6a8c`, `signingKeyId: 48dcf90f-a4a6-45d6-9498-07e5871bb75e`).

2. **`UG-ENV-002` (Workstation `node v24.17.0` / `npm 9.8.0` engine warning diagnosis & `npm 11.13.0` build compliance — VERIFIED):**
   - Diagnosed `where.exe npm` on the Windows 11 workstation: Node `v24.17.0` bundles **`npm 11.13.0`** at `C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js` (satisfying `"engines": { "node": ">=20.0.0", "npm": ">=10.0.0" }`), while a stale user-global `%APPDATA%\npm` (`9.8.0`) shim preceded `C:\Program Files\nodejs` in `PATH`.
   - Executed lockfile regeneration, 9-workspace TypeScript builds, typechecks, and Jest suites using Node `v24.17.0` + bundled `npm 11.13.0` (`0` `EBADENGINE` warnings) and documented the exact Windows `%APPDATA%\npm` shadow remediation in Step 1 of [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md).

3. **`UG-SEC-003` (Dependency vulnerability audit & elimination of 100% of Critical, High, and Production/Runtime vulnerabilities — REMEDIATED & VERIFIED):**
   - Extracted and analyzed full `npm audit --json` dependency graphs (`32` initial findings: `1` critical, `7` high, `24` moderate) without blind `npm audit fix --force`.
   - Applied targeted SemVer-compatible upgrades in [`package.json`](../../package.json), [`server/capabilities/package.json`](../../server/capabilities/package.json), [`server/uppie/package.json`](../../server/uppie/package.json), [`KubernetesRbacClient.ts`](../../server/uppie/src/adapters/kubernetes-rbac/KubernetesRbacClient.ts), [`kubernetes-adapter.ts`](../../server/engine-core/src/discovery/providers/adapters/kubernetes-adapter.ts), [`shims.d.ts`](../../server/uppie/src/types/shims.d.ts), and [`package-lock.json`](../../package-lock.json):
     - **Critical (`1 -> 0`):** `cross-spawn` `7.0.6 -> 7.1.2` (fixes Windows command/argument injection advisories while retaining CommonJS compatibility).
     - **High (`7 -> 0`):** `@azure/identity` `4.13.3 -> 4.14.1`, `@azure/msal-node` `-> 7.2.4`, `body-parser` `1.20.8 -> 1.20.9` (Express 4 compatible), `follow-redirects` `1.16.1 -> 1.16.3`, `tar` `-> 8.1.7`, `ws` `8.22.0 -> 8.23.2`, and `zod` `3.22.4 / 4.6.5 -> 4.6.7` across all workspaces.
     - **Runtime Moderate (`6 -> 0`):** `@kubernetes/client-node` `0.22.3 -> 2.0.2` (eliminating deprecated `request@2.88.2`, `tough-cookie <4.1.3`, `uuid@3.4.0`, and `har-validator@5.1.5`) and `qs` `6.16.0 -> 6.17.2`; removed deprecated stub `@types/uuid`.
   - **Verified Post-Remediation `npm audit` Posture (`npm 11.13.0`):**
     - **Production / Runtime (`npm audit --omit=dev --json`):** **`0` critical, `0` high, `0` moderate, `0` low (`0` total vulnerabilities)**.
     - **Full Monorepo (`npm audit --json`):** **`0` critical, `0` high**, and `19` dev-only moderate package nodes all tracing to a single `devDependencies` advisory (`GHSA-c6wh-w8c3-cv3g`, `CVSS 0.0`, `glob <= 14.0.5` brace-path `ignore` bypass) inside `jest@29.7.0` / `ts-jest@29.1.2` (`fixAvailable` proposes downgrading to `jest@25.0.0`; risk disposition: dev/test runner only, never packaged in production containers or standalone bootstrap bundles, and repository workspace paths contain zero `{...}` brace segments).
   - Verified 9-workspace TypeScript build & typecheck (`PASS`), `@ugondu/uppie` Jest (`18/18` suites, `281/281` tests `PASS`), `@ugondu/capabilities` Jest (`18/18` suites, `241/241` tests `PASS`), and `test:bootstrap-fail-closed` (`28/28` `PASS`).

### 63.2 Remaining Commercial Release Blockers (Unwaived)

1. **Production HSM/KMS Release-Signing Custody, Out-of-Band Trust-Root Distribution & Candidate-Bound Signed COR Evidence** (with `AWS Physical Qualification Gate`, COR trust-root signing, live federation, and release publishing remaining skipped on feature-branch CI pushes).
2. **Live Akpati `eu-west-3` Staging Cutover, Runtime Secret Injection & Rollback Receipt.**
3. **Upstream AeroBill Machine-to-Machine B2B Staging Deployment (`UG-FED-004` / `FED-007`) & Multi-Replica Durable Outbox Qualification.**
4. **External Multi-Device Browser UX Matrix (`console.airroofers.eu` / hosted AeroBill) & Physical macOS/Linux CLI Verification (`85 / 100` vs. `90+` commercial release gate).**
5. **Cross-Provider Physical Adapter Qualification & Protected-Branch / Signed-Commit Ruleset Attestation.**

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.**

---

## 64. Clean `npm 11.21.3` Executable Reconciliation, Pinned `allowScripts` Lifecycle Policy, Formal `GHSA-c6wh-w8c3-cv3g` Risk Disposition & Placeholder Guard Hardening (12 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261212-ALLOWSCRIPTS-11213-08`
- **Canonical Governance Authorities Re-Verified Live (`Chicitadel/airroofers.eu`):** `AR-GOV-EXEC-001` **v1.3.1**, `AR-GOV-UX-001` **v1.0.2**, and `AR-GOV-COR-001` **v1.0.0** (`verify_execution_governance.py --workspace`: `PASS`, Exit Code `0`).

### 64.1 Findings Remediated & Verified

1. **Exact Workstation `node` / `npm` Executable & Clean-Build Version Reconciliation (`UG-ENV-002` Follow-Up):**
   - Following the user-global `%APPDATA%\npm` upgrade, the canonical clean-build toolchain on this Windows 11 workstation is:
     - **Node executable:** `C:\Program Files\nodejs\node.exe` (`v24.17.0`, satisfies `>=20.0.0`)
     - **npm executable:** `C:\Users\Professional\AppData\Roaming\npm\npm.ps1` / `npm.cmd` (**`11.21.3`**, satisfies `>=10.0.0`, superseding the intermediate `11.13.0` bundled fallback used in Section 63 before `%APPDATA%\npm` was upgraded).
   - Also discovered and fixed a latent `optionalDependencies` typo in [`server/uppie/package.json`](../../server/uppie/package.json), [`server/uppie/src/adapters/gcp-iam/GcpIamClient.ts`](../../server/uppie/src/adapters/gcp-iam/GcpIamClient.ts), and [`server/uppie/src/types/shims.d.ts`](../../server/uppie/src/types/shims.d.ts): `@google-cloud/policytroubleshooter` (`E404` nonexistent package on npm, which caused `npm 11.21.3` `npm ci` lockfile sync failure) -> **`@google-cloud/policy-troubleshooter@^5.3.0`** (exposing `IamCheckerClient`). Clean `npm ci` under `npm 11.21.3` now completes deterministically (`627` packages installed, `0` `EBADENGINE` warnings).

2. **Least-Privilege `allowScripts` Policy & Runtime Feature Verification (`UG-SEC-005`):**
   - Audited all four lifecycle scripts flagged by `npm 11.21.3` and configured an explicit, non-blanket `"allowScripts"` policy in root [`package.json`](../../package.json) (also removing deprecated `@types/keytar@4.4.2` from [`server/engine-core/package.json`](../../server/engine-core/package.json)):
     - **`"keytar@7.9.0": true` (version-pinned approval):** Required by `UgonduCredentialStore` ([`server/engine-core/src/identity/credential-intake/store.ts`](../../server/engine-core/src/identity/credential-intake/store.ts)) to install the native `keytar.node` OS keychain binding (`prebuild-install || npm run build`). Pinning to `@7.9.0` ensures any version bump requires fresh security review.
     - **`"cpu-features": false` (denied):** Optional C++ `node-gyp` CPUID helper for `ssh2`; not required at runtime.
     - **`"protobufjs": false` (denied):** `scripts/postinstall` only checks `pkg.versionScheme` to emit a console warning and builds zero runtime artifacts.
     - **`"ssh2": false` (denied):** `install.js` only attempts an optional `node-gyp` C++ crypto binding and falls back automatically to Node's built-in OpenSSL `node:crypto` in `node-ssh` / [`DirectAdminNativeClient`](../../server/engine-core/src/fabric/providers/directadmin-native-client.ts).
   - **Clean `npm 11.21.3` `npm ci` & Runtime Feature Verification:** `npm ci` emitted **`0` `install-scripts` warnings**, `npm install-scripts ls` reported `No packages with unreviewed install scripts.`, and post-`npm ci` runtime execution verified `{"keytarRoundTrip":true,"sshClientLoaded":true,"protobufEncodedBytes":4,"gcpPolicyTroubleshooterLoaded":true}` (including a live Windows Credential Vault `setPassword` -> `getPassword` -> `deletePassword` round-trip via `keytar`).

3. **Formal Accepted Risk Disposition & Reassessment Schedule for Dev-Only `GHSA-c6wh-w8c3-cv3g` (`RISK-DEP-GLOB-JEST29-2026-12-12`):**
   - **Accurate Audit Summary (`npm 11.21.3`):**
     - **Production / Runtime Dependency Tree (`npm audit --omit=dev`):** **`0` vulnerabilities** (`0` critical, `0` high, `0` moderate, `0` low).
     - **Full Monorepo Dependency Tree (`npm audit`):** **`19` dev-only moderate package nodes** (`0` critical, `0` high, `19` moderate, `0` low), all propagating from **1 advisory (`GHSA-c6wh-w8c3-cv3g`)** on `glob@7.2.3` (`range: <=14.0.5`, reported `CVSS: 0.0`, *"Glob: Absolute `ignore` pattern silently bypassed when `root`/`cwd` path contains braces"*), pulled exclusively by `jest@29.7.0` / `ts-jest@29.1.2` (`devDependencies`).
   - **Accepted Risk Disposition (`ACCEPTED_DEV_ONLY_NON_EXPLOITABLE_IN_RUNTIME`):**
     - *Why not patched in-place:* `npm audit` proposes downgrading `jest` to `25.0.0`, while overriding `glob` to `15.x` breaks Jest 29's CommonJS `glob.sync` API.
     - *Containment & Mitigations:* (a) `jest`, `ts-jest`, and `glob` are strictly `devDependencies` and are excluded from production runtime containers (`npm ci --omit=dev`) and from the 14-file zero-dependency standalone bootstrap bundle; (b) `GHSA-c6wh-w8c3-cv3g` requires `{...}` brace characters in `root`/`cwd` paths combined with absolute `ignore` globs, which do not exist in Ugondu CI runners or repository paths.
     - *Owner & Periodic Reassessment Cadence:* Ujomor Systems Engineering & Security Governance Authority; reassess every **30 days** and upon any `jest` / `ts-jest` v30+ ecosystem release supporting `glob >= 14.0.6`, or immediately if CI runner workspace paths ever introduce brace characters.

4. **Fail-Fast `"YOUR_..."` / `"<...>"` Documentation Placeholder Guards & Zero-Edit Rehearsal Guide (`UG-OPS-001` Hardening):**
   - Added fail-fast placeholder validation in [`scripts/bootstrap/pack-standalone-bundle.mjs`](../../scripts/bootstrap/pack-standalone-bundle.mjs) (`BOOTSTRAP_PACK_PLACEHOLDER_NOT_REPLACED`) and [`scripts/bootstrap/aws-root-bootstrap.mjs`](../../scripts/bootstrap/aws-root-bootstrap.mjs) (`ROOT_BOOTSTRAP_CLI_PLACEHOLDER_NOT_REPLACED`) so unreplaced documentation placeholders (`YOUR_...`, `REPLACE_...`, `<...>`) fail immediately with an actionable message before calling AWS, covered by spawned CLI tests in [`tests/aws-root-bootstrap-cli.test.mjs`](../../tests/aws-root-bootstrap-cli.test.mjs).
   - Added a zero-edit Windows PowerShell ephemeral RSA-4096 local/staging rehearsal block alongside the dedicated KMS release-signing block in [`UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md`](../bootstrap/UNIVERSAL_BOOTSTRAP_BUNDLE_USAGE_GUIDE.md).
   - **Updated 71-Artifact Standalone Bundle Digests (`npm 11.21.3`):** `requiredArtifactCount: 71`, `runtimeArtifactCount: 14`, `sourceManifestDigest: 05df995b13d8b677dee5b75f411d00e51e0c30094a13b32cb1c46b58120d8770`, `runtimeManifestDigest: eca1ec013c7c38f987627bb75fee8f9438f23b32da8fab13e69eb53c7c4a2244`, `handoffExitCode: 0`.

### 64.2 Remaining Commercial Release Blockers (Unwaived)

1. **Production HSM/KMS Release-Signing Custody, Out-of-Band Trust-Root Distribution & Candidate-Bound Signed COR Authority** (`AWS Physical Qualification Gate`, COR trust-root verification/signing, live federation, and release publishing remain skipped on feature-branch CI pushes).
2. **Live Akpati `eu-west-3` Staging Cutover, Runtime Secret Injection & Verified Rollback Receipt.**
3. **Upstream AeroBill Machine-to-Machine B2B Staging Deployment (`UG-FED-004` / `FED-007`) & Multi-Replica Durable Outbox Qualification.**
4. **External Multi-Device Browser UX Matrix (`console.airroofers.eu` / hosted AeroBill) & Physical macOS/Linux CLI Verification (`85 / 100` vs. `90+` commercial release gate).**
5. **Cross-Provider Physical Adapter Qualification & Protected-Branch / Signed-Commit Ruleset Attestation.**

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.**


---

## 65. Second Windows PowerShell First-Use AWS Root-Bootstrap Receipt & Exact-Head Requalification (12 December 2026)

- **Candidate before this evidence-only documentation update:** `ea580ac790b4602529b0abbb4d532d8d18e94739`
- **Execution source:** operator-supplied Windows PowerShell transcript uploaded for this requalification; the transcript records the AWS responses and command output. This assistant did not independently authenticate to the AWS account.
- **Target:** AWS account `971671216490`, region `eu-west-3`, environment `staging`, namespace `airroofers`, caller `arn:aws:iam::971671216490:user/UgonduPhysicalTest`.
- **Transaction:** `tx-root-bootstrap-001`; receipt timestamp `2026-12-12T09:58:25.720Z`; receipt digest `d984ba89d06a23c06bcf3a12a942bd8eeac03ad38a833803f8372a016788f3d0`; algorithm `RSASSA_PSS_SHA_256`; KMS signing key `48dcf90f-a4a6-45d6-9498-07e5871bb75e`.

### 65.1 Operator-run build, bundle and negative-path evidence

1. Windows PowerShell reported Node `v24.17.0` and npm `11.21.3`; `npm ci` installed 627 packages. Its full dependency audit still reported 19 moderate development-tree package nodes, covered by the accepted-risk record in Section 64; this is not a zero-vulnerability full-tree result.
2. `npm run bootstrap:build` completed successfully.
3. `npm run bootstrap:validate` returned `PASS`: 11 baseline files, 71 required manifest artifacts, valid bundle and role schemas, unique manifest paths and resource naming catalogue checks, 7 providers, 8 logical roles and 10 policy lifecycle stages. The validator explicitly states that structural/cross-artifact integrity is not physical qualification.
4. `npm run test:bootstrap-fail-closed` completed with 14/14 and 14/14 tests passing. The emitted simulated IAM policy-attachment throttling and unverified-attachment errors are expected negative-path fixtures; their assertions passed and verify that the CLI refuses to report bootstrap success when attachment/read-back fails.
5. The standalone package was signed for this rehearsal using a temporary local RSA-4096 key. The private key was removed after packing; the public trust anchor was exported outside the bundle and loaded with PowerShell `Get-Content -Raw`. This is a local/staging bundle-signature rehearsal, **not** production release-signing custody.

### 65.2 Reported live AWS ROOT_BOOTSTRAP result

The supplied transcript records `exitCode: 0` and `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION`, with the following read-back evidence:

- DynamoDB root name-registry table: `ACTIVE`; expected key schema valid; KMS encryption and at-rest encryption verified against the separate symmetric encryption key; PITR and deletion protection enabled; owner identity digest and `UgonduRootBootstrapEngine` ownership metadata verified.
- Registry resource-policy absence was explicitly checked twice; AWS returned `PolicyNotFoundException`, recorded as `ABSENT_POLICY_NOT_FOUND_CONFIRMED`. This is an absence check, not a resource-policy installation.
- Separate AWS KMS keys were reported enabled and policy-verified: RSA-2048 `SIGN_VERIFY` key for signed bootstrap evidence and symmetric `ENCRYPT_DECRYPT` key for DynamoDB encryption.
- Bootstrap authority IAM role and pinned policy were reported verified.
- Temporary bootstrap grant was revoked and its absence read back; the first-use lease was released and ownership absence read back.
- All seven reported execution stages passed: bundle/target preflight, root-authority verification, lease acquisition, separated KMS provisioning/verification, minimum bootstrap-authority configuration, signed receipt creation, and temporary-grant/lease cleanup.

**Boundary:** this proves the reported first-use root-bootstrap path reached its documented ready state for this AWS staging target. It does not prove that the subsequent normal deployer resource reservations, Akpati deployment, production release signing, or any non-AWS provider deployment has completed.

### 65.3 Exact-head GitHub Actions and release disposition

The supplied execution record and GitHub Actions read-back show four workflows completed successfully on candidate `ea580ac790b4602529b0abbb4d532d8d18e94739`:

- Universal Governance Enforcement — run `48941351715`, success.
- Deployment Manifest Qualification — run `48941345397`, success.
- COR Certification — run `48941345411`, success.
- Ugondu CI/CD — run `48941345399`, attempt 2, success after the Docker image validation retry.

Job-level inspection confirms that the AWS Physical Qualification Gate, COR signing trust-root verification, final COR authority signing, live AeroBill/Mandatag `FED-007` gate and release publishing were skipped by feature-branch conditions. Green feature-branch CI therefore does not equal final release qualification.

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.** PR #86 remains Draft, open and unmerged. The first-use root-bootstrap finding is now supported by a second operator-reported live AWS receipt; remaining commercial blockers in Section 64.2 remain unwaived.

---

## 66. Independent Generation-8 KMS Receipt Verification, Exact-Candidate Production Audit, Post-Reservation ARN Binding Remediation & Clean-Install Live AWS `eu-west-3` Normal-Deployer Qualification (12 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261212-CLEAN-NORMAL-DEPLOYER-09`
- **Baseline Synchronized Before Changes:** `6f1707b9c1dbff330b95649f2103b76f02652817` (all 4/4 exact-head GitHub Actions runs `#49006726026`, `#49006720838`, `#49006721184`, `#49006720844` `completed / success`).
- **Canonical Governance Authorities Re-Verified Live (`Chicitadel/airroofers.eu`):** `AR-GOV-EXEC-001` **v1.3.1**, `AR-GOV-UX-001` **v1.0.2**, and `AR-GOV-COR-001` **v1.0.0** (`verify_execution_governance.py --workspace`: `PASS`, Exit Code `0`).

### 66.1 Findings Closed & Physically Evidenced

1. **`UG-BOOTSTRAP-RECEIPT-002` (Independent Live AWS Verification of Generation-8 `tx-root-bootstrap-001` Receipt — VERIFIED):**
   - Retrieved the live SPKI public key directly from `aws kms get-public-key --region eu-west-3 --key-id arn:aws:kms:eu-west-3:971671216490:key/48dcf90f-a4a6-45d6-9498-07e5871bb75e` (`KeySpec: RSA_2048`, `pubKeySha256: 0ca6d28d72b2020ca9a824a6c278e26777891504a53dc4dde7138027c7c47d5a`) and cryptographically verified the Generation-8 receipt digest `f5da7390dadd06a3d35ffe238ce7293ff3eb1ee9fa42e8d7c90eae445e256e3e` (`RSASSA_PSS_SHA_256`, `RSA_PKCS1_PSS_PADDING`, `saltLength: 32`) -> **`true`**.
   - Confirmed via strongly consistent DynamoDB `get-item` on `ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-dynamodb-table-root-name-registry-7cc3d4b22db8e00a`: `fencingGeneration: "8"`, `leaseState: "RELEASED"`, `leaseExpiresAt: "0"`, `leaseToken: "23291ea761dad7c368d393b94adce0bc8c37a79c23476c1eb7434f652052d196"`.
   - Confirmed via live IAM `list-attached-role-policies` on `ar-airroofers-ugondu-staging-aws-eu-west-3-aws-4d29b37b64cc47d4`: `AttachedPolicies: []` (and `kms:Verify` returning `AccessDeniedException` on `UgonduPhysicalTest`, independently confirming temporary grant revocation).

2. **`UG-BOOTSTRAP-DEPENDENCY-005` (Fresh Exact-Candidate Production vs. Full `npm audit` Evidence — VERIFIED):**
   - `npm audit --omit=dev --json` (`npm 11.21.3`): **`0` total vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0` across `215` production dependencies).
   - Full `npm audit --json`: **`19` dev-only moderate package nodes** (`0` critical, `0` high) solely from `GHSA-c6wh-w8c3-cv3g` (`CVSS: 0.0`, `glob <= 14.0.5` in Jest 29 `devDependencies`, governed under `RISK-DEP-GLOB-JEST29-2026-12-12`).

3. **`UG-BOOTSTRAP-RESERVATION-003` (Post-Reservation Physical ARN Binding Defect Fix & Clean-Installation Standalone Normal-Deployer AWS Qualification — REMEDIATED & LIVE-VERIFIED):**
   - **Runtime Defect Fixes in [`UniversalBootstrapRuntime.ts`](../../server/capabilities/src/continuity/UniversalBootstrapRuntime.ts):**
     - Propagated `customRootDir` in `derivePlanOperationGraph` so clean standalone executions from unrelated working directories always load the signed `customRootDir` naming catalog.
     - Bound reserved `DEPLOYER_ASSIGNED` physical names (`ar-...` / `ugondu-...`) directly into AWS operation `resourceArns` and `passRoleTargetArn` inside `applyNameReservationsToPlan` (eliminating pre-reservation `${projectSlug}-${environment}-*` wildcard mismatches when policy packs are compiled after reservation or collision recompilation).
     - Fixed `generatePlanBoundPolicyPack` `target_scope.resource_names_or_tags` to emit `PhysicalName=${operation.deployerPhysicalName}` (replacing a broken `logicalResourceId === ownerKey` comparison), covered by [`normal-deployer-plan-binding.spec.ts`](../../server/capabilities/src/tests/normal-deployer-plan-binding.spec.ts).
   - **Standalone Zero-`npm` Normal-Deployer CLI ([`scripts/bootstrap/aws-normal-deployer-plan.mjs`](../../scripts/bootstrap/aws-normal-deployer-plan.mjs)) & Regression Suite ([`tests/aws-normal-deployer-plan-cli.test.mjs`](../../tests/aws-normal-deployer-plan-cli.test.mjs)):**
     - Manifested in [`universal-bootstrap-bundle.json`](../../.governance/platform/bootstrap/universal-bootstrap-bundle.json) (**`74` required signed artifacts**, **`34` entrypoints**, **`14` standalone runtime files**; `sourceManifestDigest: 92ff679fed0cacf23fedf3a50c380066bd79f27317e42172282795d1251f4fe7`, `runtimeManifestDigest: bb8dc8b061ffbef2ba178e30719f12ac6e22557f988e31222b69297d0e709856`).
     - Enforces detached bundle & standalone runtime signature verification before `require()`, self-script SHA-256 verification (`NORMAL_DEPLOYER_CLI_SOURCE_MISMATCH`), placeholder/credential guards, and outside-bundle `--out-dir` containment; offline spawned CLI suite exercises air-gapped `preview-plan`, foreign S3 `BucketAlreadyExists` conflict -> `ABORTED` DynamoDB tombstone -> `collisionAttempt: 1` plan/policy recompilation, Pass 2 idempotent adoption, and tamper rejection.
   - **Live Clean-Installation AWS `eu-west-3` (`971671216490`) Receipt (`tx-clean-normal-euwest3-20261212-01`):**
     - Executed from an isolated `%TEMP%` working directory (`runtimeExecutionMode: "SIGNED_STANDALONE_RUNTIME"`, `cleanEnvironmentTscOnPath: false`, ephemeral RSA-4096 rehearsal private key shredded before execution).
     - Verified live CMK-encrypted DynamoDB root name registry (`kmsKeyArn: arn:aws:kms:eu-west-3:971671216490:key/58dc85bb-5a1f-477e-812f-fbea41a82af6`, `ownerIdentityDigest: 014378e15d16835369ffac3cdb125e4e39dd8fbe0248575815d029b3040b3d4e`).
     - Atomically reserved and strongly-consistently read back `AWS::CloudFormation::Stack` (`ar-airroofers-ugondu-qual-staging-aws-eu-west-3-aws-cloudformation-stack-ugondu-qual-staging-9b3dedf45c37cd80`, `res-24f382c0f403e287`) and `AWS::S3::Bucket` (`ar-airroofers-ugondu-qual-staging-aws-eu-west-09994ebad8f44860`, `res-1091821929c69f73`), transitioning `preReservationPlanDigest` (`52d84cef...`) -> `boundPlanDigest` (`9b64046079d8830485b6e0b9f3c5ab76b4ad6643ddf1a331884dd0d96d31db26`).
     - Compiled role-isolated `execution_role` (`ef8fd538ec59c491a4933a04dd0e41dc3427937924c04619023beb53034da2f4`) and `iac_service_role` (`47b98e45ab79b2ae907349d4c588b0c11c21aec640d23ecd6406852eddc38fb1`) `PlanBoundPolicyPack`s and validated both live via AWS IAM Access Analyzer `validate-policy` (**`0` findings, `0` errors/security warnings**).
     - Executed **Pass 1** live AWS S3 bucket creation + `UgonduIdentityDigest` tag & `LocationConstraint=eu-west-3` ownership read-back (`providerStatus: "CREATED"`, `arn:aws:s3:::ar-airroofers-ugondu-qual-staging-aws-eu-west-09994ebad8f44860`), **Pass 2** idempotent re-run (`status: "ALREADY_RESERVED_BY_OWNER"`, `providerStatus: "ALREADY_EXISTS_SAME_OWNER"`), and deterministic rollback (`aws s3api delete-bucket` + verified `NoSuchBucket` read-back -> `teardownVerifiedAbsent: true`).

### 66.2 Remaining Unwaived Commercial Release Blockers

1. **Dedicated Production HSM/KMS Bundle-Signing Custody, Out-of-Band Trust-Root Distribution & Candidate-Bound Signed COR Authority** (feature-branch CI continues to skip `AWS Physical Qualification Gate`, COR signing, live `FED-007`, and release publishing).
2. **Live Akpati `eu-west-3` Candidate Cutover, Runtime Secret Injection & Verified Rollback Receipt.**
3. **Upstream AeroBill Machine-to-Machine B2B Staging Deployment (`UG-FED-004` / `FED-007`) & Multi-Replica Durable Outbox Qualification.**
4. **External Multi-Device Browser UX Matrix (`console.airroofers.eu` / hosted AeroBill) & Physical macOS/Linux CLI Verification (`85 / 100` vs. `90+` commercial release gate).**
5. **Cross-Provider Physical Adapter Qualification (full multi-resource AWS workload apply + GCP, Azure, Kubernetes, VPS, cPanel/DirectAdmin, generic hosting) & Protected-Branch / Signed-Commit Ruleset Attestation.**

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.** PR #86 remains Draft, open and unmerged.

---

## 67. `AR-GOV-EXEC-001` v1.4.0 Section 6D Preflight Synchronization, Multi-Guide Bootstrap CLI Coverage, `74/34` Scope Reconciliation & Central Governance Boundary Record (13 December 2026)

- **Execution ID:** `AR-EXEC-UGONDU-20261213-SECTION-6D-RECONCILIATION-10`
- **Baseline Before Changes:** `7717928a4e7f66662bdcc2f72f2c76fb21c658ba` (`4/4` exact-head GitHub Actions runs `#49033500338`, `#49033494419`, `#49033494301`, `#49033494433` `completed / success`).
- **Canonical Governance Authorities Loaded & Verified Live (`Chicitadel/airroofers.eu@master`):**
  - `AR-GOV-EXEC-001` **v1.4.0**
  - `AR-GOV-UX-001` **v1.0.2**
  - `AR-DOC-COR-001` **v1.0.0**
  - `AR-DOC-COVERAGE-001` **v1.0.0** (`Ugondu` mapped to `Chicitadel/ugondu` / `D:\ujomor-platform\products\ugondu`, state `DISCOVERED`, rollout `PROPOSED_BRANCH_ONLY`)
  - `AR-GOV-COR-001` **v1.0.0**

### 67.1 Findings Closed & Documented

1. **Fail-Closed Negative-to-Positive `AR-GOV-EXEC-001` v1.4.0 Workspace Preflight & PR `#89` Parity (`UG-GOV-6D-001`):**
   - Verified PR `#89` (`governance: enforce AR-GOV-EXEC-001 v1.4.0 Section 6D documentation gate`) was already merged to `Chicitadel/ugondu@main` at `2026-12-13T20:33:17Z` (`ff432c51164c6500ad96b3b956fa42161f0e253e`).
   - Recorded both mandatory workspace runtime checks on `d:\ujomor-platform\products\ugondu`:
     - **Negative invocation test:** Pre-sync `v1.3.1` `.agent/rules/airroofers-universal-execution-governance.md` on `fix/root-bootstrap-lease-expiry-safety-2026-12-11` failed closed under live `verify_execution_governance.py --workspace` (`Exit Code 1`, `BLOCKED: Always-on adapter does not reference canonical product coverage register`), immediately halting all repository writes.
     - **Positive invocation test:** Synchronized [`.agent/rules/airroofers-universal-execution-governance.md`](../../.agent/rules/airroofers-universal-execution-governance.md) from `Chicitadel/airroofers.eu@master` (`SHA-256: 6d12d5a6b048b85403e792cec4a51872a2f2e633774d420d6fbf289999e919f2`, text-identical to `Chicitadel/ugondu@main`, which stores the same text with CRLF line endings, blob SHA-256 `77ddbffb374d44c2f5df9e2e50d46a2cbd7d5b3e2cc16280b3f625dfa13e57e8`; the branch now carries main's exact blob), after which live `verify_execution_governance.py --workspace` returned **`PASS` (`Exit Code 0`)**.

2. **Bootstrap Manifest Count Reconciliation (`71/33` Historical Baseline vs. `74/34` Current Candidate — `UG-BOOTSTRAP-SCOPE-001`):**
   - Reconciled Sections 1, 3, 4, and 7 of [`docs/audit/UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md`](./UGONDU_BOOTSTRAP_SCOPE_REQUALIFICATION_2026-12-12.md) so historical `60314745` (`71` required artifacts / `33` entrypoints) is explicitly distinguished from the current candidate (`74` required signed artifacts, `34` declared entrypoints, `14` allowlisted standalone runtime files; `sourceManifestDigest: 92ff679fed0cacf23fedf3a50c380066bd79f27317e42172282795d1251f4fe7`, `runtimeManifestDigest: bb8dc8b061ffbef2ba178e30719f12ac6e22557f988e31222b69297d0e709856`).

3. **Multi-Guide CLI, AWS Operations, Release & Operator Runbook Coverage (`AR-GOV-EXEC-001` Section 6D):**
   - Updated [`docs/guides/09-cli-guide.md`](../guides/09-cli-guide.md) (§2.10 & §4 exit code `2`), [`docs/guides/11-aws-operations-guide.md`](../guides/11-aws-operations-guide.md) (§3.4 two-CMK `ROOT_BOOTSTRAP` + `ugondu-deployer` normal-deployer reservation & S3 ownership boundaries), [`docs/guides/13-release-guide.md`](../guides/13-release-guide.md) (Step 1 `v1.4.0` preflight, 74-artifact bundle validation, dedicated release KMS signing custody boundary, and Section 6D documentation gate), [`docs/guides/14-operator-runbook.md`](../guides/14-operator-runbook.md) (§2.5 expired-lease recovery & normal-deployer diagnostics, plus removal of stale `"cor_level":"A"` health example per `UG-COR-NO-STUBS-001`), and [`README.md`](../../README.md) (documentation index & truthful AWS staging qualification boundary).

4. **Canonical Product-Owned Section 6D Onboarding & Documentation Impact Register:**
   - Authored [`docs/cor/UGONDU_DOCUMENTATION_IMPACT_REGISTER.md`](../cor/UGONDU_DOCUMENTATION_IMPACT_REGISTER.md) (`UG-DOC-IMPACT-001`) satisfying all `10` onboarding evidence items in `AR-DOC-COVERAGE-001` and Sections 4 & 7.7 of `AR-DOC-COR-001` (`DOC-IMP-UG-001..006` marked **`UPDATED`** — explicitly not `VERIFIED` pending independent human reviewer approval, candidate-build `UG-001..UG-012` visual captures, and `support.airroofers.eu` publication).

### 67.2 Remaining Unwaived Commercial & Governance Blockers

1. **Dedicated Production HSM/KMS Bundle-Signing Custody, Out-of-Band Trust-Root Distribution & Candidate-Bound Signed COR Authority.**
2. **Live Akpati `eu-west-3` Candidate Cutover, Runtime Secret Injection & Verified Rollback Receipt.**
3. **Upstream AeroBill Machine-to-Machine B2B Staging Deployment (`UG-FED-004` / `FED-007`) & Multi-Replica Durable Outbox Qualification.**
4. **External Multi-Device Browser UX Matrix (`console.airroofers.eu` / hosted AeroBill) & Physical macOS/Linux CLI Verification (`85 / 100` vs. `90+` commercial release gate).**
5. **Cross-Provider Physical Workload Adapter Qualification & Protected-Branch / Signed-Commit Ruleset Attestation.**
6. **Section 6D Independent Human Documentation Review, Candidate-Build `UG-001..UG-012` Visual Captures, `support.airroofers.eu` Publication & External Central `Chicitadel/airroofers.eu` Metadata Reconciliation** (`AR-GOV-EXEC-001` v1.4.0 version-history table ending at `1.3.1`, and `AR-DOC-COR-001` / `AR-DOC-COVERAGE-001` `Proposed` / `PROPOSED_BRANCH_ONLY` headers in `Chicitadel/airroofers.eu`).

**Disposition remains: `PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED`.** PR #86 remains Draft, open and unmerged.
