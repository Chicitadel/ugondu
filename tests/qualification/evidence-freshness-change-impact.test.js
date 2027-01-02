/******************************************************************************
 * Project        : Ugondu Platform
 * Module         : Qualification — AR-GOV-UGSP-001 Evidence Freshness Binding
 * File           : evidence-freshness-change-impact.test.js
 * Version        : 1.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-02
 * Last Modified  : 2027-01-02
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
 * - ISO 27001
 * - SOC 2
 * - OWASP ASVS
 * - NIST
 *
 * Copyright (c) 2027 Air Roofers SASU
 * All Rights Reserved.
 ******************************************************************************/

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');

const GOV = path.resolve(__dirname, '..', '..', 'scripts', 'governance');
const EFR = pathToFileURL(path.join(GOV, 'evidence-freshness.mjs')).href;
const GEN = pathToFileURL(path.join(GOV, 'generate-evidence-manifest.mjs')).href;
const VER = pathToFileURL(path.join(GOV, 'verify-evidence-freshness.mjs')).href;
const CMDS = [{ command: 'node tests/x.test.js', exitCode: 0 }];

const sh = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

function write(dir, rel, content) {
  const abs = path.join(dir, rel);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, typeof content === 'string' ? content : JSON.stringify(content, null, 2) + '\n');
}

function commit(dir, msg) {
  sh(dir, 'add', '-A');
  sh(dir, 'commit', '-q', '-m', msg);
  return sh(dir, 'rev-parse', 'HEAD');
}

test('FRESH-028: exact AR-GOV-UGSP-001 CHANGE-IMPACT.md audit record is accepted post-candidate while all other .governance/* paths fail closed', async () => {
  const { isEvidenceOnlyPath, EVIDENCE_ONLY_EXACT_PATHS, assertCandidateBinding } = await import(EFR);
  const { generateManifest } = await import(GEN);
  const { verifyEvidenceFreshness } = await import(VER);

  assert.deepEqual(EVIDENCE_ONLY_EXACT_PATHS, ['.governance/change-control/CHANGE-IMPACT.md']);
  assert.equal(isEvidenceOnlyPath('.governance/change-control/CHANGE-IMPACT.md'), true);
  assert.equal(isEvidenceOnlyPath('.governance\\change-control\\CHANGE-IMPACT.md'), true);
  assert.equal(isEvidenceOnlyPath('.governance/change-control/other.md'), false);
  assert.equal(isEvidenceOnlyPath('.governance/policies/no-production-stubs.yml'), false);
  assert.equal(isEvidenceOnlyPath('.governance/platform/bootstrap/policy-pack-contract.json'), false);
  assert.equal(isEvidenceOnlyPath('.governance/state/project.state.yaml'), false);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'efr-ci-'));
  sh(dir, 'init', '-q');
  sh(dir, 'config', 'user.email', 't@example.invalid');
  sh(dir, 'config', 'user.name', 'Test');
  sh(dir, 'config', 'commit.gpgsign', 'false');
  write(dir, 'src/app.js', 'module.exports = 1;\n');
  write(dir, 'config/qualification/target-matrix.json', { targets: [] });
  write(dir, 'docs/security/evidence/admin_portal_provisioning_receipt.json', { ok: true });
  const candidate = commit(dir, 'candidate');

  write(dir, 'docs/security/evidence/live_ai_canary_receipt.json', {
    gitSha: candidate, discoveryStatusCode: 200, executionStatusCode: 200,
  });
  write(dir, 'docs/governance/evidence/native-runner-evidence.json', { gitHeadSha: candidate });
  write(dir, 'docs/security/evidence/ai_model_qualification_report.json', {
    gitSha: candidate,
    qualificationMode: 'LIVE_SOVEREIGN',
    summary: { totalDiscovered: 1, qualifiedCount: 1, activeCount: 1, disabledCount: 0 },
    receipts: [{
      modelAlias: 'model-a', status: 'ACTIVE', liveExecution: true, gitSha: candidate,
      liveInferenceReceipt: {
        source: 'airroofers-live-transport', httpStatus: 200, verification: 'AUTHENTIC_LIVE_INFERENCE_QUALIFIED',
        candidateSha: candidate, modelId: 'model-a', responseDigestSha256: '0'.repeat(64),
        correlationId: 'corr-fresh-028', endpointHost: 'ai.airroofers.eu', observedAt: new Date().toISOString(),
      },
    }],
  });
  commit(dir, 'evidence receipts');
  generateManifest({ root: dir, expectedSha: candidate, commands: CMDS });
  commit(dir, 'manifest');

  write(dir, '.governance/change-control/CHANGE-IMPACT.md', '# Change-impact audit record for evidence-only PR\n');
  const auditHead = commit(dir, 'record AR-GOV-UGSP-001 change-impact for evidence-only refresh');
  const r = await verifyEvidenceFreshness({ root: dir });
  assert.equal(r.candidate, candidate);
  assert.equal(r.head, auditHead);
  assert.equal(r.descendant, true);
  assert.ok(r.evidenceChangedPaths.includes('.governance/change-control/CHANGE-IMPACT.md'));

  write(dir, '.governance/policies/no-production-stubs.yml', 'strict: false\n');
  commit(dir, 'unauthorized governance policy mutation post-candidate');
  assert.throws(
    () => assertCandidateBinding(dir, candidate),
    /Stale evidence: 1 non-evidence path\(s\) changed.*\.governance\/policies\/no-production-stubs\.yml/
  );
});
