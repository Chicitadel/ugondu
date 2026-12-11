import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'scripts/bootstrap/aws-root-bootstrap.mjs');

test('mutating CLI forces detached bundle signature and external trust-anchor verification', () => {
  const source = readFileSync(cli, 'utf8');
  assert.match(source, /UGONDU_REQUIRE_BUNDLE_SIGNATURE = 'true'/);
  assert.match(source, /UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM/);
  assert.match(source, /UGONDU_BOOTSTRAP_SIGNATURE_BASE64/);
});

test('AWS root bootstrap CLI loads only the direct compiled bootstrap entrypoints', () => {
  const source = readFileSync(cli, 'utf8');
  assert.ok(source.includes('createRequire(import.meta.url)'));
  assert.ok(source.includes('server/capabilities/dist/continuity'));
  assert.ok(source.includes('RootBootstrapEngine.js'));
  assert.ok(source.includes('AwsCliRootBootstrapTransport.js'));
  assert.ok(!source.includes("import('@ugondu/capabilities')"));
});

test('AWS root bootstrap CLI help is available without loading AWS runtime', () => {
  const result = spawnSync(process.execPath, [cli, '--help'], { cwd: root, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Ugondu AWS ROOT_BOOTSTRAP/);
  assert.match(result.stdout, /root-dynamodb-encryption-key-policy-sha256/);
  assert.match(result.stdout, /AWS CLI default credential chain/);
  assert.doesNotMatch(result.stdout, /--access-key|--secret-key|--session-token/);
});

test('AWS root bootstrap CLI refuses to run without the complete target and six approved policy digests', () => {
  const result = spawnSync(process.execPath, [cli], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      UGONDU_ROOT_BOOTSTRAP_ACCOUNT_ID: '',
      UGONDU_ROOT_BOOTSTRAP_REGION: '',
      UGONDU_ROOT_BOOTSTRAP_ENVIRONMENT: '',
      UGONDU_ROOT_BOOTSTRAP_ORGANIZATION_NAMESPACE: '',
      UGONDU_ROOT_BOOTSTRAP_CALLER_PRINCIPAL_ARN: '',
      UGONDU_ROOT_BOOTSTRAP_POLICY_ARN: '',
      UGONDU_ROOT_BOOTSTRAP_TRANSACTION_ID: '',
      UGONDU_ROOT_BOOTSTRAP_POLICY_SHA256: '',
      UGONDU_ROOT_BOOTSTRAP_CALLER_ACTIVATION_POLICY_SHA256: '',
      UGONDU_ROOT_BOOTSTRAP_CALLER_PROVISIONER_POLICY_SHA256: '',
      UGONDU_ROOT_BOOTSTRAP_TRUST_POLICY_SHA256: '',
      UGONDU_ROOT_BOOTSTRAP_SIGNING_KEY_POLICY_SHA256: '',
      UGONDU_ROOT_BOOTSTRAP_DYNAMODB_ENCRYPTION_KEY_POLICY_SHA256: '',
    },
  });
  assert.equal(result.status, 2);
  assert.match(result.stderr, /ROOT_BOOTSTRAP_CLI_REQUIRED_INPUTS_MISSING/);
  assert.doesNotMatch(result.stderr, /ROOT_BOOTSTRAP_CLI_FAILED/);
});

test('AWS root bootstrap CLI rejects credential-bearing and unknown arguments before runtime import', () => {
  for (const arg of ['--access-key', '--secret-key', '--session-token', '--aws-secret-access-key']) {
    const result = spawnSync(process.execPath, [cli, arg, 'not-a-secret'], {
      cwd: root,
      encoding: 'utf8',
    });
    assert.equal(result.status, 2, `${arg}: ${result.stderr}`);
    assert.match(result.stderr, /ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR/);
    assert.match(result.stderr, /Unsupported option/);
  }
});

test('AWS root bootstrap CLI recover-expired-lease mode enforces required attestation and positive fencing generation', () => {
  const missingRes = spawnSync(process.execPath, [cli, '--mode', 'recover-expired-lease'], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(missingRes.status, 2);
  assert.match(missingRes.stderr, /ROOT_BOOTSTRAP_CLI_REQUIRED_INPUTS_MISSING/);
  assert.match(missingRes.stderr, /--operator-attestation/);

  const badGenRes = spawnSync(process.execPath, [
    cli,
    '--mode', 'recover-expired-lease',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--expected-stale-lease-token', 'a'.repeat(64),
    '--expected-fencing-generation', '0',
    '--operator-attestation', 'Confirmed prior worker PID and STS session terminated',
    '--recovery-reason', 'INC-2026-12-11',
  ], {
    cwd: root,
    encoding: 'utf8',
  });
  assert.equal(badGenRes.status, 2);
  assert.match(badGenRes.stderr, /--expected-fencing-generation must be a positive integer/);
});


test('AWS root bootstrap verifies the detached signature before scoped build and module loading', () => {
  const source = readFileSync(cli, 'utf8');
  assert.ok(source.includes('cryptoVerify('));
  assert.ok(source.includes('ROOT_BOOTSTRAP_CLI_SOURCE_MISMATCH'));
  const verifyCall = source.indexOf('verifyDetachedBundleSignatureBeforeLoad(rootDir);');
  const buildCall = source.indexOf('runScopedBootstrapBuild(rootDir);');
  const loadCall = source.indexOf('= loadBootstrapClasses(rootDir);');
  assert.ok(verifyCall >= 0 && buildCall > verifyCall && loadCall > buildCall);
});


test('AWS root bootstrap preflight requires every critical runtime dependency in the signed manifest', () => {
  const source = readFileSync(cli, 'utf8');
  assert.ok(source.includes('BUNDLE_CRITICAL_RUNTIME_DEPENDENCY_UNMANIFESTED'));
  assert.ok(source.includes('server/capabilities/src/continuity/PermissionClosureEngine.ts'));
  assert.ok(source.includes('server/shared/locales/zh.json'));
});
