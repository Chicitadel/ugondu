import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { clearPreviousCanaryReceipt } from '../../scripts/qualification/airroofers-ai-live-canary.mjs';

test('live canary removes a previous success receipt before attempting a new run', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-canary-evidence-'));
  const receiptPath = path.join(root, 'docs', 'security', 'evidence', 'live_ai_canary_receipt.json');
  fs.mkdirSync(path.dirname(receiptPath), { recursive: true });
  fs.writeFileSync(receiptPath, JSON.stringify({
    verification: 'AUTHENTIC_LIVE_INFERENCE_QUALIFIED',
    gitSha: 'old-candidate',
  }));
  try {
    assert.equal(fs.existsSync(receiptPath), true);
    assert.equal(clearPreviousCanaryReceipt(root), receiptPath);
    assert.equal(fs.existsSync(receiptPath), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('live canary cleanup is safe when no previous receipt exists', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-canary-evidence-empty-'));
  try {
    const receiptPath = clearPreviousCanaryReceipt(root);
    assert.equal(receiptPath, path.join(root, 'docs', 'security', 'evidence', 'live_ai_canary_receipt.json'));
    assert.equal(fs.existsSync(receiptPath), false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
