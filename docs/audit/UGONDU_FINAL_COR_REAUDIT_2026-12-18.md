# Ugondu Final COR Re-audit — 2026-12-18

**Product:** Ugondu  
**Repository:** `Chicitadel/ugondu`  
**Canonical branch at audit:** `main`  
**Main commit at audit:** `409234cf128c6b57146534b8161f1d9ea63aa5e9`  
**Disposition:** `PARTIAL — RELEASE BLOCKED — NOT COMMERCIAL COR CERTIFIED`

## 1. Scope and evidence standard

This report records the post-merge audit of Ugondu's marketplace, governance, commercial federation, live AI qualification, AWS physical qualification and final signing gates. A green non-release CI run is not a release certificate. A test fixture, plan, package manifest or draft store submission is not proof of public publication.

The audit inspected GitHub repository content, pull requests, workflow runs, job steps and available job logs. It did not inspect the current local Windows worktree or directly query PayPal, Stripe, production AeroBill, Mandatag or the AWS account. Operator-provided transaction receipts are explicitly identified as such.

## 2. Merged changes and governance

- Ugondu PR #95 merged to `main` as `409234cf128c6b57146534b8161f1d9ea63aa5e9`.
- PR #95 included the 12-channel marketplace/branding plan, GoReleaser DEB/RPM/Homebrew/Scoop configuration, package manifest tests, OCI branding labels, SBOM configuration, and GHCR signed release workflow changes.
- Air Roofers PR #81 merged to `master` as `bd30e8d7bf71461c536b8294e5bdd4eb403e7a0d`, promoting Ugondu's product documentation coverage gate to `ENFORCED_CENTRAL`.
- The successful COR push run #50399069311 was a non-release validation: AWS physical qualification was skipped and protected KMS signing was skipped. The final gate's success on that event does not certify the product for release.

## 3. Commercial lifecycle

### UG-COM-002 — PayPal

Operator-provided live evidence reports:
- €0.50 EUR PayPal capture completed.
- AeroBill confirmed the capture, created a paid invoice and activated the Enterprise subscription.
- Mandatag issued an Ed25519 entitlement and returned AUTHORIZED.
- PayPal refunded the full €0.50; provider refund status reported `COMPLETED`.
- AeroBill reconciled the invoice/subscription as refunded and inactive.
- Mandatag post-revocation authorization returned HTTP 403 / DENIED.

**Disposition:** `OPERATOR-REPORTED COMPLETE — PROVIDER RECEIPT ATTACHMENT REQUIRED`. This audit did not independently call the PayPal or AeroBill APIs. Attach redacted provider response receipts and correlation IDs to the candidate evidence bundle before certification.

### UG-COM-003 — Stripe

The Stripe refund is reported pending because the Stripe account has a negative balance. Per the release decision supplied by the product owner, this refund is not a mandatory Ugondu COR gate and is to be tracked as a separate financial settlement event. It must not be used to represent an unpaid invoice or active entitlement. Preserve the Stripe refund event for independent reconciliation.

## 4. CI and COR failures found

### UG-FED-007 — Mandatag live JWKS discovery

Workflow run #50399122828 on `409234cf...` failed the required live federation gate. Nine of ten federation tests passed; FED-007 failed because the Mandatag JWKS response exposed zero keys (`JWKS must expose >=1 key`).

Remediation PR #97:
- Treat an empty HTTP 200 well-known JWKS response as unusable.
- Fall back to the canonical `/api/v1/keys/jwks` endpoint.
- Continue only if the fallback returns at least one key.
- Preserve fail-closed behavior and add a regression test.

PR: https://github.com/Chicitadel/ugondu/pull/97  
Head at report time: `9fe7a40f90bd8cc15a77bd6a4c88a57bcf9dfda4`.

This fix is not yet verified by a completed CI run or a fresh live staging run. If both endpoints return no usable key, the gate must continue to fail; do not weaken the assertion.

### UG-AI-001 — live AI canary execution timeout

The main push canary run #50399069226 completed authenticated model discovery but timed out on `/v1/ai/execute` after 10,000 ms. It did not produce a successful fresh live canary receipt for the new main commit.

Remediation PR #98:
- Retain the 10-second model discovery timeout.
- Allow a bounded 30-second execution timeout for the minimal inference canary.
- Do not retry inference automatically, avoiding duplicate potentially billable executions.

PR: https://github.com/Chicitadel/ugondu/pull/98  
Head at report time: `bef766d9006267e5bf74e093329d206b881f2dc4`.

This timeout adjustment is not evidence that the inference service is healthy. A successful fresh canary is still required.

### UG-REL-002 — stale candidate-bound evidence

The explicitly opted-in COR workflow run #50399116875 failed the evidence freshness gate. The committed evidence manifest and receipts are bound to candidate `752e2b89bea5505186c1428f724b3d4db63ba89d`, while 21 non-evidence paths changed after that candidate, including `.github/workflows/ci.yml`, `.goreleaser.yml`, `Dockerfile.cli`, `Dockerfile.server` and the distribution readiness report.

The verifier correctly rejected the old evidence. Do not edit the manifest SHA or receipt SHA fields to make the check green. Generate fresh, independently verifiable evidence for a new immutable candidate:
- successful live AI canary receipt bound to that candidate;
- native-runner evidence bound to that candidate and truthful about target coverage;
- AI model qualification report bound to that candidate;
- updated evidence manifest with recomputed SHA-256 digests;
- all required test commands and evidence files attached.

The current native-runner report is bound to the old candidate and records Windows native tests, Go thin-client-only macOS coverage, and partial DirectAdmin/cPanel/SSH VPS/Kubernetes provider receipts. It is not a universal native-platform or physical UI/UX qualification.

## 5. Physical qualification and release signing

### UG-GOV-001 — governance rollout

**Disposition:** `MERGED`. PR #81 merged the Ugondu coverage register promotion to `ENFORCED_CENTRAL`.

### UG-UX-001 — physical UI/UX qualification

**Disposition:** `OPEN / NOT EVIDENCED`.

The AWS physical infrastructure workflow is not a substitute for physical product UI/UX qualification. The repository evidence inspected here does not establish a completed physical UI/UX scorecard, device/OS matrix, accessibility review, or signed qualification receipt for the final candidate. Complete the approved device testing and attach candidate-bound evidence.

### UG-REL-001 — protected COR release signing

The `.github/workflows/cor.yml` workflow defines a separate `Protected KMS COR Release Signing` job. It depends on both the COR job and the AWS physical gate, uses the protected `release-signing` environment, assumes the configured KMS signer role, verifies the KMS public trust anchor, signs the final bundle and verifies the signature offline.

On the inspected run #50399116875, the COR job failed evidence freshness; therefore the KMS signing job could not be eligible to complete. A successful non-release push run skipped both AWS physical qualification and KMS signing.

**Disposition:** `OPEN / NOT SIGNED`. Requires a fresh candidate, successful COR and AWS physical gates, configured KMS key/role/trust fingerprint, protected environment approval and successful offline signature verification. No signed final COR bundle was verified in this audit.

## 6. Marketplace and publisher findings

### Existing configuration

The merged PR #95 includes GoReleaser configuration for:
- DEB and RPM packages through nFPM;
- Homebrew formula generation;
- Scoop manifest generation;
- Cosign checksum signing and SBOM configuration;
- OCI brand labels and GHCR release workflow.

The CI run #50399122828 built all listed microservice and Go thin-client jobs and passed Docker image validation. The `Build & Publish Release` job was skipped because the integration gate failed. Therefore no new release publication is established by that run.

### Publisher repositories

GitHub API lookups returned 404 for:
- `Chicitadel/homebrew-tap`
- `Chicitadel/scoop-bucket`
- `airroofers/homebrew-ugondu`
- `Chicitadel/ugondu-bucket`

The current GoReleaser configuration points to the first two repositories. They must be created under the approved publisher identity or the configuration must be changed to verified existing publisher repositories before Homebrew/Scoop publication can succeed. Repository creation is not available through the current GitHub connector operation set.

### Release inventory

The latest GitHub releases visible in the repository were `v1.0.0-beta.9` and `v1.0.0-beta.8`, both published on 2026-10-04. No new GA release was observed.

### Channel disposition

| Channel | Disposition |
|---|---|
| Docker / OCI | Build/configuration present; release push and digest/signature/SBOM/provenance evidence outstanding |
| Homebrew | Blocked: configured tap repository returns 404 |
| Debian | nFPM config present; signed APT repository and clean VM receipts outstanding |
| RPM | nFPM config present; signed RPM/DNF repository and clean VM receipts outstanding |
| WinGet | Manifest scaffold; publisher validation, install tests and public listing outstanding |
| Chocolatey | Package scaffold; package validation, moderation and install receipts outstanding |
| Scoop | Blocked: configured bucket repository returns 404 |
| Snap | Scaffold; confinement review, store publication and clean VM receipts outstanding |
| Flatpak | Applicability decision required; a real GUI is required |
| Microsoft Store | Blocked pending a genuine Windows GUI product and store review |
| Apple App Store | Blocked pending genuine native macOS/iOS deliverables and Apple review |
| Google Play | Blocked pending a genuine Android app bundle, device qualification and Play review |

Do not label any channel PUBLISHED without a retrievable public listing and independently verified artifact digest. Native application stores must not be satisfied by uploading the CLI executable or a misleading wrapper.

## 7. Local/remote synchronization

The operator's supplied execution log reports that local Windows `main` was synced to `409234cf...` after PR #95 merged. This audit session used GitHub repository operations only and did not inspect the local Windows filesystem. PRs #97 and #98 are newer unmerged branches; local working-tree synchronization to either branch has not been verified.

## 8. Required closure sequence

1. Complete PR #97 CI; merge only after its regression test and full PR checks pass. Then run the required live federation gate and confirm Mandatag returns a populated usable JWKS.
2. Complete PR #98 CI; merge only after checks pass. Run a fresh live AI canary and verify actual HTTP 200 inference.
3. Create a new candidate from the final source commit. Re-run all candidate-bound tests, native runner, live canary and AI qualification. Regenerate evidence manifest and digests; do not rebind old evidence by editing SHA values.
4. Re-run full CI, COR qualification and AWS physical qualification against that exact candidate.
5. Complete physical product UI/UX qualification and attach candidate-bound device evidence.
6. Obtain protected `release-signing` environment approval; run KMS signing and independent offline signature verification.
7. Create/verify publisher repositories and complete per-channel clean install, upgrade, rollback and uninstall tests. Publish only supported channels with actual store acceptance evidence.
8. Verify the PayPal/AeroBill/Mandatag redacted receipts in the evidence bundle. Track Stripe refund settlement separately.
9. Fetch and reconcile the local Windows worktree after all merges. Record local commit, remote commit and clean status.

## 9. Final disposition

`PARTIAL — RELEASE BLOCKED — NOT COMMERCIAL COR CERTIFIED`.

The product is not eligible for GA or commercial COR certification until the live federation and AI gates pass, candidate-bound evidence is freshly generated, AWS physical and physical UI/UX qualification are complete, protected KMS signing succeeds, and every claimed marketplace channel has real publication evidence.
