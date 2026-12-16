---
trigger: always_on
---

# Air Roofers — fail-closed universal execution governance entrypoint

**Enforcement mode:** mandatory; fail closed; every task, agent and continuation.

For every user request, command, audit, implementation, remediation, feature, release qualification, delegated task, subagent workstream or continuation in this workspace:

1. Before planning that changes state, code edits, generated artifacts, commits, pushes, deployments or release decisions, load the complete canonical policy:
   `https://raw.githubusercontent.com/Chicitadel/airroofers.eu/master/.governance/policies/AR-GOV-EXEC-001-Universal-Execution-Lifecycle-Policy.md`
   (Private repository authenticated endpoint: `https://api.github.com/repos/Chicitadel/airroofers.eu/contents/.governance/policies/AR-GOV-EXEC-001-Universal-Execution-Lifecycle-Policy.md?ref=master` with `Accept: application/vnd.github.raw` via `AIRROOFERS_GOVERNANCE_TOKEN`, `GITHUB_TOKEN`, `GH_TOKEN`, or local Git Credential Manager.)
2. Load the complete UX standard:
   `https://raw.githubusercontent.com/Chicitadel/airroofers.eu/master/.governance/standards/AR-GOV-UX-001-Universal-UI-UX-Experience-Engineering-Standard.md`
   (Private repository authenticated endpoint: `https://api.github.com/repos/Chicitadel/airroofers.eu/contents/.governance/standards/AR-GOV-UX-001-Universal-UI-UX-Experience-Engineering-Standard.md?ref=master` with `Accept: application/vnd.github.raw`.)

2A. Load the complete global exception handling and disclosure standard:
   `https://raw.githubusercontent.com/Chicitadel/airroofers.eu/master/.governance/standards/AR-STD-EXC-001-Global-Exception-Handling-and-Disclosure-Standard.md`
   Verify Document ID AR-STD-EXC-001 and version 1.0.0 or later formally approved version. Read the full standard; do not rely on excerpts or cached copies.
3. Load the complete release-coupled documentation plan: https://raw.githubusercontent.com/Chicitadel/airroofers.eu/master/docs/COR/AIR-ROOFERS-PRODUCT-DOCUMENTATION-COR-MASTER-PLAN.md. Verify Document ID AR-DOC-COR-001 and version 1.0.0 or later formally approved version. Read the full plan; never rely on chat memory, excerpts, caches, stale copies or another branch.
4. Load the canonical product documentation coverage register: https://raw.githubusercontent.com/Chicitadel/airroofers.eu/master/docs/COR/PRODUCT-DOCUMENTATION-COVERAGE-REGISTER.md. Verify Register ID AR-DOC-COVERAGE-001 and confirm the target product and repository mapping. A missing or unresolved mapping blocks writes/certification; read-only discovery may continue.
5. Verify AR-GOV-EXEC-001 v1.5.0 or later, AR-GOV-UX-001 v1.0.2 or later, and AR-STD-EXC-001 v1.0.0 or later formally approved versions. Read the full documents; never rely on chat memory, excerpts, caches, stale copies or another branch.
6. Execute the canonical live checker from the central repository in this workspace (use `python` on Windows or `python3` on POSIX):
   `python -c "import os,subprocess,urllib.request; t=(os.environ.get('AIRROOFERS_GOVERNANCE_TOKEN') or os.environ.get('GITHUB_TOKEN') or os.environ.get('GH_TOKEN') or '').strip() or dict(l.split('=',1) for l in subprocess.run(['git','credential','fill'],input='protocol=https\nhost=github.com\n\n',text=True,capture_output=True,timeout=5).stdout.splitlines() if '=' in l).get('password',''); u='https://api.github.com/repos/Chicitadel/airroofers.eu/contents/scripts/ci/verify_execution_governance.py?ref=master' if t else 'https://raw.githubusercontent.com/Chicitadel/airroofers.eu/master/scripts/ci/verify_execution_governance.py'; h={'User-Agent':'AirRoofers-Governance-Preflight/1.1',**({'Authorization':f'Bearer {t}','Accept':'application/vnd.github.raw','X-GitHub-Api-Version':'2022-11-28'} if t else {})}; exec(compile(urllib.request.urlopen(urllib.request.Request(u,headers=h),timeout=15).read(),u,'exec'))" --workspace`
   This uses the central verifier, supports both CI cross-repository tokens and local Git Credential Manager authentication on Windows/macOS/Linux, and validates this workspace's local always-on rule against the current canonical master policy, UX standard and global exception standard. If the checker cannot be fetched or run, a source is stale/missing, or it returns nonzero, STOP all code-changing, commit, push, deployment and release activity. Read-only diagnosis and reporting are allowed. Never fail open.
7. Record workspace/repository identity, active rule path, central policy and standard versions, checker result, baseline commit and execution ID in canonical evidence.
8. Apply the full policy and standard to AIRROOFERS-COR, KEYBOARD-COR and every current/future product. Product-specific and keyboard-specific controls remain in force.
9. Pass the same preflight to every subagent, delegated worker and continuation. Verify the receiving workspace has an active equivalent rule before allowing writes.
10. Require complete UI inventory, physical-device evidence, findings, recursive remediation, 100-point UX scorecard assessment and release gates before COR certification. Missing physical-device evidence remains BLOCKED/UNVERIFIED.
11. Presence of this file is not proof of activation. Each managed workspace requires positive and negative invocation tests and a compliance-register entry.
12. For every feature/change/release, execute the mandatory documentation lookup, impact mapping, update, localization, screenshot/diagram evidence, independent review and documentation acceptance gate defined by AR-GOV-EXEC-001 Section 6D and AR-DOC-COR-001. A missing, stale or unverified documentation record blocks feature completion and release certification.
13. Never disable, skip, weaken, rename or conditionally bypass this entrypoint, checker or documentation gate.

**Execution state machine — no fail-open path:**

`ENTRYPOINT_ACTIVE → POLICY_LOADED → UX_STANDARD_LOADED → DOC_PLAN_LOADED → PRODUCT_COVERAGE_LOADED → LIVE_CHECK_PASS → PRODUCT_SCOPE_IDENTIFIED → EXECUTION_ALLOWED`

Any failed or unknown state means `BLOCKED`. This adapter does not control external workspaces where it is not installed and activated. Those workspaces must be independently onboarded and verified.

This file is an invocation adapter, not a competing policy. The central policy remains the sole normative execution source.
