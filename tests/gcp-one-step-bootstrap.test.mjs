import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { buildPlan, executePlan, parseArgs, validateConfig } from "../scripts/bootstrap/gcp-one-step-bootstrap.mjs";

const cliPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../scripts/bootstrap/gcp-one-step-bootstrap.mjs");

const base = { project: "ugondu-staging-512906", region: "europe-west1", githubRepo: "Chicitadel/ugondu", pool: "ugondu-github", provider: "github-oidc", serviceAccount: "ugondu-bootstrap", mode: "plan" };

test("GCP bootstrap plan is target-bound, repo-restricted and does not grant workload roles", () => {
  const plan = buildPlan(base);
  assert.equal(plan.provider, "gcp");
  assert.equal(plan.project_id, base.project);
  assert.equal(plan.identity.attribute_condition, "assertion.repository == 'Chicitadel/ugondu'");
  assert.deepEqual(plan.role_grants, []);
  assert.equal(plan.invariants.no_project_owner_or_editor_grants, true);
  assert.ok(plan.enable_apis.includes("sts.googleapis.com"));
  assert.match(plan.plan_digest, /^[a-f0-9]{64}$/);
});

test("plan digest remains identical between plan and apply invocation", () => {
  const planDigest = buildPlan({ ...base, mode: "plan" }).plan_digest;
  const applyDigest = buildPlan({ ...base, mode: "apply", approvedDigest: planDigest }).plan_digest;
  assert.equal(planDigest, applyDigest);
});

test("rejects invalid project, repository and WIF resource identifiers", () => {
  assert.throws(() => validateConfig({ ...base, project: "Bad_Project" }), /INVALID_GCP_PROJECT_ID/);
  assert.throws(() => validateConfig({ ...base, githubRepo: "someone else's repo" }), /INVALID_GITHUB_REPOSITORY/);
  assert.throws(() => validateConfig({ ...base, pool: "../pool" }), /INVALID_WIF_RESOURCE_ID/);
});

test("argument parser requires values and rejects unknown switches", () => {
  assert.throws(() => parseArgs(["--project"]), /MISSING_VALUE/);
  assert.throws(() => parseArgs(["--magic"]), /UNKNOWN_ARGUMENT/);
  assert.equal(parseArgs(["--project", base.project, "--github-repo", base.githubRepo, "--apply"]).mode, "apply");
});

test("apply requires exact plan digest before invoking any provider command", () => {
  let calls = 0;
  const plan = buildPlan({ ...base, mode: "apply", approvedDigest: "wrong" });
  assert.throws(() => executePlan({ ...base, mode: "apply", approvedDigest: "wrong" }, plan, () => { calls++; return ""; }), /PLAN_DIGEST_APPROVAL_REQUIRED/);
  assert.equal(calls, 0);
});

test("active project mismatch fails before any mutation", () => {
  let calls = 0;
  const plan = buildPlan({ ...base, mode: "apply" });
  const runner = (args) => {
    calls++;
    if (args[0] === "config") return "another-project";
    return "";
  };
  assert.throws(() => executePlan({ ...base, mode: "apply", approvedDigest: plan.plan_digest }, plan, runner), /ACTIVE_GCLOUD_PROJECT_MISMATCH/);
  assert.equal(calls, 1);
});

test("refuses to attach federation to an existing service account with project grants", () => {
  const c = { ...base, mode: "apply" };
  const plan = buildPlan(c);
  const pool = `projects/123456789/locations/global/workloadIdentityPools/${c.pool}`;
  const provider = `${pool}/providers/${c.provider}`;
  const saEmail = `${c.serviceAccount}@${c.project}.iam.gserviceaccount.com`;
  const calls = [];
  const runner = (args) => {
    calls.push(args);
    if (args[0] === "config") return c.project;
    if (args[0] === "auth") return "operator@example.com";
    if (args[0] === "projects" && args[1] === "describe") return "123456789";
    if (args[0] === "iam" && args[1] === "workload-identity-pools" && args[2] === "list") return pool;
    if (args[0] === "iam" && args[1] === "workload-identity-pools" && args[2] === "providers" && args[3] === "list") return provider;
    if (args[0] === "iam" && args[1] === "service-accounts" && args[2] === "list") return saEmail;
    if (args[0] === "projects" && args[1] === "get-iam-policy") return JSON.stringify({ bindings: [{ role: "roles/editor", members: [`serviceAccount:${saEmail}`] }] });
    return "";
  };
  assert.throws(() => executePlan({ ...c, approvedDigest: plan.plan_digest }, plan, runner), /EXISTING_SERVICE_ACCOUNT_HAS_PROJECT_GRANTS/);
  assert.equal(calls.some(args => args.includes("add-iam-policy-binding")), false);
});

test("mocked bootstrap succeeds only after API, pool, provider and IAM read-back", () => {
  const c = { ...base, mode: "apply" };
  const plan = buildPlan(c);
  const pool = `projects/123456789/locations/global/workloadIdentityPools/${c.pool}`;
  const principal = `principalSet://iam.googleapis.com/${pool}/attribute.repository/${c.githubRepo}`;
  const calls = [];
  const runner = (args) => {
    calls.push(args);
    if (args[0] === "config") return c.project;
    if (args[0] === "auth") return "operator@example.com";
    if (args[0] === "projects" && args[1] === "describe") return "123456789";
    if (args[0] === "iam" && args[1] === "workload-identity-pools" && args[2] === "list") return "";
    if (args[0] === "iam" && args[1] === "workload-identity-pools" && args[2] === "providers" && args[3] === "list") return "";
    if (args[0] === "iam" && args[1] === "service-accounts" && args[2] === "list") return "";
    if (args[0] === "services" && args[1] === "list") return ["iam.googleapis.com", "iamcredentials.googleapis.com", "cloudresourcemanager.googleapis.com", "serviceusage.googleapis.com", "sts.googleapis.com"].join("\n");
    if (args[0] === "iam" && args[1] === "workload-identity-pools" && args[2] === "describe") return JSON.stringify({ name: pool });
    if (args[0] === "iam" && args[1] === "workload-identity-pools" && args[2] === "providers" && args[3] === "describe") return JSON.stringify({ attributeCondition: `assertion.repository == '${c.githubRepo}'`, attributeMapping: { "attribute.repository": "assertion.repository" } });
    if (args[0] === "iam" && args[1] === "service-accounts" && args[2] === "get-iam-policy") return JSON.stringify({ bindings: [{ role: "roles/iam.workloadIdentityUser", members: [principal] }] });
    return "";
  };
  const receipt = executePlan({ ...c, approvedDigest: plan.plan_digest }, plan, runner);
  assert.equal(receipt.status, "BOOTSTRAP_VERIFIED");
  assert.deepEqual(receipt.role_grants, []);
  assert.ok(calls.some(args => args.includes("add-iam-policy-binding")));
});

test("spawned GCP bootstrap CLI executes --help, --plan, and fail-closed error reporting across Windows and POSIX (UG-UX-CLI-001)", () => {
  const helpRes = spawnSync(process.execPath, [cliPath, "--help"], { encoding: "utf8" });
  assert.equal(helpRes.status, 0, helpRes.stderr);
  assert.match(helpRes.stdout, /Ugondu GCP bootstrap/);

  const planRes = spawnSync(process.execPath, [cliPath, "--project", base.project, "--github-repo", base.githubRepo, "--region", base.region], { encoding: "utf8" });
  assert.equal(planRes.status, 0, planRes.stderr);
  const planObj = JSON.parse(planRes.stdout);
  assert.equal(planObj.project_id, base.project);
  assert.match(planObj.plan_digest, /^[a-f0-9]{64}$/);

  const badRes = spawnSync(process.execPath, [cliPath, "--project", "INVALID"], { encoding: "utf8" });
  assert.equal(badRes.status, 1);
  assert.match(badRes.stderr, /INVALID_GCP_PROJECT_ID/);
});

test("spawned operator bootstrap CLIs execute through symlinked or NTFS-junction directories (UG-UX-CLI-004)", () => {
  const scriptsDir = path.dirname(cliPath);
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "ugondu-cli-link-"));
  const linkedScriptsDir = path.join(tmpRoot, "bootstrap-link");
  try {
    fs.symlinkSync(scriptsDir, linkedScriptsDir, process.platform === "win32" ? "junction" : "dir");
    for (const [scriptName, expectedPattern] of [
      ["gcp-one-step-bootstrap.mjs", /Ugondu GCP bootstrap/],
      ["aws-root-bootstrap.mjs", /Ugondu AWS ROOT_BOOTSTRAP/],
      ["pack-standalone-bundle.mjs", /Usage: npm run bootstrap:pack/],
    ]) {
      const res = spawnSync(process.execPath, [path.join(linkedScriptsDir, scriptName), "--help"], { encoding: "utf8" });
      assert.equal(res.status, 0, `${scriptName} failed via symlink/junction: ${res.stderr}`);
      assert.match(res.stdout, expectedPattern);
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});
