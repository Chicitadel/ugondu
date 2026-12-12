#!/usr/bin/env node
/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Bootstrap / Standalone Clean-Environment Bundle Packer
 * File           : pack-standalone-bundle.mjs
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-11
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import path from 'node:path';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import {
  constants as cryptoConstants,
  createHash,
  createPublicKey,
  sign as cryptoSign,
  verify as cryptoVerify,
} from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRepositoryRoot = path.resolve(scriptDir, '../..');

export const STANDALONE_COMPILED_CONTINUITY_MODULES = Object.freeze([
  'AwsCliRootBootstrapTransport.js',
  'AwsLiveIamAttestationAdapter.js',
  'CanonicalPolicyRegistry.js',
  'DynamoDbResourceNameRegistry.js',
  'DynamoDbRootBootstrapLease.js',
  'PermissionClosureEngine.js',
  'ResourceNamingStrategy.js',
  'RootBootstrapEngine.js',
  'UniversalBootstrapCompiler.js',
  'UniversalBootstrapRuntime.js',
  'UniversalBootstrapTypes.js',
]);

export const STANDALONE_RUNTIME_ALLOWLIST = Object.freeze([
  'node_modules/@ugondu/shared/i18n.js',
  'node_modules/@ugondu/shared/package.json',
  'server/shared/dist/i18n.js',
  ...STANDALONE_COMPILED_CONTINUITY_MODULES.map(file => `server/capabilities/dist/continuity/${file}`),
].slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));

function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonicalJson).join(',') + ']';
  return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalJson(value[key])).join(',') + '}';
}

function sha256File(filePath) {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

function isSameOrSubpath(parentDir, childDir) {
  const rel = path.relative(parentDir, childDir);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export function packStandaloneBootstrapBundle(options) {
  if (!options || !options.outDir) {
    throw new Error('BOOTSTRAP_PACK_OUT_DIR_UNSAFE');
  }
  const rootDir = path.resolve(options.rootDir ?? defaultRepositoryRoot);
  const outDir = path.resolve(options.outDir);
  if (
    outDir === path.parse(outDir).root ||
    isSameOrSubpath(outDir, rootDir) ||
    isSameOrSubpath(rootDir, outDir)
  ) {
    throw new Error('BOOTSTRAP_PACK_OUT_DIR_UNSAFE');
  }

  if (!options.skipBuild) {
    const buildCmd = process.platform === 'win32' ? (process.env.ComSpec || 'cmd.exe') : 'npm';
    const buildArgs = process.platform === 'win32'
      ? ['/d', '/s', '/c', 'npm.cmd run bootstrap:build']
      : ['run', 'bootstrap:build'];
    const buildRes = spawnSync(buildCmd, buildArgs, {
      cwd: rootDir,
      stdio: 'pipe',
      encoding: 'utf8',
      shell: false,
    });
    if (buildRes.error || buildRes.status !== 0) {
      throw new Error(`BOOTSTRAP_PACK_BUILD_FAILED:${buildRes.stderr || buildRes.error?.message || buildRes.status}`);
    }
  }

  const validateRes = spawnSync(process.execPath, ['scripts/bootstrap/validate-bundle.mjs'], {
    cwd: rootDir,
    encoding: 'utf8',
  });
  if (validateRes.status !== 0) {
    throw new Error(`BOOTSTRAP_PACK_SOURCE_INVALID:${validateRes.stderr || validateRes.stdout}`);
  }

  if (options.cleanOutDir && existsSync(outDir)) {
    rmSync(outDir, { recursive: true, force: true });
  }
  mkdirSync(outDir, { recursive: true });

  const bundleRelPath = '.governance/platform/bootstrap/universal-bootstrap-bundle.json';
  const bundleRaw = readFileSync(path.join(rootDir, bundleRelPath), 'utf8');
  const bundle = JSON.parse(bundleRaw);
  const targetBundlePath = path.join(outDir, bundleRelPath);
  mkdirSync(path.dirname(targetBundlePath), { recursive: true });
  writeFileSync(targetBundlePath, bundleRaw, 'utf8');

  const artifactDigests = [];
  for (const item of bundle.required_package_contents.filter(entry => entry.required)) {
    const src = path.join(rootDir, item.path);
    if (!existsSync(src)) throw new Error(`BOOTSTRAP_PACK_MISSING_SOURCE_ARTIFACT:${item.path}`);
    const dst = path.join(outDir, item.path);
    mkdirSync(path.dirname(dst), { recursive: true });
    copyFileSync(src, dst);
    artifactDigests.push({ path: item.path, sha256: sha256File(dst) });
  }
  artifactDigests.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  const sharedI18nSrc = path.join(rootDir, 'server/shared/dist/i18n.js');
  if (!existsSync(sharedI18nSrc)) throw new Error('BOOTSTRAP_PACK_MISSING_COMPILED_SHARED_I18N');
  const sharedI18nDst = path.join(outDir, 'server/shared/dist/i18n.js');
  mkdirSync(path.dirname(sharedI18nDst), { recursive: true });
  copyFileSync(sharedI18nSrc, sharedI18nDst);

  for (const moduleFile of STANDALONE_COMPILED_CONTINUITY_MODULES) {
    const src = path.join(rootDir, 'server/capabilities/dist/continuity', moduleFile);
    if (!existsSync(src)) throw new Error(`BOOTSTRAP_PACK_MISSING_COMPILED_MODULE:${moduleFile}`);
    const dst = path.join(outDir, 'server/capabilities/dist/continuity', moduleFile);
    mkdirSync(path.dirname(dst), { recursive: true });
    copyFileSync(src, dst);
  }

  // Self-contained zero-dependency CommonJS resolution shim for @ugondu/shared/i18n.
  // Keeps server/shared/dist/i18n.js as the executing module so __dirname/../locales resolves deterministically.
  const shimDir = path.join(outDir, 'node_modules/@ugondu/shared');
  mkdirSync(shimDir, { recursive: true });
  writeFileSync(
    path.join(shimDir, 'package.json'),
    JSON.stringify({
      name: '@ugondu/shared',
      version: '1.1.0',
      private: true,
      exports: { './i18n': './i18n.js' },
    }, null, 2) + '\n',
    'utf8',
  );
  writeFileSync(
    path.join(shimDir, 'i18n.js'),
    "'use strict';\nmodule.exports = require('../../../server/shared/dist/i18n.js');\n",
    'utf8',
  );

  const bundleSha256 = createHash('sha256').update(bundleRaw, 'utf8').digest('hex');
  const sourceManifestDigest = createHash('sha256')
    .update(canonicalJson({ bundleSha256, artifactDigests }), 'utf8')
    .digest('hex');

  const runtimeArtifacts = STANDALONE_RUNTIME_ALLOWLIST.map(relPath => {
    const absPath = path.join(outDir, relPath);
    if (!existsSync(absPath)) throw new Error(`BOOTSTRAP_PACK_MISSING_RUNTIME_FILE:${relPath}`);
    return { path: relPath, sha256: sha256File(absPath) };
  });
  const runtimeManifestDigest = createHash('sha256')
    .update(canonicalJson({ sourceManifestDigest, runtimeArtifacts }), 'utf8')
    .digest('hex');

  const runtimeManifestPath = path.join(outDir, '.governance/platform/bootstrap/standalone-runtime-manifest.json');
  writeFileSync(
    runtimeManifestPath,
    JSON.stringify({
      schema_version: '1.0.0',
      sourceManifestDigest,
      runtimeManifestDigest,
      runtimeArtifacts,
    }, null, 2) + '\n',
    'utf8',
  );

  let bundleSignatureBase64;
  let runtimeSignatureBase64;
  let signingPublicKeyPem;
  let signingPublicKeySha256;
  let publicKeyOutPath;
  let signingMode = 'UNSIGNED';
  if (options.privateKeyPem && options.kmsKeyId) {
    throw new Error('BOOTSTRAP_PACK_AMBIGUOUS_SIGNER_CONFIGURATION');
  }
  if (options.publicKeyOut !== undefined) {
    if (typeof options.publicKeyOut !== 'string' || !options.publicKeyOut.trim()) {
      throw new Error('BOOTSTRAP_PACK_PUBLIC_KEY_OUT_INVALID');
    }
    if (!options.privateKeyPem && !options.kmsKeyId) {
      throw new Error('BOOTSTRAP_PACK_PUBLIC_KEY_OUT_REQUIRES_SIGNER');
    }
    publicKeyOutPath = path.resolve(options.publicKeyOut);
    const resolvedOutDir = existsSync(outDir) ? realpathSync(outDir) : outDir;
    let checkAncestor = path.dirname(publicKeyOutPath);
    while (!existsSync(checkAncestor) && checkAncestor !== path.dirname(checkAncestor)) {
      checkAncestor = path.dirname(checkAncestor);
    }
    const resolvedTarget = existsSync(checkAncestor)
      ? path.join(realpathSync(checkAncestor), path.relative(checkAncestor, publicKeyOutPath))
      : publicKeyOutPath;
    if (isSameOrSubpath(outDir, publicKeyOutPath) || isSameOrSubpath(resolvedOutDir, resolvedTarget)) {
      throw new Error('BOOTSTRAP_PACK_PUBLIC_KEY_OUT_INSIDE_BUNDLE_FORBIDDEN');
    }
  }
  if (options.privateKeyPem) {
    signingMode = 'LOCAL_PRIVATE_KEY';
    bundleSignatureBase64 = cryptoSign('sha256', Buffer.from(sourceManifestDigest, 'utf8'), {
      key: options.privateKeyPem,
      padding: cryptoConstants.RSA_PKCS1_PSS_PADDING,
      saltLength: 32,
    }).toString('base64');
    runtimeSignatureBase64 = cryptoSign('sha256', Buffer.from(runtimeManifestDigest, 'utf8'), {
      key: options.privateKeyPem,
      padding: cryptoConstants.RSA_PKCS1_PSS_PADDING,
      saltLength: 32,
    }).toString('base64');
    try {
      const pubKeyObj = createPublicKey(options.privateKeyPem);
      if (pubKeyObj.asymmetricKeyType !== 'rsa' && pubKeyObj.asymmetricKeyType !== 'rsa-pss') {
        throw new Error('NON_RSA_KEY');
      }
      signingPublicKeyPem = String(pubKeyObj.export({ type: 'spki', format: 'pem' }));
    } catch {
      throw new Error('BOOTSTRAP_PACK_PUBLIC_KEY_INVALID');
    }
  } else if (options.kmsKeyId) {
    if (!options.kmsRegion) throw new Error('BOOTSTRAP_PACK_KMS_REGION_REQUIRED');
    signingMode = 'AWS_KMS_RSASSA_PSS_SHA_256';
    const kmsRunner = options.kmsRunner ?? ((kmsArgs) => {
      const res = spawnSync('aws', [...kmsArgs, '--output', 'json'], {
        cwd: rootDir,
        stdio: 'pipe',
        encoding: 'utf8',
        shell: false,
      });
      if (res.error || res.status !== 0) {
        throw new Error(`BOOTSTRAP_PACK_KMS_SIGN_FAILED:${res.stderr || res.error?.message || res.status}`);
      }
      return JSON.parse(res.stdout || '{}');
    });
    const pubRes = kmsRunner([
      'kms', 'get-public-key',
      '--key-id', options.kmsKeyId,
      '--region', options.kmsRegion,
    ]);
    if (typeof pubRes?.PublicKey !== 'string' || !pubRes.PublicKey.trim()) {
      throw new Error('BOOTSTRAP_PACK_KMS_PUBLIC_KEY_MISSING');
    }
    const wrapped = pubRes.PublicKey.trim().match(/.{1,64}/g)?.join('\n') ?? pubRes.PublicKey.trim();
    const rawPem = `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----\n`;
    try {
      const pubKeyObj = createPublicKey(rawPem);
      if (pubKeyObj.asymmetricKeyType !== 'rsa' && pubKeyObj.asymmetricKeyType !== 'rsa-pss') {
        throw new Error('NON_RSA_KEY');
      }
      signingPublicKeyPem = String(pubKeyObj.export({ type: 'spki', format: 'pem' }));
    } catch {
      throw new Error('BOOTSTRAP_PACK_PUBLIC_KEY_INVALID');
    }
    const signViaKms = (digestHex) => {
      const signed = kmsRunner([
        'kms', 'sign',
        '--key-id', options.kmsKeyId,
        '--region', options.kmsRegion,
        '--message', Buffer.from(digestHex, 'utf8').toString('base64'),
        '--message-type', 'RAW',
        '--signing-algorithm', 'RSASSA_PSS_SHA_256',
      ]);
      if (!signed?.Signature) throw new Error('BOOTSTRAP_PACK_KMS_EMPTY_SIGNATURE');
      return String(signed.Signature).trim();
    };
    bundleSignatureBase64 = signViaKms(sourceManifestDigest);
    runtimeSignatureBase64 = signViaKms(runtimeManifestDigest);
  }
  if (bundleSignatureBase64 && runtimeSignatureBase64) {
    if (!signingPublicKeyPem) throw new Error('BOOTSTRAP_PACK_PUBLIC_KEY_INVALID');
    for (const [digestHex, sigB64] of [[sourceManifestDigest, bundleSignatureBase64], [runtimeManifestDigest, runtimeSignatureBase64]]) {
      const ok = cryptoVerify(
        'sha256',
        Buffer.from(digestHex, 'utf8'),
        { key: signingPublicKeyPem, padding: cryptoConstants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
        Buffer.from(sigB64, 'base64'),
      );
      if (!ok) throw new Error('BOOTSTRAP_PACK_SIGNATURE_SELF_VERIFICATION_FAILED');
    }
    signingPublicKeySha256 = createHash('sha256').update(signingPublicKeyPem, 'utf8').digest('hex');
    writeFileSync(path.join(outDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.sig'), bundleSignatureBase64 + '\n', 'utf8');
    writeFileSync(path.join(outDir, '.governance/platform/bootstrap/standalone-runtime-manifest.sig'), runtimeSignatureBase64 + '\n', 'utf8');
    if (publicKeyOutPath) {
      mkdirSync(path.dirname(publicKeyOutPath), { recursive: true });
      writeFileSync(publicKeyOutPath, signingPublicKeyPem, 'utf8');
    }
  }

  return {
    outDir,
    requiredArtifactCount: artifactDigests.length,
    runtimeArtifactCount: runtimeArtifacts.length,
    sourceManifestDigest,
    runtimeManifestDigest,
    signingMode,
    publicKeyOut: publicKeyOutPath,
    signingPublicKeySha256,
    signingPublicKeyPem,
    bundleSignatureBase64,
    runtimeSignatureBase64,
  };
}

function readOptionValue(argv, index, flagName) {
  const val = argv[index];
  if (typeof val !== 'string' || !val.trim() || val.startsWith('--')) {
    throw new Error(`Missing value for ${flagName}`);
  }
  if (/^(?:YOUR_|REPLACE_)/i.test(val.trim()) || /^<[^>]+>$/.test(val.trim())) {
    throw new Error(`BOOTSTRAP_PACK_PLACEHOLDER_NOT_REPLACED:${flagName} (replace placeholder "${val}" with a real target value)`);
  }
  return val;
}

function parseCliArgs(argv) {
  const opts = { cleanOutDir: false, skipBuild: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--help' || arg === '-h') return { help: true };
    if (arg === '--clean') { opts.cleanOutDir = true; continue; }
    if (arg === '--skip-build') { opts.skipBuild = true; continue; }
    if (arg === '--out-dir') { opts.outDir = readOptionValue(argv, ++i, '--out-dir'); continue; }
    if (arg === '--custom-root-dir') { opts.rootDir = readOptionValue(argv, ++i, '--custom-root-dir'); continue; }
    if (arg === '--public-key-out') { opts.publicKeyOut = readOptionValue(argv, ++i, '--public-key-out'); continue; }
    if (arg === '--sign-private-key-file') {
      const keyFile = readOptionValue(argv, ++i, '--sign-private-key-file');
      opts.privateKeyPem = readFileSync(path.resolve(keyFile), 'utf8');
      continue;
    }
    if (arg === '--sign-kms-key-id') {
      opts.kmsKeyId = readOptionValue(argv, ++i, '--sign-kms-key-id');
      continue;
    }
    if (arg === '--sign-kms-region') {
      opts.kmsRegion = readOptionValue(argv, ++i, '--sign-kms-region');
      continue;
    }
    throw new Error(`Unsupported option: ${arg}`);
  }
  return { help: false, opts };
}

const resolveCliEntry = p => { try { return realpathSync(p); } catch { return path.resolve(p); } };
if (process.argv[1] && resolveCliEntry(process.argv[1]) === resolveCliEntry(fileURLToPath(import.meta.url))) {
  const usage = `Usage: npm run bootstrap:pack -- --out-dir <directory> [--clean] [--skip-build] [--sign-private-key-file <pem-path> | --sign-kms-key-id <key-id-or-arn> --sign-kms-region <aws-region>] [--public-key-out <outside-pem-path>]\n`;
  try {
    const parsed = parseCliArgs(process.argv.slice(2));
    if (parsed.help) {
      process.stdout.write(usage);
    } else if (!parsed.opts.outDir) {
      process.stderr.write(`BOOTSTRAP_PACK_ARGUMENT_ERROR: --out-dir is required\n${usage}`);
      process.exitCode = 2;
    } else {
      const summary = packStandaloneBootstrapBundle(parsed.opts);
      const signed = Boolean(summary.bundleSignatureBase64 && summary.runtimeSignatureBase64);
      process.stdout.write(JSON.stringify({
        outDir: summary.outDir,
        requiredArtifactCount: summary.requiredArtifactCount,
        runtimeArtifactCount: summary.runtimeArtifactCount,
        sourceManifestDigest: summary.sourceManifestDigest,
        runtimeManifestDigest: summary.runtimeManifestDigest,
        signingMode: summary.signingMode,
        signed,
        ...(summary.publicKeyOut ? { publicKeyOut: summary.publicKeyOut } : {}),
        ...(summary.signingPublicKeySha256 ? { signingPublicKeySha256: summary.signingPublicKeySha256 } : {}),
        ...(signed && summary.signingPublicKeyPem ? { signingPublicKeyPem: summary.signingPublicKeyPem } : {}),
      }, null, 2) + '\n');
    }
  } catch (err) {
    process.stderr.write(`BOOTSTRAP_PACK_FAILED: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  }
}
