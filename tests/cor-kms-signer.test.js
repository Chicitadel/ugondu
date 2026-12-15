'use strict';

const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const {
  KMS_SIGNING_ALGORITHM,
  resolveKmsPublicKey,
  signViaKms,
  verifyRsaPssSha256,
  verifyCorBundleSignature,
} = require('../scripts/cor-kms-adapter');
const { signCorPayload } = require('../scripts/cor-signer');
const { verifyTrustRoot } = require('../scripts/ci/verify-trust-root');

const rsa3072 = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
const spkiDer = rsa3072.publicKey.export({ type: 'spki', format: 'der' });
const spkiPem = rsa3072.publicKey.export({ type: 'spki', format: 'pem' }).toString();

function createMockKmsRunner() {
  return (args) => {
    if (args[0] === 'kms' && args[1] === 'get-public-key') {
      return { PublicKey: spkiDer.toString('base64') };
    }
    if (args[0] === 'kms' && args[1] === 'sign') {
      const algIdx = args.indexOf('--signing-algorithm');
      assert.equal(args[algIdx + 1], KMS_SIGNING_ALGORITHM);
      const msgIdx = args.indexOf('--message');
      const msgBuf = Buffer.from(args[msgIdx + 1], 'base64');
      const sig = crypto.sign('sha256', msgBuf, {
        key: rsa3072.privateKey,
        padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
        saltLength: 32,
      });
      return { Signature: sig.toString('base64') };
    }
    throw new Error(`Unexpected KMS command: ${args.join(' ')}`);
  };
}

test('COR KMS adapter signs and verifies RSASSA_PSS_SHA_256 payloads and bundles', async () => {
  const runner = createMockKmsRunner();
  const kmsKeyId = 'arn:aws:kms:eu-west-3:971671216490:key/8cdec826-cc7c-4d32-85a1-29e63e89d3ed';

  const resolved = resolveKmsPublicKey(kmsKeyId, 'eu-west-3', runner);
  assert.ok(resolved.publicKeyPem.includes('BEGIN PUBLIC KEY'));

  const trustResult = await verifyTrustRoot(
    { COR_KMS_KEY_ID: kmsKeyId, COR_KMS_REGION: 'eu-west-3', COR_PUBLIC_KEY: spkiPem },
    runner,
  );
  assert.equal(trustResult.mode, 'AWS_KMS_RSASSA_PSS_SHA_256');
  assert.equal(trustResult.fingerprint, resolved.fingerprintDerSha256);

  const payload = {
    schemaVersion: '3.0.0',
    repository: 'Chicitadel/ugondu',
    candidateSHA: '5948648583906bb603065752495b98ed33741240',
    candidateTree: 'tree123',
    manifestDigest: 'sha256:manifest',
    evidenceRoot: 'sha256:evidence',
    finalizationDigest: 'sha256:final',
    status: 'COR_SIGNATURE_VALID',
  };

  const bundle = signCorPayload({
    payload,
    env: { COR_KMS_KEY_ID: kmsKeyId, COR_KMS_REGION: 'eu-west-3', COR_PUBLIC_KEY: spkiPem },
    kmsRunner: runner,
  });

  assert.equal(bundle.signatureAlgorithm, 'RSASSA_PSS_SHA_256');
  assert.equal(bundle.signingMode, 'AWS_KMS_RSASSA_PSS_SHA_256');
  assert.equal(bundle.kmsKeyId, kmsKeyId);
  assert.equal(verifyCorBundleSignature(bundle, spkiPem), true);

  // KMS-only mode (no COR_SIGNING_KEY PEM) succeeds with pinned fingerprint trust anchor
  const kmsOnlyBundle = signCorPayload({
    payload,
    env: {
      COR_KMS_KEY_ID: kmsKeyId,
      COR_KMS_REGION: 'eu-west-3',
      COR_PUBLIC_KEY_FINGERPRINT: resolved.fingerprintDerSha256,
    },
    kmsRunner: runner,
  });
  assert.equal(kmsOnlyBundle.signatureAlgorithm, 'RSASSA_PSS_SHA_256');
  assert.equal(verifyCorBundleSignature(kmsOnlyBundle, spkiPem), true);

  // Tampered payload must fail verification
  assert.equal(verifyCorBundleSignature({ ...bundle, candidateSHA: 'deadbeef' }, spkiPem), false);

  // Wrong public key must fail verification
  const otherKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  assert.equal(verifyCorBundleSignature(bundle, otherKey.publicKey), false);

  // Legacy PKCS#1 v1.5 verifier must not accept PSS signature when algorithm is spoofed
  assert.equal(verifyCorBundleSignature({ ...bundle, signatureAlgorithm: 'RSA-SHA256' }, spkiPem), false);
});

test('COR trust root and signer fail closed when independent trust anchor is missing or mismatched', async () => {
  const runner = createMockKmsRunner();
  const kmsKeyId = '8cdec826-cc7c-4d32-85a1-29e63e89d3ed';

  await assert.rejects(
    () => verifyTrustRoot({ COR_KMS_KEY_ID: kmsKeyId, COR_KMS_REGION: 'eu-west-3' }, runner),
    /COR_TRUST_ROOT_ANCHOR_MISSING/,
  );

  assert.throws(
    () =>
      signCorPayload({
        payload: { schemaVersion: '3.0.0', candidateSHA: 'abc' },
        env: { COR_KMS_KEY_ID: kmsKeyId, COR_KMS_REGION: 'eu-west-3' },
        kmsRunner: runner,
      }),
    /COR_TRUST_ROOT_ANCHOR_MISSING/,
  );

  await assert.rejects(
    () =>
      verifyTrustRoot(
        {
          COR_KMS_KEY_ID: kmsKeyId,
          COR_KMS_REGION: 'eu-west-3',
          COR_PUBLIC_KEY_FINGERPRINT: '0'.repeat(64),
        },
        runner,
      ),
    /COR_PUBLIC_KEY_FINGERPRINT does not match AWS KMS public key/,
  );

  const otherKey = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const otherPem = otherKey.publicKey.export({ type: 'spki', format: 'pem' }).toString();

  await assert.rejects(
    () =>
      verifyTrustRoot(
        {
          COR_KMS_KEY_ID: kmsKeyId,
          COR_KMS_REGION: 'eu-west-3',
          COR_PUBLIC_KEY: otherPem,
        },
        runner,
      ),
    /COR_PUBLIC_KEY does not match AWS KMS public key/,
  );

  const rawBuf = Buffer.from('direct-pss-check', 'utf8');
  const sig = signViaKms(rawBuf, kmsKeyId, 'eu-west-3', runner);
  assert.equal(verifyRsaPssSha256(rawBuf, rsa3072.publicKey, sig), true);
});

test('cor.yml isolates KMS signing in protected release-signing environment and enforces it at final gate', () => {
  const corYml = fs.readFileSync(path.resolve(__dirname, '..', '.github', 'workflows', 'cor.yml'), 'utf8');
  assert.match(corYml, /Verify COR signing trust root[\s\S]*?!\(vars\.UGONDU_COR_KMS_KEY_ID != '' && vars\.UGONDU_COR_KMS_SIGNER_ROLE_ARN != ''\)/);
  assert.match(corYml, /Sign final COR authority[\s\S]*?!\(vars\.UGONDU_COR_KMS_KEY_ID != '' && vars\.UGONDU_COR_KMS_SIGNER_ROLE_ARN != ''\)/);
  assert.match(corYml, /cor-kms-signing:[\s\S]*?environment:\s*\r?\n\s*name:\s*release-signing/);
  assert.match(corYml, /cor-kms-signing:[\s\S]*?permissions:[\s\S]*?id-token:\s*write/);
  assert.match(corYml, /cor-kms-signing:[\s\S]*?github\.event_name == 'workflow_dispatch' && inputs\.run_aws_physical_qualification == true/);
  assert.match(corYml, /KMS_SIGNING_CONFIGURED.*= "true" \].*"\$\{KMS_SIGNING_RESULT\}" != "success"/);
});
