# Ugondu root-bootstrap IAM handoff — 2026-12-10

**Disposition:** POLICY TEMPLATES PREPARED — ADMIN PROVISIONING AND PHYSICAL ROOT BOOTSTRAP PENDING.

This handoff removes bootstrap self-escalation. The bootstrap caller must not create IAM roles, edit trust policies, create/modify managed policies, or write inline role policies. The role is pre-provisioned by an administrator; the caller can only attach/detach one approved customer-managed policy to that exact role.

## Policy artifacts

- `policy-packs/aws/cor/bootstrap/root-bootstrap-role-trust-policy.template.json`
- `policy-packs/aws/cor/bootstrap/root-bootstrap-execution-role-policy.template.json`
- `policy-packs/aws/cor/bootstrap/root-bootstrap-caller-activation-policy.template.json`
- `policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json`

The role execution policy is a customer-managed policy. Its rendered JSON SHA-256 must be passed as `bootstrapAuthorityPolicySha256`; the ARN is passed as `bootstrapAuthorityPolicyArn`. The digest is computed from minified JSON preserving the template property order:

```bash
node -e "const fs=require('fs'),c=require('crypto');const p=JSON.parse(fs.readFileSync(process.argv[1],'utf8'));process.stdout.write(c.createHash('sha256').update(JSON.stringify(p)).digest('hex')+'\n')" rendered-root-bootstrap-execution-policy.json
```

## Target identity and role pre-provisioning

Target identity is the SHA-256 of the UTF-8 JSON serialization of:

`[accountId, region, slug(environment), slug(organizationNamespace)]`

where `slug` lowercases and replaces each run of non-ASCII-alphanumeric characters with `-`, trimming leading/trailing hyphens and falling back to `x`.

The root engine derives the deterministic role name and policy name from the target identity and verifies the exact ARNs. The policy name is the bounded string `UgonduRootBootstrapExecution-<slug(org)>-<slug(env)>-<slug(region)>-<first-12-hex-of-identity-digest>`. An administrator must create that role before execution with:

- Trust principal exactly `arn:aws:iam::971671216490:user/UgonduPhysicalTest`.
- Trust policy matching the supplied role-trust template and requiring `UgonduCOR=true` plus a non-empty `UgonduTransactionId` session tag.
- Role tags: `UgonduManagedBy=UgonduRootBootstrapEngine`, `UgonduIdentityDigest=<computed digest>`, `UgonduProduct=ugondu`.
- Root KMS key must be `RSA_2048`, `SIGN_VERIFY`, `AWS_KMS` origin, single-region, and have a read-back-verified key policy.
- Root DynamoDB table must be ACTIVE, use the expected `scopeKey` HASH + `candidate` RANGE schema, use the exact root KMS key, have PITR enabled and deletion protection enabled.
- No inline policies and no pre-attached root execution policy.
- Maximum session duration set to 900 seconds.

Do not let the bootstrap caller create the role or modify its trust relationship.

## Administrator attachment sequence

1. Render the role-trust, root-execution, caller-activation and caller-provisioner templates with the exact account, region, role name, policy name and root identity digest.
2. Create the customer-managed `UgonduRootBootstrapExecution` policy from the rendered execution-role policy. Record its ARN, default version ID and SHA-256.
3. Create the pre-provisioned role with the exact trust policy and target identity tags. Leave the root execution policy detached initially.
4. Attach both the caller-activation and caller-provisioner customer-managed policies to `UgonduPhysicalTest`. The caller-provisioner policy supplies the target-scoped KMS/DynamoDB actions; the activation policy supplies STS and exact managed-policy attachment/readback actions.
5. Do not attach `UgonduRootBootstrapExecution` permanently. The engine attaches this one policy to the pre-provisioned role for the transaction, verifies the attachment, assumes the role, signs the receipt, then detaches the policy and verifies absence.
6. After physical root bootstrap, detach `UgonduRootBootstrapCallerProvisioner` from `UgonduPhysicalTest`; retain only the read-only discovery policy unless another separately approved workflow requires more.

## Permission boundary

The caller activation policy is limited to STS identity/assume-role/session-tag operations and inspection/attachment of the exact pre-provisioned role and exact managed policy. The caller provisioner policy is limited to target-tagged KMS signing-key and DynamoDB registry operations in the target region. The role execution policy is limited to the target root KMS key/alias and root registry table. The engine requires the role policy ARN to equal the deterministic target policy ARN and verifies its SHA-256 before attachment.

The templates intentionally do **not** grant:

- `iam:CreateRole`, `iam:UpdateAssumeRolePolicy`, `iam:PutRolePolicy`, `iam:DeleteRolePolicy`, `iam:PassRole`
- `iam:CreatePolicy`, `iam:CreatePolicyVersion`, `iam:SetDefaultPolicyVersion`
- KMS key deletion, DynamoDB table deletion, or general AdministratorAccess/PowerUserAccess.

The role/policy document hash, owner tags, trust principal and policy attachment state must all be verified before provisioning. An already-attached root execution policy is a preflight failure; do not silently reuse a potentially stale grant.

## Remaining implementation/qualification gate

The repository still lacks a concrete AWS `RootBootstrapTransport` implementation. It must implement policy-version hash readback, role tag/trust verification, policy attach/detach readback, KMS key ownership/public-key verification, DynamoDB schema/KMS/PITR verification, and failure-path cleanup. These templates and mock tests do not prove physical AWS execution. Keep PR #85 Draft and do not run a real deployment until that adapter and exact-head CI are qualified.
