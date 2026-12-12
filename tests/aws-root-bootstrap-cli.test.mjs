import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { constants as cryptoConstants, createHash, generateKeyPairSync, sign as cryptoSign } from 'node:crypto';
import { verifyDetachedBundleSignatureBeforeLoad } from '../scripts/bootstrap/aws-root-bootstrap.mjs';
import { packStandaloneBootstrapBundle } from '../scripts/bootstrap/pack-standalone-bundle.mjs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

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

test('AWS root bootstrap CLI rejects credential-bearing, unknown, and unreplaced placeholder arguments before runtime import', () => {
  for (const arg of ['--access-key', '--secret-key', '--session-token', '--aws-secret-access-key']) {
    const result = spawnSync(process.execPath, [cli, arg, 'not-a-secret'], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 2, `${arg}: ${result.stderr}`);
    assert.match(result.stderr, /ROOT_BOOTSTRAP_CLI_ARGUMENT_ERROR/);
    assert.match(result.stderr, /Unsupported option/);
  }
  const placeholderRes = spawnSync(process.execPath, [cli, '--account-id', 'YOUR_12_DIGIT_ACCOUNT_ID'], { cwd: root, encoding: 'utf8' });
  assert.equal(placeholderRes.status, 2);
  assert.match(placeholderRes.stderr, /ROOT_BOOTSTRAP_CLI_PLACEHOLDER_NOT_REPLACED:--account-id/);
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

function canonicalJsonForSignature(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJsonForSignature).join(',') + ']';
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalJsonForSignature(value[key])).join(',') + '}';
}

function createSignedBundleFixture(t) {
  const fixtureRoot = mkdtempSync(path.join(tmpdir(), 'ugondu-bootstrap-signature-'));
  t.after(() => rmSync(fixtureRoot, { recursive: true, force: true }));
  const relativeBundlePath = '.governance/platform/bootstrap/universal-bootstrap-bundle.json';
  const sourceBundlePath = path.join(root, relativeBundlePath);
  const bundleRaw = readFileSync(sourceBundlePath, 'utf8');
  const bundle = JSON.parse(bundleRaw);
  const fixtureBundlePath = path.join(fixtureRoot, relativeBundlePath);
  mkdirSync(path.dirname(fixtureBundlePath), { recursive: true });
  writeFileSync(fixtureBundlePath, bundleRaw);
  for (const artifact of bundle.required_package_contents.filter(item => item.required)) {
    const sourcePath = path.join(root, artifact.path);
    const targetPath = path.join(fixtureRoot, artifact.path);
    mkdirSync(path.dirname(targetPath), { recursive: true });
    copyFileSync(sourcePath, targetPath);
  }
  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const artifactDigests = bundle.required_package_contents
    .filter(item => item.required)
    .map(item => ({
      path: item.path,
      sha256: createHash('sha256').update(readFileSync(path.join(fixtureRoot, item.path))).digest('hex'),
    }))
    .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
  const bundleSha256 = createHash('sha256').update(bundleRaw, 'utf8').digest('hex');
  const manifestDigest = createHash('sha256')
    .update(canonicalJsonForSignature({ bundleSha256, artifactDigests }), 'utf8')
    .digest('hex');
  const signatureBase64 = cryptoSign('sha256', Buffer.from(manifestDigest, 'utf8'), {
    key: privateKey,
    padding: cryptoConstants.RSA_PKCS1_PSS_PADDING,
    saltLength: 32,
  }).toString('base64');
  return { fixtureRoot, fixtureBundlePath, bundle, manifestDigest, publicKeyPem, signatureBase64 };
}

function withSignatureEnvironment(fixture, callback) {
  const previousKey = process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM;
  const previousSignature = process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64;
  process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = fixture.publicKeyPem;
  process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64 = fixture.signatureBase64;
  try {
    return callback();
  } finally {
    if (previousKey === undefined) delete process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM;
    else process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM = previousKey;
    if (previousSignature === undefined) delete process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64;
    else process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64 = previousSignature;
  }
}

test('CLI preflight accepts a valid detached signature before loading bootstrap modules', (t) => {
  const fixture = createSignedBundleFixture(t);
  withSignatureEnvironment(fixture, () => {
    assert.equal(verifyDetachedBundleSignatureBeforeLoad(fixture.fixtureRoot), fixture.manifestDigest);
  });
});

test('CLI preflight rejects a tampered required bootstrap artifact', (t) => {
  const fixture = createSignedBundleFixture(t);
  appendFileSync(path.join(fixture.fixtureRoot, 'server/capabilities/src/continuity/PermissionClosureEngine.ts'), '\n// tampered after signing\n');
  withSignatureEnvironment(fixture, () => {
    assert.throws(() => verifyDetachedBundleSignatureBeforeLoad(fixture.fixtureRoot), /BUNDLE_SIGNATURE_INVALID/);
  });
});

test('CLI preflight rejects a manifest that omits a critical runtime dependency', (t) => {
  const fixture = createSignedBundleFixture(t);
  fixture.bundle.required_package_contents = fixture.bundle.required_package_contents
    .filter(item => item.path !== 'server/capabilities/src/continuity/PermissionClosureEngine.ts');
  writeFileSync(fixture.fixtureBundlePath, JSON.stringify(fixture.bundle, null, 2) + '\n');
  withSignatureEnvironment(fixture, () => {
    assert.throws(() => verifyDetachedBundleSignatureBeforeLoad(fixture.fixtureRoot), /BUNDLE_CRITICAL_RUNTIME_DEPENDENCY_UNMANIFESTED/);
  });
});

test('clean-environment offline standalone bootstrap package validates, renders deterministic handoff without npm/tsc/monorepo, and fails closed on tampered or extra JS', (t) => {
  const cleanRoot = mkdtempSync(path.join(tmpdir(), 'ugondu-clean-machine-'));
  const standaloneDir = path.join(cleanRoot, 'bundle');
  const handoffDir = path.join(cleanRoot, 'handoff');
  const isolatedWorkDir = path.join(cleanRoot, 'operator-workdir');
  mkdirSync(isolatedWorkDir, { recursive: true });
  t.after(() => rmSync(cleanRoot, { recursive: true, force: true }));

  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  const packed = packStandaloneBootstrapBundle({
    rootDir: root,
    outDir: standaloneDir,
    cleanOutDir: true,
    privateKeyPem,
  });
  assert.equal(packed.requiredArtifactCount, 71);
  assert.equal(packed.runtimeArtifactCount, 14);

  // Clean machine environment: no npm/tsc on PATH, unrelated cwd, no other monorepo workspaces
  const cleanEnv = {
    PATH: path.dirname(process.execPath),
    Path: path.dirname(process.execPath),
    UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM: publicKeyPem,
  };

  const standaloneValidator = path.join(standaloneDir, 'scripts/bootstrap/validate-bundle.mjs');
  const valRes = spawnSync(process.execPath, [standaloneValidator], {
    cwd: standaloneDir,
    encoding: 'utf8',
    env: cleanEnv,
  });
  assert.equal(valRes.status, 0, valRes.stderr || valRes.stdout);
  assert.match(valRes.stdout, /Required manifest artifacts checked: 71/);

  const standaloneCli = path.join(standaloneDir, 'scripts/bootstrap/aws-root-bootstrap.mjs');
  const handoffRes = spawnSync(process.execPath, [
    standaloneCli,
    '--mode', 'render-operator-handoff',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--custom-root-dir', standaloneDir,
    '--handoff-out-dir', handoffDir,
  ], {
    cwd: isolatedWorkDir,
    encoding: 'utf8',
    env: cleanEnv,
  });
  assert.equal(handoffRes.status, 0, handoffRes.stderr || handoffRes.stdout);
  const handoffSummary = JSON.parse(handoffRes.stdout);
  assert.equal(
    handoffSummary.rootResourceNames.registryTableName,
    'ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-dynamodb-table-root-name-registry-7cc3d4b22db8e00a',
  );
  assert.equal(handoffSummary.renderedFiles.length, 6);

  // UG-COR-BOOTSTRAP-CLI-003: default bootstrap mode reaches digest verification cleanly (no ReferenceError on rootDir)
  const wrongDigestRes = spawnSync(process.execPath, [
    standaloneCli,
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--bootstrap-authority-policy-arn', `arn:aws:iam::971671216490:policy/${handoffSummary.rootResourceNames.bootstrapAuthorityPolicyName}`,
    '--transaction-id', 'tx-clean-machine-001',
    '--bootstrap-authority-policy-sha256', '0'.repeat(64),
    '--caller-activation-policy-sha256', handoffSummary.policyDigests.callerActivationPolicySha256,
    '--caller-provisioner-policy-sha256', handoffSummary.policyDigests.callerProvisionerPolicySha256,
    '--bootstrap-authority-trust-policy-sha256', handoffSummary.policyDigests.bootstrapAuthorityTrustPolicySha256,
    '--root-kms-key-policy-sha256', handoffSummary.policyDigests.rootKmsKeyPolicySha256,
    '--root-dynamodb-encryption-key-policy-sha256', handoffSummary.policyDigests.rootDynamoDbEncryptionKeyPolicySha256,
    '--custom-root-dir', standaloneDir,
  ], {
    cwd: isolatedWorkDir,
    encoding: 'utf8',
    env: cleanEnv,
  });
  assert.equal(wrongDigestRes.status, 1);
  assert.match(wrongDigestRes.stderr, /APPROVED_POLICY_DIGEST_MISMATCH:bootstrapAuthorityPolicySha256/);
  assert.doesNotMatch(wrongDigestRes.stderr, /ReferenceError/);

  // Negative check 1: extra unmanifested .js file in runtime dir fails closed before require()
  const extraJs = path.join(standaloneDir, 'server/capabilities/dist/continuity/unmanifested.js');
  writeFileSync(extraJs, 'throw new Error("SHOULD_NEVER_EXECUTE");\n', 'utf8');
  const extraRes = spawnSync(process.execPath, [
    standaloneCli,
    '--mode', 'render-operator-handoff',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--custom-root-dir', standaloneDir,
    '--handoff-out-dir', handoffDir,
  ], {
    cwd: isolatedWorkDir,
    encoding: 'utf8',
    env: cleanEnv,
  });
  assert.equal(extraRes.status, 1);
  assert.match(extraRes.stderr, /STANDALONE_RUNTIME_UNEXPECTED_FILE/);
  rmSync(extraJs, { force: true });

  // Negative check 2: tampering with a compiled runtime .js file fails closed before require()
  appendFileSync(path.join(standaloneDir, 'server/capabilities/dist/continuity/RootBootstrapEngine.js'), '\n// tampered\n', 'utf8');
  const tamperedRes = spawnSync(process.execPath, [
    standaloneCli,
    '--mode', 'render-operator-handoff',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--custom-root-dir', standaloneDir,
    '--handoff-out-dir', handoffDir,
  ], {
    cwd: isolatedWorkDir,
    encoding: 'utf8',
    env: cleanEnv,
  });
  assert.equal(tamperedRes.status, 1);
  assert.match(tamperedRes.stderr, /STANDALONE_RUNTIME_ARTIFACT_DIGEST_MISMATCH/);
});

test('standalone bootstrap packer supports non-exportable AWS KMS RSASSA_PSS_SHA_256 signing without local private key files', (t) => {
  const cleanRoot = mkdtempSync(path.join(tmpdir(), 'ugondu-kms-pack-'));
  const standaloneDir = path.join(cleanRoot, 'bundle-kms');
  const handoffDir = path.join(cleanRoot, 'handoff-kms');
  t.after(() => rmSync(cleanRoot, { recursive: true, force: true }));

  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const derBase64 = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const kmsCalls = [];

  const packed = packStandaloneBootstrapBundle({
    rootDir: root,
    outDir: standaloneDir,
    cleanOutDir: true,
    skipBuild: true,
    kmsKeyId: 'arn:aws:kms:eu-west-3:971671216490:key/release-signing-key',
    kmsRegion: 'eu-west-3',
    kmsRunner: (args) => {
      kmsCalls.push(`${args[0]} ${args[1]}`);
      if (args[1] === 'sign') {
        const msgB64 = args[args.indexOf('--message') + 1];
        const sig = cryptoSign('sha256', Buffer.from(msgB64, 'base64'), {
          key: privateKey,
          padding: cryptoConstants.RSA_PKCS1_PSS_PADDING,
          saltLength: 32,
        }).toString('base64');
        return { KeyId: 'arn:aws:kms:eu-west-3:971671216490:key/release-signing-key', Signature: sig };
      }
      if (args[1] === 'get-public-key') {
        return { PublicKey: derBase64 };
      }
      throw new Error(`Unexpected KMS command: ${args.join(' ')}`);
    },
  });

  assert.equal(packed.signingMode, 'AWS_KMS_RSASSA_PSS_SHA_256');
  assert.equal(packed.requiredArtifactCount, 71);
  assert.deepEqual(kmsCalls, ['kms get-public-key', 'kms sign', 'kms sign']);
  assert.ok(packed.signingPublicKeyPem.includes('-----BEGIN PUBLIC KEY-----'));
  assert.match(packed.signingPublicKeySha256, /^[a-f0-9]{64}$/);

  const standaloneCli = path.join(standaloneDir, 'scripts/bootstrap/aws-root-bootstrap.mjs');
  const handoffRes = spawnSync(process.execPath, [
    standaloneCli,
    '--mode', 'render-operator-handoff',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--custom-root-dir', standaloneDir,
    '--handoff-out-dir', handoffDir,
  ], {
    cwd: cleanRoot,
    encoding: 'utf8',
    env: {
      PATH: path.dirname(process.execPath),
      Path: path.dirname(process.execPath),
      UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM: packed.signingPublicKeyPem,
    },
  });
  assert.equal(handoffRes.status, 0, handoffRes.stderr || handoffRes.stdout);
});

test('pack-standalone-bundle CLI completes KMS --public-key-out trust-anchor handoff and fails closed on missing KMS public key or inside-bundle key path', (t) => {
  const cleanRoot = mkdtempSync(path.join(tmpdir(), 'ugondu-kms-cli-handoff-'));
  t.after(() => rmSync(cleanRoot, { recursive: true, force: true }));

  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const derBase64 = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const privKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  const preloadPath = path.join(cleanRoot, 'mock-aws-preload.mjs');
  writeFileSync(preloadPath, [
    "import childProcess from 'node:child_process';",
    "import { constants, sign } from 'node:crypto';",
    "import { syncBuiltinESMExports } from 'node:module';",
    "const origSpawnSync = childProcess.spawnSync;",
    `const derB64 = ${JSON.stringify(derBase64)};`,
    `const privPem = ${JSON.stringify(privKeyPem)};`,
    "childProcess.spawnSync = function patchedSpawnSync(cmd, args = [], opts) {",
    "  if (cmd === 'aws') {",
    "    if (args[1] === 'get-public-key') {",
    "      if (process.env.MOCK_KMS_FAIL_PUBKEY === 'error') return { status: 254, stdout: '', stderr: 'AccessDeniedException' };",
    "      if (process.env.MOCK_KMS_FAIL_PUBKEY === 'empty') return { status: 0, stdout: '{}', stderr: '' };",
    "      return { status: 0, stdout: JSON.stringify({ PublicKey: derB64 }), stderr: '' };",
    "    }",
    "    if (args[1] === 'sign') {",
    "      const msgB64 = args[args.indexOf('--message') + 1];",
    "      const sig = sign('sha256', Buffer.from(msgB64, 'base64'), { key: privPem, padding: constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 }).toString('base64');",
    "      return { status: 0, stdout: JSON.stringify({ Signature: sig }), stderr: '' };",
    "    }",
    "  }",
    "  return origSpawnSync.call(this, cmd, args, opts);",
    "};",
    "syncBuiltinESMExports();",
  ].join('\n'), 'utf8');

  const preloadUrl = pathToFileURL(preloadPath).href;
  const packerCli = path.join(root, 'scripts/bootstrap/pack-standalone-bundle.mjs');

  // 0. Reject unsupported legacy --output-dir flag and unreplaced YOUR_... placeholder fail-closed
  const legacyFlagRes = spawnSync(process.execPath, [packerCli, '--output-dir', path.join(cleanRoot, 'bad')], { cwd: root, encoding: 'utf8' });
  assert.equal(legacyFlagRes.status, 1);
  assert.match(legacyFlagRes.stderr, /Unsupported option: --output-dir/);
  const placeholderPackRes = spawnSync(process.execPath, [packerCli, '--out-dir', path.join(cleanRoot, 'bad2'), '--sign-kms-key-id', 'YOUR_KMS_RSA_SIGN_KEY_ARN'], { cwd: root, encoding: 'utf8' });
  assert.equal(placeholderPackRes.status, 1);
  assert.match(placeholderPackRes.stderr, /BOOTSTRAP_PACK_PLACEHOLDER_NOT_REPLACED:--sign-kms-key-id/);

  // 1. Reject inside-bundle --public-key-out fail-closed
  const insideBundleDir = path.join(cleanRoot, 'bundle-inside-reject');
  const insideRes = spawnSync(process.execPath, [
    '--import', preloadUrl, packerCli, '--out-dir', insideBundleDir, '--skip-build',
    '--sign-kms-key-id', 'arn:aws:kms:eu-west-3:971671216490:key/test', '--sign-kms-region', 'eu-west-3',
    '--public-key-out', path.join(insideBundleDir, 'trust-root.pub.pem'),
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(insideRes.status, 1);
  assert.match(insideRes.stderr, /BOOTSTRAP_PACK_PUBLIC_KEY_OUT_INSIDE_BUNDLE_FORBIDDEN/);

  // 2. Fail closed when KMS get-public-key errors or returns empty PublicKey
  for (const mode of ['error', 'empty']) {
    const failDir = path.join(cleanRoot, `bundle-kms-fail-${mode}`);
    const failPubOut = path.join(cleanRoot, `failed-${mode}.pub.pem`);
    const failRes = spawnSync(process.execPath, [
      '--import', preloadUrl, packerCli, '--out-dir', failDir, '--skip-build',
      '--sign-kms-key-id', 'arn:aws:kms:eu-west-3:971671216490:key/test', '--sign-kms-region', 'eu-west-3',
      '--public-key-out', failPubOut,
    ], { cwd: root, encoding: 'utf8', env: { ...process.env, MOCK_KMS_FAIL_PUBKEY: mode } });
    assert.equal(failRes.status, 1, failRes.stderr || failRes.stdout);
    assert.match(failRes.stderr, /BOOTSTRAP_PACK_KMS_SIGN_FAILED|BOOTSTRAP_PACK_KMS_PUBLIC_KEY_MISSING/);
  }

  // 3. Valid KMS --public-key-out exports PEM out-of-band and verifies cleanly in standalone aws-root-bootstrap CLI
  const okDir = path.join(cleanRoot, 'bundle-kms-cli-ok');
  const pubOut = path.join(cleanRoot, 'out-of-band-trust-root.pub.pem');
  const okRes = spawnSync(process.execPath, [
    '--import', preloadUrl, packerCli, '--out-dir', okDir, '--clean', '--skip-build',
    '--sign-kms-key-id', 'arn:aws:kms:eu-west-3:971671216490:key/test', '--sign-kms-region', 'eu-west-3',
    '--public-key-out', pubOut,
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(okRes.status, 0, okRes.stderr || okRes.stdout);
  const cliSummary = JSON.parse(okRes.stdout);
  assert.equal(cliSummary.signed, true);
  assert.equal(cliSummary.signingMode, 'AWS_KMS_RSASSA_PSS_SHA_256');
  assert.equal(cliSummary.publicKeyOut, pubOut);
  assert.match(cliSummary.signingPublicKeySha256, /^[a-f0-9]{64}$/);
  const exportedPem = readFileSync(pubOut, 'utf8');
  assert.equal(exportedPem, cliSummary.signingPublicKeyPem);

  const handoffRes = spawnSync(process.execPath, [
    path.join(okDir, 'scripts/bootstrap/aws-root-bootstrap.mjs'),
    '--mode', 'render-operator-handoff',
    '--account-id', '971671216490', '--region', 'eu-west-3',
    '--environment', 'staging', '--organization-namespace', 'airroofers',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--custom-root-dir', okDir, '--handoff-out-dir', path.join(cleanRoot, 'handoff-cli-ok'),
  ], {
    cwd: cleanRoot,
    encoding: 'utf8',
    env: { PATH: path.dirname(process.execPath), Path: path.dirname(process.execPath), UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM: exportedPem },
  });
  assert.equal(handoffRes.status, 0, handoffRes.stderr || handoffRes.stdout);
});
