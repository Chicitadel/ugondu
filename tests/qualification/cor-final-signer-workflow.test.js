/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Qualification / COR Final Signer & Lifecycle Workflow Gates
 * File           : cor-final-signer-workflow.test.js
 * Version        : 1.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-12-01
 * Last Modified  : 2026-12-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const yaml = require('js-yaml');

const ROOT = path.resolve(__dirname, '../..');
const corWorkflow = yaml.load(fs.readFileSync(path.join(ROOT, '.github/workflows/cor.yml'), 'utf8'));
const corJob = corWorkflow.jobs.cor;

function stepByName(job, name) {
  const found = (job.steps || []).find((s) => s.name === name);
  assert.ok(found, `Expected step '${name}' in cor.yml`);
  return found;
}

test('COR-WF-012 final signer receives both private signing and trusted public verification keys', () => {
  const signer = stepByName(corJob, 'Sign final COR authority');
  assert.ok(signer.env.COR_SIGNING_KEY.includes('secrets.COR_SIGNING_KEY'));
  assert.ok(signer.env.COR_PUBLIC_KEY.includes('secrets.COR_PUBLIC_KEY'));
});

test('COR-WF-013 model lifecycle qualification suite is an explicit COR job step', () => {
  const lifecycle = stepByName(corJob, 'Run model lifecycle qualification suite');
  assert.ok(lifecycle.run.includes('node --test tests/qualification/model-lifecycle-qualification.test.js'));
});
