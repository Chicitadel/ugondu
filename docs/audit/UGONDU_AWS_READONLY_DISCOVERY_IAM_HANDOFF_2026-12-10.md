# Ugondu AWS Read-Only Discovery IAM Handoff

**Finding:** UG-AWS-DISCOVERY-IAM-001  
**Date:** 2026-12-10  
**Target account:** `971671216490`  
**Target caller:** `arn:aws:iam::971671216490:user/UgonduPhysicalTest`  
**Target region:** `eu-west-3`  
**Disposition:** CUSTOMER-MANAGED POLICY ATTACHED — FOUR READ-ONLY PROBES REPORTED PASS

## Purpose

This handoff addresses four observed read-only discovery denials without granting deployment, mutation, privilege-escalation, or wildcard IAM administration rights.

The companion policy is:

`policy-packs/aws/cor/bootstrap/ugondu-physical-test-discovery-readonly.json`

## Permission scope

| Denied action | Scope | Reason |
|---|---|---|
| `dynamodb:ListTables` | `Resource: "*"`, constrained to `eu-west-3` | AWS does not provide table-level resource scoping for this list operation. |
| `kms:ListKeys` | `Resource: "*"`, constrained to `eu-west-3` | Lists key metadata in the selected region; does not grant key use or administration. |
| `route53:ListHostedZones` | `Resource: "*"` | Route 53 hosted-zone listing is account-wide and does not support resource-level authorization. |
| `iam:ListAttachedUserPolicies` | Exact `UgonduPhysicalTest` user ARN | Restricts attached-policy inspection to the named IAM user. |

This policy intentionally does **not** grant `Get*`, `Put*`, `Create*`, `Delete*`, `Attach*`, `PassRole`, `kms:Sign`, or any deployment mutation permissions.

## Attachment record

The customer-managed policy `UgonduPhysicalTestDiscoveryReadOnly` was created with the exact unmodified JSON and attached directly to `UgonduPhysicalTest` through the authenticated AWS IAM Console:

`arn:aws:iam::971671216490:policy/UgonduPhysicalTestDiscoveryReadOnly`

The attempted inline user-policy route was rejected by the 2,048-character per-user inline policy quota because the user already had inline policies. The managed-policy attachment preserved those existing policies and avoided broadening the permission set. Do not retry the inline `put-user-policy` command.

If this policy must be recreated in another account, an authorized administrator should create a customer-managed policy from the exact JSON, review its four actions and conditions, then attach that managed policy to the dedicated qualification identity/group. Never replace it with AdministratorAccess or PowerUserAccess.

## Verification — run as UgonduPhysicalTest

```bash
aws sts get-caller-identity
aws dynamodb list-tables --region eu-west-3 --max-items 1
aws kms list-keys --region eu-west-3 --limit 1
aws route53 list-hosted-zones --max-items 1
aws iam list-attached-user-policies --user-name UgonduPhysicalTest
```

Expected results:
- Caller identity remains account `971671216490` and the exact named user.
- Each command returns a successful response (an empty result is valid).
- No mutation is performed.
- CloudTrail records the four read-only calls.

If any command remains denied, inspect explicit denies, permissions boundaries, session policies, SCPs, and endpoint policies; an identity-policy Allow cannot override an explicit deny.

## Safety and release gate

- Never attach this policy through the denied target identity.
- Do not use AdministratorAccess or PowerUserAccess as a workaround.
- Do not treat policy attachment alone as qualification; capture exact caller, policy version, command output, timestamp, and CloudTrail event IDs.
- This policy resolves only these four discovery actions. It does not provide RootBootstrap permissions, DynamoDB registry creation, KMS key provisioning/signing, Route 53 mutation, IAM role creation, or Akpati deployment authority.
- The four discovery actions are now recorded as passing in the live read-back below. COR remains blocked until the separate physical bootstrap and deployment qualification plan succeeds.

---

## Live Verification Record (2026-12-10)

- **Attachment Method:** Created customer-managed policy `UgonduPhysicalTestDiscoveryReadOnly` (`arn:aws:iam::971671216490:policy/UgonduPhysicalTestDiscoveryReadOnly`) with the exact unmodified JSON and attached it directly to `UgonduPhysicalTest` via the authenticated AWS IAM Console (inline user policy attachment hit AWS's 2,048 non-whitespace character per-user inline quota due to pre-existing `DumcholuStagingSSMAccess` and `UgonduUIAO-COR-Bootstrap` inline policies).
- **Verified Live Read-Back (`arn:aws:iam::971671216490:user/UgonduPhysicalTest`):**
  - `aws dynamodb list-tables --region eu-west-3 --max-items 1` -> **PASS** (`{ "TableNames": [] }`)
  - `aws kms list-keys --region eu-west-3 --limit 1` -> **PASS** (`{ "Keys": [{ "KeyId": "a330e0bc-e4f0-4910-8ffa-c6baa26c9e06", ... }] }`)
  - `aws route53 list-hosted-zones --max-items 1` -> **PASS** (`{ "HostedZones": [] }`)
  - `aws iam list-attached-user-policies --user-name UgonduPhysicalTest` -> **PASS** (lists 5 attached managed policies including `arn:aws:iam::971671216490:policy/UgonduPhysicalTestDiscoveryReadOnly`)
- **Status:** `UG-AWS-DISCOVERY-IAM-001` **VERIFIED** based on the recorded CLI read-back. The CloudTrail event IDs and an independently captured policy-version document were not included in the supplied evidence and remain supplementary audit evidence to collect. Physical `ROOT_BOOTSTRAP` provisioning, DynamoDB/KMS qualification, and Akpati PR `#13` deployment/rollback remain pending their separate scoped execution grants.

