# Ugondu v1.0.0 — Deterministic Locale, User Language Preference & Full-Surface Localization Upgrade Specification

**Document ID:** UG-I18N-V1-001  
**Product:** Ugondu — Universal Deployment Intelligence Platform  
**Repository:** Chicitadel/ugondu  
**Baseline reviewed:** `03c37d024969deee4a9c68afb50d08f379f8661a` (`main`, source inspection snapshot)  
**Created:** 2026-12-19  
**Classification:** Product Release Requirement / Localization and Accessibility  
**Release authority:** Air Roofers SASU  
**Status:** **DOCUMENTED — IMPLEMENTATION AND END-TO-END QUALIFICATION REQUIRED**  
**Target:** v1.0.0 launch contract, with implementation staged as the first controlled post-launch upgrade where launch sequencing requires it.

---

## 1. Executive answer and findings

### 1.1 Direct answers

| Question | Finding from inspected main-branch source | Status |
|---|---|---|
| Is device locale detection deterministic? | The Go CLI has a defined precedence resolver and OS/environment detector. Its result is deterministic for the same inputs, OS APIs and configuration, but this is not proof of deterministic behavior on every supported host, shell, container or remote deployment context. | **PARTIAL / CLI IMPLEMENTED** |
| Can users choose a preferred language for terminal use? | Yes, the CLI has `ugondu locale use <locale>`, a persistent preference in `~/.ugondu/config.json`, `UGONDU_CONFIG_PATH`, `UGONDU_LOCALE`, and per-invocation `--locale` / `-L` flags. | **IMPLEMENTED WITH DEFECTS TO CLOSE** |
| Does the CLI automatically detect OS language? | Yes. Windows reads .NET `CurrentUICulture`; Linux/macOS read POSIX locale environment variables and use the `locale` command as fallback. | **IMPLEMENTED; HOST MATRIX NOT PROVEN** |
| Does the browser/web UI have the same locale preference and persistence? | No current main-branch UI language selector/provider or shared persistence contract was located in the inspected source search. This is **not proven implemented**. | **NOT VERIFIED / RELEASE REQUIREMENT** |
| Are all possible world languages translated? | No. The repository has a finite 12-locale catalogue. No finite product can claim every possible language without defining and maintaining an explicit language inventory. | **NOT UNIVERSAL** |
| Is every user-visible string tokenized with mathematically zero hardcoding? | There are token dictionaries and static validation, but the existing T03 scanner is heuristic, covers selected JS/TS workspaces, and does not prove every Go CLI, browser, native, OS, third-party, runtime-generated or server-rendered surface. | **PARTIAL / NOT A UNIVERSAL ZERO-HARDCODING PROOF** |

### 1.2 Implemented CLI behavior confirmed in source

The following source files were inspected on the current main branch:

- `client/i18n/resolver.go`: defines locale precedence, user configuration, persistent preference and fallback.
- `client/i18n/detector.go`: normalizes locale identifiers and detects OS/environment locale.
- `client/i18n/locale.go`: loads packs, chooses active locale, resolves tokens and provides English bootstrap fallback.
- `client/cmd/locale_cmd.go`: implements `current`, `detect`, `list`, `available`, `use`, `install`, `remove`, `verify`, `reset` and `doctor`.
- `client/cmd/cli.go`: parses global `--locale`, `-L`, `--locale=<locale>` and `--system-locale` flags.
- `scripts/validate-locales.js`: checks required locale files, key parity, extra/missing keys, empty values, unchanged-English strings outside its allowlist and placeholder parity.
- `scripts/i18n_audit.js` and `scripts/governance/verify-tokenization-t03.mjs`: provide static dictionary/tokenization checks within their configured scopes.

The CLI's current resolver order is:
1. Explicit CLI locale flag.
2. `UGONDU_LOCALE` environment variable.
3. Persistent user preference, when auto-detect is disabled.
4. `UGONDU_TENANT_LOCALE` environment variable.
5. `UGONDU_PROJECT_LOCALE` environment variable.
6. OS/environment auto-detection.
7. Core bootstrap fallback `en-US`.

The resolver source comment describes an “8-tier” hierarchy, but the inspected implementation has seven actual decision tiers. The comment/specification and implementation must be reconciled; do not claim an eighth precedence tier without implementing and testing it.

### 1.3 Verified CLI locale persistence defect

In `client/cmd/locale_cmd.go`, the `locale use` handler calls `i18n.SetUserPreference(norm)` but discards the returned error (`_ = ...`), then prints a success message. The `locale reset` and `locale use --system` paths also discard persistence errors from `ClearUserPreference()`.

This can tell the user that a preference was saved or cleared when the filesystem write failed. The v1.0.0 release must not retain this false-success behavior.

In `client/i18n/resolver.go`, `SaveUserConfig` removes the existing config file before renaming the temporary file and ignores errors while decoding the existing root config. This is not a robust atomic replacement strategy on all operating systems and risks losing unrelated configuration or leaving no valid config if replacement fails. It must be replaced with a cross-platform, crash-safe write strategy that preserves unrelated settings, validates the existing document and checks every I/O error.

Malformed JSON currently falls back to auto-detect configuration in `LoadUserConfig` without surfacing a diagnostic. The new design must preserve fail-safe behavior but report configuration corruption clearly and avoid silently overwriting user settings.

### 1.4 Translation coverage is finite and must be accurately described

The source validator requires these 12 locale dictionaries (English source plus 11 translated locales):

- `en` — English
- `fr` — French
- `de` — German
- `it` — Italian
- `es` — Spanish
- `ar` — Arabic
- `pt` — Portuguese (current pack identity includes Brazilian Portuguese)
- `hi` — Hindi
- `ja` — Japanese
- `ko` — Korean
- `ru` — Russian
- `zh` — Chinese (current pack identity includes Simplified Chinese)

The pack files also show explicit region identities such as `fr-FR`, `de-DE`, `it-IT`, `es-ES`, `ar-SA`, `pt-BR`, `hi-IN`, `ja-JP`, `ko-KR`, `ru-RU` and `zh-CN`.

A 12-language key-parity result does not mean all dialects, scripts, regional conventions or all 7,000+ languages are covered. It also does not prove human translation quality, legal terminology accuracy, screen-reader quality, bidi layout correctness, or that every dynamic/runtime string is tokenized.

The validators compare key sets and placeholder structure and flag many identical English strings. This is useful structural evidence, not a human linguistic review. Existing technical/unchanged-value allowlists must be audited so that an allowlisted ordinary sentence cannot silently remain untranslated.

---

## 2. Required product behavior

### 2.1 Language preference must be independent of device language

Ugondu must distinguish:

- **Device/OS UI language:** the language the operating system reports for application UI.
- **Process locale:** the locale inherited by the process from its environment or launcher.
- **User's Ugondu language preference:** explicit user choice.
- **Project/workspace locale policy:** optional project-level preference for team/workspace context.
- **Organization/tenant policy:** optional organization default or enforced policy.
- **Regional formatting locale:** date, number, currency and measurement conventions; must not be conflated with UI language.
- **Content/data language:** language of user-provided documents, repository content or generated deployment output; must not be changed merely because the UI locale changes.

The user preference must win over the device language unless a clearly disclosed, authorized organization policy explicitly enforces another language. Device detection is a first-run default, not a recurring override of an explicit user choice.

### 2.2 Deterministic precedence contract

Implement one canonical, versioned precedence resolver shared by CLI, web UI, desktop/native UI and supported automation entrypoints:

1. Explicit invocation override (`--locale` / equivalent request-scoped override).
2. Explicit user preference stored in the user's Ugondu profile/configuration.
3. Explicit project/workspace preference, only when the user has enabled “follow project language”.
4. Explicit tenant/organization policy, only when authorized and disclosed.
5. OS UI language / process locale detection on first run or when auto-detect is enabled.
6. Product default `en-US` fallback.

The final order and tenant-vs-project policy must be frozen in one ADR and applied consistently. If organizational policy is mandatory, its precedence and enforcement must be explicit, auditable and visible to the user; it must not silently override a personal preference.

A CLI one-shot override must not rewrite persistent preferences. A user preference must survive process restarts and product upgrades. An OS language change must not overwrite a saved preference. When auto-detect is selected, the next application start or explicit refresh may re-detect the environment.

### 2.3 Required user scenarios

**Scenario A — English-speaking user on a French Windows PC**

- First launch: detect Windows `CurrentUICulture=fr-FR` and select French if the matching verified language pack is installed.
- User chooses English in Ugondu settings or runs `ugondu locale use en-US`.
- Persist `en-US` in the user's Ugondu profile.
- On subsequent launches, terminal and UI remain English even though Windows remains French.
- `ugondu --locale fr-FR status` changes only that invocation, not the saved English preference.
- `ugondu locale use --system` clears the preference and returns to French detection.

**Scenario B — Arabic-speaking user on an Arabic device**

- Detect supported Arabic locale (for example `ar-SA`) and activate the verified Arabic pack.
- UI uses RTL layout, bidi-safe text, correctly mirrored directional icons and Arabic locale formatting where appropriate.
- CLI output uses Arabic translations in supported interactive text surfaces while preserving stable command names, flags, paths, IDs and machine-readable schemas.
- If Arabic pack is missing/corrupt, fall back according to the defined policy and show a localized/clear diagnostic; never display a fake “Arabic active” status while serving English fallback.

**Scenario C — Chinese-speaking user on a Simplified Chinese device**

- Detect `zh-CN`, select the matching pack, and render Simplified Chinese.
- Traditional Chinese (`zh-TW`, `zh-HK`) must not silently be represented as `zh-CN` once regional script variants are supported; unsupported script/region must use a disclosed language fallback or a separate pack.

**Scenario D — Italian, Dutch or other unsupported language**

- Italian (`it-IT`) is among the current 12 locales and should resolve to Italian if the installed/verified pack is present.
- Dutch (`nl-NL`) is not in the current 12-locale list. It must not be falsely marked as fully supported or translated.
- If a requested locale is unsupported, use a deterministic parent-language or `en-US` fallback according to the BCP 47 policy, expose the effective locale and reason, and allow the user to request/install a future pack.
- Do not silently map unrelated languages to a different language based only on a two-letter prefix.

### 2.4 CLI and terminal requirements

- The CLI and terminal interactions must use the same canonical locale resolver and translation registry as the UI.
- All interactive help, prompts, validation messages, progress output, user-facing errors, command descriptions and confirmations must be localized.
- Command names, flags, API identifiers, provider IDs, JSON property names, exit codes, resource IDs, file paths and protocol values remain stable and machine-readable.
- JSON/YAML output, shell pipelines, scripts and CI logs must not be corrupted by translated keys or decorative banners. Localize human-readable values only when the schema explicitly marks them as display text.
- The active locale, source, fallback and pack version must be available through `ugondu locale current` and `ugondu locale doctor`.
- `locale use`, `locale reset` and `locale use --system` must report success only after durable persistence succeeds; otherwise return a non-zero exit code and a tokenized diagnostic.
- Add an explicit preference status and a dry-run detection command for support.
- Preserve the current `UGONDU_LOCALE`, `UGONDU_CONFIG_PATH`, `--locale` and `-L` compatibility contracts unless an ADR authorizes a versioned migration.

### 2.5 Web UI and native UI requirements

- Provide a visible language selector in first-run onboarding and in account/profile settings.
- Provide “Use device language” / “Follow system” as a clear option, plus explicit language selection.
- Persist the choice to the authenticated user profile server-side; use a local cache only for fast bootstrap/offline continuity.
- For signed-out or unauthenticated use, persist a device/browser-scoped preference with clear privacy and reset semantics.
- Reconcile local cache and server preference deterministically after login, multi-device login and account switching.
- Apply changes immediately without forcing logout; reload only if the framework cannot safely update the active locale tree.
- The browser must use `navigator.languages` / `navigator.language` as a first-run signal, not as a replacement for the user's saved choice.
- Desktop/native applications must use their platform locale APIs and share the same preference contract.
- Set document language metadata, correct text direction, accessible names, localized validation and screen-reader announcements.
- Implement RTL for Arabic, including layout, tables, dialogs, navigation, charts, code blocks and mixed LTR identifiers. Do not reverse source code, commands, hashes or URLs.
- The UI must show the effective locale and allow a user to switch back if automatic detection is not desired.

### 2.6 Cross-surface preference synchronization

The default contract is one user preference across Ugondu UI and terminal when both are signed in to the same user profile.

- CLI stores local preference in a secure user-scoped config as an offline cache and can sync to the authenticated profile when online.
- UI stores preference in the user profile and local cache.
- A single-user workstation with no network still honors local preference.
- A user on multiple devices gets the same preference after authentication and sync.
- Machine-wide deployments must not write one user's preference into another user's home or a shared system config.
- Remote SSH, containers, ephemeral runners and service accounts must have explicit precedence and must not accidentally inherit a host locale as a user preference.
- Organization policy may set an allowed/default locale but must not silently rewrite individual preferences unless the policy is explicitly mandatory and authorized.

---

## 3. Tokenization and translation quality — zero hardcoding by governed scope

### 3.1 Canonical token registry

- Maintain a single canonical token schema and versioned locale dictionaries/packs.
- Every user-visible string must resolve through a stable token ID, including Go CLI, TypeScript/JavaScript services, browser UI, desktop/native clients, notifications, emails, onboarding, accessible labels, validation and user-facing logs.
- Tokens must use typed interpolation with named parameters, plural rules and ICU MessageFormat or an equivalent standard; avoid positional formatting where translators cannot understand parameter meaning.
- Keep machine protocol constants and internal diagnostic codes stable; map them to localized presentation text at the boundary.
- No UI or CLI code may supply English literal fallbacks such as `translate(key) || "English text"`.
- Missing tokens must produce a safe diagnostic and fail the release gate for critical/user-facing flows. The product must not claim a locale is active when a critical token falls back silently.

### 3.2 Static and runtime coverage

The current T03 scanner is a useful baseline, but its source describes scans over selected JS/TS production workspaces. It skips locale directories, tests and selected file types and does not by itself prove full Go, native, web, generated, server-template or runtime coverage.

Upgrade requirements:
- Add language-aware AST scanners for Go, TS/JS, TSX/JSX, HTML/templates, CSS-generated content, native resources, shell scripts and supported document templates.
- Add a token call-site inventory and canonical token registry report with counts separated into dictionary keys, referenced tokens, call sites, dynamic token registrations, unused keys and locale-only keys.
- Scan all release-relevant production paths, including Go client and CLI packages, not just the current JS/TS workspaces.
- Use explicit reviewed exemptions for protocol strings, command names, resource identifiers and technical output; each exemption must include owner, reason, scope and expiry/review date.
- Detect raw strings in UI labels, accessibility metadata, toast/notification content, errors, prompts, terminal output and server-rendered responses.
- Add runtime instrumentation in tests to detect unresolved token IDs and fallback usage in user-facing routes.
- Run screenshot/snapshot tests for every supported locale and UI state; run CLI golden tests for each supported locale.
- Test pluralization, gender where relevant, dates, numbers, currency, timezone, measurement units, long translated text, font fallback, CJK glyphs, bidi and mixed-direction text.
- Human reviewers must sign off translation quality for critical workflows. Automated key parity is not translation-quality proof.

### 3.3 Translation coverage policy

- v1.0.0 may claim only the exact locales that are complete, signed, installed/available and qualified in the release evidence.
- The 12 current locale families are the initial coverage baseline; exact BCP 47 variants and scripts must be stated.
- New languages (including Dutch) are added through the signed language-pack lifecycle, translation review, terminology glossary, security scan, parity tests and release qualification.
- Do not use machine translation alone for security, destructive-action, legal, billing or data-loss messages without qualified human review.
- Keep locale packs versioned and cryptographically verified. Reject unsigned, tampered, schema-incompatible or incomplete critical-token packs.
- Distinguish language UI locale from regional formatting locale and content-language detection.

---

## 4. Preference storage, security and failure behavior

### 4.1 CLI configuration

- Retain the user-scoped config path under the user's home directory with support for `UGONDU_CONFIG_PATH`.
- Use restrictive permissions (owner-only directory/file where supported).
- Use atomic replace semantics without deleting the old file before a successful replacement; use same-directory temporary file, fsync where supported, safe rename/replace per OS, and cleanup.
- Preserve unrelated config sections and unknown forward-compatible fields.
- Validate JSON/schema; report corruption without silently resetting and overwriting the user's settings.
- Check every read/write/chmod/rename error; never ignore preference persistence errors.
- Use a lock or concurrency-safe update strategy to avoid parallel CLI invocations losing changes.
- Ensure config never contains access tokens, provider API keys or secrets.

### 4.2 Server-side profile

- Store preferred locale in the authenticated user profile with schema version and update timestamp.
- Validate locale against the active supported-locale registry and policy.
- Enforce tenant boundaries and user ownership; never trust a client-supplied user ID.
- Keep audit events for preference changes without recording unnecessary personal data.
- Support account deletion/export and privacy policy requirements.
- Resolve conflicts with a documented last-writer/version policy; do not allow stale offline clients to silently overwrite newer settings.

### 4.3 Fail-closed and recovery behavior

- Invalid/unsupported locale: clear error and deterministic fallback; no false success.
- Corrupt local preference: preserve the corrupt file for diagnostics or safe recovery, do not overwrite without consent, use system detection for the current process with an explicit warning.
- Missing translation: safe fallback only for non-critical strings with observable fallback telemetry; critical/security/destructive strings block the affected workflow or release.
- Missing language pack: offer install/use instructions; do not silently claim it is installed.
- Failed sync: retain local preference and expose sync status; do not switch language unexpectedly.
- Policy conflict: explain the enforced policy and provide an appeal/help path where applicable.
- No network: preserve local CLI/UI preference; do not make language selection dependent on cloud availability.

---

## 5. Mandatory upgrade implementation work packages

| ID | Work package | Required implementation |
|---|---|---|
| LOC-001 | Resolver contract | Reconcile seven-vs-eight tier documentation; implement one canonical resolver contract for CLI, UI, native and server surfaces. |
| LOC-002 | CLI persistence hardening | Fix ignored errors in `locale use/reset/use --system`; harden atomic config writes, corruption reporting and concurrency. |
| LOC-003 | OS detection matrix | Qualify Windows, macOS, Linux, WSL, SSH, containers, CI and remote deployment contexts; record actual detected APIs/variables and precedence. |
| LOC-004 | UI language selector | Implement first-run and settings selector, live switching, browser detection, account persistence and accessible state. |
| LOC-005 | Cross-surface sync | Synchronize CLI local preference and authenticated user profile across devices with conflict/version semantics. |
| LOC-006 | RTL/CJK/accessibility | Qualify Arabic RTL/bidi, Chinese/Japanese/Korean fonts, screen readers, contrast and long strings across every UI surface. |
| LOC-007 | Token registry and scanners | Extend T03 to Go, CLI, web/native, templates, notifications and all production user-visible strings. |
| LOC-008 | Translation quality | Human review, terminology glossary, ICU plural/parameter checks and locale-by-locale release receipts. |
| LOC-009 | Regional formatting | Separate language selection from dates, numbers, currencies, timezone and units; use standard locale formatting libraries. |
| LOC-010 | Evidence and governance | Candidate-bound locale coverage report, token inventory, runtime fallback report, screenshot/CLI golden suite and mandatory COR gate. |

---

## 6. Mandatory tests and acceptance criteria

A v1.0.0 launch claiming full CLI + UI locale support must pass all of the following on the exact release candidate.

### 6.1 Resolver tests

- Same input configuration and platform locale always produces the same effective locale and source.
- Explicit override wins for one invocation and does not persist.
- Saved user preference wins over later OS language changes.
- Auto-detect follows OS changes only when user preference is reset/follow-system.
- Tenant/project policy precedence is explicit and tested.
- Unsupported locale fallback is deterministic, disclosed and does not mislabel the active pack.
- No locale resolution depends on network availability.

### 6.2 Platform detection matrix

| Environment | Detection source | Required evidence |
|---|---|---|
| Windows 10/11 | Windows UI culture API; process locale only as documented fallback | Native tests with en, fr, ar, zh, it and unsupported nl |
| macOS Intel/Apple Silicon | platform locale APIs and process environment | Native tests on each claimed architecture |
| Linux desktop | `LC_ALL`, `LC_MESSAGES`, `LANG`, then OS locale API | Native tests on each supported distribution |
| WSL | explicit WSL/host environment contract | Test host-to-WSL propagation and precedence |
| SSH | remote process environment/remote profile | Test different client and remote server locales |
| Containers | explicit container environment or user profile | Test unset, inherited and explicit locale |
| CI/headless | deterministic non-interactive default or explicit configuration | No prompts, no banners in machine output |
| Remote deployment | user's CLI locale, not target OS locale, for client messages | Verify target command output and logs remain schema-safe |

### 6.3 Persistence tests

- Save, restart and verify preference on Windows, macOS and Linux.
- Save failure must return non-zero and must not print success.
- Reset failure must return non-zero and retain the prior valid config.
- Corrupt config must be detected and preserved for recovery.
- Concurrent writes must not lose unrelated settings.
- Upgrade from prior supported config schema must preserve preference.
- Offline use must work.
- Account login on another device must sync the server preference.
- Account switch/logout must not leak the previous user's preference.

### 6.4 UI and accessibility tests

- Selector available in onboarding and settings.
- Change language immediately updates all relevant UI text.
- Reload and re-login preserve choice.
- Arabic RTL and mixed LTR identifiers render correctly.
- CJK fonts and text truncation/wrapping are validated.
- Screen-reader labels and announcements are localized.
- Browser locale changes do not override saved preference.
- Responsive layout snapshots for each supported locale and screen size.

### 6.5 Tokenization/translation tests

- 100% of in-scope user-visible call sites use registered tokens.
- 0 unreviewed raw user-facing strings in release-relevant production code.
- 0 missing critical/security/destructive tokens.
- 0 placeholder/plural contract mismatches.
- 0 silent fallback events in critical acceptance journeys.
- Locale key parity and signed pack integrity pass.
- Human translation review is complete for critical user journeys.
- Static scan and runtime/snapshot tests both pass; neither alone is sufficient.

### 6.6 Candidate evidence

The release evidence bundle must include:
- Full candidate SHA and evidence-only descendant relationship where applicable.
- Locale inventory and BCP 47 identifiers.
- Per-locale token counts with clearly defined denominator.
- Token call-site inventory and reviewed exemption register.
- OS detection test receipts for each supported target.
- Preference persistence and sync receipts.
- CLI golden-output and UI snapshot evidence.
- RTL/CJK/accessibility evidence.
- Translation review attestations for critical workflows.
- Runtime fallback telemetry summary and unresolved-token report.
- Exact commands, tool versions, exit codes, artifacts and SHA-256 digests.

---

## 7. v1.0.0 launch and post-launch upgrade governance

The user-requested sequencing is recorded as follows:

1. **This specification becomes effective at the v1.0.0 launch governance baseline.** It is a binding product requirement and cannot be silently deferred or removed.
2. Where implementation must follow the initial launch for sequencing reasons, it is the **first controlled post-launch upgrade workstream**. The public v1.0.0 release notes and documentation must disclose the exact current support boundary and the planned upgrade; they must not claim that unimplemented UI persistence or universal translation is already available.
3. The launch candidate must preserve the already implemented CLI locale selection/detection path, fix false-success persistence handling, and publish the exact 12-locale scope and known limitations.
4. The web/native selector, shared profile synchronization and broader locale/tokenization qualification are release-tracked deliverables. If the v1.0.0 marketing/support claim includes fully localized UI and terminal parity, these items become **pre-launch blocking acceptance criteria**, not post-launch optional enhancements.
5. No upgrade may bypass required CI, tokenization scans, locale parity, signature verification, security tests, candidate evidence freshness, COR gates or protected release signing.
6. No direct production edit, manual manifest/hash change, skipped required test, fabricated receipt, unsigned pack or unreviewed translation may be used to force completion.
7. Every upgrade must be delivered through reviewed GitHub changes, a new immutable candidate, automated and human review, candidate-bound evidence, staged deployment, rollback readiness and final approval.
8. Compatibility migrations must preserve user locale preference and unrelated settings. Downgrade/rollback must not corrupt or discard preference data.
9. A feature may be marked `SUPPORTED` only after all acceptance criteria for its claimed platform and surface have passed. Otherwise it remains `PARTIAL`, `EXPERIMENTAL`, `UNSUPPORTED` or `PLANNED`.

**Release language rule:** Ugondu may say “supports 12 verified locales” only when the exact 12 packs and all advertised surfaces have passed their stated qualification. It must not say “fully translated into every language” or “zero hardcoding everywhere” without a defined, complete and independently verified scope.

---

## 8. Final audit disposition

**Locale auto-detection:** CLI implementation exists and has deterministic precedence for its implemented inputs; cross-platform and deployment-context qualification remains incomplete.

**CLI user preference:** persistent preference capability exists, but ignored persistence errors and config replacement/corruption handling require remediation before the capability can be treated as release-hardened.

**UI preference:** not verified in the inspected main-branch source; implement the visible selector and server/local persistence contract.

**Translation scope:** 12 locale families are represented; this is not universal language coverage and does not establish human-quality translation across all runtime surfaces.

**Zero hardcoding:** token registries and static audits exist; their scope does not prove mathematical zero hardcoding across every product surface. Expand the scanner and combine static, runtime, UI and terminal evidence.

**Disposition:** **DOCUMENTED REQUIREMENT — IMPLEMENTATION OPEN — NOT QUALIFIED AS COMPLETE.**

No code behavior is claimed to have changed in this document-only work item. The next implementation phase must close the work packages above without weakening existing governance controls.

---
**Document control:** This document is a product requirement and release-governance specification. It is not a localization certification or proof that the described future UI and cross-device behavior has already shipped.
