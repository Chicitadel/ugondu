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

const ROOT = path.resolve(__dirname, '../..');
const corWorkflowText = fs.readFileSync(path.join(ROOT, '.github/workflows/cor.yml'), 'utf8');

function extractStepBlock(stepName) {
  const escaped = stepName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = corWorkflowText.match(new RegExp(`- name:\\s*${escaped}[\\s\\S]*?(?=\\n\\s*- name:|\\n  [a-z0-9-]+:\\s*\\n|$)`));
  assert.ok(match, `Expected step '${stepName}' in cor.yml`);
  return match[0];
}

test('COR-WF-012 final signer receives both private signing and trusted public verification keys', () => {
  const signerBlock = extractStepBlock('Sign final COR authority');
  assert.match(signerBlock, /COR_SIGNING_KEY:\s*\$\{\{\s*secrets\.COR_SIGNING_KEY\s*\}\}/);
  assert.match(signerBlock, /COR_PUBLIC_KEY:\s*\$\{\{\s*secrets\.COR_PUBLIC_KEY\s*\}\}/);
});

test('COR-WF-013 model lifecycle qualification suite is an explicit COR job step', () => {
  const lifecycleBlock = extractStepBlock('Run model lifecycle qualification suite');
  assert.match(lifecycleBlock, /node --test tests\/qualification\/model-lifecycle-qualification\.test\.js/);
});
