#!/usr/bin/env node
import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDir, '../..');
const require = createRequire(import.meta.url);

function loadBootstrapClasses() {
  const continuityDist = path.resolve(repositoryRoot, 'server/capabilities/dist/continuity');
  const enginePath = path.join(continuityDist, 'RootBootstrapEngine.js');
  const transportPath = path.join(continuityDist, 'AwsCliRootBootstrapTransport.js');
  if (!existsSync(enginePath) || !existsSync(transportPath)) {
    throw new Error('ROOT_BOOTSTRAP_SCOPED_BUILD_MISSING: run npm run bootstrap:build before invoking this CLI');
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
      const { RootBootstrapEngine, AwsCliRootBootstrapTransport } = loadBootstrapClasses();
      const recovered = await RootBootstrapEngine.recoverExpiredLease({
        accountId: values['account-id'],
        region: values.region,
        environment: values.environment,
        organizationNamespace: values['organization-namespace'],
        expectedStaleOwnerToken: values['expected-stale-lease-token'],
        expectedFencingGeneration: expectedGeneration,
        operatorAttestation: values['operator-attestation'],
        recoveryReason: values['recovery-reason'],
        customRootDir: values['custom-root-dir'] ?? repositoryRoot,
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
    customRootDir: values['custom-root-dir'] ?? repositoryRoot,
  };

  try {
    const { RootBootstrapEngine, AwsCliRootBootstrapTransport } = loadBootstrapClasses();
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

await main();
