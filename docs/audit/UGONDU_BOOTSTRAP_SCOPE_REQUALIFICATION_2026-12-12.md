# Ugondu Bootstrap Scope & Final Requalification Addendum — 2026-12-12

**Record ID:** UG-COR-BOOTSTRAP-SCOPE-2026-12-12  
**Repository:** `Chicitadel/ugondu`  
**Initial Baseline (12 Dec):** `603147455887b90d296aac16f7f66e5fdeb84a91` (`71` required artifacts, `33` entrypoints)  
**Reconciled Candidate Baseline (13 Dec):** `7717928a4e7f66662bdcc2f72f2c76fb21c658ba` (`74` required artifacts, `34` entrypoints, `14` standalone runtime files)  
**PR History:** PR `#85` (`edf0de126827429aefa3d74f2974e147a336ac50`) and PR `#86` (`5948648583906bb603065752495b98ed33741240`) merged into `main`; active remediation PR `#90` (`fix/kms-cor-signer-and-fed007-diagnostics-2026-12-15`)  
**Purpose:** Record operator and workstation execution receipts, reconcile historical (`71/33`) vs. current (`74/34`) bootstrap manifest counts, align Section 6D documentation traceability, and prevent structural or single-family staging evidence from being overstated as full commercial deployment qualification.

## 1. Authority and source baseline

The canonical AIRROOFERS-COR master prompt (`AR-GOV-COR-001` v1.0.0) and universal execution governance policy (`AR-GOV-EXEC-001` v1.4.0, `AR-GOV-UX-001` v1.0.2, `AR-DOC-COR-001` v1.0.0, `AR-DOC-COVERAGE-001` v1.0.0) require direct source inspection, implementation of confirmed defects, regression tests, release-coupled documentation impact mapping, exact-head verification, repository synchronization and honest residual blockers.

The current candidate branch (`fix/root-bootstrap-lease-expiry-safety-2026-12-11`) records:
- Naming authority `ugondu-deployer`.
- `43` deployer-assigned profiles and `39` explicit exemptions, mapped `1:1` to `82` unique provider/resource entries across `7` providers.
- **`74` required signed bootstrap artifacts and `34` declared entrypoints** in `.governance/platform/bootstrap/universal-bootstrap-bundle.json` *(expanded from the historical `60314745` baseline of `71` required artifacts and `33` entrypoints — by manifesting `scripts/bootstrap/aws-normal-deployer-plan.mjs`, `tests/aws-normal-deployer-plan-cli.test.mjs`, and `server/capabilities/src/tests/normal-deployer-plan-binding.spec.ts`, plus the `aws_normal_deployer_plan_cli` entrypoint)*.
- An explicit distinction between structural bundle validation and runtime/physical qualification.
- A zero-dependency standalone bootstrap export with **`14` allowlisted standalone runtime files**.
- Clean-environment offline regression tests (`tests/aws-root-bootstrap-cli.test.mjs` and `tests/aws-normal-deployer-plan-cli.test.mjs`) that validate the `74`-artifact standalone package, render deterministic operator handoff and normal-deployer plan previews without `npm`/`tsc`/the monorepo, exercise S3 collision tombstoning and ARN recompilation, and reject tampered or extra JavaScript.

Four exact-head GitHub Actions runs on `7717928a4e7f66662bdcc2f72f2c76fb21c658ba` completed successfully: Universal Governance Enforcement (`#49033500338`), Deployment Manifest Qualification (`#49033494419`), COR Certification (`#49033494301`) and Ugondu CI/CD (`#49033494433`). Feature-branch conditions skipped production AWS physical qualification, final COR signing, live federation and release publishing.

## 2. Deployer-controlled naming — disposition

**Disposition: IMPLEMENTED STRUCTURALLY; PROVIDER PHYSICAL QUALIFICATION PARTIAL.**

The naming catalogue declares `authority: ugondu-deployer`. Resource profiles declare `nameAuthority: DEPLOYER_ASSIGNED`; explicit exemptions identify resources whose physical identifiers are provider-generated or whose resource type has no separately assignable name.

The deployer owns the naming policy and the stable identity inputs, normalization, prefix policy, deterministic suffix, uniqueness scope, reservation, collision recompilation and ownership read-back. Providers constrain acceptable syntax, length and uniqueness scope; they do not become the naming-policy authority.

Root-bootstrap names are generated from the Ugondu root-bootstrap naming profiles and the same target identity tuple. Root bootstrap must not silently introduce an unrelated naming authority or bypass the deployer's deterministic strategy.

Existing resources must not be renamed or adopted without ownership proof. Provider-generated identities remain explicit exceptions, not naming-policy conflicts.

The catalogue and coverage matrix are static configuration evidence. The 82-entry count does not prove that all seven providers have completed physical reservation and deployment qualification.

## 3. Bootstrap bundle — exact scope and boundary

**Disposition: STANDALONE ROOT-BOOTSTRAP PACKAGE STRUCTURALLY QUALIFIED; NOT A COMPLETE COPY OF THE UGONDU DEPLOYMENT PLATFORM.**

The **74-artifact** signed manifest (`34` entrypoints; expanded from `71` artifacts at historical commit `60314745`) is a control-plane integrity manifest. The standalone packer additionally exports `14` allowlisted standalone runtime files and a standalone runtime manifest binding the compiled JavaScript hashes to the source manifest digest. The documented offline regression suite verifies that the package can validate, render its operator handoff, and preview normal-deployer plans without requiring `npm`, `tsc` or the full monorepo at execution time.

This is meaningful self-bootstrap coverage for the declared root-bootstrap function. It must not be described as packaging every Ugondu workload service, every provider SDK/adapter, the complete monorepo, every third-party dependency, or all deployment-time integration services.

The clean-room test establishes the tested standalone bootstrap path, not complete workload deployment. Normal deployer execution still requires the appropriate product runtime, provider adapter, target credentials/authority, configuration, external shared-service contracts and physical qualification for the selected target.

Required scope boundaries:
1. **Offline package integrity:** signed source manifest, standalone runtime manifest, entrypoint membership, path containment, duplicate rejection, runtime dependency closure and tamper/extra-JavaScript rejection.
2. **Root bootstrap:** target identity, caller authority, policy digests, out-of-band trust anchor, KMS signing/encryption separation, registry encryption and protection, atomic lease/fencing, IAM grant lifecycle, signed receipt and cleanup/read-back.
3. **Normal deployer reservation:** resource-type profile selection, deployer naming policy, scope-aware uniqueness, atomic reservation, collision retry, immutable-name handling, tombstones, provider ownership read-back and reservation recovery.
4. **Provider execution:** each adapter's effective IAM/permissions closure, actual provider request, physical resource read-back, idempotency, rollback and residual-resource cleanup.
5. **Platform operation:** runtime secrets, shared-service federation, durable multi-replica state, observability, recovery, release signing and candidate-bound COR authority.

A passing bundle validator is not proof of items 2–5. A successful root-bootstrap receipt is not proof that normal workload deployment has succeeded. A provider catalogue entry is not a physical provider qualification receipt.

## 4. 12 December operator-supplied execution evidence

The supplied Windows PowerShell transcript reports:
- Node `v24.17.0`, npm `11.21.3`; `npm ci` installed 627 packages.
- `npm run bootstrap:build`: completed.
- `npm run bootstrap:validate`: at historical baseline `60314745`, reported `PASS` for `11` baseline files and `71` required manifest artifacts; on the current candidate (`7717928a`+), reports `PASS` for `11` baseline files and **`74` required manifest artifacts** (`34` entrypoints), schemas, manifest uniqueness/path checks and naming catalogue checks. The validator explicitly limits its claim to structural and cross-artifact integrity.
- `npm run test:bootstrap-fail-closed`: at historical baseline `60314745`, passed `14/14` + `14/14` (`28/28`); on the current candidate (`7717928a`+), passes `14/14` + `14/14` + `2/2` (**`30/30`** serialized across clean zero-`dist` runners). Simulated policy-attachment throttling and unverified read-back failures are expected negative-path fixtures; their assertions passed.
- A KMS pack command containing the literal `YOUR_KMS_RSA_SIGN_KEY_ARN` was rejected by the intentional placeholder guard. This is correct fail-closed behaviour, not evidence that the KMS signing implementation failed. The subsequent local/staging ephemeral RSA-4096 signing path was used; its private key was removed and the public trust anchor kept outside the bundle.
- The operator transcript records a second AWS root-bootstrap result with `exitCode: 0`, status `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION`, lease fencing generation 8, distinct signing and encryption keys, IAM temporary grant revocation and lease release.

**Evidence provenance:** the 12 December transcript is operator-supplied. The hosted requalification session did not independently authenticate to the AWS account. The latest transcript's receipt digest is `f5da7390dadd06a3d35ffe238ce7293ff3eb1ee9fa42e8d7c90eae445e256e3e`; its KMS signature has not been independently re-verified in this session. Earlier independent verification of digest `d984ba89d06a23c06bcf3a12a942bd8eeac03ad38a833803f8372a016788f3d0` does not transfer to this new receipt.

## 5. Findings and required disposition

| ID | Finding | Disposition |
|---|---|---|
| UG-NAME-DEPLOYER-001 | Deployer naming authority and profile coverage | Implemented structurally; AWS staging registry + S3 ownership read-back physically verified; remaining six-provider physical qualification remains open |
| UG-BOOTSTRAP-SCOPE-001 | Avoid describing the control-plane manifest as the entire Ugondu platform | Clarified here (`74` required signed control-plane artifacts + `14` allowlisted standalone continuity runtime files); retain the explicit package/platform boundary in operator and release documentation |
| UG-BOOTSTRAP-RECEIPT-002 | Latest generation-8 receipt (`f5da7390...`) required independent KMS verification | **CLOSED / VERIFIED (12 Dec 2026):** Signature cryptographically verified (`RSASSA_PSS_SHA_256`, `saltLength: 32`) against live AWS KMS public key `arn:aws:kms:eu-west-3:971671216490:key/48dcf90f-a4a6-45d6-9498-07e5871bb75e` (`pubKeySha256: 0ca6d28d72b2020ca9a824a6c278e26777891504a53dc4dde7138027c7c47d5a`), with consistent DynamoDB read-back (`fencingGeneration: 8`, `leaseState: "RELEASED"`) and IAM read-back (`AttachedPolicies: []`) |
| UG-BOOTSTRAP-RESERVATION-003 | Root bootstrap previously stopped at `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION` without standalone normal-deployer reservation + provider ownership read-back | **REMEDIATED & AWS S3 STAGING QUALIFIED (12 Dec 2026):** Manifested standalone [`scripts/bootstrap/aws-normal-deployer-plan.mjs`](../../scripts/bootstrap/aws-normal-deployer-plan.mjs), bound reserved `ar-...` physical names directly into post-reservation AWS operation ARNs, and physically qualified clean-install (`SIGNED_STANDALONE_RUNTIME`) DynamoDB atomic reservation, consistent read-back, live IAM Access Analyzer policy validation (`0` findings), AWS S3 bucket create + `UgonduIdentityDigest` tag read-back (`CREATED`), idempotent same-owner adoption (`ALREADY_EXISTS_SAME_OWNER`), and post-delete `NoSuchBucket` absence verification (`tx-clean-normal-euwest3-20261212-01`); full multi-resource workload deployment and six non-AWS providers remain open |
| UG-BOOTSTRAP-SIGNING-004 | Production bundle-signing command requires a real dedicated release KMS key ARN and out-of-band trust-root distribution | Open; do not substitute the root-bootstrap evidence key or ephemeral rehearsal key for production release custody |
| UG-BOOTSTRAP-DEPENDENCY-005 | Exact-candidate separate production-only `npm audit --omit=dev` vs. full `npm audit` output required | **CLOSED / VERIFIED (12 Dec 2026):** Fresh exact-candidate `npm audit --omit=dev --json` confirmed **`0` vulnerabilities** across `215` production dependencies; full `npm audit --json` confirmed `19` dev-only moderate nodes (`0` critical, `0` high) solely from Jest 29's `glob <= 14.0.5` (`GHSA-c6wh-w8c3-cv3g`, `CVSS: 0.0`, governed under `RISK-DEP-GLOB-JEST29-2026-12-12`) |

## 6. Remaining unwaived commercial release blockers

1. Dedicated production HSM/KMS bundle-signing custody, out-of-band trust-root distribution and candidate-bound signed COR authority.
2. Live Akpati `eu-west-3` candidate cutover, runtime secret injection and verified rollback receipt.
3. Upstream AeroBill machine-to-machine B2B staging deployment (`UG-FED-004` / `FED-007`) and multi-replica durable outbox qualification.
4. External `console.airroofers.eu` / hosted AeroBill multi-device browser UX matrix and physical macOS/Linux CLI verification (85/100 evidence versus 90+ release gate).
5. Cross-provider physical adapter qualification and protected-branch / signed-commit ruleset attestation.

The latest exact-head CI success does not close these skipped feature-branch release gates.

## 7. Local/remote synchronization & AR-GOV-EXEC-001 v1.4.0 preflight statement

On 13 December 2026, `.agent/rules/airroofers-universal-execution-governance.md` in `d:\ujomor-platform\products\ugondu` was synchronized directly from `Chicitadel/airroofers.eu@master` (`SHA-256: 6d12d5a6b048b85403e792cec4a51872a2f2e633774d420d6fbf289999e919f2`, text-identical to `Chicitadel/ugondu@main` merge commit `ff432c51164c6500ad96b3b956fa42161f0e253e` from merged PR `#89`; main stores the same text with CRLF line endings, blob SHA-256 `77ddbffb374d44c2f5df9e2e50d46a2cbd7d5b3e2cc16280b3f625dfa13e57e8`, so the byte hash differs while the text is identical; this branch now carries main's exact blob), and `verify_execution_governance.py --workspace` passed (`Exit Code 0`) against live `AR-GOV-EXEC-001` v1.4.0, `AR-GOV-UX-001` v1.0.2, `AR-DOC-COR-001` v1.0.0, and `AR-DOC-COVERAGE-001` v1.0.0. Product documentation impact mapping is maintained in [`docs/cor/UGONDU_DOCUMENTATION_IMPACT_REGISTER.md`](../cor/UGONDU_DOCUMENTATION_IMPACT_REGISTER.md); independent human documentation review, candidate-build screenshot/diagram capture (`UG-001..UG-012`), public publication (`https://support.airroofers.eu/docs/`), and central `Chicitadel/airroofers.eu` metadata reconciliation (`AR-GOV-EXEC-001` v1.4.0 version-history row and `AR-DOC-COR-001` / `AR-DOC-COVERAGE-001` post-merge status headers) remain explicit release blockers.

## 8. Release disposition

**PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.**

The naming authority, standalone root-bootstrap path, independent Generation-8 AWS KMS receipt verification, exact-candidate zero-vulnerability production dependency audit, and clean-installation standalone AWS `eu-west-3` normal-deployer DynamoDB reservation + IAM Access Analyzer validation + S3 `UgonduIdentityDigest` ownership read-back/adoption/teardown are now implemented, tested and physically evidenced on `971671216490/eu-west-3`. Production release-signing custody, Akpati cutover/rollback, live federation, external UX/platform matrix, full multi-resource and non-AWS provider physical qualification, and repository governance attestation remain open.

Do not merge, publish, or describe Ugondu as commercially release-ready on the basis of structural bundle validation, root bootstrap, single-family S3 ownership qualification, or green feature-branch CI.

## 9. 12 December Windows Workstation Verification & Clean-Install Normal-Deployer AWS Qualification Receipt

1. **Local/Remote Synchronization:** Fast-forwarded local Windows checkout `d:\ujomor-platform\products\ugondu` cleanly onto `6f1707b9c1dbff330b95649f2103b76f02652817` (all 4/4 exact-head GitHub Actions runs `#49006726026`, `#49006720838`, `#49006721184`, `#49006720844` `completed / success`).
2. **Independent Generation-8 AWS Receipt Verification (`UG-BOOTSTRAP-RECEIPT-002`):** Retrieved live SPKI public key from `aws kms get-public-key --region eu-west-3 --key-id arn:aws:kms:eu-west-3:971671216490:key/48dcf90f-a4a6-45d6-9498-07e5871bb75e` (`pubKeySha256: 0ca6d28d72b2020ca9a824a6c278e26777891504a53dc4dde7138027c7c47d5a`) and verified `RSASSA_PSS_SHA_256` (`saltLength: 32`) signature over digest `f5da7390dadd06a3d35ffe238ce7293ff3eb1ee9fa42e8d7c90eae445e256e3e` -> **`true`**; verified consistent DynamoDB lease item (`fencingGeneration: "8"`, `leaseState: "RELEASED"`, `leaseExpiresAt: "0"`, `leaseToken: "23291ea761dad7c368d393b94adce0bc8c37a79c23476c1eb7434f652052d196"`) and IAM role `ar-airroofers-ugondu-staging-aws-eu-west-3-aws-4d29b37b64cc47d4` (`AttachedPolicies: []`, plus `kms:Verify` `AccessDeniedException` confirming temporary grant revocation).
3. **Fresh Exact-Candidate Dependency Audit (`UG-BOOTSTRAP-DEPENDENCY-005`):** `npm audit --omit=dev --json` -> **`0` total vulnerabilities** (`215` prod dependencies); full `npm audit --json` -> `19` dev-only moderate nodes (`0` critical, `0` high) from `GHSA-c6wh-w8c3-cv3g` (`CVSS: 0.0`).
4. **Post-Reservation ARN Binding Defect Remediation & Live Clean-Install AWS S3 Ownership Qualification (`UG-BOOTSTRAP-RESERVATION-003`):**
   - Fixed [`UniversalBootstrapRuntime.ts`](../../server/capabilities/src/continuity/UniversalBootstrapRuntime.ts) so `derivePlanOperationGraph` forwards `customRootDir` when loading `resource-naming-profile-catalog.json`, `applyNameReservationsToPlan` binds reserved `ar-...` / `ugondu-...` `deployerPhysicalName`s directly into AWS operation `resourceArns` (preventing pre-reservation `${projectSlug}-${environment}-*` wildcard drift), and `generatePlanBoundPolicyPack` emits `PhysicalName=${deployerPhysicalName}` in `target_scope.resource_names_or_tags`.
   - Added standalone zero-`npm` CLI [`scripts/bootstrap/aws-normal-deployer-plan.mjs`](../../scripts/bootstrap/aws-normal-deployer-plan.mjs) (`74` required signed artifacts, `34` entrypoints, `sourceManifestDigest: 92ff679fed0cacf23fedf3a50c380066bd79f27317e42172282795d1251f4fe7`, `runtimeManifestDigest: bb8dc8b061ffbef2ba178e30719f12ac6e22557f988e31222b69297d0e709856`).
   - Executed from an isolated `%TEMP%` working directory (`runtimeExecutionMode: "SIGNED_STANDALONE_RUNTIME"`, `tsc` absent from `PATH`, `tx-clean-normal-euwest3-20261212-01`) against live AWS `eu-west-3` (`971671216490`): reserved and consistently read back `AWS::CloudFormation::Stack` (`ar-airroofers-ugondu-qual-staging-aws-eu-west-3-aws-cloudformation-stack-ugondu-qual-staging-9b3dedf45c37cd80`, `res-24f382c0f403e287`) and `AWS::S3::Bucket` (`ar-airroofers-ugondu-qual-staging-aws-eu-west-09994ebad8f44860`, `res-1091821929c69f73`), validated both compiled role-isolated IAM policy packs via live AWS IAM Access Analyzer (`0` findings), executed Pass 1 S3 create + `UgonduIdentityDigest` tag & region read-back (`providerStatus: "CREATED"`), executed Pass 2 idempotent re-run (`ALREADY_RESERVED_BY_OWNER` / `ALREADY_EXISTS_SAME_OWNER`), and deleted the bucket with verified `NoSuchBucket` post-delete read-back (`teardownVerifiedAbsent: true`).
