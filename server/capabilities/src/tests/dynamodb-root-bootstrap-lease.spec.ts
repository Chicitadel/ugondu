import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DynamoDbRootBootstrapLeaseAdapter,
  type DynamoDbRootBootstrapLeasePort,
  type RootBootstrapLeaseRecord,
} from '../continuity/DynamoDbRootBootstrapLease';

class InMemoryLeasePort implements DynamoDbRootBootstrapLeasePort {
  public readonly records = new Map<string, RootBootstrapLeaseRecord>();

  private key(scopeKey: string, candidate: string): string {
    return `${scopeKey}|${candidate}`;
  }

  async putIfAbsentOrExpired(record: RootBootstrapLeaseRecord, nowEpochSeconds: number): Promise<boolean> {
    const key = this.key(record.scopeKey, record.candidate);
    const existing = this.records.get(key);
    if (existing && existing.leaseExpiresAt >= nowEpochSeconds) return false;
    this.records.set(key, { ...record });
    return true;
  }

  async getConsistent(scopeKey: string, candidate: string): Promise<RootBootstrapLeaseRecord | null> {
    const record = this.records.get(this.key(scopeKey, candidate));
    return record ? { ...record } : null;
  }

  async releaseIfOwned(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
  }): Promise<boolean> {
    const key = this.key(input.scopeKey, input.candidate);
    const record = this.records.get(key);
    if (!record || record.ownerIdentityDigest !== input.ownerIdentityDigest ||
        record.transactionId !== input.transactionId || record.leaseToken !== input.leaseToken ||
        record.leaseState !== 'ACTIVE') return false;
    this.records.set(key, { ...record, leaseState: 'RELEASED', leaseExpiresAt: 0 });
    return true;
  }
}

const digestA = 'a'.repeat(64);
const digestB = 'b'.repeat(64);

describe('DynamoDbRootBootstrapLeaseAdapter', () => {
  it('acquires and releases a target-bound lease with owner-token readback', async () => {
    const port = new InMemoryLeasePort();
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('ugondu-root-name-registry', port);
    const acquired = await adapter.acquireRootBootstrapLease({
      tableName: 'ugondu-root-name-registry',
      ownerIdentityDigest: digestA,
      transactionId: 'tx-lease-001',
      leaseTtlSeconds: 1800,
    });
    assert.equal(acquired.acquired, true);
    assert.match(acquired.leaseToken ?? '', /^[a-f0-9]{64}$/);
    const released = await adapter.releaseRootBootstrapLease({
      tableName: 'ugondu-root-name-registry',
      ownerIdentityDigest: digestA,
      transactionId: 'tx-lease-001',
      leaseToken: acquired.leaseToken!,
    });
    assert.deepEqual(released, { released: true, readBackStillOwned: false, detail: undefined });
  });

  it('rejects a second concurrent transaction for the same target identity', async () => {
    const port = new InMemoryLeasePort();
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', port);
    const first = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-one', leaseTtlSeconds: 1800,
    });
    const second = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-two', leaseTtlSeconds: 1800,
    });
    assert.equal(first.acquired, true);
    assert.equal(second.acquired, false);
    assert.ok(second.detail?.includes('tx-one'));
  });

  it('isolates leases by full target identity digest', async () => {
    const port = new InMemoryLeasePort();
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', port);
    const a = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-a', leaseTtlSeconds: 1800,
    });
    const b = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestB, transactionId: 'tx-b', leaseTtlSeconds: 1800,
    });
    assert.equal(a.acquired, true);
    assert.equal(b.acquired, true);
  });

  it('allows recovery only after the previous lease has expired', async () => {
    const port = new InMemoryLeasePort();
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', port);
    const first = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-old', leaseTtlSeconds: 1800,
    });
    const key = [...port.records.keys()][0];
    const record = port.records.get(key)!;
    port.records.set(key, { ...record, leaseExpiresAt: Math.floor(Date.now() / 1000) - 1 });
    const recovered = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-new', leaseTtlSeconds: 1800,
    });
    expect(first.acquired).toBe(true);
    assert.equal(recovered.acquired, true);
    assert.notEqual(recovered.leaseToken, first.leaseToken);
  });

  it('does not release another transaction lease with a wrong token', async () => {
    const port = new InMemoryLeasePort();
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', port);
    await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-owner', leaseTtlSeconds: 1800,
    });
    const released = await adapter.releaseRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-owner', leaseToken: 'f'.repeat(64),
    });
    assert.equal(released.released, false);
    assert.equal(released.readBackStillOwned, false);
    assert.ok(released.detail?.includes('could not be proven'));
  });

  it('fails closed on table, identity, transaction and TTL mismatches', async () => {
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', new InMemoryLeasePort());
    await assert.rejects(
      adapter.acquireRootBootstrapLease({
        tableName: 'other', ownerIdentityDigest: digestA, transactionId: 'tx', leaseTtlSeconds: 1800,
      }),
      /DYNAMODB_BOOTSTRAP_LEASE_INPUT_INVALID/,
    );
    await assert.rejects(
      adapter.acquireRootBootstrapLease({
        tableName: 'registry', ownerIdentityDigest: 'bad', transactionId: 'tx', leaseTtlSeconds: 1800,
      }),
      /DYNAMODB_BOOTSTRAP_LEASE_INPUT_INVALID/,
    );
    await assert.rejects(
      adapter.acquireRootBootstrapLease({
        tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx', leaseTtlSeconds: 10,
      }),
      /DYNAMODB_BOOTSTRAP_LEASE_TTL_INVALID/,
    );
  });
});
