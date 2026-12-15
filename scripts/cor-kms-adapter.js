/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Governance / COR Signing KMS Adapter
 * File           : cor-kms-adapter.js
 * Version        : 1.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-15
 * Last Modified  : 2026-12-15
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

'use strict';

const crypto = require('crypto');
const { spawnSync } = require('child_process');

const KMS_SIGNING_ALGORITHM = 'RSASSA_PSS_SHA_256';
const PSS_SALT_LENGTH = 32;
const KMS_RAW_MAX_BYTES = 4096;

function sha256Hex(value) {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function spkiFingerprint(publicKey) {
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return sha256Hex(der.toString('base64'));
}

function spkiDerSha256Hex(publicKey) {
  const der = publicKey.export({ type: 'spki', format: 'der' });
  return crypto.createHash('sha256').update(der).digest('hex');
}

function defaultKmsRunner(kmsArgs, cwd) {
  const res = spawnSync('aws', [...kmsArgs, '--output', 'json'], {
    cwd: cwd || process.cwd(),
    stdio: 'pipe',
    encoding: 'utf8',
    shell: false,
  });
  if (res.error || res.status !== 0) {
    throw new Error(`COR_KMS_CLI_FAILED:${(res.stderr || res.error?.message || String(res.status)).trim()}`);
  }
  return JSON.parse(res.stdout || '{}');
}

function resolveKmsPublicKey(kmsKeyId, kmsRegion, kmsRunner = defaultKmsRunner, cwd) {
  if (!kmsKeyId || !String(kmsKeyId).trim()) {
    throw new Error('COR_KMS_KEY_ID_REQUIRED');
  }
  if (!kmsRegion || !String(kmsRegion).trim()) {
    throw new Error('COR_KMS_REGION_REQUIRED');
  }
  const pubRes = kmsRunner(
    ['kms', 'get-public-key', '--key-id', String(kmsKeyId).trim(), '--region', String(kmsRegion).trim()],
    cwd,
  );
  if (typeof pubRes?.PublicKey !== 'string' || !pubRes.PublicKey.trim()) {
    throw new Error('COR_KMS_PUBLIC_KEY_MISSING');
  }
  const wrapped = pubRes.PublicKey.trim().match(/.{1,64}/g)?.join('\n') ?? pubRes.PublicKey.trim();
  const rawPem = `-----BEGIN PUBLIC KEY-----\n${wrapped}\n-----END PUBLIC KEY-----\n`;
  const publicKey = crypto.createPublicKey(rawPem);
  if (publicKey.asymmetricKeyType !== 'rsa' && publicKey.asymmetricKeyType !== 'rsa-pss') {
    throw new Error(`COR_KMS_UNSUPPORTED_KEY_TYPE:${publicKey.asymmetricKeyType}`);
  }
  const publicKeyPem = String(publicKey.export({ type: 'spki', format: 'pem' }));
  return {
    publicKey,
    publicKeyPem,
    fingerprintBase64Sha256: spkiFingerprint(publicKey),
    fingerprintDerSha256: spkiDerSha256Hex(publicKey),
  };
}

function signViaKms(payloadBuffer, kmsKeyId, kmsRegion, kmsRunner = defaultKmsRunner, cwd) {
  const buf = Buffer.isBuffer(payloadBuffer) ? payloadBuffer : Buffer.from(String(payloadBuffer), 'utf8');
  const useRaw = buf.length <= KMS_RAW_MAX_BYTES;
  const messageB64 = useRaw
    ? buf.toString('base64')
    : crypto.createHash('sha256').update(buf).digest('base64');
  const signed = kmsRunner(
    [
      'kms',
      'sign',
      '--key-id',
      String(kmsKeyId).trim(),
      '--region',
      String(kmsRegion).trim(),
      '--message',
      messageB64,
      '--message-type',
      useRaw ? 'RAW' : 'DIGEST',
      '--signing-algorithm',
      KMS_SIGNING_ALGORITHM,
    ],
    cwd,
  );
  if (!signed?.Signature || typeof signed.Signature !== 'string') {
    throw new Error('COR_KMS_EMPTY_SIGNATURE');
  }
  return Buffer.from(signed.Signature.trim(), 'base64');
}

function verifyRsaPssSha256(payloadBuffer, publicKey, signatureBuffer) {
  const buf = Buffer.isBuffer(payloadBuffer) ? payloadBuffer : Buffer.from(String(payloadBuffer), 'utf8');
  const sig = Buffer.isBuffer(signatureBuffer) ? signatureBuffer : Buffer.from(String(signatureBuffer), 'base64');
  return crypto.verify(
    'sha256',
    buf,
    {
      key: publicKey,
      padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
      saltLength: PSS_SALT_LENGTH,
    },
    sig,
  );
}

function verifyCorBundleSignature(bundle, publicKeyInput) {
  if (!bundle || typeof bundle !== 'object') return false;
  const publicKey =
    typeof publicKeyInput === 'string' ? crypto.createPublicKey(publicKeyInput) : publicKeyInput;
  const payload = {
    schemaVersion: bundle.schemaVersion,
    repository: bundle.repository,
    candidateSHA: bundle.candidateSHA,
    candidateTree: bundle.candidateTree,
    manifestDigest: bundle.manifestDigest,
    evidenceRoot: bundle.evidenceRoot,
    finalizationDigest: bundle.finalizationDigest,
    status: bundle.status,
  };
  const payloadText = JSON.stringify(payload);
  if (bundle.payloadDigest !== `sha256:${sha256Hex(payloadText)}`) {
    return false;
  }
  if (bundle.publicKeyFingerprint !== `sha256:${spkiFingerprint(publicKey)}`) {
    return false;
  }
  const sigBuf = Buffer.from(String(bundle.signature || ''), 'base64');
  const payloadBuf = Buffer.from(payloadText, 'utf8');
  if (bundle.signatureAlgorithm === KMS_SIGNING_ALGORITHM) {
    return verifyRsaPssSha256(payloadBuf, publicKey, sigBuf);
  }
  if (bundle.signatureAlgorithm === 'RSA-SHA256') {
    return crypto.verify('sha256', payloadBuf, publicKey, sigBuf);
  }
  return false;
}

function assertKmsPublicTrustAnchor(resolved, env = process.env) {
  const pubKeyRaw = (env.COR_PUBLIC_KEY || '').trim();
  const fpRaw = (env.COR_PUBLIC_KEY_FINGERPRINT || env.UGONDU_COR_PUBLIC_KEY_FINGERPRINT || '').trim();

  if (!pubKeyRaw && !fpRaw) {
    throw new Error(
      'COR_TRUST_ROOT_ANCHOR_MISSING: Independent COR_PUBLIC_KEY or COR_PUBLIC_KEY_FINGERPRINT is required for AWS KMS signing.',
    );
  }

  if (pubKeyRaw) {
    const expectedPublicKey = crypto.createPublicKey(pubKeyRaw);
    const expectedDer = expectedPublicKey.export({ type: 'spki', format: 'der' });
    const actualDer = resolved.publicKey.export({ type: 'spki', format: 'der' });
    if (!expectedDer.equals(actualDer)) {
      throw new Error('COR_PUBLIC_KEY does not match AWS KMS public key');
    }
  }

  if (fpRaw) {
    const normalizedExpected = fpRaw.replace(/^sha256:/i, '').toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(normalizedExpected)) {
      throw new Error('COR_PUBLIC_KEY_FINGERPRINT_INVALID');
    }
    if (normalizedExpected !== resolved.fingerprintDerSha256.toLowerCase()) {
      throw new Error('COR_PUBLIC_KEY_FINGERPRINT does not match AWS KMS public key');
    }
  }

  return resolved.fingerprintDerSha256;
}

module.exports = {
  KMS_SIGNING_ALGORITHM,
  PSS_SALT_LENGTH,
  sha256Hex,
  spkiFingerprint,
  spkiDerSha256Hex,
  resolveKmsPublicKey,
  assertKmsPublicTrustAnchor,
  signViaKms,
  verifyRsaPssSha256,
  verifyCorBundleSignature,
};
