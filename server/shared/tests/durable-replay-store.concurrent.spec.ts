import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { DurableTokenReplayStore } from '../identity';

describe('DurableTokenReplayStore cross-process atomicity', () => {
    it('fails closed when the durable replay ledger is malformed', () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-replay-corrupt-'));
        const ledgerPath = path.join(directory, 'replay.json');
        try {
            fs.writeFileSync(ledgerPath, '{malformed', 'utf8');
            expect(() => new DurableTokenReplayStore(ledgerPath)).toThrow(/malformed/);
        } finally {
            fs.rmSync(directory, { recursive: true, force: true });
        }
    });

    it('allows exactly one concurrent process to claim the same replay key', async () => {
        const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'ugondu-replay-concurrency-'));
        const ledgerPath = path.join(directory, 'replay.json');
        const readyPath = path.join(directory, 'start');
        const modulePath = path.resolve(__dirname, '../dist/identity.js');
        const workerCount = 8;
        const script = [
            "const fs = require('fs');",
            `const { DurableTokenReplayStore } = require(${JSON.stringify(modulePath)});`,
            "const [ledger, ready] = process.argv.slice(1);",
            "fs.writeFileSync(ready + '.' + process.pid, 'ready');",
            "while (!fs.existsSync(ready)) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2);",
            "const store = new DurableTokenReplayStore(ledger);",
            "process.stdout.write(store.atomicRecordIfUnseen('one-shared-replay-key', Math.floor(Date.now() / 1000) + 60) ? '1' : '0');",
        ].join('\n');

        const children: ChildProcess[] = [];
        const outcomes: Promise<string>[] = [];
        try {
            for (let i = 0; i < workerCount; i += 1) {
                const child = spawn(process.execPath, ['-e', script, ledgerPath, readyPath], {
                    stdio: ['ignore', 'pipe', 'pipe'],
                });
                children.push(child);
                outcomes.push(new Promise((resolve, reject) => {
                    let stdout = '';
                    let stderr = '';
                    child.stdout?.on('data', chunk => { stdout += chunk.toString(); });
                    child.stderr?.on('data', chunk => { stderr += chunk.toString(); });
                    child.once('error', reject);
                    child.once('close', code => {
                        if (code !== 0) reject(new Error(`Replay worker exited ${code}: ${stderr}`));
                        else resolve(stdout);
                    });
                }));
            }

            const readyDeadline = Date.now() + 5000;
            while (Date.now() < readyDeadline) {
                const readyFiles = fs.readdirSync(directory).filter(name => name.startsWith('start.'));
                if (readyFiles.length === workerCount) break;
                await new Promise(resolve => setTimeout(resolve, 5));
            }
            const readyFiles = fs.readdirSync(directory).filter(name => name.startsWith('start.'));
            expect(readyFiles).toHaveLength(workerCount);
            fs.writeFileSync(readyPath, 'go');

            const results = await Promise.all(outcomes);
            expect(results.filter(result => result === '1')).toHaveLength(1);
            expect(results.filter(result => result === '0')).toHaveLength(workerCount - 1);
        } finally {
            for (const child of children) {
                if (child.exitCode === null) child.kill();
            }
            fs.rmSync(directory, { recursive: true, force: true });
        }
    }, 10000);
});
