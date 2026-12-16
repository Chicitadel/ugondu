# Ugondu Universal Bootstrap Bundle — Directory & Step-by-Step Usage Guide

**Bootstrap Bundle Directory:** [`.governance/platform/bootstrap/`](../../.governance/platform/bootstrap/)  
**Task ID:** `UG-UPLM-BOOTSTRAP-UNIVERSAL-001`  
**Core Principle:** *Pre-authorise by declared capability and prove 100% permission closure before client handoff or `APPLY` — never discover missing permissions mid-deployment.*

**Qualification matrix:** [Self-hosting and provider qualification](./BOOTSTRAP-SELF-HOSTING-AND-PROVIDER-QUALIFICATION-MATRIX.md) distinguishes structural bundle coverage from candidate-bound physical provider evidence.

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
| [`resource-naming-profile-catalog.json`](../../.governance/platform/bootstrap/resource-naming-profile-catalog.json) | Deployer-assigned naming profiles (`43` profiles) and explicit justified exemptions (`39` exemptions) across all 7 providers |
| [`resource-naming-coverage-matrix.json`](../../.governance/platform/bootstrap/resource-naming-coverage-matrix.json) | Machine-validated 1:1 provider-by-resource naming coverage matrix (`82` unique classified resource types: `43` profiles + `39` exemptions across all 7 providers) |
| [`profiles/akpati-staging-deployment-profile.json`](../../.governance/platform/bootstrap/profiles/akpati-staging-deployment-profile.json) | Target-bound Akpati `eu-west-3` (`i-09d077ebb3f9dfa83`) profile template |
| [`UniversalBootstrapTypes.ts`](../../server/capabilities/src/continuity/UniversalBootstrapTypes.ts) | Runtime lifecycle constants and typed bootstrap contract consumed by the runtime/compiler |
| [`CanonicalPolicyRegistry.ts`](../../server/capabilities/src/continuity/CanonicalPolicyRegistry.ts) | Canonical JSON serializer and policy digest implementation used by the bootstrap compiler |
| [`PermissionClosureEngine.ts`](../../server/capabilities/src/continuity/PermissionClosureEngine.ts) | Effective-authority closure engine imported by the AWS live attestation adapter |
| [`package-lock.json`](../../package-lock.json) and workspace package/TypeScript configs | Pin the build graph, package exports and scoped bootstrap compiler configuration |
| [`server/shared/i18n.ts`](../../server/shared/i18n.ts) and `server/shared/locales/*.json` | Direct localization subpath used by bootstrap errors; all 12 locale dictionaries are integrity-manifested |
| [`schemas/`](../../.governance/platform/bootstrap/schemas/) | JSON Schema Draft 2020-12 validators for bundle, role catalog, and policy packs |

---

## 2. Step-by-Step Usage Guide

### Step 1: Verify Engine Compliance & Validate Bundle Structural Integrity
Ensure `node >= 20.0.0` and `npm >= 10.0.0` before installing or building. *(On Windows workstations where a stale global `%APPDATA%\npm` `9.x` shim shadows Node's bundled `npm 10+/11+`, invoke Node's bundled `npm-cli.js` or upgrade the user-global shim with `& "C:\Program Files\nodejs\node.exe" "C:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" install --global npm@11`.)*

**Windows PowerShell:**
```powershell
node --version
npm --version
npm ci
npm run bootstrap:build
npm run bootstrap:validate
npm run test:bootstrap-fail-closed
```

**POSIX Bash (`bash` / `zsh`):**
```bash
node --version && npm --version
npm ci
npm run bootstrap:build
npm run bootstrap:validate
npm run test:bootstrap-fail-closed
```
*(Note: `npm run bootstrap:validate:strict` intentionally exits with code `2` unless target-bound physical qualification receipts are present.)*

### Canonical naming authority for bootstrap resources

All Ugondu-created physical names, including the first-use root resources, are derived by `ResourceNamingStrategy` from `.governance/platform/bootstrap/resource-naming-profile-catalog.json`. The catalogue authority is `ugondu-deployer`; the root bootstrap profiles are `aws-dynamodb-table-root`, `aws-kms-alias-root`, existing `aws-iam-role` and `aws-iam-managed-policy-root`.

The ordinary deployment runtime now enforces the same authority boundary as first-use root bootstrap: the catalogue authority must equal `ugondu-deployer`, and every deployer-assigned profile must explicitly declare `nameAuthority: DEPLOYER_ASSIGNED` and `immutableAfterCreate: true`. Missing, altered or ambiguous ownership metadata is rejected by both the offline bundle validator and ordinary deployment plan compilation; it is not silently defaulted. Provider-generated, caller-approved-domain, externally pre-existing and non-resource-operation exceptions remain separately classified in `resourceNameExemptions`.

The concrete AWS CLI transport is exported at `server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts` and is invoked programmatically with `RootBootstrapEngine.execute(input, new AwsCliRootBootstrapTransport(region))`; it is not a standalone CLI command. The naming registry table cannot reserve its own name before it exists. This is the only bootstrap exception: Ugondu derives the table, KMS alias and pre-provisioned IAM role/policy names deterministically from the same catalogue, verifies exact owner metadata before adoption, and fails closed on a foreign-name collision. After the table is active, all ordinary deployment resources require durable atomic reservation before permission closure and `APPLY`. No second hard-coded root naming algorithm is permitted.

### Step 2: Export, Sign & Execute First-Use `ROOT_BOOTSTRAP` (Resolves Registry Circular Dependency)
On an `EMPTY_TARGET` cloud account where the DynamoDB naming registry and KMS keys do not yet exist, execute `ROOT_BOOTSTRAP` **before** `NORMAL_DEPLOYER_NAME_RESERVATION`:
1. `BUNDLE_AND_TARGET_PREFLIGHT` -> verify detached RSA-PSS/SHA-256 signatures and canonical bundle/runtime digests before loading any runtime module.
2. `ROOT_AUTHORITY_VERIFICATION` -> verify narrowly scoped root bootstrap permissions (no unrestricted `*` / `AdministratorAccess`).
3. Create or verify the deterministic DynamoDB registry using DynamoDB's AWS-owned default at-rest encryption; enable PITR and deletion protection and confirm owner tags, key schema, and two-read `GetResourcePolicy` `PolicyNotFoundException` absence.
4. Acquire the registry's conditional single-writer bootstrap lease **before creating any KMS key or alias**.
5. Under the lease, provision/verify two separate KMS keys: asymmetric `RSA_2048 / SIGN_VERIFY` for signed evidence, and symmetric `SYMMETRIC_DEFAULT / ENCRYPT_DECRYPT` for DynamoDB encryption. Bind the registry to the symmetric CMK and read back exact key ARN, `ACTIVE`, PITR, and deletion protection.
6. Record KMS-signed bootstrap evidence (`RSASSA_PSS_SHA_256`), revoke temporary root privileges (`AttachedPolicies: []` read-back), and release the lease.

Replace every `"YOUR_..."` string below with your actual target value (do **not** type unquoted `<...>` placeholders or Bash `\` continuations into Windows PowerShell). All six policy SHA-256 digests come directly from `handoff-manifest.json`; AWS credentials come strictly from the AWS CLI default credential chain (`AWS_PROFILE`, SSO, or OIDC — never CLI flags).

#### 2A. Export & Sign the Standalone Package (Release Authority KMS CMK or Local Staging Rehearsal Key)
*(Note: Passing an unreplaced `"YOUR_..."` placeholder fails fast with `BOOTSTRAP_PACK_PLACEHOLDER_NOT_REPLACED` before calling AWS. Do **not** pass a target account's `ROOT_BOOTSTRAP` evidence-signing KMS key here unless your packing principal holds `kms:Sign` on a dedicated release bundle-signing CMK.)*

**Production Release Signing — Windows PowerShell (Dedicated Release KMS CMK):**
```powershell
node scripts/bootstrap/pack-standalone-bundle.mjs --out-dir "D:\ugondu-bootstrap\bundle" --clean --sign-kms-key-id "YOUR_KMS_RSA_SIGN_KEY_ARN" --sign-kms-region "eu-west-3" --public-key-out "D:\ugondu-bootstrap\trust\outside-trust-root.pub.pem"
```

**Local / Staging Rehearsal Signing — Windows PowerShell (Zero-Edit Ephemeral RSA-4096 Keypair, Private Key Shredded Immediately):**
```powershell
New-Item -ItemType Directory -Force -Path "D:\ugondu-bootstrap\trust" | Out-Null
$ephemPriv = Join-Path ([System.IO.Path]::GetTempPath()) ("ugondu-ephem-" + [Guid]::NewGuid().ToString("N") + ".pem")
node -e "const {generateKeyPairSync}=require('node:crypto'),fs=require('node:fs');const {privateKey}=generateKeyPairSync('rsa',{modulusLength:4096});fs.writeFileSync(process.argv[1],privateKey.export({type:'pkcs8',format:'pem'}));" "$ephemPriv"
node scripts/bootstrap/pack-standalone-bundle.mjs --out-dir "D:\ugondu-bootstrap\bundle" --clean --sign-private-key-file "$ephemPriv" --public-key-out "D:\ugondu-bootstrap\trust\outside-trust-root.pub.pem"
Remove-Item -LiteralPath "$ephemPriv" -Force
```

**Production Release Signing — POSIX Bash:**
```bash
node scripts/bootstrap/pack-standalone-bundle.mjs \
  --out-dir "/opt/ugondu-bootstrap/bundle" \
  --clean \
  --sign-kms-key-id "YOUR_KMS_RSA_SIGN_KEY_ARN" \
  --sign-kms-region "eu-west-3" \
  --public-key-out "/opt/ugondu-bootstrap/trust/outside-trust-root.pub.pem"
```

#### 2B. Load the Out-of-Band Trust Anchor & Render Target IAM/KMS Handoff Offline (Zero AWS Mutations)
**Windows PowerShell:**
```powershell
$env:UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\trust\outside-trust-root.pub.pem"
node "D:\ugondu-bootstrap\bundle\scripts\bootstrap\aws-root-bootstrap.mjs" --mode render-operator-handoff --account-id "YOUR_12_DIGIT_ACCOUNT_ID" --region "eu-west-3" --environment "staging" --organization-namespace "YOUR_ORG_SLUG" --caller-principal-arn "YOUR_CALLER_PRINCIPAL_ARN" --custom-root-dir "D:\ugondu-bootstrap\bundle" --handoff-out-dir "D:\ugondu-bootstrap\handoff"
```

**POSIX Bash:**
```bash
export UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM="$(cat "/opt/ugondu-bootstrap/trust/outside-trust-root.pub.pem")"
node "/opt/ugondu-bootstrap/bundle/scripts/bootstrap/aws-root-bootstrap.mjs" \
  --mode render-operator-handoff \
  --account-id "YOUR_12_DIGIT_ACCOUNT_ID" \
  --region "eu-west-3" \
  --environment "staging" \
  --organization-namespace "YOUR_ORG_SLUG" \
  --caller-principal-arn "YOUR_CALLER_PRINCIPAL_ARN" \
  --custom-root-dir "/opt/ugondu-bootstrap/bundle" \
  --handoff-out-dir "/opt/ugondu-bootstrap/handoff"
```

#### 2C. Execute `ROOT_BOOTSTRAP` After Target IAM Pre-Provisioning
**Windows PowerShell (binds all 6 SHA-256 digests directly from `handoff-manifest.json`):**
```powershell
$env:UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\trust\outside-trust-root.pub.pem"
$handoff = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\handoff\handoff-manifest.json" | ConvertFrom-Json
$policyArn = "arn:aws:iam::$($handoff.accountId):policy/$($handoff.rootResourceNames.bootstrapAuthorityPolicyName)"
node "D:\ugondu-bootstrap\bundle\scripts\bootstrap\aws-root-bootstrap.mjs" --mode bootstrap --account-id $handoff.accountId --region $handoff.region --environment $handoff.environment --organization-namespace $handoff.organizationNamespace --caller-principal-arn $handoff.callerPrincipalArn --bootstrap-authority-policy-arn $policyArn --transaction-id "tx-root-bootstrap-001" --bootstrap-authority-policy-sha256 $handoff.policyDigests.bootstrapAuthorityPolicySha256 --caller-activation-policy-sha256 $handoff.policyDigests.callerActivationPolicySha256 --caller-provisioner-policy-sha256 $handoff.policyDigests.callerProvisionerPolicySha256 --bootstrap-authority-trust-policy-sha256 $handoff.policyDigests.bootstrapAuthorityTrustPolicySha256 --root-kms-key-policy-sha256 $handoff.policyDigests.rootKmsKeyPolicySha256 --root-dynamodb-encryption-key-policy-sha256 $handoff.policyDigests.rootDynamoDbEncryptionKeyPolicySha256 --custom-root-dir "D:\ugondu-bootstrap\bundle"
```

**POSIX Bash:**
```bash
export UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM="$(cat "/opt/ugondu-bootstrap/trust/outside-trust-root.pub.pem")"
HANDOFF="/opt/ugondu-bootstrap/handoff/handoff-manifest.json"
read_field() { node -e "const h=require(process.argv[1]); console.log(process.argv[2].split('.').reduce((o,k)=>o[k],h));" "$HANDOFF" "$1"; }
ACCOUNT_ID="$(read_field accountId)"
POLICY_NAME="$(read_field rootResourceNames.bootstrapAuthorityPolicyName)"
node "/opt/ugondu-bootstrap/bundle/scripts/bootstrap/aws-root-bootstrap.mjs" \
  --mode bootstrap \
  --account-id "$ACCOUNT_ID" \
  --region "$(read_field region)" \
  --environment "$(read_field environment)" \
  --organization-namespace "$(read_field organizationNamespace)" \
  --caller-principal-arn "$(read_field callerPrincipalArn)" \
  --bootstrap-authority-policy-arn "arn:aws:iam::${ACCOUNT_ID}:policy/${POLICY_NAME}" \
  --transaction-id "tx-root-bootstrap-001" \
  --bootstrap-authority-policy-sha256 "$(read_field policyDigests.bootstrapAuthorityPolicySha256)" \
  --caller-activation-policy-sha256 "$(read_field policyDigests.callerActivationPolicySha256)" \
  --caller-provisioner-policy-sha256 "$(read_field policyDigests.callerProvisionerPolicySha256)" \
  --bootstrap-authority-trust-policy-sha256 "$(read_field policyDigests.bootstrapAuthorityTrustPolicySha256)" \
  --root-kms-key-policy-sha256 "$(read_field policyDigests.rootKmsKeyPolicySha256)" \
  --root-dynamodb-encryption-key-policy-sha256 "$(read_field policyDigests.rootDynamoDbEncryptionKeyPolicySha256)" \
  --custom-root-dir "/opt/ugondu-bootstrap/bundle"
```

#### 2D. Execute Standalone Normal-Deployer Name Reservation, Role-Isolated Policy-Pack Compilation & S3 Ownership Read-Back
Once `ROOT_BOOTSTRAP` reports `READY_FOR_NORMAL_DEPLOYER_NAME_RESERVATION`, run [`aws-normal-deployer-plan.mjs`](../../scripts/bootstrap/aws-normal-deployer-plan.mjs) directly from the signed standalone bundle (`zero npm / zero tsc / zero monorepo`). It verifies the live CMK-encrypted DynamoDB root registry table (`ACTIVE`, `KMS` SSE, PITR, deletion protection, 2-read `GetResourcePolicy` `PolicyNotFoundException` absence, and `UgonduIdentityDigest` tag), atomically reserves every `DEPLOYER_ASSIGNED` resource name in the plan (`ugondu-deployer`), performs strongly consistent DynamoDB read-back, binds exact reserved physical resource ARNs into role-isolated `PlanBoundPolicyPack` JSON files (`--out-dir` must reside outside `--custom-root-dir`), and optionally validates rendered IAM policies via AWS IAM Access Analyzer (`--validate-access-analyzer "true"`):

**Windows PowerShell (`reserve-and-compile` for a CloudFormation template or workload plan):**
```powershell
$env:UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\trust\outside-trust-root.pub.pem"
$handoff = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\handoff\handoff-manifest.json" | ConvertFrom-Json
# Supply the administrator-provisioned EXECUTION role that the generated policy pack will target
# (for example arn:aws:iam::<account>:role/UgonduCORExecutionRole). Do NOT use the root bootstrap authority
# role: that role is a KMS evidence-signer only and is never a workload execution identity.
$execRoleArn = "YOUR_EXECUTION_ROLE_ARN"
node "D:\ugondu-bootstrap\bundle\scripts\bootstrap\aws-normal-deployer-plan.mjs" --mode reserve-and-compile --account-id $handoff.accountId --region $handoff.region --environment $handoff.environment --organization-namespace $handoff.organizationNamespace --project-slug "akpati" --transaction-id "tx-normal-plan-001" --caller-principal-arn $handoff.callerPrincipalArn --execution-role-arn $execRoleArn --validate-access-analyzer "true" --custom-root-dir "D:\ugondu-bootstrap\bundle" --out-dir "D:\ugondu-bootstrap\normal-plan"
```

**Windows PowerShell (`qualify-s3-ownership` — live S3 bucket create, `UgonduIdentityDigest` tag read-back, idempotent re-run adoption & verified teardown):**
```powershell
$env:UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\trust\outside-trust-root.pub.pem"
$handoff = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\handoff\handoff-manifest.json" | ConvertFrom-Json
# Supply the administrator-provisioned EXECUTION role that the generated policy pack will target
# (for example arn:aws:iam::<account>:role/UgonduCORExecutionRole). Do NOT use the root bootstrap authority
# role: that role is a KMS evidence-signer only and is never a workload execution identity.
$execRoleArn = "YOUR_EXECUTION_ROLE_ARN"
node "D:\ugondu-bootstrap\bundle\scripts\bootstrap\aws-normal-deployer-plan.mjs" --mode qualify-s3-ownership --account-id $handoff.accountId --region $handoff.region --environment $handoff.environment --organization-namespace $handoff.organizationNamespace --project-slug "ugondu-qual" --transaction-id "tx-s3-ownership-001" --caller-principal-arn $handoff.callerPrincipalArn --execution-role-arn $execRoleArn --s3-logical-id "CleanInstallQualificationBucket" --validate-access-analyzer "true" --custom-root-dir "D:\ugondu-bootstrap\bundle" --out-dir "D:\ugondu-bootstrap\s3-qualification"
```

**POSIX Bash (`reserve-and-compile`):**
```bash
export UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM="$(cat "/opt/ugondu-bootstrap/trust/outside-trust-root.pub.pem")"
node "/opt/ugondu-bootstrap/bundle/scripts/bootstrap/aws-normal-deployer-plan.mjs" \
  --mode reserve-and-compile \
  --account-id "YOUR_12_DIGIT_ACCOUNT_ID" \
  --region "eu-west-3" \
  --environment "staging" \
  --organization-namespace "YOUR_ORG_SLUG" \
  --project-slug "akpati" \
  --transaction-id "tx-normal-plan-001" \
  --caller-principal-arn "YOUR_CALLER_PRINCIPAL_ARN" \
  --execution-role-arn "YOUR_EXECUTION_ROLE_ARN" \
  --validate-access-analyzer "true" \
  --custom-root-dir "/opt/ugondu-bootstrap/bundle" \
  --out-dir "/opt/ugondu-bootstrap/normal-plan"
```

### Step 3: Resolve Target Parameters & Derive the Complete Operation Graph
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

### Step 4: Resolve Ugondu-Owned Names Before Permission Closure
`derivePlanOperationGraph` emits provider/resource-specific `resourceNameIntents` from the canonical naming profile catalogue (`.governance/platform/bootstrap/resource-naming-profile-catalog.json`, cross-checked 1:1 against `.governance/platform/bootstrap/resource-naming-coverage-matrix.json`). Reserve each intent through `DynamoDbResourceNameRegistry` (`server/capabilities/src/continuity/DynamoDbResourceNameRegistry.ts`) using `ResourceNamingStrategy.reserve(...)`, then call `UniversalBootstrapRuntime.applyNameReservationsToPlan(graph, receipts)` before generating policy packs. This binds collision-resolved names into a new plan digest. `PermissionClosureEngine` rejects `APPLY` if any required reservation is absent or mismatched. If a global or cross-account provider create conflict occurs at `APPLY` time after negative ownership read-back, call `UniversalBootstrapRuntime.recompilePlanAfterProviderNameConflict(...)` to tombstone (`ABORTED`) the rejected candidate, reserve the next deterministic suffix, and recompile the plan digest and role-isolated policy packs before retrying. `DynamoDbResourceNameRegistry` has been physically verified against the CMK-encrypted AWS staging registry in `971671216490/eu-west-3`; other AWS targets and non-AWS registry/provider adapters require target-specific physical receipts.

### Step 5: Prove Permission Closure & Generate Role-Partitioned Policy Packs
Run `PermissionClosureEngine.provePermissionClosure(...)` to:
1. Verify 100% operation-to-permission and lifecycle-stage coverage.
2. Generate strictly isolated policy packs per logical role (`execution_role`, `dns_certificate_role`, `iac_service_role`, `state_artifact_role`) — never mixing roles and never granting mutations to `runner_base` or `observer_verifier`.
3. Evaluate effective IAM authority across **identity policies**, **trust policy**, **permissions boundary**, **SCPs**, and **session policies**.
4. Produce either a **Delegated First-Use Bootstrap** transaction or a **Complete Operator Handoff** package (`noIncrementalAdjustment: true`).

### Step 6: First-Use Bootstrap or Complete Operator Handoff
- **Option A — Delegated Bootstrap (`professional` / `enterprise`)**: `bootstrap_authority` attaches the generated per-role policy packs, verifies effective read-back (`aws iam list-attached-role-policies` + `get-policy-version`), and revokes temporary bootstrap grants before workload `APPLY`.
- **Option B — Complete Operator Handoff (`community` or restricted environments)**: The operator applies all policy packs, trust prerequisites, and runtime prerequisites from `report.firstUseBootstrap` in a single pass. Client execution remains blocked until read-back verification succeeds.

### Step 7: Mandatory Pre-`APPLY` Gate
Every Ugondu deployment adapter must pass `UpmExecutionGate.assertPermissionClosureBeforeApply(proof, planDigest)` before entering `APPLY`. Any missing, unclosed, or digest-mismatched closure proof fails closed.

### Step 8: Provider Qualification Matrix
| Provider | Naming Coverage (`43` Profiles + `39` Exemptions = `82`) | Current Qualification Boundary |
|---|---|---|
| `aws` | `15` profiles + `25` exemptions (`40`) | Staging `971671216490/eu-west-3` root registry, separate KMS CMKs, 2-read `GetResourcePolicy` absence confirmation, 6-process concurrent reservations, standalone normal-deployer reservation + exact physical ARN policy-pack binding + IAM Access Analyzer validation, and live S3 bucket create / `UgonduIdentityDigest` ownership read-back / idempotent adoption / teardown verified; full multi-resource workload `APPLY`, live `AwsLiveIamAttestationAdapter` workload-role receipts, and Akpati cutover/rollback remain pending |
| `gcp` | `7` profiles + `3` exemptions (`10`) | WIF/bootstrap source and global Cloud Storage bucket conflict recompilation implemented and unit-tested; physical workload qualification pending |
| `azure` | `6` profiles + `3` exemptions (`9`) | Profiles (including `LOWER_ALPHANUMERIC` storage accounts) and collision recompilation implemented and unit-tested; physical qualification pending |
| `kubernetes` | `8` profiles + `2` exemptions (`10`) | Fabric adapter and RFC 1123 `<= 63`-char single-label profiles unit-tested; physical cluster qualification pending |
| `vps_private_cloud` | `4` profiles + `2` exemptions (`6`) | Fabric Linux adapter and profiles unit-tested; physical host qualification pending |
| `cpanel_directadmin_shared_hosting` | `3` profiles + `3` exemptions (`6`) | Limited shared-hosting adapter support (`LOWER_ALPHANUMERIC` MySQL identifiers; DirectAdmin compute/DB intentionally unsupported); physical qualification pending |
| `generic_hosting` | `0` profiles + `1` exemption (`1`) | Read-only capability probe only; mutating operations fail closed (`TYPED_UNAVAILABLE`) |


## Final execution hardening (2026-12-10)

- The authorization signature covers the permission-closure proof, deployer physical-name bindings, authorization ID and expiry. A binding cannot be appended or changed after approval.
- The fabric applies the approved physical name to the concrete provider config field (`name` or `instanceName`) before handler validation and provider dispatch; unsupported resource shapes fail closed.
- Aborted DynamoDB reservations are tombstoned and never deleted/recycled. Re-provisioning after an abort receives the next deterministic collision suffix.
- AWS authority receipts use an asymmetric AWS KMS `RSASSA_PSS_SHA_256` signature verified against a pinned public key and key ID. The signer is a dedicated KMS key; the private key is not placed in Ugondu.
- Attestation is denied unless the read-back transport proves trust, identity policies, permissions boundary, Organizations SCPs, session policy, resource policies, KMS key policies, an AssumeRole canary and complete action/resource simulation. The current AWS CLI transport does not yet collect all these layers, so it deliberately returns `AUTHORITY_GAP`; no live authority receipt is issued from incomplete inspection.


## Root bootstrap lease recovery safety (2026-12-11)

The root bootstrap lease is single-writer and fail-closed. An expired record in `ACTIVE` state is **not automatically stealable**. Expiry is a diagnostic/recovery threshold, not proof that the original worker has stopped. A second initializer must remain blocked until the original lease is explicitly released.

If a worker crashes and leaves an expired `ACTIVE` lease:

1. Stop all Ugondu bootstrap processes for the exact target account, region and identity.
2. Establish that the original process and any AWS STS session it used can no longer perform mutations. Do not rely on the lease timestamp alone.
3. Preserve the lease item, CloudTrail evidence and KMS/DynamoDB resource inventory for the incident record.
4. Obtain an authorized operator's recovery approval.
5. Use the audited conditional recovery mode to transition the expired lease to `RELEASED` and advance `fencingGeneration` (never delete the record or overwrite an unexpired lease):
   - **Windows PowerShell:**
     ```powershell
     $env:UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = Get-Content -Raw -LiteralPath "D:\ugondu-bootstrap\trust\outside-trust-root.pub.pem"
     node "D:\ugondu-bootstrap\bundle\scripts\bootstrap\aws-root-bootstrap.mjs" --mode recover-expired-lease --account-id "YOUR_12_DIGIT_ACCOUNT_ID" --region "eu-west-3" --environment "staging" --organization-namespace "YOUR_ORG_SLUG" --expected-stale-lease-token "YOUR_64_HEX_STALE_LEASE_TOKEN" --expected-fencing-generation "1" --operator-attestation "Confirmed prior worker PID and STS session terminated" --recovery-reason "INC-2026-12-12" --custom-root-dir "D:\ugondu-bootstrap\bundle"
     ```
   - **POSIX Bash:**
     ```bash
     export UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM="$(cat "/opt/ugondu-bootstrap/trust/outside-trust-root.pub.pem")"
     node "/opt/ugondu-bootstrap/bundle/scripts/bootstrap/aws-root-bootstrap.mjs" \
       --mode recover-expired-lease \
       --account-id "YOUR_12_DIGIT_ACCOUNT_ID" \
       --region "eu-west-3" \
       --environment "staging" \
       --organization-namespace "YOUR_ORG_SLUG" \
       --expected-stale-lease-token "YOUR_64_HEX_STALE_LEASE_TOKEN" \
       --expected-fencing-generation "1" \
       --operator-attestation "Confirmed prior worker PID and STS session terminated" \
       --recovery-reason "INC-2026-12-12" \
       --custom-root-dir "/opt/ugondu-bootstrap/bundle"
     ```
6. Read back the exact target key, `RELEASED` state, and incremented `fencingGeneration` before allowing another bootstrap attempt.

### Pre-mutation lease fencing & KMS orphan recovery (2026-12-11)
- **Monotonic `fencingGeneration` & pre-mutation checkpoints:** Every lease acquisition and operator recovery atomically increments `fencingGeneration` in DynamoDB (`UpdateItem`). `RootBootstrapEngine` renews and verifies `(leaseToken, fencingGeneration, leaseState=ACTIVE, leaseExpiresAt > now)` immediately before each mutating or privileged step (signing key creation, DynamoDB encryption key creation, registry CMK binding, temporary IAM grant attachment, and receipt signing). A delayed stale worker fails closed (`ROOT_BOOTSTRAP_LEASE_FENCING_LOST`), detaches any temporary IAM grant it initiated, and skips overwriting newer lease generations.
- **KMS `CreateKey` / `CreateAlias` orphan recovery:** Before calling `kms:CreateKey`, `AwsCliRootBootstrapTransport` enumerates regional aliases and keys (`kms:ListAliases`, `kms:ListKeys`), inspects unaliased candidates (`UgonduIdentityDigest`, `UgonduManagedBy`, `UgonduProduct`, key spec/usage/origin/single-region, `Enabled` state, and canonical key-policy SHA-256), binds `kms:CreateAlias` to a single verified orphan without creating a duplicate key, and fails closed (`ROOT_BOOTSTRAP_KMS_ORPHAN_AMBIGUOUS`) if multiple unaliased keys match.
- **Physical boundary note:** AWS KMS APIs do not natively consume external DynamoDB fencing tokens inside the KMS RPC itself; pre-mutation fencing bounds stale-worker exposure to an already in-flight single RPC, so operator expired-lease recovery still requires proving prior worker and STS session termination before running `--mode recover-expired-lease`.


### Bundle integrity boundary (2026-12-11)

The signed manifest must cover the runtime dependency closure that can affect bootstrap decisions, not only the top-level engine files. The lifecycle/type constants in `UniversalBootstrapTypes.ts` and canonical policy serializer in `CanonicalPolicyRegistry.ts` are mandatory signed artifacts because they are imported by the runtime/compiler path.

At load time, the runtime now checks manifest artifact shape, duplicate IDs/paths, path containment, required-file existence, entrypoint membership and the critical bootstrap dependency list. The standalone validator and regression suite enforce the same dependency/entrypoint coverage. This is a source-integrity check; it does not replace full monorepo builds, detached production signature verification, provider adapter qualification or physical deployment receipts.

The bootstrap execution environment is the full Ugondu monorepo checkout with its declared workspace dependencies built. This manifest is a signed integrity manifest for the bootstrap control-plane artifacts, not a standalone archive of every workspace and third-party dependency.


### Scoped bootstrap build and module isolation (2026-12-11)

The root bootstrap CLI must not import the `@ugondu/capabilities` package barrel: that barrel re-exports unrelated capability modules and expands the code loaded before bootstrap preflight. The CLI now loads only the compiled `RootBootstrapEngine.js` and `AwsCliRootBootstrapTransport.js` modules from `server/capabilities/dist/continuity`.

The runtime imports localization through the narrow `@ugondu/shared/i18n` subpath rather than the shared package barrel. The scoped build compiles that one shared module first, then the explicit bootstrap continuity dependency set. Run `npm run bootstrap:build`; the release-integrity workflow also runs this command.

The signed manifest now contains **74 required artifacts** (`34` declared entrypoints), including `aws-normal-deployer-plan.mjs`, `PermissionClosureEngine.ts`, `resource-naming-coverage-matrix.json`, workspace package/TypeScript configuration, the root lockfile, the i18n source and all 12 locale dictionaries. It remains a signed control-plane integrity manifest; npm packages are installed from the pinned lockfile when running from the repository checkout, or exported into a zero-dependency standalone package via `scripts/bootstrap/pack-standalone-bundle.mjs`.


### Signature-before-load enforcement (2026-12-11)

For mutating modes, the CLI now verifies the detached RSA-PSS/SHA-256 signature over the canonical bundle/artifact digest before it builds or imports the compiled bootstrap modules. It also confirms that the executing CLI source hash matches the signed `scripts/bootstrap/aws-root-bootstrap.mjs` artifact. Only after successful verification does it run `npm run bootstrap:build` from the signed bundle root and load the two direct continuity modules. The runtime verifies the signature again before provider operations.

The artifact-path digest sort is code-point lexical and locale-independent. This avoids locale-dependent `localeCompare` ordering between the signing environment and a Windows/Linux deployment host. A fresh detached signature must be generated using this exact digest algorithm. The CLI itself is the minimal trusted bootstrap verifier: execute it from the immutable, reviewed commit and verify that commit independently; do not obtain it from a mutable branch.


The CLI preflight also checks a fixed reviewed set of 36 critical runtime/build/localization paths against the manifest before verifying the signature. A signed manifest that omits any of these paths is rejected before the scoped build or module loading. The CLI source itself is part of the signed artifact set and must be executed from the immutable reviewed commit.


### Clean-environment standalone bootstrap package architecture (2026-12-12)

`scripts/bootstrap/pack-standalone-bundle.mjs` exports all **74 required signed manifest artifacts** plus the **14 allowlisted zero-dependency standalone runtime files** (`server/shared/dist/i18n.js`, `node_modules/@ugondu/shared/{package.json,i18n.js}`, and the 11 `server/capabilities/dist/continuity/*.js` modules) and `.governance/platform/bootstrap/standalone-runtime-manifest.json` (cryptographically binding `sourceManifestDigest` to every compiled `.js` SHA-256). No unrelated monorepo services or third-party npm packages are included. When signed via `--sign-kms-key-id` / `--sign-kms-region`, the packer retrieves and SPKI-validates the KMS public key before signing, signs both detached manifests (`universal-bootstrap-bundle.sig` and `standalone-runtime-manifest.sig`) via `RSASSA_PSS_SHA_256` without exporting private key material, self-verifies both signatures before writing `.sig` files, rejects any `--public-key-out` inside `--out-dir`, and writes the validated SPKI PEM public key + `signingPublicKeySha256` for out-of-band operator distribution (see **Steps 2A–2D** above for the canonical Windows PowerShell and POSIX Bash command sequences).
