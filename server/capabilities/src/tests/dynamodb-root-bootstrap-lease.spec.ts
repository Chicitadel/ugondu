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

  async putIfAbsentOrReleased(record: RootBootstrapLeaseRecord, nowEpochSeconds: number): Promise<boolean> {
    const key = this.key(record.scopeKey, record.candidate);
    const existing = this.records.get(key);
    // Never steal an expired ACTIVE lease: the prior worker may still be alive.
    // Recovery requires an explicit RELEASED state after operator-confirmed stop.
    if (existing && !(existing.leaseState === 'RELEASED' && existing.leaseExpiresAt <= nowEpochSeconds)) return false;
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
    expect(acquired.acquired).toBe(true);
    expect(acquired.leaseToken).toMatch(/^[a-f0-9]{64}$/);
    const released = await adapter.releaseRootBootstrapLease({
      tableName: 'ugondu-root-name-registry',
      ownerIdentityDigest: digestA,
      transactionId: 'tx-lease-001',
      leaseToken: acquired.leaseToken!,
    });
    expect(released).toEqual({ released: true, readBackStillOwned: false, detail: undefined });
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
    expect(first.acquired).toBe(true);
    expect(second.acquired).toBe(false);
    expect(second.detail).toContain('tx-one');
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
    expect(a.acquired).toBe(true);
    expect(b.acquired).toBe(true);
  });

  it('does not steal an expired ACTIVE lease; recovery requires explicit release', async () => {
    const port = new InMemoryLeasePort();
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', port);
    const first = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-old', leaseTtlSeconds: 1800,
    });
    const key = [...port.records.keys()][0];
    const record = port.records.get(key)!;
    port.records.set(key, { ...record, leaseExpiresAt: Math.floor(Date.now() / 1000) - 1 });

    const blocked = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-new', leaseTtlSeconds: 1800,
    });
    expect(first.acquired).toBe(true);
    expect(blocked.acquired).toBe(false);
    expect(blocked.detail).toContain('tx-old');

    const released = await adapter.releaseRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-old', leaseToken: first.leaseToken!,
    });
    expect(released.released).toBe(true);

    const recovered = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-new', leaseTtlSeconds: 1800,
    });
    expect(recovered.acquired).toBe(true);
    expect(recovered.leaseToken).not.toBe(first.leaseToken);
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
    expect(released.released).toBe(false);
    expect(released.readBackStillOwned).toBe(false);
    expect(released.detail).toContain('could not be proven');
  });

  it('fails closed on table, identity, transaction and TTL mismatches', async () => {
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', new InMemoryLeasePort());
    await expect(adapter.acquireRootBootstrapLease({
      tableName: 'other', ownerIdentityDigest: digestA, transactionId: 'tx', leaseTtlSeconds: 1800,
    })).rejects.toThrow('DYNAMODB_BOOTSTRAP_LEASE_INPUT_INVALID');
    await expect(adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: 'bad', transactionId: 'tx', leaseTtlSeconds: 1800,
    })).rejects.toThrow('DYNAMODB_BOOTSTRAP_LEASE_INPUT_INVALID');
    await expect(adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx', leaseTtlSeconds: 10,
    })).rejects.toThrow('DYNAMODB_BOOTSTRAP_LEASE_TTL_INVALID');
  });
});
