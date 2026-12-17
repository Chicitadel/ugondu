# Ugondu Global Marketplace & Brand Deployment Plan

**Product:** Ugondu — Universal Delivery Operating System  
**Brand authority:** Air Roofers SASU  
**Baseline:** 7410b2d5b5d3798b8baecd8c1eb4db86c917c3f8  
**Status:** IMPLEMENTATION PLAN — NOT A PUBLICATION ATTESTATION  
**Date:** 2026-12-17

## 1. Purpose and release boundaries

This plan establishes one governed distribution and identity system for Ugondu. It covers twelve separately qualified channels: Docker/OCI, Homebrew, Debian/APT, RPM, WinGet, Chocolatey, Scoop, Snap, Flatpak, Microsoft Store, Apple App Store, and Google Play.

A channel is PUBLISHED only when its public listing or registry object is live, its artifact digest and signature are verified, installation/update/uninstall have passed on a clean supported environment, publisher identity is verified, and its listing points to canonical product/support pages. A manifest, workflow, package definition, or draft listing alone is not publication evidence.

Do not label the product GA, COR-certified, signed, or commercially purchasable solely because a product catalogue says so. Commercial activation, COR release signing, marketplace publication, and live service operation are distinct evidence gates.

## 2. Canonical release and artifact architecture

1. Build the universal Go CLI from the approved release commit using a pinned Go toolchain and pinned GitHub Actions by full commit SHA.
2. Build server/control-plane OCI images separately. Never embed proprietary server code, credentials, signing keys, or commercial policy secrets in client packages.
3. Produce one versioned release manifest containing product/version/channel, source commit, build workflow/run, platform/architecture, package filename, SHA-256 digest, SBOM, provenance, signature identity, minimum OS/runtime, install/update/uninstall instructions, and support URL.
4. Sign artifacts using the approved release signing identity. Verify signatures and provenance independently before promotion. Preserve the COR/KMS signing gate; do not substitute a beta signing key or unsigned upload.
5. Promote the same immutable artifact digest to each applicable registry. Channel-specific wrappers/manifests may differ, but binary payloads must trace to the same approved release.
6. Generate CycloneDX SBOM, SLSA provenance, checksums, vulnerability scan, license report, and release notes. Retain evidence against the exact release commit.
7. Use staged rings: internal → private preview → public stable. Roll back by withdrawing or superseding a release, never by silently replacing an artifact at an existing version.

## 3. Twelve marketplace implementation plans

### 3.1 Docker / OCI — GHCR first

**Deliverables**
- Multi-platform images for supported server services and a separate CLI image, each with immutable version and commit tags plus a stable channel tag.
- OCI labels: org.opencontainers.image.title=Ugondu, description, vendor=Air Roofers SASU, source, revision, version, licenses, documentation and URL.
- Multi-architecture manifest list where builds are genuinely supported; publish SBOM and provenance as OCI referrers/attestations.
- Minimal non-root runtime, read-only filesystem where practical, health checks, explicit ports, resource defaults, no embedded secrets.
- Docker Compose reference deployment, upgrade and rollback guide, persistent-volume and backup/restore guidance.

**Qualification**
- Pull by digest on clean Linux x86-64 and ARM64 hosts; verify signature/provenance; start, health-check, upgrade, rollback and remove.
- Test container isolation, UID/GID, filesystem permissions, network exposure, secret injection and zero-residual cleanup.
- Publish to GHCR first. Other OCI registries are later promotions, not independent builds.

**Evidence:** image digests, manifest-list digest, signature verification, SBOM, provenance, image scan, clean-host test receipts, registry URL.

### 3.2 Homebrew — macOS CLI

**Deliverables**
- Dedicated Air Roofers Homebrew tap with formula generated from the signed release archive and verified SHA-256.
- Formula supports macOS Intel and Apple Silicon only where matching binaries are built and tested.
- Install, upgrade, uninstall, caveats, completion and man-page integration.
- Formula CI validates URLs, checksums, architecture selection and brew audit --strict.

**Qualification:** fresh macOS Intel/Apple Silicon install, upgrade from previous version, uninstall, PATH and shell completion checks. No formula may point at mutable latest URLs.

### 3.3 Debian / APT

**Deliverables**
- Signed .deb packages for explicitly supported Debian/Ubuntu architectures.
- Correct control metadata: Package, Version, Architecture, Maintainer, Description, Homepage, Depends, Section, Priority.
- Repository metadata signed with a dedicated repository key; publish InRelease, Release, Packages and architecture indexes over HTTPS.
- Systemd unit only for an explicitly installed service component; CLI package must not start a daemon implicitly.
- Upgrade scripts preserve user configuration and state; purge behavior documented.

**Qualification:** install, upgrade, downgrade policy, remove/purge, dependency resolution, signature verification and clean VM test for each supported distro/architecture.

### 3.4 RPM

**Deliverables**
- .rpm packages for declared Fedora/RHEL-compatible architectures and supported versions.
- Correct RPM metadata, dependencies, file ownership, permissions, scriptlets, changelog and license.
- Signed RPMs and signed repository metadata; publish a DNF/YUM repository with stable and preview channels.
- Avoid scriptlets that execute untrusted network downloads or delete user data.

**Qualification:** rpm -K, install/upgrade/erase on clean supported distributions, service lifecycle tests, dependency and SELinux compatibility checks.

### 3.5 WinGet

**Deliverables**
- Versioned community manifest bundle (version, installer, locale) for the official publisher identity.
- Use the signed Windows archive or a separately qualified MSIX/EXE installer; include architecture-specific URLs and SHA-256.
- Submit through the WinGet community repository with automated manifest validation and publisher verification.
- Provide silent install/uninstall and upgrade behavior; no administrator elevation unless a documented capability requires it.

**Qualification:** manifest validation, clean Windows 10/11 x64 and ARM64 install where supported, upgrade, uninstall, SmartScreen/signature and PATH checks.

### 3.6 Chocolatey

**Deliverables**
- Versioned nuspec and PowerShell install/uninstall scripts.
- Package downloads the immutable signed artifact, verifies SHA-256/signature, installs to a predictable location, and supports silent mode.
- Separate stable/preview package identifiers or prerelease version semantics; maintain package ownership and moderation metadata.

**Qualification:** package validation, clean Windows install/upgrade/uninstall, non-admin behavior, proxy/offline failure behavior, idempotency and checksum failure rejection.

### 3.7 Scoop

**Deliverables**
- Maintained bucket manifest with version, architecture-specific URLs, hashes, bin mapping, shortcuts only if a GUI exists, persistence and autoupdate rules.
- Submit to an official Air Roofers bucket and optionally upstream community bucket after stable release.
- Keep manifest source under version control and verify schema/URL/hash before publication.

**Qualification:** install, update, reset and uninstall on clean Windows; verify PATH shims and no residue.

### 3.8 Snap

**Deliverables**
- Snapcraft definition with strict confinement as the default. Request interfaces only when justified and documented.
- Separate CLI snap from any future daemon/service snap; define commands, plugs, slots, architectures, channels and grade.
- Publisher account and namespace verification; staged tracks edge, candidate, beta, stable.
- Avoid classic confinement unless a documented technical need is approved.

**Qualification:** install, confinement review, CLI operations, refresh/rollback, removal and clean VM tests across supported Ubuntu releases.

### 3.9 Flatpak

**Deliverables**
- Flatpak manifest and runtime/base selection; publish through an identified Flathub application ID only if Ugondu has a legitimate desktop GUI.
- For CLI-only distribution, do not force a Flatpak wrapper merely to claim coverage; Flatpak is primarily an app distribution format.
- If GUI exists, apply sandbox permissions minimally, use portals, publish AppStream metadata, screenshots and verified icon assets.
- Sign repository commits and maintain stable/beta branches.

**Qualification:** sandbox review, install/update/uninstall, portal behavior, desktop integration and offline/permission tests.

### 3.10 Microsoft Store

**Deliverables**
- Decide the Store product form: MSIX-packaged native GUI, or a Store-eligible packaged Win32 app. A raw CLI binary is not automatically a good Store submission.
- If a GUI is delivered, package signed MSIX with identity, version, architectures, capabilities, protocol/file associations and publisher metadata.
- Prepare Store listing: product name Ugondu, official logo, screenshots, short/long descriptions, category, privacy policy, support URL, age rating and markets/languages.
- Keep CLI installation available through WinGet independently; do not make Store installation a prerequisite for CLI use.

**Qualification:** package certification tests, clean Windows install/update/uninstall, signing identity, Store policy review, privacy disclosures and listing approval.

### 3.11 Apple App Store

**Deliverables**
- Conditional on a genuine macOS/iOS graphical app. Do not submit a command-line executable or server as an App Store app.
- If macOS GUI is approved: create a signed .app, sandbox it, use hardened runtime, notarize outside/alongside the Store as applicable, and prepare App Store Connect metadata.
- If iOS is approved: a separate native iOS client is required, with App Store Review compliance, privacy manifests, permissions, account deletion/management where applicable and subscription rules.
- Keep Homebrew/direct signed CLI distribution as the primary CLI channel.

**Qualification:** physical-device testing, App Store Review, privacy/security declarations, accessibility, localization and purchase/entitlement review if in-app purchases are used.

### 3.12 Google Play

**Deliverables**
- Requires a real Android application. Do not upload a CLI binary, container image, or server package.
- Build an Android app bundle (.aab) using a native Android or approved cross-platform client. Sign with Play App Signing and protect upload keys.
- Configure package ID, versioning, target API, permissions, Data safety, privacy policy, store listing, screenshots, icon, feature graphic, content rating, testing tracks and staged rollout.
- Keep web/CLI usage independent of the Play app; avoid wrapping the web UI in a thin WebView unless it meets Play policy and delivers real mobile value.

**Qualification:** internal/closed testing, Play pre-launch report, Android API/device matrix, accessibility, offline/error behavior, data-safety accuracy, staged rollout and rollback.

## 4. Marketplace-wide security and operations gates

Every channel must pass:
- Artifact digest matches the canonical release manifest.
- Signature and provenance validate against the approved Air Roofers release identity.
- SBOM, dependency/license scan and vulnerability triage are attached.
- No secrets, private keys, internal endpoints or development configuration are packaged.
- Installation, upgrade, rollback and uninstall are tested on clean supported environments.
- Package publisher identity is verified as Air Roofers SASU / approved Air Roofers publishing account.
- Release notes, support, privacy, EULA and documentation URLs are live.
- Version and channel mapping are consistent across all registries.
- Monitoring, takedown, compromised-key response and package deprecation procedures exist.

## 5. Official Ugondu identity — authoritative asset system

The existing official brand assets are already present in this repository. Do not redraw, replace, recolor, stretch or invent a new logo.

**Authoritative source of truth**
- Master: assets/brand/source/ugondu-logo-master.png
- Full logo: assets/brand/web/ugondu-logo.svg and .png
- Compact symbol: assets/brand/web/ugondu-symbol.svg and .png
- Desktop: assets/brand/desktop/app-icon.png and .ico
- Mobile: assets/brand/mobile/icon.png, icon-192.png, icon-512.png, splash-logo.png
- Documentation: assets/brand/documentation/ugondu-logo.svg and .png
- Machine-readable authority: assets/brand/manifest.json
- Integrity: assets/brand/checksums.sha256

Approved colors: primary blue #02438d; golden yellow #f5ae04. Preserve transparent backgrounds, proportions, clear space and approved asset hierarchy. Use full wordmark where readable; use compact symbol for favicons, constrained icons, terminal prompts and package icons. Never use decorative banners in JSON/YAML, CI logs intended for parsing, or non-interactive CLI output.

## 6. End-to-end branding coverage matrix

| Surface | Required treatment | Acceptance evidence |
|---|---|---|
| Corporate/product website | Full logo in header/footer, favicon, social preview, product metadata | Browser screenshot, metadata and link checks |
| Ugondu web console | Shared logo component, accessible alt text, responsive full/symbol variants, loading/error/empty states | UI screenshots at desktop/tablet/mobile, accessibility checks |
| Authentication/SSO | Logo and product name on branded login/consent surfaces where supported | OIDC/SSO screenshots and tenant branding check |
| CLI terminal | Compact symbol/full wordmark only in interactive TTY; --no-color, JSON/YAML, pipes and CI remain clean | Snapshot tests for TTY and non-TTY output |
| Shell completions/man pages | Product name and official support/docs references; no decorative logo in plain man output | Generated docs inspection |
| Windows | App icon, installer branding, Start Menu, Add/Remove Programs, file metadata, Store tile | Signed package and Windows screenshots |
| macOS | .app icon, About dialog, Dock icon, installer/readme branding | Signed/notarized build and screenshots |
| Linux | Package metadata, icon/theme integration only for GUI, desktop file, service description | DEB/RPM/Snap/Flatpak metadata inspection |
| Docker/OCI | OCI title/vendor/source/description labels; no logo baked into headless runtime | docker inspect label assertion |
| Cloud marketplaces | Listing icon, banner, screenshots, product title and publisher | Marketplace preview and live listing |
| Mobile | Launcher/adaptive icons, splash screen, store listing graphics, About screen | Android/iOS device screenshots |
| Documentation | README, guides, PDF/HTML exports, diagrams, templates, release notes, API docs | Link and asset audit |
| Support/communications | Email templates, status pages, changelog, help portal and issue templates | Template render tests |
| SDKs/IDE integrations | Package metadata, extension icon, command palette identity and About panel | Extension package validation |

## 7. Implementation architecture and ownership

1. Keep assets/brand/manifest.json as the sole asset authority. Add explicit consumer mappings and generated outputs only through controlled scripts.
2. Extend existing scripts/branding/validate-assets.mjs and audit-logo-usage.mjs; do not create a competing brand registry.
3. Add a machine-readable distribution/channels.json describing channel ID, artifact type, OS/architecture, source artifact, publisher, stable/preview status, workflow, evidence path, and publication state.
4. Generate marketplace manifests from the canonical release manifest. Never hand-edit version/hash values independently.
5. Add CI validators for all 12 channel manifests and a brand-consumer coverage audit. Keep secrets in GitHub Environments; use OIDC and least privilege wherever supported.
6. Add a release promotion workflow with per-channel opt-in and approval gates. A failed store review must not block already qualified CLI channels; it must remain explicitly unpublished.
7. Add screenshots and visual evidence only from real builds/runs. Do not fabricate store previews or installation receipts.
8. Add a Section 6D documentation-impact entry for every new UI, CLI, package, platform, workflow or store listing.

## 8. Proposed execution waves and dependency order

**Wave 0 — Authority and prerequisites**
- Confirm product naming, publisher legal entity, support/privacy/EULA URLs, commercial edition mapping and official logo manifest.
- Resolve COR KMS signing and release authority; verify live AeroBill publication and FED-007 separately.
- Decide whether Ugondu actually has desktop/mobile GUI applications. Until then, App Store, Play Store and GUI-only Flatpak/MS Store work remain gated.

**Wave 1 — Canonical build and OCI**
- Reconcile .goreleaser.yml with its distribution claims.
- Create canonical release manifest, SBOM/provenance/signature verification and OCI build/publish.
- Validate clean-host install/update/rollback.

**Wave 2 — OS package managers**
- Homebrew, Debian, RPM, WinGet, Chocolatey, Scoop, Snap and CLI-relevant Flatpak.
- Generate manifests from immutable release artifacts; validate in isolated OS runners.

**Wave 3 — Store clients**
- Decide product UI scope and platform architecture.
- Build and qualify actual GUI/mobile clients before store submission.
- Complete store compliance, privacy, signing and staged rollout.

**Wave 4 — Global identity**
- Audit all web, UI, CLI, OS, container, cloud, mobile, documentation and support surfaces.
- Correct omissions using the existing authoritative logo assets.
- Run automated asset integrity, brand-consistency, accessibility and screenshot qualification.

**Wave 5 — Release promotion and evidence closure**
- Publish each eligible channel independently after its gates pass.
- Reconcile public product catalogue, pricing, release version, download page and marketplace listings.
- Produce a channel-by-channel evidence matrix and final COR disposition. No blanket all-stores-live claim unless every applicable channel is verified.

## 9. Current repository observations at plan authoring

- main was read at 7410b2d5b5d3798b8baecd8c1eb4db86c917c3f8.
- Existing official Ugondu logo asset hierarchy, manifest, checksum validator, usage auditor, shared logo renderer, brand tests and brand-assets workflow are present.
- Existing .goreleaser.yml configures Linux/Windows/macOS x86-64 and ARM64 archives and checksum signing, but does not contain the Homebrew or nFPM sections claimed by the distribution-readiness report.
- Existing public release observed at authoring time was v1.0.0-beta.9; this plan does not assert a newer GA release.
- Product catalogue and AeroBill catalogue require independent reconciliation; this document does not modify or attest to live server records.
- Local Windows worktree state was not accessible to this GitHub-only operation. No claim is made that the local checkout is synchronized.

## 10. Definition of done

A channel is READY only when its implementation, CI validation and clean-environment installation evidence pass. It is PUBLISHED only when the live registry/store listing and immutable artifact are verified. Brand coverage is COMPLETE only when every applicable surface in Section 6 references approved assets and automated audits pass. Store channels requiring a native GUI/mobile app remain NOT APPLICABLE / BLOCKED BY PRODUCT FORM FACTOR until that app exists.

Final COR certification remains subject to all universal governance, release signing, independent review, documentation attestation, live commercial federation and evidence-freshness gates.
