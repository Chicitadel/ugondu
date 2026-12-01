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

## Additional qualification-suite defect found during remediation

The newly wired model lifecycle suite exposed an existing test defect: LIFECYCLE-019 measured the line count of the committed live fleet report (3,351 lines) even though its assertions concern the compact offline diagnostic report returned by the test. The offline result was not being persisted, so the test was measuring the unrelated live evidence file.

The test now writes its offline diagnostic report to a temporary directory, validates the expected 50–75-line compact structure there, and removes the temporary directory in a `finally` block. It leaves the candidate-bound live evidence report untouched. The production report serialization and sealed evidence were not modified by this test correction.

This correction is pending a fresh CI execution on the latest PR head.
