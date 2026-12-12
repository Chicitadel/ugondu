#!/usr/bin/env node
/**
 * Fail-closed integrity checks for the universal bootstrap specification bundle.
 * This does not execute cloud operations or certify effective provider permissions.
 */
import fs from "node:fs";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const strict = process.argv.includes("--strict");
const required = [
  ".governance/platform/bootstrap/universal-bootstrap-capabilities.json",
  ".governance/platform/bootstrap/universal-bootstrap-bundle.json",
  ".governance/platform/bootstrap/role-catalog.json",
  ".governance/platform/bootstrap/policy-pack-contract.json",
  ".governance/platform/bootstrap/schemas/universal-bootstrap-bundle.schema.json",
  ".governance/platform/bootstrap/schemas/role-catalog.schema.json",
  ".governance/platform/bootstrap/schemas/policy-pack.schema.json",
  "docs/audit/UNIVERSAL_DEPLOYMENT_RESOURCE_AUTHORIZATION_CATALOGUE_2026-10-26.md",
  "docs/audit/UNIVERSAL_BOOTSTRAP_CLOUD_PROVISIONING_REMEDIATION_2026-10-26.md",
  "docs/governance/ANTIGRAVITY_CHANGE_GUARDRAIL.md",
  "package.json"
];
const errors = [];
const readJson = (relative) => {
  const full = path.join(root, relative);
  if (!fs.existsSync(full)) { errors.push(`MISSING_REQUIRED_ARTIFACT: ${relative}`); return null; }
  try { return JSON.parse(fs.readFileSync(full, "utf8")); }
  catch (e) { errors.push(`INVALID_JSON: ${relative}: ${e.message}`); return null; }
};
const registry = readJson(required[0]);
const bundle = readJson(required[1]);
const roles = readJson(required[2]);
const policy = readJson(required[3]);
const pkg = readJson("package.json");
const schemas = required.filter(p => p.endsWith(".schema.json")).map(readJson);
const namingCatalog = readJson(".governance/platform/bootstrap/resource-naming-profile-catalog.json");
const namingMatrix = readJson(".governance/platform/bootstrap/resource-naming-coverage-matrix.json");
const validateSchema = (value, schema, at = "$") => {
  const issues = [];
  const types = schema?.type === undefined ? [] : (Array.isArray(schema.type) ? schema.type : [schema.type]);
  const matchesType = (v, type) => ({
    object: v !== null && typeof v === "object" && !Array.isArray(v),
    array: Array.isArray(v),
    string: typeof v === "string",
    boolean: typeof v === "boolean",
    integer: Number.isInteger(v),
    number: typeof v === "number" && Number.isFinite(v),
    null: v === null
  })[type] === true;
  if (types.length && !types.some(type => matchesType(value, type))) {
    issues.push(`${at}: expected ${types.join("|")}`);
    return issues;
  }
  if (Object.hasOwn(schema ?? {}, "const") && value !== schema.const) issues.push(`${at}: const mismatch`);
  if (Array.isArray(schema?.required) && value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of schema.required) if (!Object.hasOwn(value, key)) issues.push(`${at}.${key}: required`);
  }
  if (typeof value === "string") {
    if (Number.isInteger(schema?.minLength) && value.length < schema.minLength) issues.push(`${at}: minLength ${schema.minLength}`);
    if (schema?.pattern && !(new RegExp(schema.pattern)).test(value)) issues.push(`${at}: pattern mismatch`);
    if (schema?.format === "date-time" && (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) || Number.isNaN(Date.parse(value)))) issues.push(`${at}: invalid date-time`);
  }
  if (Array.isArray(value)) {
    if (Number.isInteger(schema?.minItems) && value.length < schema.minItems) issues.push(`${at}: minItems ${schema.minItems}`);
    if (schema?.items) value.forEach((item, index) => issues.push(...validateSchema(item, schema.items, `${at}[${index}]`)));
  }
  if (value && typeof value === "object" && !Array.isArray(value)) {
    if (Number.isInteger(schema?.minProperties) && Object.keys(value).length < schema.minProperties) issues.push(`${at}: minProperties ${schema.minProperties}`);
    for (const [key, child] of Object.entries(value)) {
      const childSchema = schema?.properties?.[key];
      if (childSchema) issues.push(...validateSchema(child, childSchema, `${at}.${key}`));
      else if (schema?.additionalProperties === false) issues.push(`${at}.${key}: additional property`);
      else if (schema?.additionalProperties && typeof schema.additionalProperties === "object") {
        issues.push(...validateSchema(child, schema.additionalProperties, `${at}.${key}`));
      }
    }
  }
  return issues;
};

for (const file of required.slice(4)) if (!fs.existsSync(path.join(root, file))) errors.push(`MISSING_REQUIRED_ARTIFACT: ${file}`);


if (bundle && schemas[0]) {
  for (const issue of validateSchema(bundle, schemas[0], "bundle")) errors.push(`BUNDLE_SCHEMA_INVALID: ${issue}`);
}
if (roles && schemas[1]) {
  for (const issue of validateSchema(roles, schemas[1], "roles")) errors.push(`ROLE_SCHEMA_INVALID: ${issue}`);
}
if (bundle) {
  const ids = (bundle.required_package_contents ?? []).map(item => item.id);
  const paths = (bundle.required_package_contents ?? []).map(item => item.path);
  if (new Set(ids).size !== ids.length) errors.push("BUNDLE_MANIFEST_DUPLICATE_ARTIFACT_ID");
  if (new Set(paths).size !== paths.length) errors.push("BUNDLE_MANIFEST_DUPLICATE_ARTIFACT_PATH");
  for (const item of bundle.required_package_contents ?? []) {
    if (typeof item.path !== "string" || item.path.startsWith("/") || item.path.split(/[\\/]/).includes("..")) {
      errors.push(`BUNDLE_MANIFEST_UNSAFE_PATH: ${String(item.path)}`);
    }
  }
}
if (namingCatalog) {
  if (namingCatalog.authority !== "ugondu-deployer") errors.push("RESOURCE_NAMING_AUTHORITY_INVALID");
  if (!Array.isArray(namingCatalog.profiles) || !Array.isArray(namingCatalog.resourceNameExemptions)) errors.push("RESOURCE_NAMING_CATALOG_INVALID");
  const profiles = namingCatalog.profiles ?? [];
  const exemptions = namingCatalog.resourceNameExemptions ?? [];
  const profileIds = profiles.map(item => item.profileId);
  const resourceKeys = [...profiles, ...exemptions].map(item => `${item.provider}:${item.resourceType}`);
  if (new Set(profileIds).size !== profileIds.length) errors.push("RESOURCE_NAMING_DUPLICATE_PROFILE_ID");
  if (new Set(resourceKeys).size !== resourceKeys.length) errors.push("RESOURCE_NAMING_DUPLICATE_RESOURCE_CLASSIFICATION");
  for (const profile of profiles) {
    if (profile.nameAuthority !== "DEPLOYER_ASSIGNED" || profile.immutableAfterCreate !== true) {
      errors.push(`RESOURCE_NAMING_PROFILE_AUTHORITY_INVALID: ${profile.profileId ?? "unknown"}`);
    }
    if (!profile.profileId || !profile.provider || !profile.resourceType || !profile.prefix ||
        !Number.isInteger(profile.maxLength) || profile.maxLength < 18 ||
        !["GLOBAL","ACCOUNT","ACCOUNT_REGION","SUBSCRIPTION","PROJECT","PARENT","CLUSTER","NAMESPACE"].includes(profile.uniquenessScope) ||
        !["LOWER_KEBAB","LOWER_DNS_LABEL","LOWER_ALPHANUMERIC","PRESERVE_CASE"].includes(profile.normalization) ||
        typeof profile.allowedPattern !== "string") {
      errors.push(`RESOURCE_NAMING_PROFILE_INVALID: ${profile.profileId ?? "unknown"}`);
      continue;
    }
    try {
      new RegExp(profile.allowedPattern);
      if (!profile.allowedPattern.startsWith("^") || !profile.allowedPattern.endsWith("$")) {
        errors.push(`RESOURCE_NAMING_PATTERN_NOT_ANCHORED: ${profile.profileId}`);
      }
    } catch { errors.push(`RESOURCE_NAMING_PATTERN_INVALID: ${profile.profileId}`); }
  }
  if (!namingMatrix || namingMatrix.authority !== "ugondu-deployer" || !Array.isArray(namingMatrix.entries)) {
    errors.push("RESOURCE_NAMING_COVERAGE_MATRIX_INVALID");
  } else {
    const profileMap = new Map(profiles.map(p => [`${p.provider}:${p.resourceType}`, p]));
    const exemptionMap = new Map(exemptions.map(e => [`${e.provider}:${e.resourceType}`, e]));
    const matrixKeys = new Set();
    for (const entry of namingMatrix.entries) {
      const key = `${entry.provider}:${entry.resourceType}`;
      if (matrixKeys.has(key)) errors.push(`RESOURCE_NAMING_MATRIX_DUPLICATE:${key}`);
      matrixKeys.add(key);
      if (entry.classification === "DEPLOYER_PROFILE") {
        const matched = profileMap.get(key);
        if (!matched || matched.profileId !== entry.profileId || matched.uniquenessScope !== entry.uniquenessScope) {
          errors.push(`RESOURCE_NAMING_MATRIX_PROFILE_MISMATCH:${key}`);
        }
      } else if (entry.classification === "EXPLICIT_EXEMPTION") {
        const matched = exemptionMap.get(key);
        if (!matched || matched.authority !== entry.exemptionAuthority) {
          errors.push(`RESOURCE_NAMING_MATRIX_EXEMPTION_MISMATCH:${key}`);
        }
      } else {
        errors.push(`RESOURCE_NAMING_MATRIX_CLASSIFICATION_INVALID:${key}`);
      }
    }
    for (const key of [...profileMap.keys(), ...exemptionMap.keys()]) {
      if (!matrixKeys.has(key)) errors.push(`RESOURCE_NAMING_CATALOG_UNREPRESENTED_IN_MATRIX:${key}`);
    }
    for (const providerKey of Object.keys(registry?.providers ?? {})) {
      if (!namingMatrix.provider_summary?.[providerKey] || ![...matrixKeys].some(k => k.startsWith(`${providerKey}:`))) {
        errors.push(`RESOURCE_NAMING_MATRIX_PROVIDER_UNCOVERED:${providerKey}`);
      }
    }
  }
}
if (bundle) {
  if (!["specification-bundle-runtime-integration-required","permission-closure-and-role-isolation-implementation-in-progress"].includes(bundle.status)) errors.push("BUNDLE_STATUS_UNEXPECTED");
  if (bundle.bundle_invariants?.permission_closure_before_client_handoff !== true) errors.push("PERMISSION_CLOSURE_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.deployer_owns_resource_naming !== true) errors.push("DEPLOYER_NAMING_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.atomic_name_reservation_before_apply !== true) errors.push("ATOMIC_NAME_RESERVATION_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.never_rename_existing_resources_automatically !== true) errors.push("NO_AUTOMATIC_RENAME_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.policy_documents_must_be_partitioned_by_logical_role !== true) errors.push("ROLE_POLICY_ISOLATION_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.fail_closed !== true) errors.push("BUNDLE_FAIL_CLOSED_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.bootstrap_runtime_dependencies_must_be_manifested !== true) errors.push("BOOTSTRAP_RUNTIME_DEPENDENCY_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.ambiguous_provider_create_must_preserve_reservation !== true) errors.push("AMBIGUOUS_CREATE_RESERVATION_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.bootstrap_cli_uses_direct_bootstrap_entrypoints !== true) errors.push("BOOTSTRAP_CLI_DIRECT_ENTRYPOINT_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.bootstrap_build_uses_scoped_workspace_configs !== true) errors.push("BOOTSTRAP_SCOPED_BUILD_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.bootstrap_cli_verifies_bundle_before_loading_runtime !== true) errors.push("BOOTSTRAP_PRELOAD_SIGNATURE_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.bootstrap_build_runs_only_after_signature_verification !== true) errors.push("BOOTSTRAP_BUILD_SIGNATURE_ORDER_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.bundle_artifact_sort_is_locale_independent !== true) errors.push("BUNDLE_DIGEST_SORT_INVARIANT_MISSING");
  if (bundle.bundle_invariants?.bootstrap_cli_enforces_required_runtime_dependency_set !== true) errors.push("BOOTSTRAP_REQUIRED_RUNTIME_SET_INVARIANT_MISSING");
  const manifestPaths = new Set((bundle.required_package_contents ?? []).filter(item => item.required).map(item => item.path));
  for (const [entrypointId, entrypointPath] of Object.entries(bundle.entrypoints ?? {})) {
    if (!manifestPaths.has(entrypointPath)) errors.push(`BUNDLE_ENTRYPOINT_NOT_MANIFESTED: ${entrypointId}`);
  }
  for (const dependencyPath of [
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
]) if (!manifestPaths.has(dependencyPath)) errors.push(`BOOTSTRAP_RUNTIME_DEPENDENCY_NOT_MANIFESTED: ${dependencyPath}`);
  for (const item of bundle.required_package_contents ?? []) {
    if (item.required && !fs.existsSync(path.join(root, item.path))) errors.push(`MANIFEST_ARTIFACT_MISSING: ${item.path}`);
  }
  if (!Array.isArray(bundle.execution_order) || !bundle.execution_order.includes("validate-policy-semantics-and-boundaries")) errors.push("EXECUTION_ORDER_INCOMPLETE");
}
if (registry) {
  if (registry.task_id !== "UG-UPLM-BOOTSTRAP-UNIVERSAL-001") errors.push("TASK_ID_MISMATCH");
  if (registry.governance?.fail_closed !== true || registry.bootstrap_contract?.authority_gap_code !== "AUTHORITY_GAP") errors.push("REGISTRY_SECURITY_CONTRACT_INVALID");
  if (!Array.isArray(registry.lifecycle) || registry.lifecycle.length < 8) errors.push("LIFECYCLE_INCOMPLETE");
  if (!registry.providers || Object.keys(registry.providers).length < 7) errors.push("PROVIDER_CATALOGUE_INCOMPLETE");
}
if (roles) {
  const byId = new Map((roles.roles ?? []).map(x => [x.role_id, x]));
  for (const id of ["bootstrap_authority","runner_base","execution_role","observer_verifier"]) if (!byId.has(id)) errors.push(`REQUIRED_ROLE_MISSING: ${id}`);
  for (const [id, role] of byId) if (!role.purpose || !role.scope || !Array.isArray(role.constraints) || role.constraints.length === 0) errors.push(`ROLE_CONTRACT_INCOMPLETE: ${id}`);
  if (byId.get("runner_base")?.may_mutate_cloud_workloads !== false) errors.push("RUNNER_BASE_MUST_NOT_MUTATE_WORKLOADS_BY_DEFAULT");
  if (byId.get("execution_role")?.may_mutate_cloud_workloads !== true) errors.push("EXECUTION_ROLE_CONTRACT_INVALID");
}
if (policy) {
  for (const key of ["policy_pack_required_fields","target_scope_required_fields","generation_pipeline","coverage_model","policy_safety_invariants","required_outputs"]) if (!(key in policy)) errors.push(`POLICY_CONTRACT_FIELD_MISSING: ${key}`);
  for (const key of ["administrator_access_default","wildcard_action_default","wildcard_resource_default","self_escalation","arbitrary_pass_role","success_without_readback","success_on_permission_denial"]) if (policy.policy_safety_invariants?.[key] !== false) errors.push(`POLICY_INVARIANT_NOT_FALSE: ${key}`);
  if (policy.coverage_model?.missing_mapping_behavior !== "AUTHORITY_GAP") errors.push("UNKNOWN_PERMISSION_MAPPING_MUST_FAIL_CLOSED");
}
if (schemas.some(schema => schema && schema.$schema !== "https://json-schema.org/draft/2020-12/schema")) errors.push("SCHEMA_DRAFT_MISMATCH");
if (schemas.some(schema => schema && (!schema.type || !schema.properties || !Array.isArray(schema.required)))) errors.push("SCHEMA_STRUCTURE_INVALID");
if (pkg && (pkg.scripts?.["bootstrap:validate"] !== "node scripts/bootstrap/validate-bundle.mjs")) errors.push("PACKAGE_VALIDATION_SCRIPT_MISSING");

if (errors.length) {
  console.error("UNIVERSAL BOOTSTRAP BUNDLE: FAIL");
  errors.forEach(e => console.error(" - " + e));
  process.exitCode = 1;
} else {
  console.log("UNIVERSAL BOOTSTRAP BUNDLE: PASS — structural and cross-artifact integrity only");
  console.log(`Required baseline files checked: ${required.length}`);
  console.log(`Required manifest artifacts checked: ${bundle.required_package_contents.filter(item => item.required).length}`);
  console.log("Bundle and role catalogue JSON Schema validation: PASS");
  console.log("Manifest uniqueness/path and resource-naming catalogue checks: PASS");
  console.log(`Provider definitions: ${Object.keys(registry.providers).length}`);
  console.log(`Logical role definitions: ${roles.roles.length}`);
  console.log(`Policy lifecycle stages: ${policy.generation_pipeline.length}`);
  if (strict) {
    console.error("STRICT QUALIFICATION: NOT PASSED — this script does not test runtime adapters, effective IAM, or live deployments.");
    process.exitCode = 2;
  } else console.log("Qualification status remains specification-only until runtime tests and target-bound physical receipts exist.");
}
