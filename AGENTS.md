# Air Roofers Governance Entrypoint (Cross-Tool Standard)

This repository inherits **fail-closed** Air Roofers central governance (`AR-GOV-EXEC-001` v1.8.0+, `AR-GOV-REV-001` v1.0.0+, `AR-GOV-UGSP-001` v1.0.0+, `AR-GOV-UX-001` v1.1.1+, `AR-STD-EXC-001` v1.0.0+, `AR-DOC-COR-001` v1.0.0+, `AR-DOC-COVERAGE-001`, and `AR-GOV-UIR-001`).

1. Read `.agent/rules/airroofers-universal-execution-governance.md`.
2. Before any code-changing, commit, push, deployment, or release action, run the canonical live preflight (`--workspace` mode) against `Chicitadel/airroofers.eu@master`.
3. Before pushing or opening a pull request against `main`, verify preservation and anti-bypass controls; any high-risk churn, weakened test, or control-path change requires a freshly updated, substantive `.governance/change-control/CHANGE-IMPACT.md`.
4. Every PR approval requires substantive, exact-head, independent `AR-GOV-REV-001` review evidence (`verify_review_evidence.py` + `collect_review_evidence.py`); empty approvals and `BLOCKER`/`CRITICAL` waivers fail closed.
5. Direct commits/pushes to `main`, bypass flags (`--no-verify`, `--skip-*`), `continue-on-error: true` on mandatory gates, and unpinned GitHub Actions are strictly prohibited.
6. Missing, stale, unreachable, or failing governance checks mean `BLOCKED` — STOP and report read-only diagnostics only.
