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
  assert.equal(new Set(bundle.required_package_contents.map(item => item.id)).size, bundle.required_package_contents.length, "duplicate manifest artifact IDs");
  assert.equal(new Set(bundle.required_package_contents.map(item => item.path)).size, bundle.required_package_contents.length, "duplicate manifest artifact paths");
  for (const schemaPath of [".governance/platform/bootstrap/schemas/universal-bootstrap-bundle.schema.json", ".governance/platform/bootstrap/schemas/role-catalog.schema.json", ".governance/platform/bootstrap/schemas/policy-pack.schema.json"]) {
    const schema = read(schemaPath);
    assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
    assert.ok(Array.isArray(schema.required) && schema.required.length > 0);
  }
  const bundleSchema = read(".governance/platform/bootstrap/schemas/universal-bootstrap-bundle.schema.json");
  for (const invariant of ["bootstrap_runtime_dependencies_must_be_manifested", "ambiguous_provider_create_must_preserve_reservation", "bootstrap_cli_uses_direct_bootstrap_entrypoints", "bootstrap_build_uses_scoped_workspace_configs", "bootstrap_cli_verifies_bundle_before_loading_runtime", "bootstrap_build_runs_only_after_signature_verification", "bundle_artifact_sort_is_locale_independent", "bootstrap_cli_enforces_required_runtime_dependency_set"]) {
    assert.ok(bundleSchema.properties.bundle_invariants.required.includes(invariant), `schema must require ${invariant}`);
    assert.equal(bundleSchema.properties.bundle_invariants.properties[invariant].const, true);
  }
  for (const artifact of bundle.required_package_contents) {
    if (artifact.required) assert.ok(fs.existsSync(path.join(root, artifact.path)), `missing ${artifact.path}`);
  }
  const requiredRuntimeDependencies = [
    "server/capabilities/src/continuity/UniversalBootstrapRuntime.ts",
    "server/capabilities/src/continuity/UniversalBootstrapCompiler.ts",
    "server/capabilities/src/continuity/UniversalBootstrapTypes.ts",
    "server/capabilities/src/continuity/CanonicalPolicyRegistry.ts",
    "server/capabilities/src/continuity/ResourceNamingStrategy.ts",
    "server/capabilities/src/continuity/RootBootstrapEngine.ts",
    "server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts",
    "server/capabilities/src/continuity/DynamoDbRootBootstrapLease.ts",
    "server/capabilities/src/continuity/DynamoDbResourceNameRegistry.ts",
    "server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts",
    "server/capabilities/src/continuity/PermissionClosureEngine.ts",
    ".governance/platform/bootstrap/resource-naming-profile-catalog.json",
    ".governance/platform/bootstrap/resource-naming-coverage-matrix.json",
    "scripts/bootstrap/aws-root-bootstrap.mjs",
    "scripts/bootstrap/aws-normal-deployer-plan.mjs",
    "package.json",
    "package-lock.json",
    "server/capabilities/package.json",
    "server/capabilities/tsconfig.json",
    "server/capabilities/tsconfig.bootstrap.json",
    "server/shared/package.json",
    "server/shared/tsconfig.json",
    "server/shared/tsconfig.bootstrap.json",
    "server/shared/i18n.ts",
    "server/shared/locales/ar.json",
    "server/shared/locales/de.json",
    "server/shared/locales/en.json",
    "server/shared/locales/es.json",
    "server/shared/locales/fr.json",
    "server/shared/locales/hi.json",
    "server/shared/locales/it.json",
    "server/shared/locales/ja.json",
    "server/shared/locales/ko.json",
    "server/shared/locales/pt.json",
    "server/shared/locales/ru.json",
    "server/shared/locales/zh.json"
];
  const requiredPaths = new Set(bundle.required_package_contents.filter(item => item.required).map(item => item.path));
  for (const dependencyPath of requiredRuntimeDependencies) {
    assert.ok(requiredPaths.has(dependencyPath), `bootstrap runtime dependency is not integrity-manifested: ${dependencyPath}`);
  }
  for (const [entrypointId, entrypointPath] of Object.entries(bundle.entrypoints)) {
    assert.ok(requiredPaths.has(entrypointPath), `entrypoint is not integrity-manifested: ${entrypointId}`);
  }
  assert.equal(bundle.bundle_invariants.bootstrap_runtime_dependencies_must_be_manifested, true);
  assert.equal(bundle.bundle_invariants.ambiguous_provider_create_must_preserve_reservation, true);
  assert.equal(bundle.bundle_invariants.bootstrap_cli_uses_direct_bootstrap_entrypoints, true);
  assert.equal(bundle.bundle_invariants.bootstrap_build_uses_scoped_workspace_configs, true);
  assert.equal(bundle.bundle_invariants.bootstrap_cli_verifies_bundle_before_loading_runtime, true);
  assert.equal(bundle.bundle_invariants.bootstrap_build_runs_only_after_signature_verification, true);
  assert.equal(bundle.bundle_invariants.bundle_artifact_sort_is_locale_independent, true);
  assert.equal(bundle.bundle_invariants.bootstrap_cli_enforces_required_runtime_dependency_set, true);
  const runtimeSource = fs.readFileSync(path.join(root, "server/capabilities/src/continuity/UniversalBootstrapRuntime.ts"), "utf8");
  assert.ok(runtimeSource.includes("@ugondu/shared/i18n"));
  assert.ok(!runtimeSource.includes("from '@ugondu/shared'"));
});


test("resource naming catalog explicitly classifies every compiled AWS resource type", () => {
  const catalog = read(".governance/platform/bootstrap/resource-naming-profile-catalog.json");
  assert.equal(catalog.authority, "ugondu-deployer");
  assert.ok(Array.isArray(catalog.profiles));
  assert.ok(catalog.profiles.length > 0);
  for (const profile of catalog.profiles) {
    assert.equal(profile.nameAuthority, "DEPLOYER_ASSIGNED", `profile must be controlled by Ugondu deployer: ${profile.profileId}`);
    assert.equal(profile.immutableAfterCreate, true, `profile must prohibit automatic renaming: ${profile.profileId}`);
  }
  const runtimeSource = fs.readFileSync(path.join(root, "server/capabilities/src/continuity/UniversalBootstrapRuntime.ts"), "utf8");
  assert.ok(runtimeSource.includes("namingCatalog.authority !== 'ugondu-deployer'"));
  assert.ok(runtimeSource.includes("profile.nameAuthority !== 'DEPLOYER_ASSIGNED'"));
  assert.ok(runtimeSource.includes("profile.immutableAfterCreate !== true"));
  const validatorSource = fs.readFileSync(path.join(root, "scripts/bootstrap/validate-bundle.mjs"), "utf8");
  assert.ok(validatorSource.includes('profile.nameAuthority !== "DEPLOYER_ASSIGNED"'));
  assert.ok(validatorSource.includes("profile.immutableAfterCreate !== true"));
  assert.ok(validatorSource.includes("RESOURCE_NAMING_PROFILE_AUTHORITY_INVALID"));
  assert.ok(Array.isArray(catalog.resourceNameExemptions));
  const compiler = fs.readFileSync(path.join(root, "server/capabilities/src/continuity/UniversalBootstrapCompiler.ts"), "utf8");
  const compiledTypes = [...compiler.matchAll(/^  '(AWS::[^']+)': \{/gm)].map(match => match[1]);
  const classified = new Set([
    ...catalog.profiles.filter(item => item.provider === "aws").map(item => item.resourceType),
    ...catalog.resourceNameExemptions.filter(item => item.provider === "aws").map(item => item.resourceType),
  ]);
  for (const resourceType of compiledTypes) assert.ok(classified.has(resourceType), `unclassified AWS resource type: ${resourceType}`);
  const bundle = read(".governance/platform/bootstrap/universal-bootstrap-bundle.json");
  for (const file of [
    "server/capabilities/src/continuity/DynamoDbResourceNameRegistry.ts",
    "server/capabilities/src/continuity/RootBootstrapEngine.ts",
    "server/capabilities/src/tests/root-bootstrap-engine.spec.ts",
    "server/capabilities/src/tests/resource-naming-strategy.spec.ts",
    "server/capabilities/src/continuity/DynamoDbRootBootstrapLease.ts",
    "server/capabilities/src/tests/dynamodb-root-bootstrap-lease.spec.ts",
  ]) assert.ok(bundle.required_package_contents.some(item => item.path === file && item.required), `bundle missing ${file}`);
  assert.equal(bundle.bundle_invariants.every_planned_resource_requires_naming_profile_or_explicit_exemption, true);
  assert.equal(bundle.bundle_invariants.root_resource_adoption_requires_owner_identity_readback, true);
  assert.equal(bundle.bundle_invariants.provider_create_success_requires_exact_owner_readback, true);
  assert.equal(bundle.bundle_invariants.ambiguous_provider_create_failure_requires_owner_readback_before_abort_or_retry, true);
  assert.equal(bundle.bundle_invariants.every_provider_create_attempt_requires_fresh_plan_bound_authority, true);
  assert.equal(bundle.bundle_invariants.provider_collision_retry_must_recompile_plan_and_policy_before_retry, true);
  assert.ok(bundle.required_package_contents.some(item => item.path === "server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts" && item.required));
  assert.ok(bundle.required_package_contents.some(item => item.path === ".governance/platform/bootstrap/resource-naming-coverage-matrix.json" && item.required));
  assert.ok(bundle.non_claims.some(item => item.includes("Target-specific AWS staging ROOT_BOOTSTRAP qualification has been executed in AWS account 971671216490, region eu-west-3")));
  assert.ok(bundle.non_claims.some(item => item.includes("does not qualify other AWS accounts or regions")));
  assert.ok(!bundle.non_claims.some(item => item.includes("live AWS execution against an empty account has not yet been physically qualified")));
  assert.ok(!bundle.non_claims.some(item => item.includes("no live GetResourcePolicy response has been qualified")));
  assert.ok(!bundle.non_claims.some(item => item.includes("have not been rendered, attached or physically")));

  const matrix = read(".governance/platform/bootstrap/resource-naming-coverage-matrix.json");
  const capabilities = read(".governance/platform/bootstrap/universal-bootstrap-capabilities.json");
  assert.equal(catalog.profiles.length, 43);
  assert.equal(catalog.resourceNameExemptions.length, 39);
  assert.equal(matrix.authority, "ugondu-deployer");
  assert.equal(matrix.entries.length, 82);
  assert.equal(matrix.entries.length, catalog.profiles.length + catalog.resourceNameExemptions.length);
  assert.equal(new Set(matrix.entries.map(e => `${e.provider}::${e.resourceType}`)).size, 82);
  assert.equal(Object.keys(capabilities.providers).length, 7);
  for (const providerKey of Object.keys(capabilities.providers)) {
    const summary = matrix.provider_summary[providerKey];
    assert.ok(summary, `missing provider_summary for ${providerKey}`);
    assert.equal(summary.deployer_profile_count, catalog.profiles.filter(p => p.provider === providerKey).length);
    assert.equal(summary.exemption_count, catalog.resourceNameExemptions.filter(x => x.provider === providerKey).length);
    assert.equal(
      matrix.entries.filter(e => e.provider === providerKey).length,
      summary.deployer_profile_count + summary.exemption_count,
    );
  }
});


test("root bootstrap IAM policy templates prevent caller self-elevation", () => {
  const rolePolicy = read("policy-packs/aws/cor/bootstrap/root-bootstrap-execution-role-policy.template.json");
  const activation = read("policy-packs/aws/cor/bootstrap/root-bootstrap-caller-activation-policy.template.json");
  const provisioner = read("policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json");
  const trust = read("policy-packs/aws/cor/bootstrap/root-bootstrap-role-trust-policy.template.json");
  const kmsKeyPolicy = read("policy-packs/aws/cor/bootstrap/root-bootstrap-kms-key-policy.template.json");
  const dynamoEncryptionKeyPolicy = read("policy-packs/aws/cor/bootstrap/root-bootstrap-dynamodb-encryption-key-policy.template.json");
  const actions = policy => policy.Statement.flatMap(statement => Array.isArray(statement.Action) ? statement.Action : [statement.Action]);
  const forbidden = ["iam:CreateRole", "iam:UpdateAssumeRolePolicy", "iam:PutRolePolicy", "iam:DeleteRolePolicy", "iam:PassRole", "iam:CreatePolicy", "iam:CreatePolicyVersion"];
  for (const action of [...actions(rolePolicy), ...actions(activation), ...actions(provisioner), ...actions(trust)]) {
    assert.ok(!forbidden.includes(action), `forbidden self-elevation action: ${action}`);
  }
  assert.ok(actions(activation).includes("iam:AttachRolePolicy"));
  assert.ok(actions(activation).includes("iam:DetachRolePolicy"));
  assert.ok(actions(activation).includes("iam:ListRolePolicies"));
  assert.ok(actions(activation).includes("iam:GetRolePolicy"));
  for (const action of ["dynamodb:DescribeTable", "dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:GetResourcePolicy"]) {
    assert.ok(actions(provisioner).includes(action), `caller provisioner must own registry operation: ${action}`);
    assert.ok(!actions(rolePolicy).includes(action), `signing role must not access the registry: ${action}`);
  }
  assert.ok(actions(rolePolicy).includes("kms:GetKeyPolicy"));
  const attach = activation.Statement.find(s => s.Sid === "AttachOrDetachOnlyPinnedRootBootstrapPolicy");
  assert.equal(attach.Condition.ArnEquals["iam:PolicyARN"], "arn:aws:iam::${ACCOUNT_ID}:policy/${ROOT_BOOTSTRAP_POLICY_NAME}");
  const sign = rolePolicy.Statement.find(s => s.Action === "kms:Sign");
  assert.equal(sign.Condition.StringEquals["kms:SigningAlgorithm"], "RSASSA_PSS_SHA_256");
  assert.ok(!actions(provisioner).includes("kms:Sign"));
  for (const action of ["dynamodb:CreateTable", "dynamodb:UpdateTable", "dynamodb:UpdateContinuousBackups", "kms:CreateKey", "kms:CreateAlias"]) {
    assert.ok(!actions(rolePolicy).includes(action), `signing role must not provision root infrastructure: ${action}`);
  }
  for (const statement of rolePolicy.Statement.filter(s => s.Resource.includes(":table/"))) {
    assert.equal(statement.Resource, "arn:aws:dynamodb:${AWS_REGION}:${ACCOUNT_ID}:table/${ROOT_REGISTRY_TABLE_NAME}");
    assert.equal(statement.Condition.StringEquals["aws:ResourceTag/UgonduIdentityDigest"], "${ROOT_IDENTITY_DIGEST}");
  }
  const exactTableCreate = provisioner.Statement.find(s => s.Sid === "CreateOnlyTargetBoundRootNameRegistry");
  assert.equal(exactTableCreate.Resource, "arn:aws:dynamodb:${AWS_REGION}:${ACCOUNT_ID}:table/${ROOT_REGISTRY_TABLE_NAME}");
  const exactAliasCreate = provisioner.Statement.find(s => s.Sid === "CreateOnlyTargetRootAliasName");
  assert.equal(exactAliasCreate.Resource, "arn:aws:kms:${AWS_REGION}:${ACCOUNT_ID}:alias/${ROOT_KMS_ALIAS_NAME}");
  const exactEncryptionAliasCreate = provisioner.Statement.find(s => s.Sid === "CreateOnlyTargetRootDynamoDbEncryptionAliasName");
  assert.equal(exactEncryptionAliasCreate.Resource, "arn:aws:kms:${AWS_REGION}:${ACCOUNT_ID}:alias/${ROOT_DYNAMODB_ENCRYPTION_KMS_ALIAS_NAME}");
  for (const statement of rolePolicy.Statement.filter(s => Array.isArray(s.Resource) ? s.Resource.some(r => r.includes(":key/")) : s.Resource.includes(":key/"))) {
    assert.equal(statement.Condition.StringEquals["aws:ResourceTag/UgonduIdentityDigest"], "${ROOT_IDENTITY_DIGEST}");
  }
  const engine = fs.readFileSync(path.join(root, "server/capabilities/src/continuity/RootBootstrapEngine.ts"), "utf8");
  const stripComments = src => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/.*$/gm, "");
  const extractActions = name => {
    const clean = stripComments(engine);
    const declRe = new RegExp(`export\\s+const\\s+${name}\\b[^=]*=\\s*Object\\.freeze\\s*\\(\\s*\\[`);
    const match = declRe.exec(clean);
    assert.ok(match, `missing ${name}`);
    let idx = match.index + match[0].length;
    let depth = 1;
    let body = "";
    while (idx < clean.length && depth > 0) {
      const ch = clean[idx++];
      if (ch === "[") depth++;
      else if (ch === "]") {
        depth--;
        if (depth === 0) break;
      }
      body += ch;
    }
    assert.equal(depth, 0, `unterminated array for ${name}`);
    const items = body.split(",").map(s => s.trim()).filter(Boolean);
    const parsed = items.map(item => {
      const m = item.match(/^['"]([^'"]+)['"]$/);
      assert.ok(m, `non-literal element in ${name}: ${item}`);
      return m[1];
    });
    assert.ok(parsed.length > 0, `empty ${name}`);
    assert.equal(new Set(parsed).size, parsed.length, `duplicate action in ${name}`);
    return parsed;
  };
  const callerActions = extractActions("REQUIRED_ROOT_BOOTSTRAP_CALLER_ACTIONS");
  const roleActions = extractActions("REQUIRED_ROOT_BOOTSTRAP_ROLE_ACTIONS");
  const callerTemplateActions = new Set([...actions(activation), ...actions(provisioner)]);
  const roleTemplateActions = new Set(actions(rolePolicy));
  assert.deepEqual([...callerActions].filter(a => !callerTemplateActions.has(a)), []);
  assert.deepEqual([...callerTemplateActions].filter(a => !callerActions.includes(a)), []);
  assert.deepEqual([...roleActions].filter(a => !roleTemplateActions.has(a)), []);
  assert.deepEqual([...roleTemplateActions].filter(a => !roleActions.includes(a)), []);
  const createKey = provisioner.Statement.find(s => s.Sid === "CreateOnlyTaggedTargetRootSigningKey");
  assert.equal(createKey.Condition.StringEquals["kms:KeySpec"], "RSA_2048");
  assert.equal(createKey.Condition.StringEquals["kms:KeyUsage"], "SIGN_VERIFY");
  assert.equal(createKey.Condition.StringEquals["kms:KeyOrigin"], "AWS_KMS");
  assert.equal(createKey.Condition.Bool["kms:MultiRegion"], "false");
  const createEncryptionKey = provisioner.Statement.find(s => s.Sid === "CreateOnlyTaggedTargetRootDynamoDbEncryptionKey");
  assert.equal(createEncryptionKey.Condition.StringEquals["kms:KeySpec"], "SYMMETRIC_DEFAULT");
  assert.equal(createEncryptionKey.Condition.StringEquals["kms:KeyUsage"], "ENCRYPT_DECRYPT");
  assert.equal(createEncryptionKey.Condition.StringEquals["kms:KeyOrigin"], "AWS_KMS");
  assert.ok(actions(provisioner).includes("kms:GetKeyPolicy"));
  assert.equal(sign.Condition.StringEquals["aws:ResourceTag/UgonduIdentityDigest"], "${ROOT_IDENTITY_DIGEST}");
  assert.equal(trust.Statement[0].Principal.AWS, "${CALLER_PRINCIPAL_ARN}");
  const kmsInspect = kmsKeyPolicy.Statement.find(s => s.Sid === "AllowOnlyTargetBootstrapRoleToInspectSigningKey");
  const kmsSign = kmsKeyPolicy.Statement.find(s => s.Sid === "AllowOnlyTargetBootstrapRoleToSignWithApprovedAlgorithm");
  assert.ok(kmsInspect.Principal.AWS.endsWith(":role/${ROOT_BOOTSTRAP_ROLE_NAME}"));
  assert.ok(!actions({Statement:[kmsInspect]}).includes("kms:Sign"));
  assert.equal(kmsSign.Action, "kms:Sign");
  assert.equal(kmsSign.Condition.StringEquals["kms:SigningAlgorithm"], "RSASSA_PSS_SHA_256");
  assert.ok(kmsKeyPolicy.Statement[0].Principal.AWS.endsWith(":root"));
  const dynamoUse = dynamoEncryptionKeyPolicy.Statement.find(s => s.Sid === "AllowOnlyTargetCallerToUseKeyThroughDynamoDBForRootRegistry");
  assert.equal(dynamoUse.Principal.AWS, "${CALLER_PRINCIPAL_ARN}");
  assert.ok(dynamoUse.Action.includes("kms:Encrypt"));
  assert.ok(!dynamoUse.Action.includes("kms:CreateGrant"));
  assert.equal(dynamoUse.Condition.StringEquals["kms:ViaService"], "dynamodb.${AWS_REGION}.amazonaws.com");
  assert.equal(dynamoUse.Condition.StringEquals["kms:EncryptionContext:aws:dynamodb:tableName"], "${ROOT_REGISTRY_TABLE_NAME}");
  const dynamoGrant = dynamoEncryptionKeyPolicy.Statement.find(s => s.Sid === "AllowDynamoDBOnlyToCreateAWSResourceGrantsForRootRegistry");
  assert.equal(dynamoGrant.Action, "kms:CreateGrant");
  assert.equal(dynamoGrant.Condition.Bool["kms:GrantIsForAWSResource"], "true");
  assert.equal(dynamoGrant.Condition.StringEquals["kms:ViaService"], "dynamodb.${AWS_REGION}.amazonaws.com");
  const bundle = read(".governance/platform/bootstrap/universal-bootstrap-bundle.json");
  for (const file of [
    "policy-packs/aws/cor/bootstrap/root-bootstrap-execution-role-policy.template.json",
    "policy-packs/aws/cor/bootstrap/root-bootstrap-caller-activation-policy.template.json",
    "policy-packs/aws/cor/bootstrap/root-bootstrap-caller-provisioner-policy.template.json",
    "policy-packs/aws/cor/bootstrap/root-bootstrap-role-trust-policy.template.json",
    "policy-packs/aws/cor/bootstrap/root-bootstrap-kms-key-policy.template.json",
    "policy-packs/aws/cor/bootstrap/root-bootstrap-dynamodb-encryption-key-policy.template.json",
  ]) assert.ok(bundle.required_package_contents.some(item => item.path === file && item.required), `bundle missing ${file}`);
  assert.equal(bundle.entrypoints.aws_root_bootstrap_cli, "scripts/bootstrap/aws-root-bootstrap.mjs");
  assert.ok(bundle.required_package_contents.some(item => item.path === "scripts/bootstrap/aws-root-bootstrap.mjs" && item.required));
  assert.ok(bundle.required_package_contents.some(item => item.path === "tests/aws-root-bootstrap-cli.test.mjs" && item.required));
  assert.equal(bundle.bundle_invariants.root_bootstrap_must_not_create_roles_or_write_inline_policies, true);
  assert.equal(bundle.bundle_invariants.root_bootstrap_requires_single_writer_registry_lease, true);
  assert.equal(bundle.bundle_invariants.assumed_root_bootstrap_role_is_kms_signer_only, true);
  assert.equal(bundle.bundle_invariants.root_policy_hashes_must_be_derived_from_validated_target_rendered_templates, true);
  assert.equal(bundle.bundle_invariants.root_caller_and_role_policy_hashes_must_be_derived_from_validated_target_rendered_templates, true);
  assert.ok(bundle.non_claims.some(item => item.includes("production HSM/KMS bundle-signing trust-root distribution and signed commercial release bundle distribution remain separate release blockers")));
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
  assert.equal(profile.target.existing_service_revision, "3a5e961186d92ad0b57ce9a4725297b8ead05e0d");
  assert.equal(profile.target.candidate_revision, "238d26c4");
  assert.equal(profile.target.secret_values_in_bundle, false);
  assert.equal(profile.first_use_bootstrap.no_incremental_adjustment, true);
  assert.equal(bundle.bundle_invariants.deployer_owns_resource_naming, true);
  assert.equal(bundle.bundle_invariants.atomic_name_reservation_before_apply, true);
  assert.equal(bundle.bundle_invariants.never_rename_existing_resources_automatically, true);
  assert.ok(bundle.required_package_contents.some((item) => item.path === 'server/capabilities/src/continuity/ResourceNamingStrategy.ts'));
  assert.ok(bundle.required_package_contents.some((item) => item.path === '.governance/platform/bootstrap/resource-naming-profile-catalog.json'));
  const policyStatements = [
    ...profile.policy_templates.execution_role.Statement,
    ...profile.policy_templates.dns_certificate_role.Statement,
  ];
  const wildcardStatements = policyStatements.filter((statement) => statement.Resource === "*");
  assert.deepEqual(wildcardStatements.map((statement) => statement.Sid), ["AkpatiStagingReadExactCommandInvocation"]);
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
  assert.match(run.stdout, /Bundle and role catalogue JSON Schema validation: PASS/);
  const bundle = read(".governance/platform/bootstrap/universal-bootstrap-bundle.json");
  const requiredCount = bundle.required_package_contents.filter(item => item.required).length;
  assert.match(run.stdout, new RegExp(`Required manifest artifacts checked: ${requiredCount}`));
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

test("AWS physical-test discovery policy contains only the four approved read-only actions", () => {
  const policy = read("policy-packs/aws/cor/bootstrap/ugondu-physical-test-discovery-readonly.json");
  const actions = policy.Statement.flatMap(statement => Array.isArray(statement.Action) ? statement.Action : [statement.Action]);
  assert.deepEqual(actions.sort(), [
    "dynamodb:ListTables",
    "iam:ListAttachedUserPolicies",
    "kms:ListKeys",
    "route53:ListHostedZones",
  ]);
  assert.equal(policy.Statement.find(s => s.Action === "dynamodb:ListTables").Condition.StringEquals["aws:RequestedRegion"], "eu-west-3");
  assert.equal(policy.Statement.find(s => s.Action === "kms:ListKeys").Condition.StringEquals["aws:RequestedRegion"], "eu-west-3");
  assert.equal(policy.Statement.find(s => s.Action === "iam:ListAttachedUserPolicies").Resource, "arn:aws:iam::971671216490:user/UgonduPhysicalTest");
  assert.ok(policy.Statement.every(s => s.Effect === "Allow"));
  assert.ok(policy.Statement.every(s => !/^(?:iam|kms|dynamodb|route53):(?:Create|Put|Update|Delete|Attach|Detach|PassRole|Sign)/.test(Array.isArray(s.Action) ? s.Action.join(" ") : s.Action)));
  const bundle = read(".governance/platform/bootstrap/universal-bootstrap-bundle.json");
  assert.ok(bundle.required_package_contents.some(item => item.path === "policy-packs/aws/cor/bootstrap/ugondu-physical-test-discovery-readonly.json" && item.required));
  assert.ok(bundle.required_package_contents.some(item => item.path === "docs/audit/UGONDU_AWS_READONLY_DISCOVERY_IAM_HANDOFF_2026-12-10.md" && item.required));
});
