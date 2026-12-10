import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

test("UpmExecutionGate blocks APPLY when permission closure proof is missing, unclosed, or digest-mismatched", async () => {
  const gatePath = path.join(root, "server/engine-core/dist/upm/policy-gate.js");
  if (!fs.existsSync(gatePath)) return;
  const { UpmExecutionGate } = await import(`file://${gatePath.replace(/\\/g, "/")}`);

  assert.throws(
    () => UpmExecutionGate.assertPermissionClosureBeforeApply(undefined, "abc"),
    /PERMISSION_CLOSURE_REQUIRED_BEFORE_APPLY/
  );
  assert.throws(
    () =>
      UpmExecutionGate.assertPermissionClosureBeforeApply(
        { closureId: "c1", status: "AUTHORITY_GAP", planDigest: "a".repeat(64), executionIrHash: "b".repeat(64), roleIsolationVerified: true, operationCoveragePercent: 100 },
        "a".repeat(64)
      ),
    /PERMISSION_CLOSURE_NOT_CLOSED/
  );
  assert.throws(
    () =>
      UpmExecutionGate.assertPermissionClosureBeforeApply(
        { closureId: "c1", status: "CLOSED", planDigest: "a".repeat(64), roleIsolationVerified: true, operationCoveragePercent: 100, lifecycleStageCoveragePercent: 100, namingReservationVerified: true, effectiveIamReadbackVerified: true },
        "b".repeat(64)
      ),
    /PERMISSION_CLOSURE_PLAN_DIGEST_MISMATCH/
  );
  assert.throws(
    () =>
      UpmExecutionGate.assertPermissionClosureBeforeApply(
        { closureId: "c1", status: "CLOSED", planDigest: "a".repeat(64), roleIsolationVerified: true, operationCoveragePercent: 100, lifecycleStageCoveragePercent: 100, namingReservationVerified: true, effectiveIamReadbackVerified: true }
      ),
    /PERMISSION_CLOSURE_EXPECTED_PLAN_DIGEST_REQUIRED/
  );
  assert.doesNotThrow(() =>
    UpmExecutionGate.assertPermissionClosureBeforeApply(
      { closureId: "c1", status: "CLOSED", planDigest: "a".repeat(64), roleIsolationVerified: true, operationCoveragePercent: 100, lifecycleStageCoveragePercent: 100, namingReservationVerified: true, effectiveIamReadbackVerified: true },
      "a".repeat(64)
    )
  );
});
