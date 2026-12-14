#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Bootstrap / Standalone Normal-Deployer Plan & Ownership CLI
 * File           : aws-normal-deployer-plan.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-12
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import path from 'node:path';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  verifyDetachedBundleSignatureBeforeLoad,
  verifySignedStandaloneRuntimeBeforeLoad,
} from './aws-root-bootstrap.mjs';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRepositoryRoot = path.resolve(scriptDir, '../..');
const defaultRequire = createRequire(import.meta.url);

function sha256Hex(input) {
  return createHash('sha256').update(input).digest('hex');
}

function isSameOrSubpath(parentDir, childDir) {
  const rel = path.relative(parentDir, childDir);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function assertSelfScriptMatchesSignedManifest(rootDir) {
  const bundlePath = path.join(rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.json');
  const bundle = JSON.parse(readFileSync(bundlePath, 'utf8'));
  const entry = (bundle.required_package_contents ?? []).find(
    item => item.path === 'scripts/bootstrap/aws-normal-deployer-plan.mjs' && item.required === true,
  );
  if (!entry || bundle.entrypoints?.aws_normal_deployer_plan_cli !== 'scripts/bootstrap/aws-normal-deployer-plan.mjs') {
    throw new Error('NORMAL_DEPLOYER_CLI_NOT_MANIFESTED');
  }
  const expectedPath = path.join(rootDir, entry.path);
  const runningPath = fileURLToPath(import.meta.url);
  if (!existsSync(expectedPath) || sha256Hex(readFileSync(expectedPath)) !== sha256Hex(readFileSync(runningPath))) {
    throw new Error('NORMAL_DEPLOYER_CLI_SOURCE_MISMATCH');
  }
}

function ensureVerifiedRuntimeAvailable(rootDir, sourceManifestDigest) {
  if (existsSync(path.join(rootDir, '.governance/platform/bootstrap/standalone-runtime-manifest.json'))) {
    verifySignedStandaloneRuntimeBeforeLoad(rootDir, sourceManifestDigest);
    return 'SIGNED_STANDALONE_RUNTIME';
  }
  const cmd = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'npm';
  const args = process.platform === 'win32' ? ['/d', '/s', '/c', 'npm.cmd run bootstrap:build'] : ['run', 'bootstrap:build'];
  const res = spawnSync(cmd, args, { cwd: rootDir, stdio: 'inherit', shell: false });
  if (res.error || res.status !== 0) {
    throw new Error(`NORMAL_DEPLOYER_SCOPED_BUILD_FAILED:${res.error?.message || res.status}`);
  }
  return 'SCOPED_WORKSPACE_BUILD';
}

function loadContinuityModules(rootDir) {
  const distDir = path.resolve(rootDir, 'server/capabilities/dist/continuity');
  const runtimePath = path.join(distDir, 'UniversalBootstrapRuntime.js');
  if (!existsSync(runtimePath)) throw new Error('NORMAL_DEPLOYER_RUNTIME_BUILD_MISSING');
  const scopedRequire = existsSync(path.join(rootDir, 'node_modules/@ugondu/shared/package.json'))
    ? createRequire(runtimePath)
    : defaultRequire;
  return {
    ...scopedRequire(runtimePath),
    ...scopedRequire(path.join(distDir, 'ResourceNamingStrategy.js')),
    ...scopedRequire(path.join(distDir, 'DynamoDbResourceNameRegistry.js')),
    ...scopedRequire(path.join(distDir, 'RootBootstrapEngine.js')),
    ...scopedRequire(path.join(distDir, 'AwsCliRootBootstrapTransport.js')),
  };
}

function runAwsJson(args) {
  const res = spawnSync('aws', [...args, '--output', 'json'], {
    encoding: 'utf8',
    shell: false,
    maxBuffer: 4 * 1024 * 1024,
  });
  if (res.error) throw new Error(`AWS_CLI_EXEC_ERROR:${res.error.message}`);
  if (res.status !== 0) {
    const err = new Error(`AWS_CLI_FAILED(${args.slice(0, 2).join(' ')}):${(res.stderr || res.stdout || '').trim()}`);
    err.stderr = res.stderr || '';
    throw err;
  }
  const trimmed = (res.stdout || '').trim();
  return trimmed ? JSON.parse(trimmed) : {};
}

class AwsCliS3BucketProviderPort {
  constructor({ region, projectSlug, environment, transactionId, planDigestGetter }) {
    this.region = region;
    this.projectSlug = projectSlug;
    this.environment = environment;
    this.transactionId = transactionId;
    this.planDigestGetter = planDigestGetter;
  }

  async create(candidate) {
    const bucket = candidate.candidate;
    const createArgs = ['s3api', 'create-bucket', '--bucket', bucket, '--region', this.region];
    if (this.region !== 'us-east-1') {
      createArgs.push('--create-bucket-configuration', `LocationConstraint=${this.region}`);
    }
    try {
      runAwsJson(createArgs);
    } catch (error) {
      const msg = String(error?.message || '');
      if (/BucketAlreadyOwnedByYou/i.test(msg)) {
        return { status: 'ALREADY_EXISTS', resourceId: `arn:aws:s3:::${bucket}` };
      }
      throw error;
    }
    const tagSet = [
      { Key: 'UgonduManagedBy', Value: 'UgonduNormalDeployer' },
      { Key: 'UgonduIdentityDigest', Value: candidate.identityDigest },
      { Key: 'UgonduProjectSlug', Value: this.projectSlug },
      { Key: 'UgonduEnvironment', Value: this.environment },
      { Key: 'UgonduTransactionId', Value: this.transactionId },
      { Key: 'UgonduPlanDigest', Value: this.planDigestGetter() },
    ];
    runAwsJson([
      's3api', 'put-bucket-tagging',
      '--region', this.region,
      '--bucket', bucket,
      '--tagging', JSON.stringify({ TagSet: tagSet }),
    ]);
    return { status: 'CREATED', resourceId: `arn:aws:s3:::${bucket}` };
  }

  async verifyOwnership(candidate, identityDigest) {
    const bucket = candidate.candidate;
    let locationOut;
    try {
      locationOut = runAwsJson(['s3api', 'get-bucket-location', '--region', this.region, '--bucket', bucket]);
    } catch (error) {
      const msg = String(error?.message || '');
      if (/NoSuchBucket|AccessDenied|AllAccessDisabled|IllegalLocationConstraintException/i.test(msg)) {
        return { owned: false, detail: msg };
      }
      throw error;
    }
    const normalizedLocation = locationOut.LocationConstraint || 'us-east-1';
    if (normalizedLocation !== this.region) {
      return { owned: false, detail: `BUCKET_REGION_MISMATCH:${normalizedLocation}!=${this.region}` };
    }
    let tagOut;
    try {
      tagOut = runAwsJson(['s3api', 'get-bucket-tagging', '--region', this.region, '--bucket', bucket]);
    } catch (error) {
      const msg = String(error?.message || '');
      if (/NoSuchTagSet|NoSuchBucket|AccessDenied/i.test(msg)) {
        return { owned: false, detail: msg };
      }
      throw error;
    }
    const tags = Object.fromEntries((tagOut.TagSet ?? []).map(t => [t.Key, t.Value]));
    const owned = tags.UgonduIdentityDigest === identityDigest && tags.UgonduManagedBy === 'UgonduNormalDeployer';
    return {
      owned,
      resourceId: `arn:aws:s3:::${bucket}`,
      detail: owned ? 'EXACT_TAG_AND_REGION_MATCH' : `TAG_DIGEST_MISMATCH:${tags.UgonduIdentityDigest || 'missing'}`,
    };
  }

  isNameConflict(error) {
    const msg = String(error instanceof Error ? error.message : error);
    return /BucketAlreadyExists|BucketAlreadyOwnedByYou/i.test(msg);
  }

  deleteAndVerifyAbsence(bucketName) {
    runAwsJson(['s3api', 'delete-bucket', '--region', this.region, '--bucket', bucketName]);
    const check = spawnSync('aws', [
      's3api', 'get-bucket-location', '--region', this.region, '--bucket', bucketName, '--output', 'json',
    ], { encoding: 'utf8', shell: false });
    const combined = `${check.stdout || ''}\n${check.stderr || ''}`;
    if (check.status !== 0 && /NoSuchBucket/i.test(combined)) {
      return { deleted: true, teardownVerifiedAbsent: true };
    }
    throw new Error(`S3_TEARDOWN_ABSENCE_UNVERIFIED:${combined.trim() || check.status}`);
  }
}

const specs = {
  mode: 'UGONDU_NORMAL_PLAN_MODE',
  'account-id': 'UGONDU_NORMAL_PLAN_ACCOUNT_ID',
  region: 'UGONDU_NORMAL_PLAN_REGION',
  environment: 'UGONDU_NORMAL_PLAN_ENVIRONMENT',
  'organization-namespace': 'UGONDU_NORMAL_PLAN_ORGANIZATION_NAMESPACE',
  'project-slug': 'UGONDU_NORMAL_PLAN_PROJECT_SLUG',
  'transaction-id': 'UGONDU_NORMAL_PLAN_TRANSACTION_ID',
  'caller-principal-arn': 'UGONDU_NORMAL_PLAN_CALLER_PRINCIPAL_ARN',
  'execution-role-arn': 'UGONDU_NORMAL_PLAN_EXECUTION_ROLE_ARN',
  'iac-service-role-arn': 'UGONDU_NORMAL_PLAN_IAC_SERVICE_ROLE_ARN',
  'cloudformation-template-file': 'UGONDU_NORMAL_PLAN_CFN_TEMPLATE_FILE',
  's3-logical-id': 'UGONDU_NORMAL_PLAN_S3_LOGICAL_ID',
  'out-dir': 'UGONDU_NORMAL_PLAN_OUT_DIR',
  'custom-root-dir': 'UGONDU_ROOT_DIR',
  'validate-access-analyzer': 'UGONDU_NORMAL_PLAN_VALIDATE_ACCESS_ANALYZER',
  'retain-created-bucket': 'UGONDU_NORMAL_PLAN_RETAIN_CREATED_BUCKET',
};

const requiredCommon = [
  'account-id', 'region', 'environment', 'organization-namespace',
  'project-slug', 'transaction-id', 'caller-principal-arn', 'execution-role-arn', 'out-dir',
];

const usage = `Ugondu AWS Normal-Deployer Plan, Name Reservation & Ownership Read-Back CLI

Usage:
  node scripts/bootstrap/aws-normal-deployer-plan.mjs \\
    --mode <preview-plan|reserve-and-compile|qualify-s3-ownership> \\
    --account-id <12-digits> --region <region> \\
    --environment <name> --organization-namespace <slug> \\
    --project-slug <slug> --transaction-id <id> \\
    --caller-principal-arn <arn> --execution-role-arn <arn> \\
    [--iac-service-role-arn <arn>] \\
    [--cloudformation-template-file <path>] [--s3-logical-id <LogicalId>] \\
    [--validate-access-analyzer <true|false>] [--retain-created-bucket <true|false>] \\
    [--custom-root-dir <bundle-dir>] --out-dir <outside-bundle-output-dir>
`;

function parseArgs(argv) {
  const values = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--help' || token === '-h') return { help: true, values };
    if (!token.startsWith('--')) throw new Error(`Unexpected positional argument: ${token}`);
    const eq = token.indexOf('=');
    const key = token.slice(2, eq < 0 ? undefined : eq);
    if (!(key in specs)) throw new Error(`Unsupported option: --${key}`);
    if (key in values) throw new Error(`Duplicate option: --${key}`);
    const val = eq >= 0 ? token.slice(eq + 1) : argv[++i];
    if (typeof val !== 'string' || !val.length || val.startsWith('--')) throw new Error(`Missing value for --${key}`);
    if (/^(?:YOUR_|REPLACE_)/i.test(val.trim()) || /^<[^>]+>$/.test(val.trim())) {
      throw new Error(`NORMAL_DEPLOYER_CLI_PLACEHOLDER_NOT_REPLACED:--${key}`);
    }
    values[key] = val;
  }
  return { help: false, values };
}

function buildTemplateContent(templateFilePath, s3LogicalId) {
  if (templateFilePath) {
    const abs = path.resolve(templateFilePath);
    if (!existsSync(abs)) throw new Error(`CFN_TEMPLATE_FILE_MISSING:${abs}`);
    return readFileSync(abs, 'utf8');
  }
  const logicalId = s3LogicalId || 'QualificationArtifactBucket';
  if (!/^[A-Za-z][A-Za-z0-9]{1,63}$/.test(logicalId)) {
    throw new Error(`INVALID_S3_LOGICAL_ID:${logicalId}`);
  }
  return JSON.stringify({
    AWSTemplateFormatVersion: '2010-09-09',
    Resources: { [logicalId]: { Type: 'AWS::S3::Bucket', Properties: {} } },
  });
}

function compileRolePolicyPacks(UniversalBootstrapRuntime, graph, roleArnsByRole, validateAnalyzer, region) {
  const mutatingRoles = Array.from(new Set(
    graph.operations.map(op => op.targetRoleId).filter(r => r !== 'runner_base' && r !== 'observer_verifier'),
  ));
  const packs = [];
  const accessAnalyzerReceipts = [];
  for (const roleId of mutatingRoles) {
    const targetRoleArn = roleArnsByRole[roleId];
    if (!targetRoleArn) throw new Error(`NORMAL_DEPLOYER_MISSING_ROLE_ARN:${roleId}`);
    const pack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({ graph, roleId, targetRoleArn });
    packs.push(pack);
    if (validateAnalyzer) {
      for (const doc of pack.policy_documents) {
        const res = runAwsJson([
          'accessanalyzer', 'validate-policy', '--region', region,
          '--policy-type', 'IDENTITY_POLICY', '--policy-document', JSON.stringify(doc.document),
        ]);
        const blocking = (res.findings ?? []).filter(f => f.findingType === 'ERROR' || f.findingType === 'SECURITY_WARNING');
        if (blocking.length > 0) {
          throw new Error(`ACCESS_ANALYZER_POLICY_REJECTED:${doc.policy_name}:${JSON.stringify(blocking)}`);
        }
        accessAnalyzerReceipts.push({
          policyName: doc.policy_name,
          digest: doc.digest,
          findingCount: (res.findings ?? []).length,
          errorOrSecurityWarningCount: 0,
        });
      }
    }
  }
  return { packs, accessAnalyzerReceipts };
}

async function main() {
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    process.stderr.write(`NORMAL_DEPLOYER_CLI_ARGUMENT_ERROR: ${error.message}\n\n${usage}`);
    process.exitCode = 2;
    return;
  }
  if (parsed.help) {
    process.stdout.write(usage);
    return;
  }

  const values = {};
  for (const [k, envKey] of Object.entries(specs)) values[k] = parsed.values[k] ?? process.env[envKey];
  const mode = values.mode ?? 'reserve-and-compile';
  if (!['preview-plan', 'reserve-and-compile', 'qualify-s3-ownership'].includes(mode)) {
    process.stderr.write(`NORMAL_DEPLOYER_CLI_ARGUMENT_ERROR: Unsupported --mode ${mode}\n`);
    process.exitCode = 2;
    return;
  }
  const missing = requiredCommon.filter(k => !values[k]);
  if (missing.length > 0) {
    process.stderr.write(`NORMAL_DEPLOYER_CLI_REQUIRED_INPUTS_MISSING: ${missing.map(k => `--${k}`).join(', ')}\n`);
    process.exitCode = 2;
    return;
  }

  const rootDir = path.resolve(values['custom-root-dir'] ?? defaultRepositoryRoot);
  const outDir = path.resolve(values['out-dir']);
  const resolvedRoot = existsSync(rootDir) ? realpathSync(rootDir) : rootDir;
  if (isSameOrSubpath(resolvedRoot, outDir) || isSameOrSubpath(outDir, resolvedRoot)) {
    process.stderr.write('NORMAL_DEPLOYER_OUT_DIR_INSIDE_BUNDLE_FORBIDDEN\n');
    process.exitCode = 2;
    return;
  }

  process.env.UGONDU_REQUIRE_BUNDLE_SIGNATURE = 'true';
  try {
    const sourceManifestDigest = verifyDetachedBundleSignatureBeforeLoad(rootDir);
    assertSelfScriptMatchesSignedManifest(rootDir);
    const runtimeExecutionMode = ensureVerifiedRuntimeAvailable(rootDir, sourceManifestDigest);
    const {
      UniversalBootstrapRuntime, ResourceNamingStrategy, DynamoDbResourceNameRegistry,
      AwsCliDynamoDbTransport, RootBootstrapEngine, AwsCliRootBootstrapTransport,
    } = loadContinuityModules(rootDir);

    const rootNames = RootBootstrapEngine.deriveRootResourceNames({
      accountId: values['account-id'], region: values.region, environment: values.environment,
      organizationNamespace: values['organization-namespace'], callerPrincipalArn: values['caller-principal-arn'],
      transactionId: values['transaction-id'], customRootDir: rootDir,
    });

    const iacRoleArn = values['iac-service-role-arn'] || values['execution-role-arn'];
    const templateContent = buildTemplateContent(values['cloudformation-template-file'], values['s3-logical-id']);
    const initialGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      customRootDir: rootDir, accountId: values['account-id'], region: values.region,
      environment: values.environment, namingNamespace: values['organization-namespace'],
      projectSlug: values['project-slug'], transactionId: values['transaction-id'],
      callerPrincipalArn: values['caller-principal-arn'], executionRoleArn: values['execution-role-arn'],
      iacServiceRoleArn: iacRoleArn, cloudFormationTemplateContent: templateContent,
    });
    if (initialGraph.status !== 'READY') throw new Error(`PLAN_AUTHORITY_GAP:${JSON.stringify(initialGraph.authorityGap)}`);

    mkdirSync(outDir, { recursive: true });
    if (mode === 'preview-plan') {
      const preview = {
        status: 'PREVIEW_READY', reservationStatus: 'NOT_RESERVED_OFFLINE_PREVIEW', runtimeExecutionMode,
        sourceManifestDigest, rootRegistryTableName: rootNames.registryTableName,
        preReservationPlanDigest: initialGraph.planDigest, resourceNameIntents: initialGraph.resourceNameIntents,
      };
      writeFileSync(path.join(outDir, 'preview-plan.json'), JSON.stringify(preview, null, 2) + '\n', 'utf8');
      process.stdout.write(JSON.stringify(preview, null, 2) + '\n');
      return;
    }

    const rootTransport = new AwsCliRootBootstrapTransport(values.region);
    const tableState = await rootTransport.describeRegistryTable(rootNames.registryTableName);
    if (
      !tableState.exists || tableState.status !== 'ACTIVE' || !tableState.keySchemaValid ||
      !tableState.kmsEncrypted || !tableState.atRestEncryptionVerified || !tableState.pitrEnabled ||
      !tableState.deletionProtectionEnabled || !tableState.resourcePolicyVerified ||
      tableState.ownerIdentityDigest !== rootNames.identityDigest
    ) {
      throw new Error(`NORMAL_DEPLOYER_ROOT_REGISTRY_UNQUALIFIED:${JSON.stringify(tableState)}`);
    }

    const dynamoTransport = new AwsCliDynamoDbTransport(rootNames.registryTableName, values.region);
    const registry = new DynamoDbResourceNameRegistry(dynamoTransport);
    const intents = initialGraph.resourceNameIntents ?? [];
    const s3LogicalId = values['s3-logical-id'] || 'QualificationArtifactBucket';

    const nonS3Intents = mode === 'qualify-s3-ownership'
      ? intents.filter(i => !(i.request.resourceType === 'AWS::S3::Bucket' && i.request.logicalResourceId === s3LogicalId))
      : intents;
    const baseReceipts = [];
    const consistentReadbacks = [];
    for (const intent of nonS3Intents) {
      const receipt = await ResourceNamingStrategy.reserve(intent.request, registry);
      const readback = await dynamoTransport.getItemConsistent(receipt.scopeKey, receipt.candidate);
      if (!readback || readback.ownerKey !== receipt.ownerKey || readback.identityDigest !== receipt.identityDigest || readback.reservationState !== 'RESERVED') {
        throw new Error(`NORMAL_DEPLOYER_RESERVATION_READBACK_INVALID:${receipt.candidate}`);
      }
      baseReceipts.push(receipt);
      consistentReadbacks.push(readback);
    }

    const roleArnsByRole = {
      execution_role: values['execution-role-arn'], iac_service_role: iacRoleArn,
      dns_certificate_role: values['execution-role-arn'], state_artifact_role: values['execution-role-arn'],
      workload_runtime_role: values['execution-role-arn'],
    };
    const validateAnalyzer = values['validate-access-analyzer'] === 'true';
    let activeGraph, activePacks = [], accessAnalyzerReceipts = [], s3Qualification = null;

    if (mode === 'qualify-s3-ownership') {
      const s3Intent = intents.find(i => i.request.resourceType === 'AWS::S3::Bucket' && i.request.logicalResourceId === s3LogicalId);
      if (!s3Intent) throw new Error(`S3_QUALIFICATION_INTENT_NOT_FOUND:${s3LogicalId}`);
      const s3Provider = new AwsCliS3BucketProviderPort({
        region: values.region, projectSlug: values['project-slug'], environment: values.environment,
        transactionId: values['transaction-id'], planDigestGetter: () => activeGraph?.planDigest || initialGraph.planDigest,
      });
      const authorization = {
        authorizeCandidate: async (candidate) => {
          const readback = await dynamoTransport.getItemConsistent(candidate.scopeKey, candidate.candidate);
          if (!readback || readback.ownerKey !== candidate.ownerKey || readback.reservationState !== 'RESERVED') {
            throw new Error(`CANDIDATE_NOT_ACTIVE_IN_REGISTRY:${candidate.candidate}`);
          }
          const synthReceipt = {
            ...candidate, status: 'RESERVED', reservationId: readback.reservationId,
            receiptDigest: sha256Hex(JSON.stringify({ ...candidate, status: 'RESERVED', reservationId: readback.reservationId })),
          };
          const allReceipts = intents.map(i => (i.candidate.ownerKey === candidate.ownerKey ? synthReceipt : baseReceipts.find(r => r.ownerKey === i.candidate.ownerKey)));
          activeGraph = UniversalBootstrapRuntime.applyNameReservationsToPlan(initialGraph, allReceipts);
          const compiled = compileRolePolicyPacks(UniversalBootstrapRuntime, activeGraph, roleArnsByRole, validateAnalyzer, values.region);
          activePacks = compiled.packs;
          accessAnalyzerReceipts = compiled.accessAnalyzerReceipts;
          const authorityReceiptDigest = sha256Hex(JSON.stringify({
            planDigest: activeGraph.planDigest, candidate: candidate.candidate, reservationId: readback.reservationId,
            policyPackDigests: activePacks.flatMap(p => p.policy_documents.map(d => d.digest)),
          }));
          return { authorized: true, planDigest: activeGraph.planDigest, authorityReceiptDigest };
        },
      };

      const firstPass = await ResourceNamingStrategy.createWithCollisionRecovery(s3Intent.request, registry, s3Provider, authorization);
      const s3Readback = await dynamoTransport.getItemConsistent(firstPass.scopeKey, firstPass.candidate);
      consistentReadbacks.push(s3Readback);
      const secondPass = await ResourceNamingStrategy.createWithCollisionRecovery(s3Intent.request, registry, s3Provider, authorization);
      const teardown = values['retain-created-bucket'] === 'true'
        ? { deleted: false, teardownVerifiedAbsent: false, retainedByOperatorFlag: true }
        : s3Provider.deleteAndVerifyAbsence(firstPass.candidate);
      s3Qualification = { firstPass, secondPassIdempotentAdoption: secondPass, teardown };
    } else {
      activeGraph = UniversalBootstrapRuntime.applyNameReservationsToPlan(initialGraph, baseReceipts);
      const compiled = compileRolePolicyPacks(UniversalBootstrapRuntime, activeGraph, roleArnsByRole, validateAnalyzer, values.region);
      activePacks = compiled.packs;
      accessAnalyzerReceipts = compiled.accessAnalyzerReceipts;
    }

    writeFileSync(path.join(outDir, 'plan-operation-graph.json'), JSON.stringify(activeGraph, null, 2) + '\n', 'utf8');
    writeFileSync(path.join(outDir, 'reservation-readbacks.json'), JSON.stringify(consistentReadbacks, null, 2) + '\n', 'utf8');
    for (const pack of activePacks) {
      writeFileSync(path.join(outDir, `${pack.role_id}-policy-pack.json`), JSON.stringify(pack, null, 2) + '\n', 'utf8');
    }
    const summary = {
      status: mode === 'qualify-s3-ownership' ? 'QUALIFIED_RESERVATION_AND_PROVIDER_OWNERSHIP_READBACK' : 'RESERVED_AND_POLICY_PACKS_COMPILED',
      exitCode: 0, mode, runtimeExecutionMode, sourceManifestDigest,
      rootRegistry: {
        tableName: tableState.tableName, tableArn: tableState.tableArn,
        kmsKeyArn: tableState.kmsKeyArn, ownerIdentityDigest: tableState.ownerIdentityDigest,
      },
      preReservationPlanDigest: initialGraph.planDigest, boundPlanDigest: activeGraph.planDigest,
      resourceNameBindings: activeGraph.resourceNameBindings, reservationReceipts: activeGraph.resourceNameReservations,
      consistentRegistryReadbackCount: consistentReadbacks.length,
      compiledPolicyPacks: activePacks.map(p => ({
        roleId: p.role_id, policyPackId: p.policy_pack_id, planDigest: p.plan_digest,
        documents: p.policy_documents.map(d => ({ policyName: d.policy_name, digest: d.digest, chars: d.compact_char_length })),
      })),
      accessAnalyzerReceipts, s3Qualification,
    };
    writeFileSync(path.join(outDir, 'normal-deployer-plan-manifest.json'), JSON.stringify(summary, null, 2) + '\n', 'utf8');
    process.stdout.write(JSON.stringify(summary, null, 2) + '\n');
  } catch (error) {
    process.stderr.write(`NORMAL_DEPLOYER_CLI_FAILED: ${error instanceof Error ? error.message : String(error)}\n`);
    process.exitCode = 1;
  }
}

const resolveCliEntry = p => { try { return realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && resolveCliEntry(process.argv[1]) === resolveCliEntry(fileURLToPath(import.meta.url))) {
  await main();
}
