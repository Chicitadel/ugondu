<!--
/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Bootstrap / Production Release-Signing Custody (draft templates)
 * File           : README.md
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-14
 * Last Modified  : 2026-12-14
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
-->

# Release-signing custody — draft templates and procedure

**Status: DRAFT. Nothing here has been applied to any AWS account.** These templates are not part of the signed 74-artifact bootstrap manifest and are not deployment authority. They are for an AWS administrator to review and apply.

## What is and is not verified

- The packer's KMS signing path (`--sign-kms-key-id`, `--sign-kms-region`, `--public-key-out`) is covered by **mocked** tests. It has **not** been run against a real KMS key. Run step 6 against a throwaway key in a non-production account first.
- The templates were checked only as JSON. They have not been evaluated with IAM Access Analyzer or applied to a key.
- KMS keys are HSM-backed and not exportable. If your governance needs a dedicated HSM you control, use AWS CloudHSM with a custom key store; the policies below still apply.

## Files

| File | Purpose |
|---|---|
| `release-key-policy.template.json` | Key policy: administrators manage the key but cannot sign; only the signer role can sign, and only with `RSASSA_PSS_SHA_256`; everyone else is denied `kms:Sign` |
| `release-signer-role-trust-policy.template.json` | Trust policy letting one GitHub repository and one **approval environment** assume the signer role through OIDC |
| `release-signer-role-permissions.template.json` | Permissions for the signer role: sign and read the public key of this one key |

Placeholders: `${ACCOUNT_ID}`, `${AWS_REGION}`, `${KEY_ADMIN_ROLE_ARN}`, `${RELEASE_SIGNER_ROLE_ARN}`, `${RELEASE_KEY_ID}`, `${GITHUB_REPOSITORY}` (for example `Chicitadel/ugondu`), `${GITHUB_SIGNING_ENVIRONMENT}` (for example `release-signing`).

## Procedure (an AWS administrator runs this)

1. **Use a separate AWS account** for release signing if possible. At minimum use a distinct key and roles from the staging workload account.
2. **Create two roles** first so the key policy can name them: a key-administrator role (humans, no signing) and `UgonduReleaseSigner`.
   - Create the GitHub OIDC provider (`token.actions.githubusercontent.com`) in the account if absent.
   - Create `UgonduReleaseSigner` with `release-signer-role-trust-policy.template.json`; attach `release-signer-role-permissions.template.json` after the key exists (you need the key id).
3. **Create the GitHub environment** named in `${GITHUB_SIGNING_ENVIRONMENT}` with **required reviewers who are not the person triggering the release**. This is the second-person control.
4. **Render the key policy** (replace placeholders), then create the key:
   ```powershell
   aws kms create-key --region eu-west-3 --key-spec RSA_3072 --key-usage SIGN_VERIFY `
     --description "Ugondu release bundle signing" --policy file://release-key-policy.json `
     --tags TagKey=Purpose,TagValue=ugondu-release-signing
   aws kms create-alias --region eu-west-3 --alias-name alias/ugondu-release-signing --target-key-id <KeyId>
   ```
5. **Enable audit.** Make sure CloudTrail records KMS events in that account and alert on every `Sign`.
6. **Dry run** with a throwaway key first, then the real key:
   ```powershell
   node scripts/bootstrap/pack-standalone-bundle.mjs --out-dir "D:\release\bundle" --clean `
     --sign-kms-key-id "arn:aws:kms:eu-west-3:<ACCOUNT_ID>:key/<KeyId>" --sign-kms-region eu-west-3 `
     --public-key-out "D:\release\trust\ugondu-release-trust-root.pub.pem"
   ```
   Record the printed `signingPublicKeySha256`. Then verify the signed bundle offline from a clean directory with `UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM` loaded from that PEM, as in the usage guide.
7. **Publish the trust root out of band.** Publish the PEM and its SHA-256 on a channel independent of the bundle download, and tell operators to compare the hash before trusting it.
8. **Rotation and revocation.** Name an owner. To rotate: create a new key, sign a new bundle, publish the new trust root, and retire the old key (`ScheduleKeyDeletion` with the longest window). Never reuse the root-bootstrap evidence key for release signing.

## Remaining decisions for the owner

- HSM vs. standard KMS, and which people hold the key-administrator and approver roles.
- Whether the existing GitHub secrets `COR_SIGNING_KEY` and `UGONDU_EVIDENCE_PRIVATE_KEY` move to KMS or get a recorded risk acceptance.
- The release workflow expects `COSIGN_PRIVATE_KEY`, `COSIGN_PASSWORD` and `HOMEBREW_TAP_GITHUB_TOKEN`, which are not set in the repository. Signing release artifacts with the KMS key (`cosign` supports `awskms://`) would remove the first two; that needs a workflow change.
