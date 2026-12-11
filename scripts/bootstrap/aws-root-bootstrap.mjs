#!/usr/bin/env node
import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { constants as cryptoConstants, createHash, verify as cryptoVerify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDir, '../..');
const require = createRequire(import.meta.url);

function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  const record = value;
  return '{' + Object.keys(record).sort().map(key => JSON.stringify(key) + ':' + canonicalJson(record[key])).join(',') + '}';
}

function resolveBundleArtifactPath(rootDir, relativePath) {
  if (typeof relativePath !== 'string' || !relativePath.trim() || path.isAbsolute(relativePath) ||
      relativePath.split(/[\\/]/).includes('..')) {
    throw new Error('BUNDLE_MANIFEST_PATH_UNSAFE');
  }
  const fullPath = path.resolve(rootDir, relativePath);
  const relative = path.relative(rootDir, fullPath);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('BUNDLE_MANIFEST_PATH_UNSAFE');
  }
  return fullPath;
}

export function verifyDetachedBundleSignatureBeforeLoad(rootDir) {
  const publicKeyPem = process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM || '';
  if (!publicKeyPem.trim()) throw new Error('BUNDLE_TRUST_ANCHOR_MISSING');
  const bundlePath = path.join(rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.json');
  const bundleRaw = readFileSync(bundlePath, 'utf8');
  const bundle = JSON.parse(bundleRaw);
  if (!Array.isArray(bundle.required_package_contents) || bundle.required_package_contents.length === 0) {
    throw new Error('BUNDLE_MANIFEST_CONTENTS_INVALID');
  }
  const artifactIds = new Set();
  const artifactPaths = new Set();
  const artifactDigests = [];
  for (const item of bundle.required_package_contents) {
    if (!item || typeof item.id !== 'string' || !item.id.trim() ||
        typeof item.path !== 'string' || typeof item.required !== 'boolean' ||
        typeof item.purpose !== 'string' || !item.purpose.trim()) {
      throw new Error('BUNDLE_MANIFEST_ARTIFACT_INVALID');
    }
    const normalizedPath = item.path.replace(/\\/g, '/');
    if (artifactIds.has(item.id) || artifactPaths.has(normalizedPath)) {
      throw new Error('BUNDLE_MANIFEST_DUPLICATE_ARTIFACT');
    }
    artifactIds.add(item.id);
    artifactPaths.add(normalizedPath);
    const artifactPath = resolveBundleArtifactPath(rootDir, item.path);
    if (item.required) {
      if (!existsSync(artifactPath)) throw new Error('BUNDLE_MANIFEST_ARTIFACT_MISSING:' + item.path);
      const digest = createHash('sha256').update(readFileSync(artifactPath)).digest('hex');
      artifactDigests.push({ path: item.path, sha256: digest });
    }
  }
  artifactDigests.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const requiredPaths = new Set(artifactDigests.map(item => item.path));
  if (!bundle.entrypoints || typeof bundle.entrypoints !== 'object' || Array.isArray(bundle.entrypoints)) {
    throw new Error('BUNDLE_ENTRYPOINTS_INVALID');
  }
  for (const [entrypointId, entrypointPath] of Object.entries(bundle.entrypoints)) {
    if (typeof entrypointPath !== 'string' || !requiredPaths.has(entrypointPath.replace(/\\/g, '/'))) {
      throw new Error('BUNDLE_ENTRYPOINT_NOT_MANIFESTED:' + entrypointId);
    }
    resolveBundleArtifactPath(rootDir, entrypointPath);
  }
  const requiredBootstrapArtifacts = [
    'server/capabilities/src/continuity/UniversalBootstrapRuntime.ts',
    'server/capabilities/src/continuity/UniversalBootstrapCompiler.ts',
    'server/capabilities/src/continuity/UniversalBootstrapTypes.ts',
    'server/capabilities/src/continuity/CanonicalPolicyRegistry.ts',
    'server/capabilities/src/continuity/ResourceNamingStrategy.ts',
    'server/capabilities/src/continuity/RootBootstrapEngine.ts',
    'server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts',
    'server/capabilities/src/continuity/DynamoDbRootBootstrapLease.ts',
    'server/capabilities/src/continuity/DynamoDbResourceNameRegistry.ts',
    'server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts',
    'server/capabilities/src/continuity/PermissionClosureEngine.ts',
    '.governance/platform/bootstrap/resource-naming-profile-catalog.json',
    'scripts/bootstrap/aws-root-bootstrap.mjs',
    'package.json',
    'package-lock.json',
    'server/capabilities/package.json',
    'server/capabilities/tsconfig.json',
    'server/capabilities/tsconfig.bootstrap.json',
    'server/shared/package.json',
    'server/shared/tsconfig.json',
    'server/shared/tsconfig.bootstrap.json',
    'server/shared/i18n.ts',
    'server/shared/locales/ar.json',
    'server/shared/locales/de.json',
    'server/shared/locales/en.json',
    'server/shared/locales/es.json',
    'server/shared/locales/fr.json',
    'server/shared/locales/hi.json',
    'server/shared/locales/it.json',
    'server/shared/locales/ja.json',
    'server/shared/locales/ko.json',
    'server/shared/locales/pt.json',
    'server/shared/locales/ru.json',
    'server/shared/locales/zh.json',
  ];
  for (const requiredPath of requiredBootstrapArtifacts) {
    if (!requiredPaths.has(requiredPath)) throw new Error('BUNDLE_CRITICAL_RUNTIME_DEPENDENCY_UNMANIFESTED:' + requiredPath);
  }
  const requiredInvariants = [
    'bootstrap_runtime_dependencies_must_be_manifested',
    'ambiguous_provider_create_must_preserve_reservation',
    'bootstrap_cli_uses_direct_bootstrap_entrypoints',
    'bootstrap_build_uses_scoped_workspace_configs',
    'bootstrap_cli_verifies_bundle_before_loading_runtime',
    'bootstrap_build_runs_only_after_signature_verification',
    'bundle_artifact_sort_is_locale_independent',
    'bootstrap_cli_enforces_required_runtime_dependency_set',
  ];
  for (const invariant of requiredInvariants) {
    if (bundle.bundle_invariants?.[invariant] !== true) throw new Error('BUNDLE_INVARIANT_VIOLATION:' + invariant);
  }
  const bundleSha256 = createHash('sha256').update(bundleRaw, 'utf8').digest('hex');
  const manifestDigest = createHash('sha256')
    .update(canonicalJson({ bundleSha256, artifactDigests }), 'utf8')
    .digest('hex');
  const executingCliSha256 = createHash('sha256').update(readFileSync(fileURLToPath(import.meta.url))).digest('hex');
  const signedCliArtifact = artifactDigests.find(item => item.path === 'scripts/bootstrap/aws-root-bootstrap.mjs');
  if (!signedCliArtifact || signedCliArtifact.sha256 !== executingCliSha256) {
    throw new Error('ROOT_BOOTSTRAP_CLI_SOURCE_MISMATCH');
  }
  const signaturePath = path.join(rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.sig');
  const signatureBase64 = process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64?.trim() ||
    (existsSync(signaturePath) ? readFileSync(signaturePath, 'utf8').trim() : '');
  if (!signatureBase64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(signatureBase64)) {
    throw new Error('BUNDLE_SIGNATURE_MISSING_OR_INVALID_ENCODING');
  }
  const valid = cryptoVerify(
    'sha256',
    Buffer.from(manifestDigest, 'utf8'),
    { key: publicKeyPem, padding: cryptoConstants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
    Buffer.from(signatureBase64, 'base64'),
  );
  if (!valid) throw new Error('BUNDLE_SIGNATURE_INVALID');
  return manifestDigest;
}

function runScopedBootstrapBuild(rootDir) {
  const command = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const result = spawnSync(command, ['run', 'bootstrap:build'], {
    cwd: rootDir,
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  if (result.error) throw new Error('ROOT_BOOTSTRAP_SCOPED_BUILD_FAILED:' + result.error.message);
  if (result.status !== 0) throw new Error('ROOT_BOOTSTRAP_SCOPED_BUILD_FAILED:' + String(result.status));
}

function loadBootstrapClasses(rootDir) {
  const continuityDist = path.resolve(rootDir, 'server/capabilities/dist/continuity');
  const enginePath = path.join(continuityDist, 'RootBootstrapEngine.js');
  const transportPath = path.join(continuityDist, 'AwsCliRootBootstrapTransport.js');
  if (!existsSync(enginePath) || !existsSync(transportPath)) {
    throw new Error('ROOT_BOOTSTRAP_SCOPED_BUILD_MISSING');
  }
  const { RootBootstrapEngine } = require(enginePath);
  const { AwsCliRootBootstrapTransport } = require(transportPath);
  if (typeof RootBootstrapEngine?.deriveRootBootstrapPolicyDigests !== 'function' || typeof AwsCliRootBootstrapTransport !== 'function') {
    throw new Error('ROOT_BOOTSTRAP_MODULE_EXPORT_INVALID');
  }
  return { RootBootstrapEngine, AwsCliRootBootstrapTransport };
}

const specs = {
  'account-id': 'UGONDU_ROOT_BOOTSTRAP_ACCOUNT_ID',
  region: 'UGONDU_ROOT_BOOTSTRAP_REGION',
  environment: 'UGONDU_ROOT_BOOTSTRAP_ENVIRONMENT',
  'organization-namespace': 'UGONDU_ROOT_BOOTSTRAP_ORGANIZATION_NAMESPACE',
  'caller-principal-arn': 'UGONDU_ROOT_BOOTSTRAP_CALLER_PRINCIPAL_ARN',
  'bootstrap-authority-policy-arn': 'UGONDU_ROOT_BOOTSTRAP_POLICY_ARN',
  'transaction-id': 'UGONDU_ROOT_BOOTSTRAP_TRANSACTION_ID',
  'bootstrap-authority-policy-sha256': 'UGONDU_ROOT_BOOTSTRAP_POLICY_SHA256',
  'caller-activation-policy-sha256': 'UGONDU_ROOT_BOOTSTRAP_CALLER_ACTIVATION_POLICY_SHA256',
  'caller-provisioner-policy-sha256': 'UGONDU_ROOT_BOOTSTRAP_CALLER_PROVISIONER_POLICY_SHA256',
  'bootstrap-authority-trust-policy-sha256': 'UGONDU_ROOT_BOOTSTRAP_TRUST_POLICY_SHA256',
  'root-kms-key-policy-sha256': 'UGONDU_ROOT_BOOTSTRAP_SIGNING_KEY_POLICY_SHA256',
  'root-dynamodb-encryption-key-policy-sha256': 'UGONDU_ROOT_BOOTSTRAP_DYNAMODB_ENCRYPTION_KEY_POLICY_SHA256',
  'custom-root-dir': 'UGONDU_ROOT_DIR',
  mode: 'UGONDU_ROOT_BOOTSTRAP_MODE',
  'expected-stale-lease-token': 'UGONDU_ROOT_BOOTSTRAP_EXPECTED_STALE_LEASE_TOKEN',
  'expected-fencing-generation': 'UGONDU_ROOT_BOOTSTRAP_EXPECTED_FENCING_GENERATION',
  'operator-attestation': 'UGONDU_ROOT_BOOTSTRAP_OPERATOR_ATTESTATION',
  'recovery-reason': 'UGONDU_ROOT_BOOTSTRAP_RECOVERY_REASON',
};

const optionalBootstrapSpecs = new Set([
  'custom-root-dir',
  'mode',
  'expected-stale-lease-token',
  'expected-fencing-generation',
  'operator-attestation',
  'recovery-reason',
]);
const required = Object.keys(specs).filter(key => !optionalBootstrapSpecs.has(key));
const recoveryRequired = [
  'account-id',
  'region',
  'environment',
  'organization-namespace',
  'expected-stale-lease-token',
  'expected-fencing-generation',
  'operator-attestation',
  'recovery-reason',
];
const usage = `Ugondu AWS ROOT_BOOTSTRAP — explicit operator-invoked entrypoint

Usage:
  npm run bootstrap:aws-root -- --account-id <12-digits> --region <region> \\
    --environment <name> --organization-namespace <slug> \\
    --caller-principal-arn <arn> --bootstrap-authority-policy-arn <arn> \\
    --transaction-id <id> \\
    --bootstrap-authority-policy-sha256 <64-hex> \\
    --caller-activation-policy-sha256 <64-hex> \\
    --caller-provisioner-policy-sha256 <64-hex> \\
    --bootstrap-authority-trust-policy-sha256 <64-hex> \\
    --root-kms-key-policy-sha256 <64-hex> \\
    --root-dynamodb-encryption-key-policy-sha256 <64-hex>

Every policy digest is independently supplied from the approved target-specific operator handoff
and compared with the digest derived from this checkout before any AWS mutation. The detached bundle
signature is mandatory: set UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM and UGONDU_BOOTSTRAP_SIGNATURE_BASE64
(or provide the detached .sig file), with the public trust root distributed independently.

AWS credentials are obtained only through the AWS CLI default credential chain (for example,
an approved AWS_PROFILE, OIDC or assumed role). Credentials are never accepted as command-line
arguments or written to the output. This command does not bypass the physical qualification gate.

Optional:
  --mode <bootstrap|recover-expired-lease>
  --expected-stale-lease-token <64-hex>  (required for recover-expired-lease)
  --expected-fencing-generation <int>    (required for recover-expired-lease)
  --operator-attestation <statement>     (required for recover-expired-lease)
  --recovery-reason <incident-or-reason> (required for recover-expired-lease)
  --custom-root-dir <repository-root>
  --help

Required environment-variable alternatives are documented by the UGONDU_ROOT_BOOTSTRAP_* names
in the source file. Do not pass access keys, secret keys or session tokens to this command.
`;

function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') return { help: true, values };
    if (!token.startsWith('--')) throw new Error(`Unexpected positional argument: ${token}`);
    const equalAt = token.indexOf('=');
    const key = token.slice(2, equalAt < 0 ? undefined : equalAt);
    if (!(key in specs)) throw new Error(`Unsupported option: --${key}`);
    if (key in values) throw new Error(`Duplicate option: --${key}`);
    const value = equalAt >= 0 ? token.slice(equalAt + 1) : argv[++i];
    if (typeof value !== 'string' || value.length === 0 || value.startsWith('--')) {
      throw new Error(`Missing value for --${key}`);
    }
    values[key] = value;
  }
  return { help: false, values };
}

async function main() {
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR: ${error.message}\n\n${usage}`);
    process.exitCode = 2;
    return;
  }
  if (parsed.help) {
    process.stdout.write(usage);
    return;
  }

  const values = {};
  for (const [key, envName] of Object.entries(specs)) {
    values[key] = parsed.values[key] ?? process.env[envName];
  }
  const mode = values.mode ?? 'bootstrap';
  if (mode !== 'bootstrap' && mode !== 'recover-expired-lease') {
    process.stderr.write(`ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR: Unsupported --mode ${mode}\n\n${usage}`);
    process.exitCode = 2;
    return;
  }

  if (mode === 'recover-expired-lease') {
    const missingRecovery = recoveryRequired.filter(key => !values[key]);
    if (missingRecovery.length) {
      process.stderr.write(`ROOT_BOOTSTRAP_CLI_REQUIRED_INPUTS_MISSING: ${missingRecovery.map(k => `--${k}`).join(', ')}\n\n${usage}`);
      process.exitCode = 2;
      return;
    }
    if (!/^[a-f0-9]{64}$/.test(values['expected-stale-lease-token'])) {
      process.stderr.write('ROOT_BOOTSTRAP_CLI_DIGEST_INVALID: --expected-stale-lease-token must be 64 lowercase hexadecimal characters\n');
      process.exitCode = 2;
      return;
    }
    const expectedGeneration = Number(values['expected-fencing-generation']);
    if (!Number.isInteger(expectedGeneration) || expectedGeneration < 1) {
      process.stderr.write('ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR: --expected-fencing-generation must be a positive integer\n');
      process.exitCode = 2;
      return;
    }
    process.env.UGONDU_REQUIRE_BUNDLE_SIGNATURE = 'true';
    try {
      const rootDir = path.resolve(values['custom-root-dir'] ?? repositoryRoot);
      verifyDetachedBundleSignatureBeforeLoad(rootDir);
      runScopedBootstrapBuild(rootDir);
      const { RootBootstrapEngine, AwsCliRootBootstrapTransport } = loadBootstrapClasses(rootDir);
      const recovered = await RootBootstrapEngine.recoverExpiredLease({
        accountId: values['account-id'],
        region: values.region,
        environment: values.environment,
        organizationNamespace: values['organization-namespace'],
        expectedStaleOwnerToken: values['expected-stale-lease-token'],
        expectedFencingGeneration: expectedGeneration,
        operatorAttestation: values['operator-attestation'],
        recoveryReason: values['recovery-reason'],
        customRootDir: rootDir,
      }, new AwsCliRootBootstrapTransport(values.region));
      process.stdout.write(JSON.stringify(recovered, null, 2) + '\n');
      process.exitCode = recovered.recovered ? 0 : 1;
    } catch (error) {
      process.stderr.write(`ROOT_BOOTSTRAP_CLI_FAILED: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    }
    return;
  }

  const missing = required.filter(key => !values[key]);
  if (missing.length) {
    process.stderr.write(`ROOT_BOOTSTRAP_CLI_REQUIRED_INPUTS_MISSING: ${missing.map(k => `--${k}`).join(', ')}\n\n${usage}`);
    process.exitCode = 2;
    return;
  }

  const digestKeys = [
    ['bootstrap-authority-policy-sha256', 'bootstrapAuthorityPolicySha256'],
    ['caller-activation-policy-sha256', 'callerActivationPolicySha256'],
    ['caller-provisioner-policy-sha256', 'callerProvisionerPolicySha256'],
    ['bootstrap-authority-trust-policy-sha256', 'bootstrapAuthorityTrustPolicySha256'],
    ['root-kms-key-policy-sha256', 'rootKmsKeyPolicySha256'],
    ['root-dynamodb-encryption-key-policy-sha256', 'rootDynamoDbEncryptionKeyPolicySha256'],
  ];
  for (const [cliKey] of digestKeys) {
    if (!/^[a-f0-9]{64}$/.test(values[cliKey])) {
      process.stderr.write(`ROOT_BOOTSTRAP_CLI_DIGEST_INVALID: --${cliKey} must be 64 lowercase hexadecimal characters\n`);
      process.exitCode = 2;
      return;
    }
  }

  // This is a mutating production entrypoint: require the detached bundle signature
  // and independently provisioned trust anchor even if NODE_ENV is not set.
  process.env.UGONDU_REQUIRE_BUNDLE_SIGNATURE = 'true';

  const target = {
    accountId: values['account-id'],
    region: values.region,
    environment: values.environment,
    organizationNamespace: values['organization-namespace'],
    callerPrincipalArn: values['caller-principal-arn'],
    transactionId: values['transaction-id'],
    customRootDir: rootDir,
  };

  try {
    const rootDir = path.resolve(values['custom-root-dir'] ?? repositoryRoot);
    verifyDetachedBundleSignatureBeforeLoad(rootDir);
    runScopedBootstrapBuild(rootDir);
    const { RootBootstrapEngine, AwsCliRootBootstrapTransport } = loadBootstrapClasses(rootDir);
    const derived = RootBootstrapEngine.deriveRootBootstrapPolicyDigests(target);
    for (const [cliKey, inputKey] of digestKeys) {
      if (values[cliKey] !== derived[inputKey]) {
        throw new Error(`APPROVED_POLICY_DIGEST_MISMATCH:${inputKey}`);
      }
    }

    const input = {
      ...target,
      bootstrapAuthorityPolicyArn: values['bootstrap-authority-policy-arn'],
      bootstrapAuthorityPolicySha256: derived.bootstrapAuthorityPolicySha256,
      callerActivationPolicySha256: derived.callerActivationPolicySha256,
      callerProvisionerPolicySha256: derived.callerProvisionerPolicySha256,
      bootstrapAuthorityTrustPolicySha256: derived.bootstrapAuthorityTrustPolicySha256,
      rootKmsKeyPolicySha256: derived.rootKmsKeyPolicySha256,
      rootDynamoDbEncryptionKeyPolicySha256: derived.rootDynamoDbEncryptionKeyPolicySha256,
    };
    const result = await RootBootstrapEngine.execute(input, new AwsCliRootBootstrapTransport(target.region));
    process.stdout.write(JSON.stringify({
      status: result.status,
      exitCode: result.exitCode,
      errorCode: result.errorCode,
      rootResourceNames: result.rootResourceNames,
      registryTable: result.registryTable,
      signingKey: result.signingKey,
      encryptionKey: result.encryptionKey,
      bootstrapAuthorityRoleArn: result.bootstrapAuthorityRoleArn,
      temporaryPrivilegesRevoked: result.temporaryPrivilegesRevoked,
      signedEvidence: result.signedEvidence,
      steps: result.steps,
      recoveryGuidance: result.recoveryGuidance,
    }, null, 2) + '\n');
    process.exitCode = result.exitCode;
  } catch (error) {
    process.stderr.write(`ROOT_BOOTSTRAP_CLI_FAILED: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  await main();
}
