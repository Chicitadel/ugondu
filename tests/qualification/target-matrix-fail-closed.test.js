/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Tests / Qualification — Target Matrix Fail-Closed Suite
 * File           : target-matrix-fail-closed.test.js
 * Version        : 1.1.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-10-23
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001 / SOC 2 / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

'use strict';

const test = require('node:test');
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

// ---------------------------------------------------------------------------
// Test Suite: Target Matrix Fail-Closed Governance
// ---------------------------------------------------------------------------

test('QUAL-GATE-001: Schema integrity and governance metadata validation', () => {
  const gate = new TargetMatrixGate();
  assert.ok(gate.validateSchema());
  assert.ok(gate.validatePlatformMatrixConsistency());

  const m = gate.matrix;
  assert.strictEqual(m.targets.osArchitectures.length, 5);
  assert.strictEqual(m.targets.ideIntegrations.length, 5);
  assert.strictEqual(m.targets.hostProviders.length, 13);
  assert.deepStrictEqual(m.qualificationStages, ['REQUIRED', 'ADAPTER_IMPLEMENTED', 'INTEGRATION_TESTED', 'PHYSICALLY_QUALIFIED', 'PRODUCTION_QUALIFIED']);
});

test('QUAL-GATE-002: Tier 1 Native Execution targets strictly recorded and verified', () => {
  const gate = new TargetMatrixGate();
  const tier1Targets = ['windows/amd64', 'linux/amd64', 'darwin/arm64'];

  for (const triple of tier1Targets) {
    const target = gate.getOsArchitecture(triple);
    assert.ok(target, `Missing expected Tier 1 target: ${triple}`);
    assert.strictEqual(target.nativeExecutionVerified, true);
    assert.strictEqual(target.qualificationStatus, 'tested');

    // Evaluates native qualification claim with matching native execution
    const claim = gate.evaluateNativeQualificationClaim(triple, {
      nativeExecutionVerified: true,
      runnerTarget: triple
    });
    assert.strictEqual(claim.qualified, true);
    assert.strictEqual(claim.tier, 'tested');
  }
});

test('QUAL-GATE-003: Tier 2 Cross-Compiled targets cannot claim Tier 1 native qualification', () => {
  const gate = new TargetMatrixGate();
  const tier2Targets = ['linux/arm64', 'darwin/amd64'];

  for (const triple of tier2Targets) {
    const target = gate.getOsArchitecture(triple);
    assert.ok(target, `Missing expected Tier 2 target: ${triple}`);
    assert.strictEqual(target.nativeExecutionVerified, false);
    assert.strictEqual(target.qualificationStatus, 'cross-compiled-only');

    // Attempting to claim native qualification without verified native runner evidence fails closed
    assert.throws(() => gate.evaluateNativeQualificationClaim(triple, { nativeExecutionVerified: false }), (err) => {
      assert.strictEqual(err.code, 'UNSUPPORTED_TARGET_ENVIRONMENT');
      assert.match(err.message, /cross-compiled only/);
      return true;
    });

    // Cross-runner execution evidence (e.g., amd64 runner building for arm64) also fails closed
    assert.throws(() => gate.evaluateNativeQualificationClaim(triple, {
      nativeExecutionVerified: true, runnerTarget: 'linux/amd64'
    }), (err) => {
      assert.strictEqual(err.code, 'UNSUPPORTED_TARGET_ENVIRONMENT');
      return true;
    });
  }
});

test('QUAL-GATE-004: Explicitly unsupported IDEs fail closed with UNSUPPORTED_CAPABILITY', () => {
  const gate = new TargetMatrixGate();
  const unsupportedIdes = ['jetbrains', 'cursor', 'windsurf', 'neovim'];

  for (const ide of unsupportedIdes) {
    const entry = gate.getIdeIntegration(ide);
    assert.ok(entry, `Missing IDE entry: ${ide}`);
    assert.strictEqual(entry.status, 'unsupported');
    assert.strictEqual(entry.unsupportedBehavior, 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY');

    assert.throws(() => gate.evaluateIdeRequest(ide, 'execute'), (err) => {
      assert.strictEqual(err.code, 'UNSUPPORTED_CAPABILITY');
      assert.strictEqual(err.unsupportedBehavior, 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY');
      assert.match(err.message, /explicitly unsupported/);
      return true;
    });
  }
});

test('QUAL-GATE-005: Experimental IDE (vscode) fails closed on unverified capabilities', () => {
  const gate = new TargetMatrixGate();
  const entry = gate.getIdeIntegration('vscode');
  assert.ok(entry);
  assert.strictEqual(entry.status, 'experimental');
  assert.strictEqual(entry.unsupportedBehavior, 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY');

  const probe = gate.evaluateIdeRequest('vscode', 'preflight_probe');
  assert.strictEqual(probe.allowed, true);
  assert.strictEqual(probe.status, 'experimental');

  assert.throws(() => gate.evaluateIdeRequest('vscode', 'arbitrary_runtime_mutation'), (err) => {
    assert.strictEqual(err.code, 'UNSUPPORTED_CAPABILITY');
    assert.strictEqual(err.unsupportedBehavior, 'FAIL_CLOSED_UNSUPPORTED_CAPABILITY');
    return true;
  });
});

test('QUAL-GATE-006: Mandatory cloud & host families carry truthful 5-stage progression and block unverified production claims', () => {
  const gate = new TargetMatrixGate();
  const stage3Providers = ['windows', 'linux', 'directadmin', 'ssh-vps'];
  const stage2Providers = ['macos', 'gcp', 'azure', 'kubernetes', 'cpanel', 'control-panels', 'on-prem'];
  const operations = ['discover', 'preflight', 'provision', 'deploy', 'verify', 'repair', 'rollback', 'cleanup'];

  for (const provider of stage3Providers) {
    const entry = gate.getHostProvider(provider);
    assert.ok(entry, `Missing Stage 3 host provider: ${provider}`);
    assert.strictEqual(entry.productScope, 'REQUIRED');
    assert.strictEqual(entry.qualificationStage, 'INTEGRATION_TESTED');
    assert.strictEqual(entry.adapterImplemented, true);
    assert.strictEqual(entry.integrationTested, true);
    assert.strictEqual(entry.physicalGateVerified, false);
    assert.ok(entry.disposableLifecycleEvidence, `${provider} must cite disposable lifecycle evidence`);
    const evidence = JSON.parse(fs.readFileSync(path.join(ROOT, entry.disposableLifecycleEvidence), 'utf8'));
    const verifiedTarget = evidence.verifiedTargets.find((t) => t.providerFamily === provider);
    assert.ok(verifiedTarget, 'Missing signed disposable-host evidence for ' + provider);
    assert.strictEqual(verifiedTarget.receiptCount, 15);
    assert.deepStrictEqual([...verifiedTarget.operationsVerified].sort(), [...operations].sort());
    assert.strictEqual(verifiedTarget.receipts.length, 15);
    assert.ok(verifiedTarget.receipts.every((r) => r.executionAuthenticity === 'LIVE_PROVIDER_VERIFIED' && r.signatureAlgorithm === 'Ed25519' && r.signatureVerified === true));
    assert.strictEqual(entry.receiptStatus, 'verified');
    for (const op of operations) {
      assert.strictEqual(entry.operations[op], 'tested');
      if (entry.qualificationStatus === 'partial') {
        assert.throws(() => gate.evaluateProviderRequest(provider, op), (err) => err.code === 'UNSUPPORTED_CAPABILITY' && err.provider === provider);
        assert.strictEqual(gate.evaluateProviderRequest(provider, op, { disposableReceiptAttached: true }).status, 'receipts_verified');
      } else {
        assert.strictEqual(gate.evaluateProviderRequest(provider, op).status, 'tested');
      }
    }
    if (provider === 'windows') assert.match(entry.qualificationScopeNote, /remote Windows Server WinRM.*pending/i);
    if (provider === 'directadmin') assert.match(entry.qualificationScopeNote, /unrestricted DirectAdmin CMD_API.*pending/i);
    if (provider === 'linux') assert.match(entry.qualificationScopeNote, /systemd, Nginx\/Apache\/PHP-FPM.*outside this verified scope/i);
    if (provider === 'ssh-vps') assert.match(entry.qualificationScopeNote, /provider-native OVHcloud\/Hetzner\/DigitalOcean APIs.*remain unqualified/i);
    assert.ok(globalTargetAdapterRegistry.normalizePlatform(provider));
  }

  for (const provider of stage2Providers) {
    const entry = gate.getHostProvider(provider);
    assert.ok(entry, `Missing Stage 2 host provider: ${provider}`);
    assert.strictEqual(entry.productScope, 'REQUIRED');
    assert.strictEqual(entry.qualificationStage, 'ADAPTER_IMPLEMENTED');
    assert.strictEqual(entry.adapterImplemented, true);
    assert.strictEqual(entry.integrationTested, false);
    assert.strictEqual(entry.physicalGateVerified, false);
    for (const op of operations) {
      assert.strictEqual(entry.operations[op], 'receipts_pending');
      assert.throws(() => gate.evaluateProviderRequest(provider, op), (err) => err.code === 'UNSUPPORTED_CAPABILITY' && err.provider === provider);
      assert.strictEqual(gate.evaluateProviderRequest(provider, op, { disposableReceiptAttached: true }).status, 'receipts_verified');
    }
    assert.ok(globalTargetAdapterRegistry.normalizePlatform(provider));
  }

  for (const unlisted of ['heroku', 'netlify', 'vercel']) {
    assert.throws(() => globalTargetAdapterRegistry.normalizePlatform(unlisted), (err) => err instanceof UnsupportedPlatformError && err.code === 'UNSUPPORTED_CAPABILITY');
  }
});

test('QUAL-GATE-007: Tested host providers pass across all mandatory lifecycle operations', () => {
  const gate = new TargetMatrixGate();
  const testedProviders = ['aws', 'docker', 'linux', 'ssh-vps'];
  const partialProviders = ['macos', 'cpanel', 'control-panels', 'on-prem', 'kubernetes', 'gcp', 'azure'];
  const operations = ['discover', 'preflight', 'provision', 'deploy', 'verify', 'repair', 'rollback', 'cleanup'];

  for (const provider of testedProviders) {
    const entry = gate.getHostProvider(provider);
    assert.ok(entry, `Missing host provider: ${provider}`);
    assert.strictEqual(entry.qualificationStatus, 'tested');
    for (const op of operations) {
      assert.strictEqual(entry.operations[op], 'tested');
      const res = gate.evaluateProviderRequest(provider, op);
      assert.strictEqual(res.allowed, true);
      assert.strictEqual(res.status, 'tested');
    }
  }

  for (const provider of partialProviders) {
    const entry = gate.getHostProvider(provider);
    assert.ok(entry, `Missing partial host provider: ${provider}`);
    assert.strictEqual(entry.qualificationStatus, 'partial');
    assert.strictEqual(entry.receiptStatus, 'receipts_pending');
    for (const op of operations) {
      assert.strictEqual(entry.operations[op], 'receipts_pending');
      assert.throws(() => gate.evaluateProviderRequest(provider, op), (err) => {
        assert.strictEqual(err.code, 'UNSUPPORTED_CAPABILITY');
        assert.strictEqual(err.provider, provider);
        assert.match(err.message, /requires verified disposable infrastructure receipts/);
        return true;
      });
      const res = gate.evaluateProviderRequest(provider, op, { disposableReceiptAttached: true });
      assert.strictEqual(res.allowed, true);
      assert.strictEqual(res.status, 'receipts_verified');
    }
  }
});

test('QUAL-GATE-008: Unknown/unlisted targets and platforms fail closed', () => {
  const gate = new TargetMatrixGate();

  // Unknown IDE fails closed
  assert.throws(() => gate.evaluateIdeRequest('emacs'), (err) => {
    assert.strictEqual(err.code, 'UNSUPPORTED_CAPABILITY');
    return true;
  });

  assert.throws(() => gate.evaluateProviderRequest('digitalocean', 'provision'), (err) => {
    assert.strictEqual(err.code, 'UNSUPPORTED_CAPABILITY');
    return true;
  });

  assert.throws(() => gate.evaluateNativeQualificationClaim('solaris/sparc'), (err) => {
    assert.strictEqual(err.code, 'UNSUPPORTED_TARGET_ENVIRONMENT');
    return true;
  });
});

test('QUAL-GATE-009: Universal support claim verification dispels universal green and fails closed', async () => {
  const pe = await getPlatformEvidenceApi();
  const realMatrix = JSON.parse(fs.readFileSync(PLATFORM_MATRIX_PATH, 'utf8'));

  const emptyDerived = { targets: {} };
  const uvResult = pe.verifyUniversalSupport(realMatrix, emptyDerived);
  assert.strictEqual(uvResult.verdict, 'claim-exceeds-evidence');
  assert.ok(uvResult.violations.length > 0, 'Universal green claim must be dispelled when evidence is incomplete');
});

test('QUAL-GATE-010: Matrix mutation guard ensures tier invariants cannot be tampered', () => {
  const gate = new TargetMatrixGate();
  const m = JSON.parse(JSON.stringify(gate.matrix));

  const armTarget = m.targets.osArchitectures.find((t) => t.target === 'linux/arm64');
  armTarget.qualificationStatus = 'tested';

  const isConsistent = m.targets.osArchitectures.every((t) => {
    if (t.qualificationStatus === 'tested') return t.nativeExecutionVerified === true;
    if (t.qualificationStatus === 'cross-compiled-only') return t.nativeExecutionVerified === false;
    return true;
  });

  assert.strictEqual(isConsistent, false, 'Tampered target matrix must be detected as inconsistent');

  const tamperedDefs = JSON.parse(fs.readFileSync(PLATFORM_MATRIX_PATH, 'utf8'));
  const gcpTarget = tamperedDefs.targetDefinitions.find((d) => d.id === 'delivery-gcp-europe-west9');
  gcpTarget.supportClaim = 'supported';

  const tmpTamperedPath = path.join(ROOT, 'tests/qualification/.tampered-platform-matrix.tmp.json');
  try {
    fs.writeFileSync(tmpTamperedPath, JSON.stringify(tamperedDefs));
    assert.throws(() => gate.validatePlatformMatrixConsistency(tmpTamperedPath), (err) => {
      assert.match(err.message, /Host provider gcp must declare experimental claim/);
      return true;
    });
  } finally {
    if (fs.existsSync(tmpTamperedPath)) fs.unlinkSync(tmpTamperedPath);
  }
});
test('QUAL-GATE-011: legacy AWS physical qualification does not silently qualify the new universal-fabric AWS adapter', () => {
  const aws = hostProviders.find((p) => p.provider === 'aws');
  assert.ok(aws);
  assert.strictEqual(aws.qualificationStage, 'PRODUCTION_QUALIFIED');
  assert.strictEqual(aws.physicalGateVerified, true);
  assert.strictEqual(aws.physicalGateEvidenceRef, 'evidence/tests/aws-conformance-results.json');
  assert.strictEqual(aws.finalCandidateGateStatus, 'PROTECTED_POST_MERGE_PENDING');
  assert.strictEqual(aws.universalFabricQualificationStage, 'ADAPTER_IMPLEMENTED');
  assert.strictEqual(aws.universalFabricEvidenceStatus, 'receipts_pending');
  assert.ok(Object.values(aws.universalFabricOperations).every((status) => status === 'receipts_pending'));
  assert.match(aws.universalFabricExecutionNote, /not yet wired to AwsNativeClient/i);
  const report = JSON.parse(fs.readFileSync(path.join(ROOT, aws.physicalGateEvidenceRef), 'utf8'));
  assert.strictEqual(report.passed, true);
  assert.strictEqual(report.physicalGateVerified, true);
  assert.strictEqual(report.tests.length, 9);
});
