const crypto = require('crypto');
const {
    KMS_SIGNING_ALGORITHM,
    resolveKmsPublicKey,
    signViaKms,
    verifyRsaPssSha256,
} = require('../cor-kms-adapter');

async function verifyTrustRoot(env = process.env, kmsRunner) {
    const kmsKeyId = (env.COR_KMS_KEY_ID || env.UGONDU_COR_KMS_KEY_ID || '').trim();
    const kmsRegion = (env.COR_KMS_REGION || env.UGONDU_COR_KMS_REGION || env.AWS_REGION || '').trim();
    const privKeyRaw = env.COR_SIGNING_KEY;
    const pubKeyRaw = env.COR_PUBLIC_KEY;

    if (kmsKeyId) {
        try {
            const resolved = resolveKmsPublicKey(kmsKeyId, kmsRegion || 'eu-west-3', kmsRunner);
            if (pubKeyRaw) {
                const expectedPublicKey = crypto.createPublicKey(pubKeyRaw);
                const expectedDer = expectedPublicKey.export({ type: 'spki', format: 'der' });
                const actualDer = resolved.publicKey.export({ type: 'spki', format: 'der' });
                if (!expectedDer.equals(actualDer)) {
                    throw new Error('COR_PUBLIC_KEY does not match AWS KMS public key');
                }
            }

            const testPayload = Buffer.from('ugondu-cor-trust-root-test', 'utf8');
            const signature = signViaKms(testPayload, kmsKeyId, kmsRegion || 'eu-west-3', kmsRunner);
            const isValid = verifyRsaPssSha256(testPayload, resolved.publicKey, signature);
            if (!isValid) {
                throw new Error(`KMS ${KMS_SIGNING_ALGORITHM} self-verification failed`);
            }

            return {
                mode: `AWS_KMS_${KMS_SIGNING_ALGORITHM}`,
                kmsKeyId,
                kmsRegion: kmsRegion || 'eu-west-3',
                fingerprint: resolved.fingerprintDerSha256,
            };
        } catch (err) {
            throw new Error(`COR_TRUST_ROOT_KMS_ERROR: ${err.message}`);
        }
    }

    if (!privKeyRaw || !pubKeyRaw) {
        const missingErr = new Error('COR_TRUST_ROOT_MISSING: The COR signing trust root is not configured in the GitHub Actions environment.');
        missingErr.code = 'COR_TRUST_ROOT_MISSING';
        throw missingErr;
    }

    try {
        const privateKey = crypto.createPrivateKey(privKeyRaw);
        const publicKey = crypto.createPublicKey(pubKeyRaw);

        if (privateKey.type !== 'private' || publicKey.type !== 'public') {
            throw new Error('Key types mismatch');
        }

        const testPayload = Buffer.from('ugondu-cor-trust-root-test');
        const sign = crypto.createSign('SHA256');
        sign.update(testPayload);
        sign.end();
        const signature = sign.sign(privateKey);

        const verify = crypto.createVerify('SHA256');
        verify.update(testPayload);
        verify.end();
        const isValid = verify.verify(publicKey, signature);

        if (!isValid) {
            const invalidErr = new Error('COR_TRUST_ROOT_INVALID: The provided COR_SIGNING_KEY and COR_PUBLIC_KEY do not cryptographically correspond.');
            invalidErr.code = 'COR_TRUST_ROOT_INVALID';
            throw invalidErr;
        }

        const pubKeyDer = publicKey.export({ type: 'spki', format: 'der' });
        const fingerprint = crypto.createHash('sha256').update(pubKeyDer).digest('hex');

        return {
            mode: 'PEM_RSA_SHA256',
            fingerprint,
        };
    } catch (err) {
        if (err.code) throw err;
        const parseErr = new Error(`COR_TRUST_ROOT_ERROR: Failed to parse or validate trust root keys. ${err.message}`);
        parseErr.code = 'COR_TRUST_ROOT_ERROR';
        throw parseErr;
    }
}

async function main() {
    try {
        const result = await verifyTrustRoot(process.env);
        console.log(`Trust root configuration detected and cryptographically validated (${result.mode}).`);
        console.log(`Public Key Fingerprint (SHA256): ${result.fingerprint}`);
    } catch (err) {
        console.error(`::error::${err.message}`);
        process.exit(1);
    }
}

if (require.main === module) {
    main().catch(err => {
        console.error(err);
        process.exit(1);
    });
}

module.exports = { verifyTrustRoot };
