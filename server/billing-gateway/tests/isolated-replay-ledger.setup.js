'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

// The billing-gateway imports @ugondu/shared, whose durable replay authority
// is initialized at module load. Give each Jest worker an isolated durable
// ledger so independent test processes cannot delete or overwrite one another's
// replay records. Production configuration and replay semantics are unchanged.
const previousLedgerPath = process.env.SERVICE_REPLAY_LEDGER_PATH;
const workerId = process.env.JEST_WORKER_ID || '0';
const workerDirectory = fs.mkdtempSync(
  path.join(os.tmpdir(), `ugondu-billing-replay-${process.pid}-${workerId}-`)
);
const workerLedgerPath = path.join(workerDirectory, 'service_replay_ledger.json');
process.env.SERVICE_REPLAY_LEDGER_PATH = workerLedgerPath;

afterAll(() => {
  try {
    fs.rmSync(workerDirectory, { recursive: true, force: true });
  } finally {
    if (previousLedgerPath === undefined) {
      delete process.env.SERVICE_REPLAY_LEDGER_PATH;
    } else {
      process.env.SERVICE_REPLAY_LEDGER_PATH = previousLedgerPath;
    }
  }
});
