# Air Roofers Repository Governance Instructions

All changes in this repository inherit fail-closed Air Roofers central governance from `Chicitadel/airroofers.eu@master`.

- Authoritative entrypoint: `.agent/rules/airroofers-universal-execution-governance.md` and `AGENTS.md`.
- Mandatory baseline: `AR-GOV-EXEC-001` v1.8.0+, `AR-GOV-REV-001` v1.0.0+, `AR-GOV-UGSP-001` v1.0.0+, `AR-GOV-UX-001` v1.1.1+, `AR-STD-EXC-001` v1.0.0+, `AR-DOC-COR-001` v1.0.0+, `AR-DOC-COVERAGE-001`, and `AR-GOV-UIR-001`.
- Preserve accepted code, interfaces, tests, and data contracts; evaluate reuse-first before writing new code.
- Any high-risk churn, weakened test, or control-path change requires a freshly updated, substantive `.governance/change-control/CHANGE-IMPACT.md`.
- Every PR approval requires substantive, exact-head, independent `AR-GOV-REV-001` review evidence; empty approvals and `BLOCKER`/`CRITICAL` waivers fail closed.
- Pin all GitHub Actions in governance workflows to immutable 40-character commit SHAs. Never use `continue-on-error: true` on mandatory gates.
- Do not push directly to `main`. Independent review via `.github/CODEOWNERS` (`@OlimpusCoder`) and exact-head passing CI are required before merge.
