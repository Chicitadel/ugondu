'use strict';

const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const ROOT = path.resolve(__dirname, '../..');
const TARGET_MATRIX_PATH = path.join(ROOT, 'config/qualification/target-matrix.json');
const PLATFORM_MATRIX_PATH = path.join(ROOT, 'config/qualification/platform-matrix.json');

// Import compiled TargetAdapterRegistry for engine-core parity checks
const { globalTargetAdapterRegistry, UnsupportedPlatformError } = require(path.join(ROOT, 'server/engine-core/dist/targets/target-adapter-contract.js'));

let platformEvidenceModule = null;
async function getPlatformEvidenceApi() {
  if (!platformEvidenceModule) {
    const modUrl = pathToFileURL(path.join(ROOT, 'scripts/release/platform-evidence.mjs')).href;
    platformEvidenceModule = await import(modUrl);
  }
  return platformEvidenceModule;
}

/** Deterministic Fail-Closed Target Matrix Gate */
class TargetMatrixGate {
  constructor(matrixPath = TARGET_MATRIX_PATH) {
    this.matrixPath = matrixPath;
    this.rawContent = fs.readFileSync(matrixPath, 'utf8');
    this.matrix = JSON.parse(this.rawContent);
  }

  validateSchema() {
    const m = this.matrix;
    assert.strictEqual(m.schemaVersion, '1.0.0', 'schemaVersion must be 1.0.0');
    assert.strictEqual(m.authority, 'Ujomor Systems Engineering & Governance Authority');
    assert.strictEqual(m.organization, 'Air Roofers SASU');
    assert.strictEqual(m.defaultFailureCode, 'UNSUPPORTED_CAPABILITY');
    assert.strictEqual(m.reviewCycle, 'quarterly-governance-audit');
    assert.ok(m.reviewDate <= '2027-01-01', 'target matrix review date must not be future-dated');
    assert.ok(m.targets && typeof m.targets === 'object', 'targets object required');
    assert.ok(Array.isArray(m.targets.osArchitectures), 'osArchitectures must be array');
    assert.ok(Array.isArray(m.targets.ideIntegrations), 'ideIntegrations must be array');
    assert.ok(Array.isArray(m.targets.hostProviders), 'hostProviders must be array');
    return true;
  }

  validatePlatformMatrixConsistency(platformMatrixPath = PLATFORM_MATRIX_PATH) {
    const raw = fs.readFileSync(platformMatrixPath, 'utf8');
    const pm = JSON.parse(raw);

    assert.strictEqual(pm.schemaVersion, '2.0.0', 'Platform matrix schemaVersion must be 2.0.0');
    assert.strictEqual(pm.authority, this.matrix.authority, 'Authority must match canonical target registry');
    assert.strictEqual(pm.organization, this.matrix.organization, 'Organization must match canonical target registry');
    assert.strictEqual(pm.canonicalRegistry, 'config/qualification/target-matrix.json');
    assert.strictEqual(pm.reviewCycle, 'quarterly-governance-audit');
    assert.match(pm.reviewDate, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(pm.reviewDate <= '2027-01-01', 'Review dates must not be future-dated relative to audit checkpoint');

    const defs = pm.targetDefinitions;
    assert.ok(Array.isArray(defs) && defs.length > 0, 'Platform matrix must contain target definitions');

    // 1. OS / Architecture Harmonization
    for (const osArch of this.matrix.targets.osArchitectures) {
      const match = defs.find((d) => d.targetType === 'os-runtime' && d.os === osArch.os && d.architecture === osArch.arch);
      assert.ok(match, `Missing platform matrix os-runtime definition for ${osArch.target}`);
      assert.strictEqual(match.reviewCycle, 'quarterly-governance-audit');
      assert.ok(match.reviewDate <= '2027-01-01', `Review date for ${match.id} must not be future-dated`);

      if (osArch.qualificationStatus === 'tested') {
        assert.ok(['supported', 'experimental'].includes(match.supportClaim), `${osArch.target} Tier 1 must declare valid claim`);
        assert.strictEqual(match.minimumRequiredTier, 'tested');
        assert.strictEqual(match.nativeExecutionVerified, true);
        assert.strictEqual(match.tier, 'tier-1-native');
      } else if (osArch.qualificationStatus === 'cross-compiled-only') {
        assert.strictEqual(match.supportClaim, 'experimental', `${osArch.target} Tier 2 must declare experimental claim`);
        assert.strictEqual(match.qualificationStatus, 'cross-compiled-only');
        assert.strictEqual(match.nativeExecutionVerified, false);
        assert.strictEqual(match.tier, 'tier-2-cross-compiled');
      }
    }

    // 2. IDE Integrations Harmonization
    for (const ideEntry of this.matrix.targets.ideIntegrations) {
      const match = defs.find((d) => d.ide === ideEntry.ide);
      assert.ok(match, `Missing platform matrix IDE definition for ${ideEntry.ide}`);
      assert.strictEqual(match.supportClaim, ideEntry.status, `IDE ${ideEntry.ide} support claim must match target matrix`);
      assert.strictEqual(match.status, ideEntry.status, `IDE ${ideEntry.ide} status must match target matrix`);
      assert.strictEqual(match.unsupportedBehavior, 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY');
    }

    // 3. Host / Cloud Providers Harmonization
    for (const hostEntry of this.matrix.targets.hostProviders) {
      const match = defs.find(
        (d) => d.targetType === 'delivery-provider' && (d.provider === hostEntry.provider || d.canonicalProvider === hostEntry.provider)
      );
      assert.ok(match, `Missing platform matrix delivery definition for host provider ${hostEntry.provider}`);
      if (hostEntry.qualificationStatus === 'tested') {
        assert.ok(['supported', 'experimental'].includes(match.supportClaim), `Host provider ${hostEntry.provider} must declare valid claim`);
        assert.strictEqual(match.qualificationStatus, 'tested');
      } else if (hostEntry.qualificationStatus === 'partial') {
        assert.strictEqual(match.supportClaim, 'experimental', `Host provider ${hostEntry.provider} must declare experimental claim`);
        assert.strictEqual(match.qualificationStatus, 'partial');
      } else if (hostEntry.qualificationStatus === 'unsupported') {
        assert.strictEqual(match.supportClaim, 'unsupported', `Host provider ${hostEntry.provider} must declare unsupported claim`);
        assert.strictEqual(match.qualificationStatus, 'unsupported');
      }
    }

    return true;
  }

  getOsArchitecture(targetTriple) {
    return this.matrix.targets.osArchitectures.find((t) => t.target === targetTriple);
  }

  getIdeIntegration(ideName) {
    const norm = String(ideName || '').toLowerCase().trim();
    return this.matrix.targets.ideIntegrations.find((i) => i.ide.toLowerCase() === norm);
  }

  getHostProvider(providerName) {
    const norm = String(providerName || '').toLowerCase().trim();
    return this.matrix.targets.hostProviders.find((p) => p.provider.toLowerCase() === norm);
  }

  /** Evaluates an IDE request against the matrix; fails closed with UNSUPPORTED_CAPABILITY. */
  evaluateIdeRequest(ideName, capability = 'execute') {
    const entry = this.getIdeIntegration(ideName);
    if (!entry) {
      const err = new Error(`Unsupported IDE integration: ${ideName}`);
      err.code = this.matrix.defaultFailureCode;
      err.unsupportedBehavior = 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY';
      throw err;
    }

    if (entry.status === 'unsupported') {
      const err = new Error(`IDE integration ${ideName} is explicitly unsupported`);
      err.code = this.matrix.defaultFailureCode;
      err.unsupportedBehavior = entry.unsupportedBehavior || 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY';
      throw err;
    }

    if (entry.status === 'experimental') {
      const allowedExperimentalCapabilities = ['preflight_probe', 'manifest_inspection'];
      if (!allowedExperimentalCapabilities.includes(capability)) {
        const err = new Error(`Capability ${capability} is unverified on experimental IDE ${ideName}`);
        err.code = this.matrix.defaultFailureCode;
        err.unsupportedBehavior = entry.unsupportedBehavior || 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY';
        throw err;
      }
      return { allowed: true, status: 'experimental', ide: ideName, capability };
    }

    return { allowed: true, status: 'tested', ide: ideName, capability };
  }

  /** Evaluates a host/cloud provider operation against the matrix; fails closed with UNSUPPORTED_CAPABILITY. */
  evaluateProviderRequest(providerName, operation = 'provision', evidence = {}) {
    const entry = this.getHostProvider(providerName);
    if (!entry) {
      const err = new Error(`Unsupported host provider: ${providerName}`);
      err.code = this.matrix.defaultFailureCode;
      err.provider = providerName;
      throw err;
    }

    if (entry.qualificationStatus === 'unsupported') {
      const err = new Error(`Host provider ${providerName} is explicitly unsupported`);
      err.code = this.matrix.defaultFailureCode;
      err.provider = providerName;
      err.operation = operation;
      throw err;
    }

    const opStatus = entry.operations?.[operation];
    if (entry.qualificationStatus === 'partial' || opStatus === 'receipts_pending') {
      if (!evidence.disposableReceiptAttached) {
        const err = new Error(`Operation ${operation} on partial provider ${providerName} requires verified disposable infrastructure receipts`);
        err.code = this.matrix.defaultFailureCode;
        err.provider = providerName;
        err.operation = operation;
        throw err;
      }
      return { allowed: true, provider: providerName, operation, status: 'receipts_verified' };
    }

    if (opStatus !== 'tested') {
      const err = new Error(`Operation ${operation} on provider ${providerName} is unsupported`);
      err.code = this.matrix.defaultFailureCode;
      err.provider = providerName;
      err.operation = operation;
      throw err;
    }

    return { allowed: true, provider: providerName, operation, status: 'tested' };
  }

  /** Asserts whether a target can claim Tier 1 native qualification. */
  evaluateNativeQualificationClaim(targetTriple, evidence = {}) {
    const entry = this.getOsArchitecture(targetTriple);
    if (!entry) {
      const err = new Error(`Unknown target triple: ${targetTriple}`);
      err.code = 'UNSUPPORTED_TARGET_ENVIRONMENT';
      throw err;
    }

    if (entry.qualificationStatus === 'cross-compiled-only' || !entry.nativeExecutionVerified) {
      if (!evidence.nativeExecutionVerified || evidence.runnerTarget !== targetTriple) {
        const err = new Error(
          `Target ${targetTriple} is cross-compiled only; cannot claim Tier 1 native qualification without verified native execution evidence`
        );
        err.code = 'UNSUPPORTED_TARGET_ENVIRONMENT';
        err.target = targetTriple;
        err.tier = 'cross-compiled-only';
        throw err;
      }
    }

    return { qualified: true, target: targetTriple, tier: 'tested' };
  }
}


module.exports = {
  TargetMatrixGate,
  getPlatformEvidenceApi,
  ROOT,
  TARGET_MATRIX_PATH,
  PLATFORM_MATRIX_PATH,
  globalTargetAdapterRegistry,
  UnsupportedPlatformError,
  fs,
  path,
};
