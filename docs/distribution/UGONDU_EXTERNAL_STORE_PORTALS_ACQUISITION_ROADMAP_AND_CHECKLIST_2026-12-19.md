<!--
/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : External Store & Marketplace Portal Acquisition Roadmap & Checklist
 * File           : UGONDU_EXTERNAL_STORE_PORTALS_ACQUISITION_ROADMAP_AND_CHECKLIST_2026-12-19.md
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-19
 * Last Modified  : 2026-12-19
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance     : Corporate Policy Governed (AR-GOV-COR-001 / AR-GOV-EXEC-001 v1.5.0)
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
-->

# Ugondu External Store & Marketplace Portal Acquisition Roadmap, Execution Checklist & `v1.1.0` Mandate

- **Baseline Certified Release:** `v1.0.0` (`fed41432e89d8a806cdbd3466b7fb9afee56d3f4` · AWS KMS COR Signed Run `#50531479686` · `37` signed release assets)
- **Already Live & Public Today (10 Channels Active Without External Seller Gate):**
  - `CH-00` GitHub Releases (`https://github.com/Chicitadel/ugondu/releases/tag/v1.0.0`)
  - `CH-01` GHCR Docker / OCI Registry (`ghcr.io/chicitadel/ugondu/{ugondu-cli,ugondu-engine-core,ugondu-billing-gateway,ugondu-plugin-manager,ugondu-event-bus,ugondu-repository-adapter}:1.0.0`)
  - `CH-02` Homebrew Tap (`Chicitadel/homebrew-tap@6f08b1d` → `brew install Chicitadel/tap/ugondu`)
  - `CH-03` Debian/Ubuntu `.deb` (`ugondu_1.0.0_linux_{amd64,arm64}.deb` + APT index archive)
  - `CH-04` RHEL/Rocky/Fedora `.rpm` (`ugondu_1.0.0_linux_{amd64,arm64}.rpm` + `repodata` archive)
  - `CH-07` Scoop Bucket (`Chicitadel/scoop-bucket@cd86b2e` → `scoop bucket add airroofers https://github.com/Chicitadel/scoop-bucket && scoop install ugondu`)
  - `CH-14` Alpine `.apk` (`ugondu_1.0.0_linux_{amd64,arm64}.apk`)
  - `CH-16` GHCR OCI Helm Chart (`oci://ghcr.io/chicitadel/ugondu/charts/ugondu` `1.0.0`)
  - `CH-17` Terraform Module & AWS CloudFormation Templates (`packaging/iac/{terraform,cloudformation}`)
  - `CH-20A` GitHub Action (`uses: Chicitadel/ugondu@v1.0.0` via root `action.yml`)

This roadmap covers **every external third-party store, registry, cloud marketplace, and desktop/mobile app store** requiring external publisher account onboarding, domain/DUNS/KYC verification, GitHub Actions secret provisioning, or native GUI companion packaging.

---

## 1. Phased External Store Acquisition Roadmap (4 Waves)

### Wave 1 (Days 1–3) — Zero-Fee Developer Package Managers & IDE/Registry Tokens (Immediate Activation)
All packaging artifacts for Wave 1 are **already built, SHA-256 verified, and attached to `v1.0.0`**. Only publisher portal registration, API token creation, or upstream community PR submission is required:
1. **`CH-05` Microsoft WinGet Community Repository (`microsoft/winget-pkgs`)** — Zero secret needed in repo; submit the pre-validated `ugondu-winget-manifests-1.0.0.zip` (`winget validate` exit `0`) via fork PR to `microsoft/winget-pkgs` (`manifests/a/AirRoofers/Ugondu/1.0.0/`).
2. **`CH-20B` npm Registry (`@airroofers/ugondu-cli`)** — Register `@airroofers` organization on `npmjs.com`, generate Granular Access Token (`NPM_TOKEN`), and publish `airroofers-ugondu-cli-1.0.0.tgz` (or configure npm Trusted Publishing OIDC from `Chicitadel/ugondu`).
3. **`CH-19` VS Code Marketplace & Eclipse OpenVSX (`airroofers.ugondu-vscode`)** — Register publisher `airroofers` on Azure DevOps / Visual Studio Marketplace (`VSCE_PAT`) and `open-vsx.org` (`OVSX_PAT`, verifying `airroofers` namespace ownership via Eclipse Foundation GitHub login), then package & publish `packaging/ide/vscode-ugondu/`.
4. **`CH-06` Chocolatey Community Repository (`ugondu.1.0.0.nupkg`)** — Register publisher account on `community.chocolatey.org`, copy API key (`CHOCOLATEY_API_KEY`), and run `choco push ugondu.1.0.0.nupkg --source https://push.chocolatey.org/` (automated moderation + human review).
5. **`CH-08` Canonical Snap Store (`ugondu`)** — Register publisher on `dashboard.snapcraft.io`, reserve snap name `ugondu`, export `snapcraft export-login` (`SNAPCRAFT_STORE_CREDENTIALS`), build `packaging/snap/snapcraft.yaml`, and release to `stable`.
6. **`CH-13` Docker Hub & Amazon ECR Public Mirrors** — Create `airroofers` org on `hub.docker.com` (`DOCKERHUB_USERNAME` + `DOCKERHUB_TOKEN`, apply for Docker Verified Publisher) and public alias `airroofers` in AWS ECR Public (`us-east-1`, `ECR_PUBLIC_PUSH_ROLE_ARN`), then execute `node scripts/distribution/promote-oci-digests.mjs` (`cosign copy`, zero rebuild).

### Wave 2 (Days 4–7) — Hosted Linux Distro Mirrors & Infrastructure Registries
7. **Hosted Signed APT & DNF Edge (`packages.airroofers.eu` — `CH-03` & `CH-04`)** — Provision dedicated GPG signing subkey (`UGONDU_APT_GPG_KEY_ID` / `UGONDU_RPM_GPG_KEY_ID`), sign `apt-repo/dists/stable/InRelease` and `rpm-repo/{x86_64,aarch64}/repodata/repomd.xml.asc`, and serve over Cloudflare + `packages.airroofers.eu`.
8. **`CH-16B` CNCF Artifact Hub (`artifacthub.io`)** — Register `Air Roofers SASU` org on `artifacthub.io`, add OCI Helm repository `oci://ghcr.io/chicitadel/ugondu/charts/ugondu`, and verify the `artifacthub-repo.yml` ownership ID.
9. **`CH-17B` HashiCorp Terraform Registry (`registry.terraform.io`)** — Publish dedicated mirror repo `Chicitadel/terraform-helm-ugondu` synced from `packaging/iac/terraform/` with `v1.0.0` semver tag and link via GitHub OAuth on `registry.terraform.io`.
10. **`CH-15` Arch Linux AUR (`ugondu-bin`) & Nixpkgs** — Register SSH public key on `aur.archlinux.org`, push rendered `PKGBUILD` + `.SRCINFO` to `ssh://aur@aur.archlinux.org/ugondu-bin.git`, and open upstream PR to `NixOS/nixpkgs` (`pkgs/by-name/ug/ugondu/package.nix`).

### Wave 3 (Weeks 2–4) — Enterprise Cloud Marketplaces (BYOL via AeroBill & Mandatag — `CH-18`)
> **Mandatory Architectural Invariant (`AR-GOV-EXEC-001` §6A):** All Cloud Marketplace listings MUST be **BYOL (Bring Your Own License)** so 100% of commercial billing, EUR invoicing, refunds, and `Ed25519` license issuance remain under **AeroBill** (`billing.airroofers.eu`) and **Mandatag** (`license.airroofers.eu`).
11. **`CH-18A` AWS Marketplace (Container Product — BYOL)** — Complete AWS Marketplace Seller registration (`Air Roofers SASU`, RCS Paris `943 432 534`, EU VAT/tax & DAC7 profile in AWS Marketplace Management Portal), push the 5 signed control-plane images to AWS Marketplace ECR staging, attach `packaging/helm/ugondu` + `packaging/cloud-marketplaces/aws-marketplace/container-product-listing.json`, and pass AWS Marketplace security scan.
12. **`CH-18B` Google Cloud Marketplace (Kubernetes App — BYOL)** — Enroll `Air Roofers SASU` in Google Cloud Partner Advantage (Build track), enable Producer Portal in GCP, stage deployer image + `packaging/cloud-marketplaces/gcp-marketplace/deployer-manifest.yaml`, and submit for automated Kubernetes verification.
13. **`CH-18C` Microsoft Azure Marketplace (Azure Application / Container Offer — BYOL)** — Enroll `Air Roofers SASU` in Microsoft AI Cloud Partner Program + Partner Center Commercial Marketplace, verify legal entity (`RCS Paris 943 432 534`), upload `packaging/cloud-marketplaces/azure-marketplace/mainTemplate.json` + CNAB bundle, and publish BYOL offer.

### Wave 4 (`v1.1+` GUI Companion Track) — Consumer/Enterprise Desktop & Mobile App Stores (`CH-09..CH-12`)
Because `v1.0.0` is a CLI + 5-microservice control plane, `CH-09..CH-12` are truthfully marked `NOT_APPLICABLE` for `v1.0.0` and pre-staged under `packaging/{flatpak,msstore,appstore,googleplay}/`. Unlocking them requires building the **Ugondu Desktop & Mobile Companion GUI** (thin-client status dashboard, plan/approval viewer, & Mandatag passkey sign-in):
14. **`CH-09` Flathub (`eu.airroofers.Ugondu`)** — Verify DNS TXT / `https://airroofers.eu/.well-known/org.flathub.VerifiedApps.txt` for `eu.airroofers`, package Linux GUI wrapper around `ugondu` CLI using `packaging/flatpak/eu.airroofers.Ugondu.{yml,metainfo.xml}`, and open PR to `flathub/flathub`.
15. **`CH-10` Microsoft Store (`AirRoofersSASU.Ugondu`)** — Complete Partner Center Windows App Developer company verification (D-U-N-S / RCS Paris `943 432 534`), wrap Windows GUI + CLI in Store-signed MSIX (`packaging/msstore/AppxManifest.template.xml`), and submit via Partner Center.
16. **`CH-11` Apple App Store (macOS & iOS — `eu.airroofers.ugondu`)** — Enroll `Air Roofers SASU` in Apple Developer Program (€99/yr, D-U-N-S organization verification), provision Developer ID + App Store Distribution certificates on Apple Silicon build runner / Xcode Cloud, package sandboxed SwiftUI companion using `packaging/appstore/{Info.plist.template,PrivacyInfo.xcprivacy,Ugondu.entitlements.plist}`, notarize standalone macOS DMG, and submit via App Store Connect.
17. **`CH-12` Google Play Store (`eu.airroofers.ugondu`)** — Complete Google Play Console Organization verification (`Air Roofers SASU` D-U-N-S + official website verification on `airroofers.eu`), build signed Android App Bundle (`.aab` companion dashboard), complete Play App Signing & Data Safety (`packaging/googleplay/data-safety.json`), pass closed/production testing gates, and publish.

---

## 2. Master External Store Execution Checklist

Use this checklist to track corporate credential acquisition, GitHub repository secret injection (`Chicitadel/ugondu` → *Settings → Secrets and variables → Actions*), and live publication sign-off:

| Done | Channel | External Portal & Account Entity | Required Corporate KYC / Pre-Requisite | GitHub Secret / Repo Variable Needed | Exact Activation Command / Submission Action |
| :---: | :--- | :--- | :--- | :--- | :--- |
| `[x]` | **`CH-00`** | GitHub Releases (`Chicitadel/ugondu`) | Active | Built-in `GITHUB_TOKEN` + OIDC | **LIVE (`v1.0.0`, 37 signed assets)** |
| `[x]` | **`CH-01`** | GitHub Container Registry (`ghcr.io/chicitadel/ugondu/*`) | Active *(Note: flip package visibility to Public in GitHub Package Settings if unauthenticated pulls are desired)* | Built-in `GITHUB_TOKEN` + OIDC | **LIVE (6 signed OCI images)** |
| `[x]` | **`CH-02`** | Homebrew Tap (`Chicitadel/homebrew-tap`) | Active public repo | `HOMEBREW_TAP_GITHUB_TOKEN` *(for future automated GoReleaser pushes)* | **LIVE (`6f08b1d` on `main`, HTTP 200)** |
| `[ ]` | **`CH-03`** | Hosted APT Repo (`packages.airroofers.eu/apt`) | `.deb` live on `v1.0.0`; DNS + GPG signing key needed for `apt update` hosting | `UGONDU_APT_GPG_PRIVATE_KEY`, `UGONDU_APT_GPG_KEY_ID` | Provision `packages.airroofers.eu` & upload signed `apt-repo/` |
| `[ ]` | **`CH-04`** | Hosted DNF/RPM Repo (`packages.airroofers.eu/rpm`) | `.rpm` live on `v1.0.0`; DNS + GPG signing key needed for `dnf` hosting | `UGONDU_RPM_GPG_PRIVATE_KEY`, `UGONDU_RPM_GPG_KEY_ID` | Provision `packages.airroofers.eu` & upload signed `rpm-repo/` |
| `[ ]` | **`CH-05`** | Microsoft WinGet (`microsoft/winget-pkgs`) | GitHub CLA signature on PR | Optional `WINGET_GITHUB_PAT` (for `wingetcreate submit`) | Open PR to `microsoft/winget-pkgs` with `ugondu-winget-manifests-1.0.0.zip` |
| `[ ]` | **`CH-06`** | Chocolatey Community (`community.chocolatey.org`) | Publisher account (`airroofers`) + email verification | `CHOCOLATEY_API_KEY` | `choco push ugondu.1.0.0.nupkg --source https://push.chocolatey.org/` |
| `[x]` | **`CH-07`** | Scoop Bucket (`Chicitadel/scoop-bucket`) | Active public repo | Covered by `HOMEBREW_TAP_GITHUB_TOKEN` | **LIVE (`cd86b2e` on `main`, HTTP 200)** |
| `[ ]` | **`CH-08`** | Canonical Snap Store (`dashboard.snapcraft.io`) | Ubuntu One publisher account + `ugondu` snap name registration | `SNAPCRAFT_STORE_CREDENTIALS` | `snapcraft pack` (`packaging/snap/snapcraft.yaml`) & `snapcraft upload --release=stable` |
| `[ ]` | **`CH-09`** | Flathub (`flathub.org`) | `airroofers.eu/.well-known/org.flathub.VerifiedApps.txt` + Linux GUI companion (`v1.1+`) | Flathub repo bot token (created after PR merge) | Build Linux GUI companion & submit PR to `flathub/flathub` |
| `[ ]` | **`CH-10`** | Microsoft Store (`partner.microsoft.com`) | Partner Center Organization KYC (`Air Roofers SASU` RCS Paris `943 432 534` / D-U-N-S) + Windows GUI companion | Azure AD Seller Tenant credentials | Package Store MSIX (`packaging/msstore/`) & submit in Partner Center |
| `[ ]` | **`CH-11`** | Apple App Store (`appstoreconnect.apple.com`) | Apple Developer Program Org enrollment (€99/yr + D-U-N-S) + Apple Silicon build host + SwiftUI companion | `APPLE_TEAM_ID`, `APPSTORE_ISSUER_ID`, `APPSTORE_API_PRIVATE_KEY` | Build, sign, notarize & submit macOS/iOS companion via App Store Connect |
| `[ ]` | **`CH-12`** | Google Play Store (`play.google.com/console`) | Google Play Console Org enrollment ($25 + D-U-N-S + domain verification) + Android companion `.aab` | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, Android Upload Keystore | Upload signed `.aab` + `packaging/googleplay/data-safety.json` |
| `[ ]` | **`CH-13A`** | Docker Hub (`hub.docker.com/u/airroofers`) | Docker Hub `airroofers` org + Docker Verified Publisher application | `DOCKERHUB_USERNAME`, `DOCKERHUB_TOKEN` | `node scripts/distribution/promote-oci-digests.mjs --digests oci-published-digests.json` |
| `[ ]` | **`CH-13B`** | Amazon ECR Public (`gallery.ecr.aws/airroofers`) | AWS account `us-east-1` ECR Public verified publisher alias `airroofers` | `ECR_PUBLIC_PUSH_ROLE_ARN` (OIDC IAM Role) | `node scripts/distribution/promote-oci-digests.mjs --digests oci-published-digests.json` |
| `[x]` | **`CH-14`** | Alpine Linux `.apk` | Active on GitHub Release `v1.0.0` | None | **LIVE (`ugondu_1.0.0_linux_{amd64,arm64}.apk`)** |
| `[ ]` | **`CH-15`** | Arch AUR (`aur.archlinux.org`) & Nixpkgs | AUR account + dedicated Ed25519 SSH key; GitHub PR to `NixOS/nixpkgs` | `AUR_SSH_PRIVATE_KEY` | Push rendered `PKGBUILD` + `.SRCINFO` to `aur@aur.archlinux.org/ugondu-bin.git` |
| `[ ]` | **`CH-16`** | CNCF Artifact Hub (`artifacthub.io`) | OCI chart **LIVE** on GHCR; register `artifacthub.io` org & bind `artifacthub-repo.yml` repo ID | `ARTIFACTHUB_WEBHOOK_SECRET` *(optional)* | Add `oci://ghcr.io/chicitadel/ugondu/charts/ugondu` in Artifact Hub UI |
| `[ ]` | **`CH-17`** | HashiCorp Terraform Registry (`registry.terraform.io`) | Create public repo `Chicitadel/terraform-helm-ugondu` + GitHub OAuth sign-in on Terraform Registry | `TERRAFORM_MODULE_REPO_TOKEN` | Sync `packaging/iac/terraform/` to `Chicitadel/terraform-helm-ugondu@v1.0.0` |
| `[ ]` | **`CH-18A`** | AWS Marketplace (`aws.amazon.com/marketplace/management`) | AWS Marketplace Seller KYC + EU tax/DAC7 (`Air Roofers SASU`) — **BYOL only** | `AWS_MP_SELLER_ROLE_ARN` | Submit `packaging/cloud-marketplaces/aws-marketplace/container-product-listing.json` |
| `[ ]` | **`CH-18B`** | Google Cloud Marketplace (`console.cloud.google.com/partner`) | Google Partner Advantage (Build) + Producer Portal — **BYOL only** | `GCP_MP_WORKLOAD_IDENTITY_PROVIDER` | Submit `packaging/cloud-marketplaces/gcp-marketplace/deployer-manifest.yaml` |
| `[ ]` | **`CH-18C`** | Microsoft Azure Marketplace (`partner.microsoft.com`) | Microsoft AI Cloud Partner Program + Commercial Marketplace KYC — **BYOL only** | `AZURE_MP_CLIENT_ID`, `AZURE_MP_TENANT_ID` | Submit `packaging/cloud-marketplaces/azure-marketplace/mainTemplate.json` |
| `[ ]` | **`CH-19A`** | Visual Studio Code Marketplace (`marketplace.visualstudio.com/manage`) | Microsoft/Azure DevOps account + publisher ID `airroofers` + verified domain `airroofers.eu` | `VSCE_PAT` | `(cd packaging/ide/vscode-ugondu && npx @vscode/vsce publish)` |
| `[ ]` | **`CH-19B`** | Eclipse OpenVSX Registry (`open-vsx.org`) | Eclipse Foundation account + Eclipse Publisher Agreement + `airroofers` namespace claim | `OVSX_PAT` | `(cd packaging/ide/vscode-ugondu && npx ovsx publish)` |
| `[ ]` | **`CH-20`** | npm Registry (`npmjs.com/org/airroofers`) & GitHub Marketplace | GitHub Action **LIVE** (`Chicitadel/ugondu@v1.0.0`, check "Publish this Action to the GitHub Marketplace" in Release UI); register `@airroofers` on `npmjs.com` | `NPM_TOKEN` (or npm OIDC Trusted Publisher) | `npm publish airroofers-ugondu-cli-1.0.0.tgz --access public` |

---

## 3. Approved `v1.1.0` Next-Release Engineering Scope (Recorded from COR Run `#50531479686`)

Per independent release authority **`OlimpusCoder`**'s approval directive on `v1.0.0`:
1. **Universal Language-Pack Expansion (Beyond Current 12 CLI/Server & 6 Portal Locales):**
   - Expand `locales/*.json`, `server/shared/locales/*.json`, `client/locales/*.json`, and `support.airroofers.eu/docs/ugondu/` from the current 12 locales (`en, fr, es, de, it, pt, ru, zh, ja, ko, ar, hi`) to global tier coverage (adding `tr`, `nl`, `pl`, `sv`, `id`, `vi`, `th`, `uk`, `cs`, `ro`, `el`, `he` RTL, `fa` RTL, `ur` RTL, `bn`, `sw`, `ha`, `yo`, `ig`, `am`) with automated placeholder/RTL/overflow parity gates and deterministic cross-surface locale persistence (aligning with Draft PR `#109`).
2. **External Gated Store Activation:**
   - Execute Waves 1–3 above as each corporate token/KYC credential is provisioned, flipping each channel's `publicationState` in `distribution/channels.json` from `IMPLEMENTED` to `PUBLISHED` only after clean-host installation from the live third-party store succeeds.
3. **Organic SEO & Structured Discovery Enrichment:**
   - Add localized `SoftwareApplication`, `TechArticle`, `BreadcrumbList`, and `FAQPage` JSON-LD schemas, full `rel="alternate" hreflang` meshes, Core Web Vitals optimization, OpenGraph/Twitter brand cards, and high-intent search landing guides (DirectAdmin/cPanel zero-downtime deployment, AWS Zero-Trust IAM preflight, multi-cloud rollback) across `ugondu.airroofers.eu`, `products.airroofers.eu/ugondu`, and `support.airroofers.eu/docs/ugondu/`.
