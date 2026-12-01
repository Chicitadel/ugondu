# Ugondu COR final-signing failure — 2026-12-01

## Scope and evidence

- Product: Ugondu — Universal Delivery Operating System.
- Candidate: `80b394d0b73c87baf0ac44ff4c6fc76e7c40c47e`.
- Evidence-only commit: `5500544814ee52ca45663bd313ce40b1cb3d8a3f`.
- Failed release attempt: [GitHub Actions run 46649070690](https://github.com/Chicitadel/ugondu/actions/runs/46649070690).
- The run verified candidate-bound evidence freshness and completed independent COR finalization successfully.
- AWS Physical Qualification Gate passed, including tagged-session verification, effective-permission reconciliation, physical certification, Fargate certification, and residual-resource cleanup.

## Confirmed failure

The `Sign final COR authority` step failed with:

```text
COR BLOCKED: trusted COR_PUBLIC_KEY is required
```

The workflow passed `COR_SIGNING_KEY` to `scripts/cor-signer.js` but omitted `COR_PUBLIC_KEY`. The preceding trust-root verifier had both keys and passed, so this was a step-scoped environment wiring defect, not evidence that the stored key pair was mismatched.

The final release gate correctly failed because the signing step is mandatory.

## Remediation in this change

1. Pass both `secrets.COR_SIGNING_KEY` and `secrets.COR_PUBLIC_KEY` to the final signer step.
2. Add a regression assertion that the final signer receives both keys.
3. Add an explicit COR workflow step invoking `node --test tests/qualification/model-lifecycle-qualification.test.js`. The previous `cor.yml` did not invoke this qualification suite by name.
4. Add workflow-contract tests for the explicit lifecycle test step and signer key wiring.

## Verification status

- Existing run 46649070690: AWS physical gate passed; COR final signing failed; final release gate failed. It is not a COR certification.
- This remediation is submitted for CI verification. It must not be considered verified until the new workflow-contract tests, model lifecycle suite, and a fresh explicitly opted-in `cor.yml` run all pass through final signature generation and the final release gate.
- No secret values are included in this record.
