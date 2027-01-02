# Air Roofers Repository Governance Instructions

All changes in this repository inherit fail-closed Air Roofers central governance from `Chicitadel/airroofers.eu@master`.

- Authoritative entrypoint: `.agent/rules/airroofers-universal-execution-governance.md` and `AGENTS.md`.
- Preserve accepted code, interfaces, tests, and data contracts; evaluate reuse-first before writing new code.
- Any high-risk churn, weakened test, or control-path change requires a freshly updated, substantive `.governance/change-control/CHANGE-IMPACT.md`.
- Pin all GitHub Actions in governance workflows to immutable 40-character commit SHAs. Never use `continue-on-error: true` on mandatory gates.
- Do not push directly to `main`. Independent review via `.github/CODEOWNERS` (`@OlimpusCoder`) and exact-head passing CI are required before merge.
