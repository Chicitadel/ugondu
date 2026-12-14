/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Bootstrap / Standalone Normal-Deployer Plan CLI Regression Tests
 * File           : aws-normal-deployer-plan-cli.test.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-12
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { generateKeyPairSync } from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { packStandaloneBootstrapBundle } from '../scripts/bootstrap/pack-standalone-bundle.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cli = path.join(root, 'scripts/bootstrap/aws-normal-deployer-plan.mjs');

test('normal-deployer CLI rejects credential flags, unreplaced placeholders, and inside-bundle --out-dir', () => {
  for (const arg of ['--access-key', '--secret-key', '--session-token', '--aws-secret-access-key']) {
    const res = spawnSync(process.execPath, [cli, arg, 'not-a-secret'], { cwd: root, encoding: 'utf8' });
    assert.equal(res.status, 2);
    assert.match(res.stderr, /NORMAL_DEPLOYER_CLI_ARGUMENT_ERROR/);
  }
  const placeholderRes = spawnSync(process.execPath, [cli, '--account-id', 'YOUR_ACCOUNT_ID'], { cwd: root, encoding: 'utf8' });
  assert.equal(placeholderRes.status, 2);
  assert.match(placeholderRes.stderr, /NORMAL_DEPLOYER_CLI_PLACEHOLDER_NOT_REPLACED:--account-id/);

  const insideRes = spawnSync(process.execPath, [
    cli,
    '--mode', 'preview-plan',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--project-slug', 'akpati',
    '--transaction-id', 'tx-inside-check-001',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--execution-role-arn', 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
    '--custom-root-dir', root,
    '--out-dir', path.join(root, 'tmp-inside-out'),
  ], { cwd: root, encoding: 'utf8' });
  assert.equal(insideRes.status, 2);
  assert.match(insideRes.stderr, /NORMAL_DEPLOYER_OUT_DIR_INSIDE_BUNDLE_FORBIDDEN/);
});

test('clean-machine standalone package runs normal-deployer preview-plan, reserve-and-compile, S3 ownership read-back, collision retry, and tamper rejection without npm/tsc/monorepo', (t) => {
  const cleanRoot = mkdtempSync(path.join(tmpdir(), 'ugondu-normal-deployer-clean-'));
  const standaloneDir = path.join(cleanRoot, 'bundle');
  const workDir = path.join(cleanRoot, 'isolated-workdir');
  mkdirSync(workDir, { recursive: true });
  t.after(() => rmSync(cleanRoot, { recursive: true, force: true }));

  const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKeyPem = publicKey.export({ type: 'spki', format: 'pem' });
  const privateKeyPem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  const packed = packStandaloneBootstrapBundle({
    rootDir: root,
    outDir: standaloneDir,
    cleanOutDir: true,
    skipBuild: existsSync(path.join(root, 'server/shared/dist/i18n.js')) &&
      existsSync(path.join(root, 'server/capabilities/dist/continuity/UniversalBootstrapRuntime.js')),
    privateKeyPem,
  });
  assert.equal(packed.requiredArtifactCount, 74);
  assert.equal(packed.runtimeArtifactCount, 14);

  const standaloneCli = path.join(standaloneDir, 'scripts/bootstrap/aws-normal-deployer-plan.mjs');
  const cleanEnv = {
    PATH: path.dirname(process.execPath),
    Path: path.dirname(process.execPath),
    UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM: publicKeyPem,
  };

  // 1. Air-gapped preview-plan from unrelated cwd without npm/tsc/aws
  const previewOut = path.join(cleanRoot, 'preview-out');
  const previewRes = spawnSync(process.execPath, [
    standaloneCli,
    '--mode', 'preview-plan',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--project-slug', 'akpati',
    '--transaction-id', 'tx-clean-normal-001',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--execution-role-arn', 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
    '--custom-root-dir', standaloneDir,
    '--out-dir', previewOut,
  ], { cwd: workDir, encoding: 'utf8', env: cleanEnv });
  assert.equal(previewRes.status, 0, previewRes.stderr || previewRes.stdout);
  const previewJson = JSON.parse(previewRes.stdout);
  assert.equal(previewJson.status, 'PREVIEW_READY');
  assert.equal(previewJson.reservationStatus, 'NOT_RESERVED_OFFLINE_PREVIEW');
  assert.equal(previewJson.runtimeExecutionMode, 'SIGNED_STANDALONE_RUNTIME');
  assert.equal(
    previewJson.rootRegistryTableName,
    'ugondu-airroofers-ugondu-staging-aws-eu-west-3-aws-dynamodb-table-root-name-registry-7cc3d4b22db8e00a',
  );
  assert.equal(previewJson.resourceNameIntents.length, 2);

  // 2. Mocked AWS CLI preload covering DynamoDB root table verification, conditional reservations,
  //    Access Analyzer validation, S3 create + ownership tag read-back, idempotent Pass 2, unowned conflict tombstone retry, and teardown absence verification.
  const statePath = path.join(cleanRoot, 'mock-aws-state.json');
  writeFileSync(statePath, JSON.stringify({
    tableOwnerDigest: '014378e15d16835369ffac3cdb125e4e39dd8fbe0248575815d029b3040b3d4e',
    items: {},
    buckets: {},
    foreignOccupiedBuckets: [],
  }), 'utf8');

  const preloadPath = path.join(cleanRoot, 'mock-aws-normal-preload.mjs');
  writeFileSync(preloadPath, [
    "import childProcess from 'node:child_process';",
    "import fs from 'node:fs';",
    "import util from 'node:util';",
    "import { syncBuiltinESMExports } from 'node:module';",
    `const stateFile = ${JSON.stringify(statePath)};`,
    "function readState() { return JSON.parse(fs.readFileSync(stateFile, 'utf8')); }",
    "function writeState(s) { fs.writeFileSync(stateFile, JSON.stringify(s, null, 2), 'utf8'); }",
    "function argVal(args, flag) { const idx = args.indexOf(flag); return idx >= 0 ? args[idx + 1] : undefined; }",
    "function handleAws(args) {",
    "  const st = readState();",
    "  const svc = args[0], op = args[1];",
    "  if (svc === 'dynamodb' && op === 'describe-table') {",
    "    const t = argVal(args, '--table-name');",
    "    return { status: 0, stdout: JSON.stringify({ Table: { TableName: t, TableArn: `arn:aws:dynamodb:eu-west-3:971671216490:table/${t}`, TableStatus: 'ACTIVE', DeletionProtectionEnabled: true, KeySchema: [{ AttributeName: 'scopeKey', KeyType: 'HASH' }, { AttributeName: 'candidate', KeyType: 'RANGE' }], SSEDescription: { Status: 'ENABLED', SSEType: 'KMS', KMSMasterKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/58dc85bb-5a1f-477e-812f-fbea41a82af6' } } }), stderr: '' };",
    "  }",
    "  if (svc === 'dynamodb' && op === 'describe-continuous-backups') {",
    "    return { status: 0, stdout: JSON.stringify({ ContinuousBackupsDescription: { PointInTimeRecoveryDescription: { PointInTimeRecoveryStatus: 'ENABLED' } } }), stderr: '' };",
    "  }",
    "  if (svc === 'dynamodb' && op === 'get-resource-policy') {",
    "    return { status: 254, stdout: '', stderr: 'An error occurred (PolicyNotFoundException) when calling the GetResourcePolicy operation: Resource policy not found' };",
    "  }",
    "  if (svc === 'dynamodb' && op === 'list-tags-of-resource') {",
    "    return { status: 0, stdout: JSON.stringify({ Tags: [{ Key: 'UgonduIdentityDigest', Value: st.tableOwnerDigest }, { Key: 'UgonduManagedBy', Value: 'UgonduRootBootstrapEngine' }, { Key: 'UgonduProduct', Value: 'ugondu' }] }), stderr: '' };",
    "  }",
    "  if (svc === 'dynamodb' && op === 'put-item') {",
    "    const item = JSON.parse(argVal(args, '--item'));",
    "    const k = `${item.scopeKey.S}::${item.candidate.S}`;",
    "    if (st.items[k]) return { status: 254, stdout: '', stderr: 'ConditionalCheckFailedException' };",
    "    st.items[k] = item; writeState(st);",
    "    return { status: 0, stdout: '{}', stderr: '' };",
    "  }",
    "  if (svc === 'dynamodb' && op === 'get-item') {",
    "    const key = JSON.parse(argVal(args, '--key'));",
    "    const k = `${key.scopeKey.S}::${key.candidate.S}`;",
    "    return { status: 0, stdout: JSON.stringify(st.items[k] ? { Item: st.items[k] } : {}), stderr: '' };",
    "  }",
    "  if (svc === 'dynamodb' && op === 'update-item') {",
    "    const key = JSON.parse(argVal(args, '--key'));",
    "    const vals = JSON.parse(argVal(args, '--expression-attribute-values'));",
    "    const k = `${key.scopeKey.S}::${key.candidate.S}`;",
    "    if (!st.items[k] || st.items[k].ownerKey.S !== vals[':owner'].S || st.items[k].reservationState.S !== 'RESERVED') {",
    "      return { status: 254, stdout: '', stderr: 'ConditionalCheckFailedException' };",
    "    }",
    "    st.items[k].reservationState = { S: 'ABORTED' }; writeState(st);",
    "    return { status: 0, stdout: '{}', stderr: '' };",
    "  }",
    "  if (svc === 'accessanalyzer' && op === 'validate-policy') {",
    "    return { status: 0, stdout: JSON.stringify({ findings: [] }), stderr: '' };",
    "  }",
    "  if (svc === 's3api' && op === 'create-bucket') {",
    "    const b = argVal(args, '--bucket');",
    "    if (st.foreignOccupiedBuckets.includes(b)) return { status: 254, stdout: '', stderr: 'An error occurred (BucketAlreadyExists) when calling the CreateBucket operation' };",
    "    if (st.buckets[b]) return { status: 254, stdout: '', stderr: 'An error occurred (BucketAlreadyOwnedByYou) when calling the CreateBucket operation' };",
    "    st.buckets[b] = { region: 'eu-west-3', tags: [] }; writeState(st);",
    "    return { status: 0, stdout: JSON.stringify({ Location: `http://${b}.s3.amazonaws.com/` }), stderr: '' };",
    "  }",
    "  if (svc === 's3api' && op === 'put-bucket-tagging') {",
    "    const b = argVal(args, '--bucket');",
    "    st.buckets[b].tags = JSON.parse(argVal(args, '--tagging')).TagSet; writeState(st);",
    "    return { status: 0, stdout: '', stderr: '' };",
    "  }",
    "  if (svc === 's3api' && op === 'get-bucket-location') {",
    "    const b = argVal(args, '--bucket');",
    "    if (st.foreignOccupiedBuckets.includes(b)) return { status: 254, stdout: '', stderr: 'An error occurred (AccessDenied) when calling the GetBucketLocation operation' };",
    "    if (!st.buckets[b]) return { status: 254, stdout: '', stderr: 'An error occurred (NoSuchBucket) when calling the GetBucketLocation operation' };",
    "    return { status: 0, stdout: JSON.stringify({ LocationConstraint: st.buckets[b].region }), stderr: '' };",
    "  }",
    "  if (svc === 's3api' && op === 'get-bucket-tagging') {",
    "    const b = argVal(args, '--bucket');",
    "    if (!st.buckets[b]) return { status: 254, stdout: '', stderr: 'An error occurred (NoSuchBucket) when calling the GetBucketTagging operation' };",
    "    return { status: 0, stdout: JSON.stringify({ TagSet: st.buckets[b].tags }), stderr: '' };",
    "  }",
    "  if (svc === 's3api' && op === 'delete-bucket') {",
    "    const b = argVal(args, '--bucket');",
    "    delete st.buckets[b]; writeState(st);",
    "    return { status: 0, stdout: '', stderr: '' };",
    "  }",
    "  throw new Error(`UNMOCKED_AWS_CALL:${args.join(' ')}`);",
    "}",
    "const origSpawnSync = childProcess.spawnSync;",
    "const origExecFile = childProcess.execFile;",
    "childProcess.spawnSync = function(cmd, args = [], opts) {",
    "  if (cmd === 'aws') return handleAws(args);",
    "  return origSpawnSync.call(this, cmd, args, opts);",
    "};",
    "function patchedExecFile(cmd, args, opts, cb) {",
    "  const callback = typeof opts === 'function' ? opts : cb;",
    "  if (cmd === 'aws') {",
    "    const res = handleAws(args);",
    "    if (res.status !== 0) {",
    "      const err = new Error(res.stderr || 'aws failed'); err.code = res.status; err.stderr = res.stderr; err.stdout = res.stdout;",
    "      return process.nextTick(() => callback(err, res.stdout, res.stderr));",
    "    }",
    "    return process.nextTick(() => callback(null, res.stdout, res.stderr));",
    "  }",
    "  return origExecFile.call(this, cmd, args, opts, cb);",
    "}",
    "patchedExecFile[util.promisify.custom] = (cmd, args, opts) => new Promise((resolve, reject) => {",
    "  patchedExecFile(cmd, args, opts, (err, stdout, stderr) => (err ? reject(err) : resolve({ stdout, stderr })));",
    "});",
    "childProcess.execFile = patchedExecFile;",
    "syncBuiltinESMExports();",
  ].join('\n'), 'utf8');

  const preloadUrl = pathToFileURL(preloadPath).href;

  // Pre-occupy attempt-0 S3 bucket name as foreign-owned to exercise collision tombstone + attempt-1 recompilation!
  const attempt0Bucket = previewJson.resourceNameIntents.find(i => i.profileId === 'aws-s3-global').candidate.candidate;
  const st0 = JSON.parse(readFileSync(statePath, 'utf8'));
  st0.foreignOccupiedBuckets = [attempt0Bucket];
  writeFileSync(statePath, JSON.stringify(st0, null, 2), 'utf8');

  const qualifyOut = path.join(cleanRoot, 'qualify-out');
  const qualifyRes = spawnSync(process.execPath, [
    '--import', preloadUrl,
    standaloneCli,
    '--mode', 'qualify-s3-ownership',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--project-slug', 'akpati',
    '--transaction-id', 'tx-clean-normal-001',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--execution-role-arn', 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
    '--validate-access-analyzer', 'true',
    '--custom-root-dir', standaloneDir,
    '--out-dir', qualifyOut,
  ], { cwd: workDir, encoding: 'utf8', env: cleanEnv });
  assert.equal(qualifyRes.status, 0, qualifyRes.stderr || qualifyRes.stdout);
  const qualifyJson = JSON.parse(qualifyRes.stdout);
  assert.equal(qualifyJson.status, 'QUALIFIED_RESERVATION_AND_PROVIDER_OWNERSHIP_READBACK');
  assert.equal(qualifyJson.s3Qualification.firstPass.collisionAttempt, 1);
  assert.notEqual(qualifyJson.s3Qualification.firstPass.candidate, attempt0Bucket);
  assert.equal(qualifyJson.s3Qualification.firstPass.providerStatus, 'CREATED');
  assert.equal(qualifyJson.s3Qualification.secondPassIdempotentAdoption.status, 'ALREADY_RESERVED_BY_OWNER');
  assert.equal(qualifyJson.s3Qualification.secondPassIdempotentAdoption.providerStatus, 'ALREADY_EXISTS_SAME_OWNER');
  assert.equal(qualifyJson.s3Qualification.teardown.teardownVerifiedAbsent, true);
  assert.equal(qualifyJson.accessAnalyzerReceipts.length, 2);

  // Verify attempt-0 reservation was permanently tombstoned as ABORTED in DynamoDB state
  const finalDbState = JSON.parse(readFileSync(statePath, 'utf8'));
  const tombstonedEntry = Object.values(finalDbState.items).find(item => item.candidate.S === attempt0Bucket);
  assert.equal(tombstonedEntry.reservationState.S, 'ABORTED');

  // Verify compiled iac_service_role policy pack contains only the attempt-1 S3 ARN, never attempt-0
  const iacPackRaw = readFileSync(path.join(qualifyOut, 'iac_service_role-policy-pack.json'), 'utf8');
  assert.ok(iacPackRaw.includes(`arn:aws:s3:::${qualifyJson.s3Qualification.firstPass.candidate}`));
  assert.ok(!iacPackRaw.includes(`arn:aws:s3:::${attempt0Bucket}`));

  // 3. Fail closed if standalone normal-deployer CLI script itself is tampered after signing
  appendFileSync(standaloneCli, '\n// tampered normal deployer cli\n', 'utf8');
  const tamperRes = spawnSync(process.execPath, [
    standaloneCli,
    '--mode', 'preview-plan',
    '--account-id', '971671216490',
    '--region', 'eu-west-3',
    '--environment', 'staging',
    '--organization-namespace', 'airroofers',
    '--project-slug', 'akpati',
    '--transaction-id', 'tx-tampered-001',
    '--caller-principal-arn', 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
    '--execution-role-arn', 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
    '--custom-root-dir', standaloneDir,
    '--out-dir', path.join(cleanRoot, 'tamper-out'),
  ], { cwd: workDir, encoding: 'utf8', env: cleanEnv });
  assert.equal(tamperRes.status, 1);
  assert.match(tamperRes.stderr, /BUNDLE_SIGNATURE_INVALID|NORMAL_DEPLOYER_CLI_SOURCE_MISMATCH/);
});
