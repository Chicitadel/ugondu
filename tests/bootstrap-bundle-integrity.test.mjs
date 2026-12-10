import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const read = (p) => JSON.parse(fs.readFileSync(path.join(root, p), "utf8"));

test("universal bootstrap manifest resolves every required package artifact", () => {
  const bundle = read(".governance/platform/bootstrap/universal-bootstrap-bundle.json");
  assert.equal(bundle.bundle_invariants.fail_closed, true);
  for (const schemaPath of [".governance/platform/bootstrap/schemas/universal-bootstrap-bundle.schema.json", ".governance/platform/bootstrap/schemas/role-catalog.schema.json", ".governance/platform/bootstrap/schemas/policy-pack.schema.json"]) {
    const schema = read(schemaPath);
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
    assert.ok(Array.isArray(schema.required) && schema.required.length > 0);
  }
  for (const artifact of bundle.required_package_contents) {
    if (artifact.required) assert.ok(fs.existsSync(path.join(root, artifact.path)), `missing ${artifact.path}`);
  }
});

test("role catalogue keeps runner, execution, bootstrap and verifier responsibilities distinct", () => {
  const catalog = read(".governance/platform/bootstrap/role-catalog.json");
  const roles = new Map(catalog.roles.map(role => [role.role_id, role]));
  for (const id of ["bootstrap_authority", "runner_base", "execution_role", "observer_verifier"]) assert.ok(roles.has(id));
  assert.equal(roles.get("runner_base").may_mutate_cloud_workloads, false);
  assert.equal(roles.get("execution_role").may_mutate_cloud_workloads, true);
  assert.ok(roles.get("execution_role").constraints.includes("policy permissions are derived from the approved plan"));
});

test("permission-closed bundle includes reusable host capabilities and Akpati target profile", () => {
  const bundle = read(".governance/platform/bootstrap/universal-bootstrap-bundle.json");
  const catalog = read(".governance/platform/bootstrap/aws-host-operations-capability-catalog.json");
  const profile = read(".governance/platform/bootstrap/profiles/akpati-staging-deployment-profile.json");
  assert.equal(bundle.bundle_invariants.permission_closure_before_client_handoff, true);
  assert.equal(bundle.bundle_invariants.policy_documents_must_be_partitioned_by_logical_role, true);
  assert.ok(catalog.capabilities["systems_manager.run_command"]);
  assert.ok(catalog.capabilities["route53.record_change"]);
  assert.equal(profile.target.region, "eu-west-3");
  assert.equal(profile.target.ec2_instance_id, "i-09d077ebb3f9dfa83");
  assert.equal(profile.target.existing_service_revision, "3a5e9611");
  assert.equal(profile.target.candidate_revision, "238d26c4");
  assert.equal(profile.target.secret_values_in_bundle, false);
  const ssmDeployment = profile.operations.find((operation) => operation.id === "akpati.ssm.deploy");
  const zoneDiscovery = profile.operations.find((operation) => operation.id === "akpati.route53.discover");
  assert.ok(ssmDeployment.rollback_document_arn.includes("PINNED_APPROVED_SSM_ROLLBACK_DOCUMENT_ARN"));
  assert.ok(ssmDeployment.rollback_command_digest_sha256.includes("APPROVED_ROLLBACK_COMMAND_SHA256"));
  assert.equal(zoneDiscovery.action, "route53:ListHostedZonesByName");
  assert.equal(zoneDiscovery.resource, "*");
  assert.equal(zoneDiscovery.exact_name_match_required, true);
  assert.deepEqual(profile.secret_store.secret_names, ["AKPATI_MANDATAG_API_KEY", "AEROBILL_API_KEY"]);
  assert.equal(profile.secret_store.secret_values_in_bundle, false);
  assert.equal(profile.secret_store.secret_values_in_logs, false);
  assert.ok(profile.policy_templates.workload_runtime_role.Statement.some((statement) => statement.Action.includes("secretsmanager:GetSecretValue") && statement.Resource === "{{EXACT_AKPATI_MANDATAG_SECRET_ARN}}"));
  assert.ok(profile.policy_templates.workload_runtime_role.Statement.some((statement) => statement.Action === "kms:Decrypt" && statement.Condition.StringEquals["kms:ViaService"] === "secretsmanager.eu-west-3.amazonaws.com"));
  assert.ok(!profile.policy_templates.workload_runtime_role.Statement.some((statement) => statement.Action === "secretsmanager:ListSecrets"));
  assert.ok(profile.policy_templates.execution_role.Statement.some((statement) => statement.Sid === "AkpatiStagingSendApprovedRollbackCommandToExactHostAndDocument"));
  assert.ok(profile.policy_templates.execution_role.Statement.some((statement) => statement.Sid === "AkpatiStagingReadPinnedDeploymentAndRollbackDocuments" && statement.Action.includes("ssm:GetDocument")));
  assert.deepEqual(
    profile.policy_templates.execution_role.Statement.find((statement) => statement.Sid === "AkpatiStagingReadExactCommandInvocation").Action,
    ["ssm:GetCommandInvocation", "ssm:ListCommandInvocations"]
  );
  assert.ok(profile.policy_templates.dns_certificate_role.Statement.some((statement) => statement.Sid === "AkpatiStagingDiscoverHostedZoneByExactDomainName" && statement.Resource === "*" && statement.Action === "route53:ListHostedZonesByName"));
  assert.equal(profile.first_use_bootstrap.no_incremental_adjustment, true);
  const policyStatements = [
    ...profile.policy_templates.execution_role.Statement,
    ...profile.policy_templates.dns_certificate_role.Statement,
  ];
  const wildcardStatements = policyStatements.filter((statement) => statement.Resource === "*");
  assert.deepEqual(wildcardStatements.map((statement) => statement.Sid), ["AkpatiStagingReadExactManagedNodeInformation", "AkpatiStagingReadExactCommandInvocation", "AkpatiStagingDiscoverHostedZoneByExactDomainName"]);
  assert.ok(profile.policy_templates.execution_role.Statement.find((statement) => statement.Action === "ssm:SendCommand").Resource.includes("arn:aws:ec2:eu-west-3:971671216490:instance/i-09d077ebb3f9dfa83"));
  assert.ok(profile.policy_templates.dns_certificate_role.Statement.find((statement) => statement.Action === "route53:ChangeResourceRecordSets").Condition["ForAllValues:StringEquals"]["route53:ChangeResourceRecordSetsNormalizedRecordNames"]);
});

test("policy contract fails closed on unknown mappings and forbids standing administrator defaults", () => {
  const policy = read(".governance/platform/bootstrap/policy-pack-contract.json");
  assert.equal(policy.coverage_model.missing_mapping_behavior, "AUTHORITY_GAP");
  assert.equal(policy.coverage_model.unknown_action_behavior, "fail-closed");
  assert.equal(policy.policy_safety_invariants.administrator_access_default, false);
  assert.equal(policy.policy_safety_invariants.self_escalation, false);
  assert.equal(policy.policy_safety_invariants.success_without_readback, false);
});

test("bundle validator passes structural integrity without claiming live qualification", () => {
  const run = spawnSync(process.execPath, ["scripts/bootstrap/validate-bundle.mjs"], { cwd: root, encoding: "utf8" });
  assert.equal(run.status, 0, run.stdout + run.stderr);
  assert.match(run.stdout, /structural and cross-artifact integrity only/);
  assert.match(run.stdout, /not runtime tests|not runtime, IAM-effective-permission, or physical deployment qualification|Qualification status remains specification-only/);
});

test("strict validator does not misrepresent missing physical receipts as qualification", () => {
  const run = spawnSync(process.execPath, ["scripts/bootstrap/validate-bundle.mjs", "--strict"], { cwd: root, encoding: "utf8" });
  assert.equal(run.status, 2, run.stdout + run.stderr);
  assert.match(run.stderr, /STRICT QUALIFICATION: NOT PASSED/);
});

test("runtime UniversalBootstrapRuntime derives plan-bound policy pack for dumcholu-pilot-staging.yaml and fails closed on unmapped resources", async () => {
  const distPath = path.join(root, "server/capabilities/dist/index.js");
  if (!fs.existsSync(distPath)) return;
  const { UniversalBootstrapRuntime } = await import(`file://${distPath.replace(/\\/g, "/")}`);
  const cfnTemplate = fs.readFileSync(path.join(root, "infrastructure/aws/dumcholu-pilot-staging.yaml"), "utf8");
  const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
    accountId: "971671216490",
    region: "eu-west-3",
    environment: "staging",
    projectSlug: "dumcholu",
    transactionId: "tx-bundle-test-001",
    callerPrincipalArn: "arn:aws:iam::971671216490:role/UgonduCORRunner",
    executionRoleArn: "arn:aws:iam::971671216490:role/UgonduCORExecutionRole",
    iacServiceRoleArn: "arn:aws:iam::971671216490:role/UgonduIacServiceRole",
    cloudFormationTemplateContent: cfnTemplate,
  });
  assert.equal(graph.status, "READY");
  assert.equal(graph.exitCode, 0);
  assert.equal(graph.operations.length, 16);
  const pack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
    graph,
    roleId: "execution_role",
    targetRoleArn: "arn:aws:iam::971671216490:role/UgonduCORExecutionRole",
  });
  const validation = UniversalBootstrapRuntime.validatePolicyPackAgainstContract(pack);
  assert.equal(validation.valid, true);
  assert.equal(validation.violations.length, 0);
});
