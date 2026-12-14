# Ugondu root-bootstrap IAM handoff — 2026-12-10

**Disposition:** POLICY TEMPLATES PREPARED — ADMIN PROVISIONING AND PHYSICAL ROOT BOOTSTRAP PENDING.

This handoff removes bootstrap self-escalation. The bootstrap caller must not create IAM roles, edit trust policies, create/modify managed policies, or write inline role policies. The role is pre-provisioned by an administrator; the caller can only attach/detach one approved customer-managed policy to that exact role.

## Policy artifacts

- `policy-packs/aws/cor/bootstrap/root-bootstrap-role-trust-policy.template.json`
- `policy-packs/aws/cor/bootstrap/root-bootstrap-kms-key-policy.template.json`
- `policy-packs/aws/cor/bootstrap/root-bootstrap-execution-role-policy.template.json`
- `policy-packs/aws/cor/bootstrap/root-bootstrap-caller-activation-policy.template.json`
- `policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json`

The role execution policy is a customer-managed policy. Its rendered JSON SHA-256 must be passed as `bootstrapAuthorityPolicySha256`; the ARN is passed as `bootstrapAuthorityPolicyArn`. The rendered asymmetric signing-key policy has its own canonical SHA-256 passed as `rootKmsKeyPolicySha256`; the separate symmetric DynamoDB-encryption key policy is passed as `rootDynamoDbEncryptionKeyPolicySha256`. The role-policy and KMS-key-policy digests must be derived by RootBootstrapEngine from the validated bundle after target-specific policy-template rendering, then compared against operator-provided expected values. This runtime hash-pins the templates but does not yet verify a detached cryptographic signature over the entire bundle. The digest is computed from canonical JSON: recursively sort object keys, preserve array order, then serialize without whitespace. Apply the same canonicalization to the decoded `GetPolicyVersion` document before comparing the digest:

```bash
node -e "const fs=require('fs'),c=require('crypto');const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,sort(v[k])])):v;const p=sort(JSON.parse(fs.readFileSync(process.argv[1],'utf8')));process.stdout.write(c.createHash('sha256').update(JSON.stringify(p)).digest('hex')+'\n')" rendered-root-bootstrap-execution-policy.json
```

## Target identity and role pre-provisioning

Target identity is the SHA-256 of the UTF-8 JSON serialization of:

`[accountId, region, slug(environment), slug(organizationNamespace)]`

where `slug` lowercases and replaces each run of non-ASCII-alphanumeric characters with `-`, trimming leading/trailing hyphens and falling back to `x`.

The root engine derives the deterministic role name and policy name from the target identity and verifies the exact ARNs. The policy name is the bounded string `UgonduRootBootstrapExecution-<slug(org)>-<slug(env)>-<slug(region)>-<first-12-hex-of-identity-digest>`. An administrator must create that role before execution with:

- Trust principal exactly `arn:aws:iam::971671216490:user/UgonduPhysicalTest`.
- Trust policy matching the supplied role-trust template and requiring `UgonduCOR=true` plus a non-empty `UgonduTransactionId` session tag.
- Role tags: `UgonduManagedBy=UgonduRootBootstrapEngine`, `UgonduIdentityDigest=<computed digest>`, `UgonduProduct=ugondu`.
- Root KMS key must be `RSA_2048`, `SIGN_VERIFY`, `AWS_KMS` origin, single-region, and have a read-back-verified key policy whose canonical SHA-256 matches `rootKmsKeyPolicySha256`.
- Root DynamoDB table must be ACTIVE, use the expected `scopeKey` HASH + `candidate` RANGE schema, use the exact root KMS key, have PITR enabled and deletion protection enabled, and have no public or unapproved cross-account resource policy (verified with `dynamodb:GetResourcePolicy`).
- Root bootstrap must acquire a single-writer conditional lease item in that table before attaching the temporary role policy. The lease uses a 30-minute expiry, opaque transaction token and strongly consistent owner read-back; release is conditional on both transaction ID and token.
- No inline policies and no unexpected attached managed policies; no root execution policy pre-attached before the bootstrap transaction.
- Maximum session duration set to 900 seconds.

Do not let the bootstrap caller create the role or modify its trust relationship.

## Standalone CLI invocation

After the exact-head build, invoke `npm run bootstrap:aws-root -- --help` to inspect the required inputs. For an approved run, provide the exact target identity, pre-provisioned policy ARN, transaction ID and all six independently approved SHA-256 digests using the documented flags. The CLI recomputes all six digests from the checked-out bundle before any AWS mutation and uses only the AWS CLI credential chain. It does not accept credentials as command-line options. The CLI is an invocation surface, not evidence of physical AWS qualification.

## Administrator attachment sequence

1. Render the role-trust, root-execution, caller-activation and caller-provisioner templates with the exact account, region, role name, policy name and root identity digest.
2. Create the customer-managed `UgonduRootBootstrapExecution-<target-slug>` policy from the rendered execution-role policy. Record its exact deterministic ARN, default version ID and canonical SHA-256. Render the KMS key policy template and compute its canonical SHA-256 separately.
3. Create the pre-provisioned role with the exact trust policy and target identity tags. Leave the root execution policy detached initially.
4. Attach both the caller-activation and caller-provisioner customer-managed policies to `UgonduPhysicalTest`. The caller-provisioner policy supplies the target-scoped KMS/DynamoDB actions; the activation policy supplies STS and exact managed-policy attachment/readback actions.
5. Do not attach `UgonduRootBootstrapExecution` permanently. The root KMS key is created with the rendered KMS key policy, which grants account-root administration and target-role signing/readback only. The engine attaches the one hash-pinned execution policy to the pre-provisioned role for the transaction, verifies the attachment, assumes a 900-second tagged role session, signs the receipt, then detaches the policy and verifies absence.
6. After physical root bootstrap, detach both `UgonduRootBootstrapCallerProvisioner` and `UgonduRootBootstrapCallerActivation` from `UgonduPhysicalTest`; retain only the read-only discovery policy unless another separately approved workflow requires more.

## Permission boundary

The caller activation policy is limited to STS identity/assume-role/session-tag operations and inspection/attachment of the exact pre-provisioned role and exact managed policy. The caller provisioner policy is limited to target-tagged KMS signing-key and DynamoDB registry operations in the target region. The role execution policy is limited to the target root KMS key/alias and root registry table. The engine requires the role policy ARN to equal the deterministic target policy ARN and verifies its SHA-256 before attachment.

The templates intentionally do **not** grant:

- `iam:CreateRole`, `iam:UpdateAssumeRolePolicy`, `iam:PutRolePolicy`, `iam:DeleteRolePolicy`, `iam:PassRole`
- `iam:CreatePolicy`, `iam:CreatePolicyVersion`, `iam:SetDefaultPolicyVersion`
- KMS key deletion, DynamoDB table deletion, or general AdministratorAccess/PowerUserAccess.

The role/policy document hash, owner tags, trust principal, empty inline-policy inventory, empty unexpected managed-policy inventory and policy attachment state must all be verified before provisioning. An already-attached root execution policy is a preflight failure; do not silently reuse a potentially stale grant. The registry lease now uses a monotonic `fencingGeneration`, conditional renewal and expected-generation release. An expired `ACTIVE` lease cannot be automatically taken over; `recover-expired-lease` requires an audited operator attestation and independent confirmation that the prior worker and STS session cannot mutate. A DynamoDB fencing generation cannot cancel an already in-flight KMS RPC.

## Remaining implementation/qualification gate

The AWS CLI `RootBootstrapTransport` is implemented in source. It still requires physical qualification for policy-version hash readback, role tag/trust/inline-policy/attached-policy verification, policy attach/detach readback, DynamoDB conditional lease acquire/release with consistent read-back, separate RSA_2048 SIGN_VERIFY and SYMMETRIC_DEFAULT ENCRYPT_DECRYPT KMS keys, target-scoped key-policy verification, DynamoDB schema/default-encryption-to-CMK transition/PITR/deletion-protection verification, concurrent initialization, crash recovery and failure-path cleanup. These templates and mock tests do not prove physical AWS execution. Keep PR #86 Draft and do not run a real deployment until exact-head CI, fresh detached bundle signature verification and controlled-account physical qualification are complete.


## Least-privilege and policy-digest closure update (2026-12-10)

- Split caller provisioning from assumed-role signing privileges. The caller policies contain only the actions needed to inspect/activate the pre-provisioned role and create/verify the initial KMS key and DynamoDB registry. The assumed role no longer receives `dynamodb:CreateTable`, `dynamodb:UpdateTable`, `dynamodb:UpdateContinuousBackups`, `kms:CreateKey` or `kms:CreateAlias`.
- The assumed role is now KMS-signer-only: target-tagged KMS key inspection and signing, with signing restricted to `RSASSA_PSS_SHA_256`. The caller provisioner—not the assumed role—owns DynamoDB table creation/configuration and the first-use lease.
- Root registry table ARNs and KMS alias ARNs are now rendered to exact deterministic names, not prefix wildcards. Table and key permissions require the expected identity digest, `UgonduRootBootstrapEngine` manager tag and `ugondu` product tag. Create requests require the corresponding request tags.
- The role trust template now renders the exact `callerPrincipalArn`; it is not hardcoded to one IAM username.
- `RootBootstrapEngine.deriveRootBootstrapPolicyDigests` renders all six policy templates (caller activation, caller provisioner, role trust, role execution, KMS key policy) for the target identity, canonicalizes JSON by recursively sorting object keys while preserving arrays, and computes SHA-256. The supplied expected digests must match these derived values before any AWS mutation.
- The root-bootstrap CLI now requires detached bundle-signature verification against an independently distributed production trust root before AWS mutation. The runtime validates the signed artifact manifest and target-specific template hashes. The manifest has since been expanded from 46 to 48 required artifacts and the runtime validator has been strengthened; therefore any prior detached signature is stale and a fresh signature over the current bundle digest is mandatory before execution.
- Bundle regression tests compare caller/role action arrays against their policy templates, assert no self-elevation actions, assert exact table/alias ARNs, verify target tag conditions and enforce the detached-signature non-claim.


## 2026-12-11 detached-signature and lease-safety update

- The CLI enforces detached bootstrap-bundle signature verification before any AWS mutation; the trust root must be independently distributed and verified.
- The signed manifest now contains 48 required artifacts, including the runtime lifecycle/type constants and canonical policy serializer. The runtime rejects unsafe manifest paths, duplicate artifact identifiers/paths, missing required dependencies and entrypoints not included in the required signed artifact set.
- The new manifest and source artifacts change the signed digest. The existing signature must not be reused; obtain a fresh signature from the independently controlled production trust root.
- Lease acquisition, renewal and release are generation-bound. Expired ACTIVE leases require explicit operator recovery; the operator must independently establish that the previous worker and STS session cannot mutate. Physical AWS qualification is still outstanding.


## Scoped bootstrap build and entrypoint isolation — 2026-12-11

The CLI no longer imports the `@ugondu/capabilities` package barrel. It uses `createRequire` to load only the compiled continuity entrypoints `RootBootstrapEngine.js` and `AwsCliRootBootstrapTransport.js`. The runtime uses the narrow `@ugondu/shared/i18n` subpath.

Run `npm run bootstrap:build` to compile the shared i18n module first and then the explicit bootstrap continuity dependency set using dedicated scoped TypeScript configurations. The CI Release Integrity job runs this command. The signed manifest binds the workspace package/TypeScript configs, root lockfile, i18n source, all 12 locale dictionaries and `PermissionClosureEngine.ts`; the required artifact count is 69.

The bundle digest has changed again. Do not reuse a previous detached signature. Re-sign with the independently distributed production trust root and verify it before any AWS mutation.


## Pre-load detached signature verification — 2026-12-11

The AWS root bootstrap CLI now verifies the detached RSA-PSS/SHA-256 bundle signature with Node built-ins before loading any compiled bootstrap module. It validates required artifact paths/IDs and entrypoints, confirms the executing CLI hash matches the signed artifact, then runs the scoped build from the signed root and imports only the direct continuity modules. The runtime repeats signature verification before provider mutation.

The artifact digest uses code-point lexical path ordering to remain stable across locales and deployment hosts. The CLI itself is the minimal trusted verifier and must be obtained from the immutable reviewed commit. The current 69-artifact manifest has a new digest; all prior detached signatures must be discarded and regenerated from the independent production trust root.


## Critical dependency-set enforcement — 2026-12-11

Before the detached signature is accepted, the CLI now requires every path in the reviewed critical bootstrap dependency set to appear in the signed manifest's required artifacts. This prevents a manifest omission from allowing an unsigned transitive dependency into the scoped build. The check is duplicated in the runtime, standalone validator and tests through the `bootstrap_cli_enforces_required_runtime_dependency_set` invariant.
