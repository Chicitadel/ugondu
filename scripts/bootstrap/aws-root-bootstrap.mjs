#!/usr/bin/env node
import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { constants as cryptoConstants, createHash, verify as cryptoVerify } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDir, '../..');
const defaultRequire = createRequire(import.meta.url);
const verifiedSourceDigestsByRoot = new Map();
const STANDALONE_RUNTIME_ALLOWLIST = Object.freeze([
  'node_modules/@ugondu/shared/i18n.js', 'node_modules/@ugondu/shared/package.json',
  'server/capabilities/dist/continuity/AwsCliRootBootstrapTransport.js',
  'server/capabilities/dist/continuity/AwsLiveIamAttestationAdapter.js',
  'server/capabilities/dist/continuity/CanonicalPolicyRegistry.js',
  'server/capabilities/dist/continuity/DynamoDbResourceNameRegistry.js',
  'server/capabilities/dist/continuity/DynamoDbRootBootstrapLease.js',
  'server/capabilities/dist/continuity/PermissionClosureEngine.js',
  'server/capabilities/dist/continuity/ResourceNamingStrategy.js',
  'server/capabilities/dist/continuity/RootBootstrapEngine.js',
  'server/capabilities/dist/continuity/UniversalBootstrapCompiler.js',
  'server/capabilities/dist/continuity/UniversalBootstrapRuntime.js',
  'server/capabilities/dist/continuity/UniversalBootstrapTypes.js',
  'server/shared/dist/i18n.js',
]);

function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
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

function verifyRsaPssDigest(publicKeyPem, digestHex, signatureBase64, missingCode, invalidCode) {
  if (!signatureBase64 || !/^[A-Za-z0-9+/]+={0,2}$/.test(signatureBase64)) throw new Error(missingCode);
  const valid = cryptoVerify(
    'sha256',
    Buffer.from(digestHex, 'utf8'),
    { key: publicKeyPem, padding: cryptoConstants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
    Buffer.from(signatureBase64, 'base64'),
  );
  if (!valid) throw new Error(invalidCode);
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
      artifactDigests.push({ path: item.path, sha256: sha256File(artifactPath) });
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
    '.governance/platform/bootstrap/resource-naming-coverage-matrix.json',
    'scripts/bootstrap/aws-root-bootstrap.mjs', 'scripts/bootstrap/aws-normal-deployer-plan.mjs',
    'package.json', 'package-lock.json',
    'server/capabilities/package.json', 'server/capabilities/tsconfig.json', 'server/capabilities/tsconfig.bootstrap.json',
    'server/shared/package.json', 'server/shared/tsconfig.json', 'server/shared/tsconfig.bootstrap.json', 'server/shared/i18n.ts',
    'server/shared/locales/ar.json', 'server/shared/locales/de.json', 'server/shared/locales/en.json', 'server/shared/locales/es.json',
    'server/shared/locales/fr.json', 'server/shared/locales/hi.json', 'server/shared/locales/it.json', 'server/shared/locales/ja.json',
    'server/shared/locales/ko.json', 'server/shared/locales/pt.json', 'server/shared/locales/ru.json', 'server/shared/locales/zh.json',
  ];
  for (const requiredPath of requiredBootstrapArtifacts) {
    if (!requiredPaths.has(requiredPath)) throw new Error('BUNDLE_CRITICAL_RUNTIME_DEPENDENCY_UNMANIFESTED:' + requiredPath);
  }
  const requiredInvariants = [
    'bootstrap_runtime_dependencies_must_be_manifested', 'ambiguous_provider_create_must_preserve_reservation',
    'bootstrap_cli_uses_direct_bootstrap_entrypoints', 'bootstrap_build_uses_scoped_workspace_configs',
    'bootstrap_cli_verifies_bundle_before_loading_runtime', 'bootstrap_build_runs_only_after_signature_verification',
    'bundle_artifact_sort_is_locale_independent', 'bootstrap_cli_enforces_required_runtime_dependency_set',
  ];
  for (const invariant of requiredInvariants) {
    if (bundle.bundle_invariants?.[invariant] !== true) throw new Error('BUNDLE_INVARIANT_VIOLATION:' + invariant);
  }
  const bundleSha256 = createHash('sha256').update(bundleRaw, 'utf8').digest('hex');
  const manifestDigest = createHash('sha256').update(canonicalJson({ bundleSha256, artifactDigests }), 'utf8').digest('hex');
  const signedCliArtifact = artifactDigests.find(item => item.path === 'scripts/bootstrap/aws-root-bootstrap.mjs');
  if (!signedCliArtifact || signedCliArtifact.sha256 !== sha256File(fileURLToPath(import.meta.url))) {
    throw new Error('ROOT_BOOTSTRAP_CLI_SOURCE_MISMATCH');
  }
  const signaturePath = path.join(rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.sig');
  const signatureBase64 = process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64?.trim() ||
    (existsSync(signaturePath) ? readFileSync(signaturePath, 'utf8').trim() : '');
  verifyRsaPssDigest(publicKeyPem, manifestDigest, signatureBase64, 'BUNDLE_SIGNATURE_MISSING_OR_INVALID_ENCODING', 'BUNDLE_SIGNATURE_INVALID');
  verifiedSourceDigestsByRoot.set(path.resolve(rootDir), manifestDigest);
  return manifestDigest;
}

export function verifySignedStandaloneRuntimeBeforeLoad(rootDir, explicitExpectedSourceDigest) {
  const resolvedRoot = path.resolve(rootDir);
  const expectedSourceDigest = explicitExpectedSourceDigest ?? verifiedSourceDigestsByRoot.get(resolvedRoot);
  if (!expectedSourceDigest) throw new Error('STANDALONE_RUNTIME_SOURCE_PREFLIGHT_MISSING');
  const publicKeyPem = process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM || '';
  if (!publicKeyPem.trim()) throw new Error('BUNDLE_TRUST_ANCHOR_MISSING');

  const runtimeManifestPath = path.join(resolvedRoot, '.governance/platform/bootstrap/standalone-runtime-manifest.json');
  if (!existsSync(runtimeManifestPath)) throw new Error('STANDALONE_RUNTIME_MANIFEST_MISSING');
  const runtimeManifest = JSON.parse(readFileSync(runtimeManifestPath, 'utf8'));
  if (runtimeManifest.sourceManifestDigest !== expectedSourceDigest) throw new Error('STANDALONE_RUNTIME_SOURCE_DIGEST_MISMATCH');
  if (!Array.isArray(runtimeManifest.runtimeArtifacts) || runtimeManifest.runtimeArtifacts.length !== STANDALONE_RUNTIME_ALLOWLIST.length) {
    throw new Error('STANDALONE_RUNTIME_ALLOWLIST_MISMATCH');
  }

  for (const guardedDir of ['server/capabilities/dist/continuity', 'server/shared/dist', 'node_modules/@ugondu/shared']) {
    const absDir = path.join(resolvedRoot, guardedDir);
    if (!existsSync(absDir)) throw new Error('STANDALONE_RUNTIME_DIR_MISSING:' + guardedDir);
    for (const entry of readdirSync(absDir)) {
      if (/\.(js|cjs|mjs|json)$/.test(entry) && !STANDALONE_RUNTIME_ALLOWLIST.includes(`${guardedDir}/${entry}`)) {
        throw new Error(`STANDALONE_RUNTIME_UNEXPECTED_FILE:${guardedDir}/${entry}`);
      }
    }
  }

  const verifiedArtifacts = STANDALONE_RUNTIME_ALLOWLIST.map((expectedPath, idx) => {
    const entry = runtimeManifest.runtimeArtifacts[idx];
    if (!entry || entry.path !== expectedPath || typeof entry.sha256 !== 'string') {
      throw new Error('STANDALONE_RUNTIME_ALLOWLIST_MISMATCH:' + expectedPath);
    }
    const fullPath = resolveBundleArtifactPath(resolvedRoot, expectedPath);
    if (!existsSync(fullPath)) throw new Error('STANDALONE_RUNTIME_FILE_MISSING:' + expectedPath);
    const actualSha256 = sha256File(fullPath);
    if (actualSha256 !== entry.sha256) throw new Error('STANDALONE_RUNTIME_ARTIFACT_DIGEST_MISMATCH:' + expectedPath);
    return { path: expectedPath, sha256: actualSha256 };
  });

  const computedRuntimeDigest = createHash('sha256')
    .update(canonicalJson({ sourceManifestDigest: expectedSourceDigest, runtimeArtifacts: verifiedArtifacts }), 'utf8')
    .digest('hex');
  if (runtimeManifest.runtimeManifestDigest && runtimeManifest.runtimeManifestDigest !== computedRuntimeDigest) {
    throw new Error('STANDALONE_RUNTIME_DIGEST_MISMATCH');
  }

  const runtimeSigPath = path.join(resolvedRoot, '.governance/platform/bootstrap/standalone-runtime-manifest.sig');
  const runtimeSigBase64 = process.env.UGONDU_BOOTSTRAP_RUNTIME_SIGNATURE_BASE64?.trim() ||
    (existsSync(runtimeSigPath) ? readFileSync(runtimeSigPath, 'utf8').trim() : '');
  verifyRsaPssDigest(publicKeyPem, computedRuntimeDigest, runtimeSigBase64, 'STANDALONE_RUNTIME_SIGNATURE_MISSING_OR_INVALID_ENCODING', 'STANDALONE_RUNTIME_SIGNATURE_INVALID');
  return computedRuntimeDigest;
}

function runScopedBootstrapBuild(rootDir) {
  if (existsSync(path.join(rootDir, '.governance/platform/bootstrap/standalone-runtime-manifest.json'))) {
    verifySignedStandaloneRuntimeBeforeLoad(rootDir);
    return;
  }
  const command = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'npm';
  const args = process.platform === 'win32' ? ['/d', '/s', '/c', 'npm.cmd run bootstrap:build'] : ['run', 'bootstrap:build'];
  const result = spawnSync(command, args, { cwd: rootDir, stdio: 'inherit', shell: false });
  if (result.error) throw new Error('ROOT_BOOTSTRAP_SCOPED_BUILD_FAILED:' + result.error.message);
  if (result.status !== 0) throw new Error('ROOT_BOOTSTRAP_SCOPED_BUILD_FAILED:' + String(result.status));
}

function loadBootstrapClasses(rootDir) {
  const continuityDist = path.resolve(rootDir, 'server/capabilities/dist/continuity');
  const enginePath = path.join(continuityDist, 'RootBootstrapEngine.js');
  const transportPath = path.join(continuityDist, 'AwsCliRootBootstrapTransport.js');
  if (!existsSync(enginePath) || !existsSync(transportPath)) throw new Error('ROOT_BOOTSTRAP_SCOPED_BUILD_MISSING');
  const scopedRequire = existsSync(path.join(rootDir, 'node_modules/@ugondu/shared/package.json'))
    ? createRequire(enginePath)
    : defaultRequire;
  const { RootBootstrapEngine } = scopedRequire(enginePath);
  const { AwsCliRootBootstrapTransport } = scopedRequire(transportPath);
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
  'handoff-out-dir': 'UGONDU_ROOT_BOOTSTRAP_HANDOFF_OUT_DIR',
};

const optionalBootstrapSpecs = new Set([
  'custom-root-dir', 'mode', 'expected-stale-lease-token', 'expected-fencing-generation',
  'operator-attestation', 'recovery-reason', 'handoff-out-dir',
]);
const required = Object.keys(specs).filter(key => !optionalBootstrapSpecs.has(key));
const recoveryRequired = [
  'account-id', 'region', 'environment', 'organization-namespace',
  'expected-stale-lease-token', 'expected-fencing-generation', 'operator-attestation', 'recovery-reason',
];
const handoffRequired = [
  'account-id', 'region', 'environment', 'organization-namespace', 'caller-principal-arn', 'handoff-out-dir',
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
  --mode <bootstrap|recover-expired-lease|render-operator-handoff>
  --expected-stale-lease-token <64-hex>  (required for recover-expired-lease)
  --expected-fencing-generation <int>    (required for recover-expired-lease)
  --operator-attestation <statement>     (required for recover-expired-lease)
  --recovery-reason <incident-or-reason> (required for recover-expired-lease)
  --handoff-out-dir <directory>          (required for render-operator-handoff)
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
    if (/^(?:YOUR_|REPLACE_)/i.test(value.trim()) || /^<[^>]+>$/.test(value.trim())) {
      throw new Error(`ROOT_BOOTSTRAP_CLI_PLACEHOLDER_NOT_REPLACED:--${key} (replace placeholder "${value}" with a real target value)`);
    }
    values[key] = value;
  }
  return { help: false, values };
}

function failInput(message, includeUsage = false) {
  process.stderr.write(includeUsage ? `${message}\n\n${usage}` : `${message}\n`);
  process.exitCode = 2;
}

async function main() {
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    return failInput(`ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR: ${error.message}`, true);
  }
  if (parsed.help) {
    process.stdout.write(usage);
    return;
  }

  const values = {};
  for (const [key, envName] of Object.entries(specs)) values[key] = parsed.values[key] ?? process.env[envName];
  const mode = values.mode ?? 'bootstrap';
  if (mode !== 'bootstrap' && mode !== 'recover-expired-lease' && mode !== 'render-operator-handoff') {
    return failInput(`ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR: Unsupported --mode ${mode}`, true);
  }
  const rootDir = path.resolve(values['custom-root-dir'] ?? repositoryRoot);

  if (mode === 'render-operator-handoff') {
    const missingHandoff = handoffRequired.filter(key => !values[key]);
    if (missingHandoff.length) {
      return failInput(`ROOT_BOOTSTRAP_CLI_REQUIRED_INPUTS_MISSING: ${missingHandoff.map(k => `--${k}`).join(', ')}`, true);
    }
    process.env.UGONDU_REQUIRE_BUNDLE_SIGNATURE = 'true';
    try {
      verifyDetachedBundleSignatureBeforeLoad(rootDir);
      runScopedBootstrapBuild(rootDir);
      const { RootBootstrapEngine } = loadBootstrapClasses(rootDir);
      const handoff = RootBootstrapEngine.renderRootBootstrapOperatorHandoff({
        accountId: values['account-id'], region: values.region, environment: values.environment,
        organizationNamespace: values['organization-namespace'], callerPrincipalArn: values['caller-principal-arn'],
        transactionId: values['transaction-id'] || 'operator-handoff-preflight', customRootDir: rootDir,
      });
      const outDir = path.resolve(values['handoff-out-dir']);
      mkdirSync(outDir, { recursive: true });
      const files = {
        'root-bootstrap-execution-role-policy.json': handoff.renderedPolicies.bootstrapAuthorityExecutionRolePolicy,
        'root-bootstrap-caller-activation-policy.json': handoff.renderedPolicies.callerActivationPolicy,
        'root-bootstrap-caller-provisioner-policy.json': handoff.renderedPolicies.callerProvisionerPolicy,
        'root-bootstrap-role-trust-policy.json': handoff.renderedPolicies.bootstrapAuthorityTrustPolicy,
        'root-bootstrap-kms-signing-key-policy.json': handoff.renderedPolicies.rootKmsSigningKeyPolicy,
        'root-bootstrap-dynamodb-encryption-key-policy.json': handoff.renderedPolicies.rootDynamoDbEncryptionKeyPolicy,
      };
      for (const [fileName, doc] of Object.entries(files)) {
        writeFileSync(path.join(outDir, fileName), JSON.stringify(doc, null, 2) + '\n', 'utf8');
      }
      const summary = {
        accountId: values['account-id'], region: values.region, environment: values.environment,
        organizationNamespace: values['organization-namespace'], callerPrincipalArn: values['caller-principal-arn'],
        rootResourceNames: handoff.rootResourceNames, policyDigests: handoff.policyDigests, renderedFiles: Object.keys(files),
      };
      writeFileSync(path.join(outDir, 'handoff-manifest.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
      process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
      process.exitCode = 0;
    } catch (error) {
      process.stderr.write(`ROOT_BOOTSTRAP_CLI_FAILED: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    }
    return;
  }

  if (mode === 'recover-expired-lease') {
    const missingRecovery = recoveryRequired.filter(key => !values[key]);
    if (missingRecovery.length) {
      return failInput(`ROOT_BOOTSTRAP_CLI_REQUIRED_INPUTS_MISSING: ${missingRecovery.map(k => `--${k}`).join(', ')}`, true);
    }
    if (!/^[a-f0-9]{64}$/.test(values['expected-stale-lease-token'])) {
      return failInput('ROOT_BOOTSTRAP_CLI_DIGEST_INVALID: --expected-stale-lease-token must be 64 lowercase hexadecimal characters');
    }
    const expectedGeneration = Number(values['expected-fencing-generation']);
    if (!Number.isInteger(expectedGeneration) || expectedGeneration < 1) {
      return failInput('ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR: --expected-fencing-generation must be a positive integer');
    }
    process.env.UGONDU_REQUIRE_BUNDLE_SIGNATURE = 'true';
    try {
      verifyDetachedBundleSignatureBeforeLoad(rootDir);
      runScopedBootstrapBuild(rootDir);
      const { RootBootstrapEngine, AwsCliRootBootstrapTransport } = loadBootstrapClasses(rootDir);
      const recovered = await RootBootstrapEngine.recoverExpiredLease({
        accountId: values['account-id'], region: values.region, environment: values.environment,
        organizationNamespace: values['organization-namespace'],
        expectedStaleOwnerToken: values['expected-stale-lease-token'], expectedFencingGeneration: expectedGeneration,
        operatorAttestation: values['operator-attestation'], recoveryReason: values['recovery-reason'], customRootDir: rootDir,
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
    return failInput(`ROOT_BOOTSTRAP_CLI_REQUIRED_INPUTS_MISSING: ${missing.map(k => `--${k}`).join(', ')}`, true);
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
      return failInput(`ROOT_BOOTSTRAP_CLI_DIGEST_INVALID: --${cliKey} must be 64 lowercase hexadecimal characters`);
    }
  }

  process.env.UGONDU_REQUIRE_BUNDLE_SIGNATURE = 'true';
  const target = {
    accountId: values['account-id'], region: values.region, environment: values.environment,
    organizationNamespace: values['organization-namespace'], callerPrincipalArn: values['caller-principal-arn'],
    transactionId: values['transaction-id'], customRootDir: rootDir,
  };

  try {
    verifyDetachedBundleSignatureBeforeLoad(rootDir);
    runScopedBootstrapBuild(rootDir);
    const { RootBootstrapEngine, AwsCliRootBootstrapTransport } = loadBootstrapClasses(rootDir);
    const derived = RootBootstrapEngine.deriveRootBootstrapPolicyDigests(target);
    for (const [cliKey, inputKey] of digestKeys) {
      if (values[cliKey] !== derived[inputKey]) throw new Error(`APPROVED_POLICY_DIGEST_MISMATCH:${inputKey}`);
    }
    const result = await RootBootstrapEngine.execute({
      ...target,
      bootstrapAuthorityPolicyArn: values['bootstrap-authority-policy-arn'],
      bootstrapAuthorityPolicySha256: derived.bootstrapAuthorityPolicySha256,
      callerActivationPolicySha256: derived.callerActivationPolicySha256,
      callerProvisionerPolicySha256: derived.callerProvisionerPolicySha256,
      bootstrapAuthorityTrustPolicySha256: derived.bootstrapAuthorityTrustPolicySha256,
      rootKmsKeyPolicySha256: derived.rootKmsKeyPolicySha256,
      rootDynamoDbEncryptionKeyPolicySha256: derived.rootDynamoDbEncryptionKeyPolicySha256,
    }, new AwsCliRootBootstrapTransport(target.region));
    process.stdout.write(JSON.stringify({
      status: result.status, exitCode: result.exitCode, errorCode: result.errorCode,
      rootResourceNames: result.rootResourceNames, registryTable: result.registryTable,
      signingKey: result.signingKey, encryptionKey: result.encryptionKey,
      bootstrapAuthorityRoleArn: result.bootstrapAuthorityRoleArn,
      temporaryPrivilegesRevoked: result.temporaryPrivilegesRevoked,
      signedEvidence: result.signedEvidence, steps: result.steps, recoveryGuidance: result.recoveryGuidance,
    }, null, 2) + '\n');
    process.exitCode = result.exitCode;
  } catch (error) {
    process.stderr.write(`ROOT_BOOTSTRAP_CLI_FAILED: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}

const resolveCliEntry = p => { try { return realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && resolveCliEntry(process.argv[1]) === resolveCliEntry(fileURLToPath(import.meta.url))) {
  await main();
}
