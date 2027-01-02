# Air Roofers Governance Pointer

Follow [AGENTS.md](AGENTS.md) and [.agent/rules/airroofers-universal-execution-governance.md](.agent/rules/airroofers-universal-execution-governance.md) without exception.

- Run live canonical preflight (`--workspace`) before state-changing work.
- Never bypass hooks, CI checks, change-impact freshness, SHA-pinned workflow actions, or deployment admission verification.
- Missing, stale, or failing governance checks mean `BLOCKED` — STOP and report read-only diagnostics only.
