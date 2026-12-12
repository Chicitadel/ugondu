# Ugondu Bootstrap Scope & Final Requalification Addendum — 2026-12-12

**Record ID:** UG-COR-BOOTSTRAP-SCOPE-2026-12-12  
**Repository:** `Chicitadel/ugondu`  
**Baseline:** `603147455887b90d296aac16f7f66e5fdeb84a91`  
**PR:** #86 — Draft / open / unmerged  
**Purpose:** Record the latest operator-supplied execution transcript, reconcile bootstrap scope, and prevent structural or first-use bootstrap evidence from being overstated as full commercial deployment qualification.

## 1. Authority and source baseline

The canonical AIRROOFERS-COR master prompt requires direct source inspection, implementation of confirmed defects, regression tests, exact-head verification, repository synchronization and honest residual blockers.

The baseline branch already records:
- Naming authority `ugondu-deployer`.
- 43 deployer-assigned profiles and 39 explicit exemptions, mapped to 82 provider/resource entries across seven providers.
- 71 required signed bootstrap artifacts and 33 declared entrypoints.
- An explicit distinction between structural bundle validation and runtime/physical qualification.
- A zero-dependency standalone bootstrap export with 14 allowlisted compiled runtime files.
- A clean-environment offline regression test that validates the standalone package, renders deterministic operator handoff without npm/tsc/the monorepo, and rejects tampered or extra JavaScript.

The current candidate is a documentation descendant of the source candidate. Four exact-head GitHub Actions runs on `603147455887b90d296aac16f7f66e5fdeb84a91` completed successfully: Universal Governance Enforcement, Deployment Manifest Qualification, COR Certification and Ugondu CI/CD. Feature-branch conditions skipped production AWS physical qualification, final COR signing, live federation and release publishing.

## 2. Deployer-controlled naming — disposition

**Disposition: IMPLEMENTED STRUCTURALLY; PROVIDER PHYSICAL QUALIFICATION PARTIAL.**

The naming catalogue declares `authority: ugondu-deployer`. Resource profiles declare `nameAuthority: DEPLOYER_ASSIGNED`; explicit exemptions identify resources whose physical identifiers are provider-generated or whose resource type has no separately assignable name.

The deployer owns the naming policy and the stable identity inputs, normalization, prefix policy, deterministic suffix, uniqueness scope, reservation, collision recompilation and ownership read-back. Providers constrain acceptable syntax, length and uniqueness scope; they do not become the naming-policy authority.

Root-bootstrap names are generated from the Ugondu root-bootstrap naming profiles and the same target identity tuple. Root bootstrap must not silently introduce an unrelated naming authority or bypass the deployer's deterministic strategy.

Existing resources must not be renamed or adopted without ownership proof. Provider-generated identities remain explicit exceptions, not naming-policy conflicts.

The catalogue and coverage matrix are static configuration evidence. The 82-entry count does not prove that all seven providers have completed physical reservation and deployment qualification.

## 3. Bootstrap bundle — exact scope and boundary

**Disposition: STANDALONE ROOT-BOOTSTRAP PACKAGE STRUCTURALLY QUALIFIED; NOT A COMPLETE COPY OF THE UGONDU DEPLOYMENT PLATFORM.**

The 71-artifact signed manifest is a control-plane integrity manifest. The standalone packer additionally exports 14 allowlisted compiled runtime files and a standalone runtime manifest binding the compiled JavaScript hashes to the source manifest digest. The documented offline regression verifies that the package can validate and render its operator handoff without requiring npm, tsc or the full monorepo at execution time.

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
- `npm run bootstrap:validate`: PASS for 11 baseline files, 71 required manifest artifacts, schemas, manifest uniqueness/path checks and naming catalogue checks. The validator explicitly limits its claim to structural and cross-artifact integrity.
- `npm run test:bootstrap-fail-closed`: both test commands passed 14/14. Simulated policy-attachment throttling and unverified read-back failures were expected negative-path fixtures; their assertions passed.
- A KMS pack command containing the literal `YOUR_KMS_RSA_SIGN_KEY_ARN` was rejected by the intentional placeholder guard. This is correct fail-closed behaviour, not evidence that the KMS signing implementation failed. The subsequent local/staging ephemeral RSA-4096 signing path was used; its private key was removed and the public trust anchor kept outside the bundle.
- The operator transcript records a second AWS root-bootstrap result with `exitCode: 0`, status `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION`, lease fencing generation 8, distinct signing and encryption keys, IAM temporary grant revocation and lease release.

**Evidence provenance:** the 12 December transcript is operator-supplied. The hosted requalification session did not independently authenticate to the AWS account. The latest transcript's receipt digest is `f5da7390dadd06a3d35ffe238ce7293ff3eb1ee9fa42e8d7c90eae445e256e3e`; its KMS signature has not been independently re-verified in this session. Earlier independent verification of digest `d984ba89d06a23c06bcf3a12a942bd8eeac03ad38a833803f8372a016788f3d0` does not transfer to this new receipt.

## 5. Findings and required disposition

| ID | Finding | Disposition |
|---|---|---|
| UG-NAME-DEPLOYER-001 | Deployer naming authority and profile coverage | Implemented structurally; seven-provider physical qualification remains open |
| UG-BOOTSTRAP-SCOPE-001 | Avoid describing the 71-artifact control-plane manifest as the entire Ugondu platform | Clarified here; retain the explicit package/platform boundary in operator and release documentation |
| UG-BOOTSTRAP-RECEIPT-002 | Latest generation-8 receipt has a different digest from the previously independently verified receipt | Operator evidence recorded; independent KMS verification of the latest digest remains required |
| UG-BOOTSTRAP-RESERVATION-003 | Latest root bootstrap stops at `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION` | Normal deployer reservation and provider read-back remain unproven |
| UG-BOOTSTRAP-SIGNING-004 | Production bundle-signing command requires a real dedicated release KMS key ARN and out-of-band trust-root distribution | Open; do not substitute the root-bootstrap evidence key or ephemeral rehearsal key for production release custody |
| UG-BOOTSTRAP-DEPENDENCY-005 | Latest transcript reports 19 moderate npm audit findings but does not include the separate production-only audit output | Existing PR record documents a dev-only accepted-risk disposition; obtain fresh `npm audit --omit=dev` and full audit outputs on the exact candidate before relying on that disposition |

## 6. Remaining unwaived commercial release blockers

1. Dedicated production HSM/KMS bundle-signing custody, out-of-band trust-root distribution and candidate-bound signed COR authority.
2. Live Akpati `eu-west-3` candidate cutover, runtime secret injection and verified rollback receipt.
3. Upstream AeroBill machine-to-machine B2B staging deployment (`UG-FED-004` / `FED-007`) and multi-replica durable outbox qualification.
4. External `console.airroofers.eu` / hosted AeroBill multi-device browser UX matrix and physical macOS/Linux CLI verification (85/100 evidence versus 90+ release gate).
5. Cross-provider physical adapter qualification and protected-branch / signed-commit ruleset attestation.

The latest exact-head CI success does not close these skipped feature-branch release gates.

## 7. Local/remote synchronization statement

The hosted session verified the GitHub branch and commit history. It did not have access to the user's Windows working tree or local Git credential manager. Therefore no claim is made that the Windows checkout was fast-forwarded or locally clean after this addendum. The operator must fetch and fast-forward the local branch after the new remote commit is created, then verify `git status --short`, `git rev-parse HEAD` and `git rev-parse origin/fix/root-bootstrap-lease-expiry-safety-2026-12-11` are identical.

## 8. Release disposition

**PARTIAL — RELEASE BLOCKED — NOT SIGNED COR CERTIFIED.**

The naming authority and standalone root-bootstrap path have meaningful implemented and tested coverage. The latest supplied transcript adds another reported first-use root-bootstrap execution, but its new receipt is not independently verified here and normal deployer reservation has not yet been evidenced. Production signing custody, Akpati cutover/rollback, live federation, external UX/platform matrix, cross-provider physical qualification and repository governance attestation remain open.

Do not merge, publish, or describe Ugondu as commercially release-ready on the basis of structural bundle validation, root bootstrap alone, or green feature-branch CI.
