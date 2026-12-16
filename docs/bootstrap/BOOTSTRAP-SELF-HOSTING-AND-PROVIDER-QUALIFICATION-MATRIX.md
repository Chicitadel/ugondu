# Ugondu Bootstrap — Self-Hosting and Provider Qualification Matrix

**Document ID:** UG-BOOTSTRAP-QUAL-001  
**Version:** 1.0.0  
**Baseline reviewed:** `fd6e2feea2b6ecc2e498120da0586016e666c9f3`  
**Scope:** Standalone root-bootstrap bundle, deployer naming authority, provider qualification and Ugondu-on-Ugondu deployment.

## 1. Qualification principle

The universal bootstrap bundle is a signed, standalone root-bootstrap/control-plane package. It is not the complete Ugondu service distribution or proof that every provider adapter is physically qualified.

Three different claims must remain separate:

1. **Structural coverage:** required files, entrypoints, provider/resource classifications, schemas and policy contracts are present and validated.
2. **Runtime qualification:** the bundle executes correctly against a provider and proves permission closure, ownership, read-back, recovery and cleanup.
3. **Commercial/release qualification:** the exact candidate has current evidence, independent review and required COR signing.

Passing a structural validator or unit test cannot be reported as physical provider qualification.

## 2. Verified structural inventory at the reviewed main baseline

| Inventory item | Verified count / value |
|---|---:|
| Required package contents | 74 |
| Bundle entrypoints | 34 |
| Ordered execution steps | 25 |
| Required runtime outputs | 15 |
| Naming profiles | 43 |
| Explicit naming exemptions | 39 |
| Classified provider/resource entries | 82 |
| Provider families | 7 |
| Bundle-integrity test assertions | 165 |
| Permission-closure/APPLY-gate test assertions | 4 |

The naming profile catalogue and coverage matrix both declare `ugondu-deployer` as the naming authority. The seven classified provider families are AWS, GCP, Azure, Kubernetes, VPS/private cloud, cPanel/DirectAdmin shared hosting, and generic hosting.

These counts describe catalogue and test coverage. They do not represent successful live provisioning on all seven provider families.

## 3. Naming authority and first-use bootstrap

### 3.1 Single deployer-controlled naming authority

The current main implementation uses `ResourceNamingStrategy` and the profile catalogue as the naming authority for Ugondu-created resources. The bootstrap runtime and ordinary deployment path use the same authority and reservation lifecycle. The permission-closure engine requires name-reservation evidence before `APPLY`.

The only bootstrap circularity exception is the first-use naming registry and its root dependencies: the registry cannot reserve its own name before it exists. Their names are therefore deterministically derived from the same catalogue, and adoption requires exact ownership verification. This exception must not become a second general-purpose naming algorithm.

A second implementation of naming authority must not be introduced. PR #84 is stale against the reviewed baseline and adds a duplicate `ResourceNamingAuthority`; it must not be merged wholesale. Any unique IAM or APPLY-gate changes require selective reconciliation against the existing engine.

### 3.2 Required first-use dependency order

1. Verify signed bundle, target binding, canonical digests and out-of-band trust anchor before loading runtime modules.
2. Verify narrowly scoped root authority and reject broad/unbounded permissions.
3. Derive and create or verify the first-use registry; enable and read back its required durability and deletion protections.
4. Acquire the registry's conditional single-writer bootstrap lease before creating signing/encryption key resources or aliases.
5. Provision/read back distinct evidence-signing and data-encryption keys; bind the registry to the encryption key.
6. Verify exact owner metadata, key identity, active state and registry controls.
7. Emit signed bootstrap evidence, revoke temporary root privileges with read-back, and release the lease.
8. Transition to ordinary deployer-controlled name reservations before permission closure and `APPLY`.

Any timeout or ambiguous provider response must retain the reservation/lease state for reconciliation. It must not be reinterpreted as resource absence or permission success.

## 4. Provider qualification matrix

| Provider family | Structural catalogue coverage | Physical qualification on current candidate | Required proof before advertising qualified |
|---|---|---|---|
| AWS | Present; root bootstrap and staging adapters exist | **Not current-candidate qualified** — the current candidate's AWS physical gate is skipped | Empty-account root bootstrap, workload create/read-back, IAM closure, naming ownership, rollback, cleanup and residual scan |
| GCP | Present in capability/profile catalogues | **Not evidenced** | Workload Identity Federation bootstrap, scoped IAM, physical resource lifecycle, read-back, rollback and cleanup |
| Azure | Present in capability/profile catalogues | **Not evidenced** | Federated identity, scoped role assignment, resource lifecycle, read-back, rollback and cleanup |
| Kubernetes | Present in capability/profile catalogues | **Not evidenced** | Cluster/namespace scope, service-account/RBAC closure, apply/read-back, rollback and orphan cleanup |
| VPS / private cloud | Present in capability/profile catalogues | **Not evidenced** | Provider-specific identity/SSH boundary, host resource lifecycle, name ownership, recovery and cleanup |
| cPanel / DirectAdmin shared hosting | Present in capability/profile catalogues | **Not evidenced** | Least-privilege account boundary, file/database/deployment lifecycle, backup/restore, rollback and cleanup |
| Generic hosting | Present in capability/profile catalogues | **Not evidenced** | Explicit adapter contract, declared capabilities, physical read-back and fail-closed unsupported-operation handling |

**AWS evidence note:** an earlier AWS physical qualification result exists on an older candidate, but it is not evidence for the reviewed `fd6e2fe...` baseline or this PR candidate. The current candidate's AWS Physical Qualification Gate is reported as skipped. Re-run it against the exact release candidate and bind the receipt to that commit.

## 5. Ugondu-on-Ugondu self-hosting qualification

Ugondu must prove that its own deployer can bootstrap and deploy a representative Ugondu control-plane workload. A mocked provider, simulated resource response, pre-created naming registry or pre-seeded permission state does not qualify.

Required scenarios:

| Scenario | Required acceptance evidence |
|---|---|
| Empty target | First-use root bootstrap completes from independently verified trust anchor |
| Partially provisioned target | Exact owner read-back; foreign resources are not adopted |
| Existing Ugondu target | Idempotent re-entry with no duplicate or orphaned resources |
| Concurrent first-use attempts | Single-writer lease prevents competing root mutations |
| Lease expiry / interrupted bootstrap | Safe recovery without duplicate keys, aliases or registries |
| Provider timeout after create request | Read-back reconciles ambiguous outcome before retry |
| Name collision | Foreign collision fails closed; no alternate untracked naming path |
| Permission closure | Every operation has scoped authority and complete reservation evidence before APPLY |
| Rollback and cleanup | Provider-side read-back and transaction-bound zero-residual evidence |
| Upgrade / re-entry | Version compatibility, state preservation and recoverable migration evidence |

## 6. Current release blockers

1. Current-candidate AWS physical qualification is skipped.
2. GCP, Azure, Kubernetes, VPS/private cloud, cPanel/DirectAdmin and generic-hosting physical lifecycle evidence is not established by catalogue coverage.
3. A current-candidate Ugondu-on-Ugondu end-to-end bootstrap/deploy/rollback receipt is not established.
4. Root bootstrap recovery, lease expiry, ambiguous-create and cleanup scenarios require candidate-bound provider evidence.
5. The residual scanner must treat access-denied, malformed, indeterminate and unsupported provider responses as `SCAN_INCOMPLETE`, never as zero residuals.
6. Naming authority remains singular on main; stale duplicate implementations must not be integrated.

## 8. Provider-specific security design references

The following primary-provider guidance informs the physical qualification criteria. It is design input, not evidence that Ugondu has passed the corresponding provider test.

- **AWS KMS:** [KMS least-privilege best practices](https://docs.aws.amazon.com/kms/latest/developerguide/iam-policies-best-practices.html), [KMS access control](https://docs.aws.amazon.com/kms/latest/developerguide/control-access.html), and [KMS RBAC](https://docs.aws.amazon.com/kms/latest/developerguide/rbac.html) distinguish key policies, IAM policies and grants, and recommend separating key administrators from key users. Qualification must prove who can change key policies and grants, not only that the signing role is limited to a signing operation. [DynamoDB point-in-time recovery](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Point-in-time-recovery.html) provides up to 35 days of recovery points; a live test must verify that the registry's configured recovery period and restore procedure meet Ugondu's recovery objective.
- **Google Cloud:** [Workload Identity Federation best practices](https://docs.cloud.google.com/iam/docs/best-practices-for-using-workload-identity-federation) recommend restricting which external identities can impersonate service accounts and limiting the resources those service accounts can access. [Workload Identity Federation](https://docs.cloud.google.com/iam/docs/workload-identity-federation) documents direct resource access and service-account impersonation. Qualification must verify issuer/subject/audience and attribute conditions, short-lived credentials, dedicated workload identities and resource-level role scope.
- **Microsoft Azure:** [Azure RBAC role assignment scope](https://learn.microsoft.com/en-us/azure/role-based-access-control/role-assignments) recommends the smallest scope needed, down to a single resource where possible. Qualification must inspect the effective scope of every role assignment and prove that the deployment identity cannot mutate unrelated resource groups or subscriptions.
- **Kubernetes:** [Service accounts](https://kubernetes.io/docs/concepts/security/service-accounts/) and [RBAC authorization](https://kubernetes.io/docs/reference/access-authn-authz/rbac/) recommend application-specific service accounts and minimum permissions. Qualification must verify namespace-scoped Role/RoleBinding where sufficient, avoid broad ClusterRoleBinding, and prove that rollback and cleanup cannot cross tenant or namespace boundaries.

### Cross-provider acceptance rules derived from these references

1. A provider credential configuration is untrusted input: validate issuer, audience, subject, endpoint and token-exchange configuration before use.
2. Prefer short-lived federated credentials over long-lived static keys where the provider supports them.
3. Prove effective permission scope, including inherited roles, trust policies, resource policies, grants and service-account bindings—not merely the intended policy document.
4. Separate authority to create or alter trust/policy from authority to execute deployments and use signing/encryption keys.
5. Record a before/after permission diff and verify temporary grants/privileges are revoked after bootstrap.
6. Treat inability to enumerate effective permissions or verify revocation as an indeterminate qualification failure, not a pass.

## 9. Release evidence requirements

For each provider and each self-hosting scenario, retain:

- Candidate commit SHA, bundle digest, provider/account/cluster/host identity and region/location.
- Signed policy/permission closure and name-reservation receipts.
- Provider API request/result evidence with secrets and sensitive identifiers redacted.
- Physical resource identifiers and owner metadata read-back.
- Rollback, cleanup and transaction-bound residual-scan output.
- Test logs, failure/recovery evidence and independent review.
- Explicit qualification scope and non-claims.

No provider may be labelled fully qualified solely because its capability profile or naming profile exists. A release must remain blocked while a required physical or recovery gate is missing, skipped, stale or not candidate-bound.
