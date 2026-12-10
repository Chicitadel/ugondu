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
