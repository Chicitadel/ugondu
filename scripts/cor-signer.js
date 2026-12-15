'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const {
    KMS_SIGNING_ALGORITHM,
    sha256Hex,
    spkiFingerprint,
    resolveKmsPublicKey,
    signViaKms,
    verifyRsaPssSha256,
    verifyCorBundleSignature,
} = require('./cor-kms-adapter');

const ROOT =
    process.env.UGONDU_ROOT ||
    path.resolve(__dirname, '..');

const EVIDENCE_DIR =
    process.env.COR_EVIDENCE_DIR ||
    path.join(ROOT, '.cor_evidence');

const LEDGER =
    path.join(EVIDENCE_DIR, 'evidence-ledger.json');

const FINALIZATION =
    path.join(EVIDENCE_DIR, 'cor-finalization.json');

const OUTPUT =
    path.join(EVIDENCE_DIR, 'FINAL_COR_BUNDLE.json');

function git(args, rootDir = ROOT) {
    return execFileSync(
        'git',
        args,
        {
            cwd: rootDir,
            encoding: 'utf8'
        }
    ).trim();
}

function block(reason) {
    process.stderr.write(
        `COR BLOCKED: ${reason}\n`
    );
    process.exit(1);
}

function readJson(file) {
    try {
        return JSON.parse(
            fs.readFileSync(
                file,
                'utf8'
            )
        );
    } catch {
        block(
            `invalid evidence: ${file}`
        );
    }
}

function clean(rootDir = ROOT) {
    return git([
        'status',
        '--porcelain'
    ], rootDir) === '';
}

function signCorPayload({ payload, env = process.env, kmsRunner, cwd = ROOT }) {
    const kmsKeyId = (env.COR_KMS_KEY_ID || env.UGONDU_COR_KMS_KEY_ID || '').trim();
    const kmsRegion = (env.COR_KMS_REGION || env.UGONDU_COR_KMS_REGION || env.AWS_REGION || 'eu-west-3').trim();
    const payloadText = JSON.stringify(payload);
    const payloadBuf = Buffer.from(payloadText, 'utf8');
    const TEST_PAYLOAD = Buffer.from('COR_KEY_TEST_PAYLOAD', 'utf8');

    if (kmsKeyId) {
        const resolved = resolveKmsPublicKey(kmsKeyId, kmsRegion, kmsRunner, cwd);
        if (env.COR_PUBLIC_KEY) {
            const expectedPub = crypto.createPublicKey(env.COR_PUBLIC_KEY);
            const expectedDer = expectedPub.export({ type: 'spki', format: 'der' });
            const actualDer = resolved.publicKey.export({ type: 'spki', format: 'der' });
            if (!expectedDer.equals(actualDer)) {
                throw new Error('COR_PUBLIC_KEY does not correspond to AWS KMS public key');
            }
        }
        const testSig = signViaKms(TEST_PAYLOAD, kmsKeyId, kmsRegion, kmsRunner, cwd);
        if (!verifyRsaPssSha256(TEST_PAYLOAD, resolved.publicKey, testSig)) {
            throw new Error('AWS KMS key self-test verification failed');
        }
        const signature = signViaKms(payloadBuf, kmsKeyId, kmsRegion, kmsRunner, cwd);
        if (!verifyRsaPssSha256(payloadBuf, resolved.publicKey, signature)) {
            throw new Error('self-verification of KMS COR signature failed');
        }
        const bundle = {
            ...payload,
            payloadDigest: `sha256:${sha256Hex(payloadText)}`,
            signatureAlgorithm: KMS_SIGNING_ALGORITHM,
            signingMode: `AWS_KMS_${KMS_SIGNING_ALGORITHM}`,
            kmsKeyId,
            kmsRegion,
            publicKeyFingerprint: `sha256:${resolved.fingerprintBase64Sha256}`,
            signature: signature.toString('base64'),
            issuedAt: new Date().toISOString(),
        };
        if (!verifyCorBundleSignature(bundle, resolved.publicKey)) {
            throw new Error('bundle self-verification failed');
        }
        return bundle;
    }

    if (!env.COR_SIGNING_KEY) {
        throw new Error('persistent COR_SIGNING_KEY or COR_KMS_KEY_ID is required');
    }
    if (!env.COR_PUBLIC_KEY) {
        throw new Error('trusted COR_PUBLIC_KEY is required');
    }

    const privateKey = crypto.createPrivateKey(env.COR_SIGNING_KEY);
    const publicKey = crypto.createPublicKey(env.COR_PUBLIC_KEY);

    const testSignature = crypto.sign('sha256', TEST_PAYLOAD, privateKey);
    const testVerified = crypto.verify('sha256', TEST_PAYLOAD, publicKey, testSignature);
    if (!testVerified) {
        throw new Error('private key does not correspond to trusted public key');
    }

    const signature = crypto.sign('sha256', payloadBuf, privateKey);
    const verified = crypto.verify('sha256', payloadBuf, publicKey, signature);
    if (!verified) {
        throw new Error('self-verification of COR signature failed');
    }

    const bundle = {
        ...payload,
        payloadDigest: `sha256:${sha256Hex(payloadText)}`,
        signatureAlgorithm: 'RSA-SHA256',
        signingMode: 'PEM_RSA_SHA256',
        publicKeyFingerprint: `sha256:${spkiFingerprint(publicKey)}`,
        signature: signature.toString('base64'),
        issuedAt: new Date().toISOString(),
    };
    if (!verifyCorBundleSignature(bundle, publicKey)) {
        throw new Error('bundle self-verification failed');
    }
    return bundle;
}

function main() {
    if (!clean()) {
        block('source tree is not clean before signing');
    }
    if (!fs.existsSync(LEDGER)) {
        block('qualification ledger missing');
    }
    if (!fs.existsSync(FINALIZATION)) {
        block('independent finalization missing');
    }

    const ledger = readJson(LEDGER);
    const finalization = readJson(FINALIZATION);

    if (ledger.result !== 'QUALIFICATION_PASS') {
        block('qualification is not PASS');
    }
    if (finalization.status !== 'READY_FOR_COR_SIGNATURE') {
        block('finalization authority did not authorize signing');
    }

    const commitSHA = git(['rev-parse', 'HEAD']);
    const treeSHA = git(['rev-parse', 'HEAD^{tree}']);

    if (ledger.candidate.commitSHA !== commitSHA) {
        block('qualification commit mismatch');
    }
    if (ledger.candidate.treeSHA !== treeSHA) {
        block('qualification tree mismatch');
    }
    if (finalization.candidateSHA !== commitSHA) {
        block('finalization commit mismatch');
    }
    if (finalization.treeSHA !== treeSHA) {
        block('finalization tree mismatch');
    }
    if (finalization.qualificationEvidenceRoot !== ledger.evidenceRoot) {
        block('finalization evidence root mismatch');
    }

    const payload = {
        schemaVersion: '3.0.0',
        repository: 'Chicitadel/ugondu',
        candidateSHA: commitSHA,
        candidateTree: treeSHA,
        manifestDigest: finalization.manifestDigest,
        evidenceRoot: ledger.evidenceRoot,
        finalizationDigest: finalization.finalizationDigest,
        status: 'COR_SIGNATURE_VALID'
    };

    let bundle;
    try {
        bundle = signCorPayload({ payload, env: process.env, cwd: ROOT });
    } catch (err) {
        block(err.message);
    }

    fs.writeFileSync(
        OUTPUT,
        JSON.stringify(bundle, null, 2) + '\n',
        { encoding: 'utf8', mode: 0o600 }
    );

    if (!clean()) {
        block('source tree changed during signing');
    }

    process.stdout.write(`COR_SIGNATURE_VALID: ${commitSHA} (${bundle.signatureAlgorithm})\n`);
}

if (require.main === module) {
    main();
}

module.exports = { signCorPayload };
