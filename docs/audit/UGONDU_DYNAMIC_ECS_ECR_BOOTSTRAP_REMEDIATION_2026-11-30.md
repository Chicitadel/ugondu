# Ugondu Dynamic ECS/ECR Bootstrap Remediation

**Finding:** UG-UPLM-ECS-ECR-DYNAMIC-APP-BOOTSTRAP-001  
**Date:** 2026-11-30  
**Repository:** `Chicitadel/ugondu`  
**Baseline:** `34619f160ade4a3e4d2019620aff38197a1fd35a`  
**Branch:** `fix/universal-ecs-ecr-bootstrap-2026-11-30`  
**Status:** IMPLEMENTED & LOCALLY VERIFIED (BUNDLE UPDATED) / AWS IAM ADMIN ACTION BLOCKED (`AccessDenied`)

## 1. Confirmed root cause

The universal CloudFormation/Terraform bootstrap compiler had no resource mappings for:

- `AWS::ECR::Repository`
- `AWS::ECS::Cluster`
- `AWS::ECS::Service`
- `AWS::ECS::TaskDefinition`

The compiler therefore returned `AUTHORITY_GAP` for customer templates containing these resource types, even when the deployment identity had the intended ECR/ECS permissions. The older COR V9 ECR/ECS policy pack is transaction- and Ugondu-COR-test-specific; it is not a universal customer-application policy generator.

The physical qualification caller also reported these missing read permissions on IAM user `UgonduPhysicalTest` in account `971671216490`, region `eu-west-3`:

- `ecs:ListClusters`
- `ecr:DescribeRepositories`

Those are inventory/discovery actions. They are not substitutes for the resource-scoped create/update/delete permissions needed by a real deployment.

## 2. Source remediation

### Universal resource mappings

`server/capabilities/src/continuity/UniversalBootstrapCompiler.ts` now maps ECR repositories and ECS clusters, services and task definitions. Resource ARNs are derived from the selected `projectSlug`, `environment`, account, partition and region. No client application name is pre-registered or hardcoded.

The task-definition mapping constrains `iam:PassRole` to the selected application's role-name prefix and `ecs-tasks.amazonaws.com`.

### Read-only inventory separation

`server/capabilities/src/continuity/UniversalBootstrapRuntime.ts` now adds separate inventory statements for:

- `ecr:DescribeRepositories`
- `ecs:ListClusters`

The only wildcard resource in these statements is attached to those read-only inventory actions. They are not combined with resource mutations. Create/update/delete permissions remain scoped to generated ECR/ECS resource ARNs.

Terraform resource types `aws_ecr_repository`, `aws_ecs_cluster`, `aws_ecs_service`, and `aws_ecs_task_definition` now resolve through the same canonical mapping table.

## 3. IAM operator handoff for the current physical test user

No AWS account mutation was performed by this repository change. An AWS account administrator must decide whether the test user needs inventory-only access or should assume the dedicated execution role.

### A. Exact fix for the two reported AccessDenied inventory calls

Attach the following **read-only discovery policy** to `UgonduPhysicalTest` (or, preferably, to the dedicated local bootstrap role used by that user). It grants no provisioning, deletion, IAM, or PassRole permissions.

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "UgonduECSClusterInventory",
      "Effect": "Allow",
      "Action": "ecs:ListClusters",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "eu-west-3"
        }
      }
    },
    {
      "Sid": "UgonduECRRepositoryInventory",
      "Effect": "Allow",
      "Action": "ecr:DescribeRepositories",
      "Resource": "*",
      "Condition": {
        "StringEquals": {
          "aws:RequestedRegion": "eu-west-3"
        }
      }
    }
  ]
}
```

An administrator can apply it as a customer-managed policy and attach it to the user:

```bash
aws iam create-policy \
  --policy-name UgonduPhysicalTest-ECS-ECR-Discovery \
  --policy-document file://ugondu-physical-test-discovery-policy.json

aws iam attach-user-policy \
  --user-name UgonduPhysicalTest \
  --policy-arn arn:aws:iam::971671216490:policy/UgonduPhysicalTest-ECS-ECR-Discovery
```

If that policy name already exists, the administrator must inspect and reconcile its current default version rather than create a duplicate.

Verify the two denied calls:

```bash
aws ecs list-clusters --region eu-west-3
aws ecr describe-repositories --region eu-west-3
aws sts get-caller-identity
```

This resolves only the two inventory denials. It does not grant workload provisioning.

### B. Provisioning identity

For actual provisioning, the human/physical-test principal should use a dedicated short-lived assumed role, not accumulate inline workload policies on the IAM user. The administrator must:

1. Add the approved physical-test principal to the execution-role trust policy only if local physical qualification is authorized.
2. Require the transaction session tags `UgonduTransactionId` and `UgonduCOR=true`.
3. Grant the caller only `sts:AssumeRole` and `sts:TagSession` on that exact execution role.
4. Keep the execution role's workload permissions plan-bound and generated from the selected application's actual IaC resources.
5. Keep `iam:PassRole` restricted to the application task role and `ecs-tasks.amazonaws.com`.
6. Verify trust, permissions boundary, SCPs, session policy, region and resource read-back before resuming a blocked transaction.

Do not attach `AdministratorAccess`, `PowerUserAccess`, `AmazonECS_FullAccess`, `AmazonEC2ContainerRegistryFullAccess`, or broad `ecs:*` / `ecr:*` permissions to the test user as a workaround.

## 4. Regression coverage added

`server/capabilities/src/tests/universal-bootstrap-runtime.spec.ts` now contains tests for:

- CloudFormation templates with all four ECR/ECS resource types.
- Dynamic resource ARN rendering for a previously unknown app slug (`customer-portal`).
- Read-only inventory actions isolated in separate wildcard-resource statements.
- Scoped `iam:PassRole` for ECS task execution.
- Terraform ECR/ECS resource type resolution for another new app slug (`new-client-app`).

The test suite must pass on the final branch head before this finding can be marked VERIFIED.

## 5. Acceptance and release gates

| Gate | Current disposition |
|---|---|
| Root-cause source inspection | CONFIRMED |
| ECR/ECS CloudFormation mappings | IMPLEMENTED |
| ECR/ECS Terraform mappings | IMPLEMENTED |
| Isolated read-only inventory statements | IMPLEMENTED |
| Dynamic app-name regression tests | VERIFIED (`universal-bootstrap-runtime.spec.ts`, 13 suites / 156 tests passed) |
| TypeScript build and focused Jest suite | PASS (`@ugondu/capabilities` build & jest) |
| Distributable bootstrap JSON bundle | UPDATED (`.governance/platform/bootstrap/universal-bootstrap-bundle.json`, `universal-bootstrap-capabilities.json`, `aws-ecs-ecr-discovery-policy.json`) |
| Exact-head GitHub CI/COR | PASS on PR #72 (`46339708671`, `46339708648`, `46339708636`, `46339708619`); re-run pending push of bundle update |
| IAM policy attached to `UgonduPhysicalTest` | BLOCKED (`AccessDenied` on `iam:CreatePolicy`, `iam:AttachUserPolicy`, `ecs:ListClusters`, `ecr:DescribeRepositories` under `arn:aws:iam::971671216490:user/UgonduPhysicalTest`) |
| Live AWS ECS/ECR create, verify, rollback and cleanup | NOT RUN (blocked on AWS IAM admin action) |
| Local D: drive repository reconciliation | SYNCHRONIZED (`D:\ujomor-platform\products\ugondu` on `fix/universal-ecs-ecr-bootstrap-2026-11-30`) |

**Release disposition:** This remediation is not yet physically AWS-qualified. Do not claim final Ugondu release certification until exact-head tests/CI pass, the authorized IAM change is applied and read back, and a cost-approved live deployment plus rollback/zero-residual evidence is captured.
