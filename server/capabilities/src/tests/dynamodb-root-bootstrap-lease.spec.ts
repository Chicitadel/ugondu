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
    const nextGeneration = (existing?.fencingGeneration ?? 0) + 1;
    this.records.set(key, {
      ...existing,
      ...record,
      fencingGeneration: nextGeneration,
    });
    return true;
  }

  async getConsistent(scopeKey: string, candidate: string): Promise<RootBootstrapLeaseRecord | null> {
    const record = this.records.get(this.key(scopeKey, candidate));
    return record ? { ...record } : null;
  }

  async renewIfOwnedAndUnexpired(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration: number;
    nowEpochSeconds: number;
    newLeaseExpiresAt: number;
  }): Promise<boolean> {
    const key = this.key(input.scopeKey, input.candidate);
    const record = this.records.get(key);
    if (!record || record.ownerIdentityDigest !== input.ownerIdentityDigest ||
        record.transactionId !== input.transactionId || record.leaseToken !== input.leaseToken ||
        record.fencingGeneration !== input.expectedFencingGeneration ||
        record.leaseState !== 'ACTIVE' || record.leaseExpiresAt <= input.nowEpochSeconds) {
      return false;
    }
    this.records.set(key, { ...record, leaseExpiresAt: input.newLeaseExpiresAt });
    return true;
  }

  async releaseIfOwned(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration?: number;
  }): Promise<boolean> {
    const key = this.key(input.scopeKey, input.candidate);
    const record = this.records.get(key);
    if (!record || record.ownerIdentityDigest !== input.ownerIdentityDigest ||
        record.transactionId !== input.transactionId || record.leaseToken !== input.leaseToken ||
        (input.expectedFencingGeneration !== undefined && record.fencingGeneration !== input.expectedFencingGeneration) ||
        record.leaseState !== 'ACTIVE') return false;
    this.records.set(key, { ...record, leaseState: 'RELEASED', leaseExpiresAt: 0 });
    return true;
  }

  async recoverExpiredIfMatching(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    expectedStaleOwnerToken: string;
    expectedFencingGeneration: number;
    nowEpochSeconds: number;
    recoveredAtIso: string;
    recoveryReason: string;
    operatorAttestation: string;
  }): Promise<boolean> {
    const key = this.key(input.scopeKey, input.candidate);
    const record = this.records.get(key);
    if (!record || record.ownerIdentityDigest !== input.ownerIdentityDigest ||
        record.leaseState !== 'ACTIVE' || record.leaseExpiresAt > input.nowEpochSeconds ||
        record.leaseToken !== input.expectedStaleOwnerToken ||
        record.fencingGeneration !== input.expectedFencingGeneration) {
      return false;
    }
    this.records.set(key, {
      ...record,
      leaseState: 'RELEASED',
      leaseExpiresAt: 0,
      fencingGeneration: record.fencingGeneration + 1,
      recoveredFromOwnerToken: input.expectedStaleOwnerToken,
      recoveredAt: input.recoveredAtIso,
      recoveryReason: input.recoveryReason,
      operatorAttestation: input.operatorAttestation,
    });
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

  it('enforces monotonic fencingGeneration across heartbeats, operator expired-lease recovery, and reacquisition', async () => {
    const port = new InMemoryLeasePort();
    const adapter = new DynamoDbRootBootstrapLeaseAdapter('registry', port);
    const first = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-gen-1', leaseTtlSeconds: 1800,
    });
    expect(first.acquired).toBe(true);
    expect(first.fencingGeneration).toBe(1);

    const renewed = await adapter.renewAndVerifyRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      transactionId: 'tx-gen-1',
      leaseToken: first.leaseToken!,
      expectedFencingGeneration: 1,
      leaseTtlSeconds: 1800,
    });
    expect(renewed.held).toBe(true);
    expect(renewed.fencingGeneration).toBe(1);

    // Operator recovery MUST fail while the lease has not expired yet
    const prematureRecovery = await adapter.recoverExpiredRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      expectedStaleOwnerToken: first.leaseToken!,
      expectedFencingGeneration: 1,
      operatorAttestation: 'Confirmed prior worker PID and STS session terminated',
      recoveryReason: 'INC-2026-12-11-bootstrap-timeout',
    });
    expect(prematureRecovery.recovered).toBe(false);

    // Expire the ACTIVE lease in storage
    const key = [...port.records.keys()][0];
    const expiredEpoch = Math.floor(Date.now() / 1000) - 5;
    port.records.set(key, { ...port.records.get(key)!, leaseExpiresAt: expiredEpoch });

    // Stale worker heartbeat after expiry MUST fail closed
    const staleHeartbeat = await adapter.renewAndVerifyRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      transactionId: 'tx-gen-1',
      leaseToken: first.leaseToken!,
      expectedFencingGeneration: 1,
      leaseTtlSeconds: 1800,
    });
    expect(staleHeartbeat.held).toBe(false);

    // Reject weak/empty attestation or mismatched stale token
    await expect(adapter.recoverExpiredRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      expectedStaleOwnerToken: first.leaseToken!,
      expectedFencingGeneration: 1,
      operatorAttestation: 'short',
      recoveryReason: 'INC-2026-12-11',
    })).rejects.toThrow('DYNAMODB_BOOTSTRAP_LEASE_RECOVERY_ATTESTATION_INVALID');

    const wrongTokenRecovery = await adapter.recoverExpiredRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      expectedStaleOwnerToken: 'c'.repeat(64),
      expectedFencingGeneration: 1,
      operatorAttestation: 'Confirmed prior worker PID and STS session terminated',
      recoveryReason: 'INC-2026-12-11-bootstrap-timeout',
    });
    expect(wrongTokenRecovery.recovered).toBe(false);

    // Audited operator recovery succeeds on expired lease and advances generation 1 -> 2
    const recovered = await adapter.recoverExpiredRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      expectedStaleOwnerToken: first.leaseToken!,
      expectedFencingGeneration: 1,
      operatorAttestation: 'Confirmed prior worker PID and STS session terminated',
      recoveryReason: 'INC-2026-12-11-bootstrap-timeout',
    });
    expect(recovered.recovered).toBe(true);
    expect(recovered.previousFencingGeneration).toBe(1);
    expect(recovered.newFencingGeneration).toBe(2);

    // Subsequent worker acquires generation 3, and delayed worker 1 cannot renew or release
    const second = await adapter.acquireRootBootstrapLease({
      tableName: 'registry', ownerIdentityDigest: digestA, transactionId: 'tx-gen-3', leaseTtlSeconds: 1800,
    });
    expect(second.acquired).toBe(true);
    expect(second.fencingGeneration).toBe(3);

    const delayedWorkerFence = await adapter.renewAndVerifyRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      transactionId: 'tx-gen-1',
      leaseToken: first.leaseToken!,
      expectedFencingGeneration: 1,
      leaseTtlSeconds: 1800,
    });
    expect(delayedWorkerFence.held).toBe(false);
    expect(delayedWorkerFence.fencingGeneration).toBe(3);

    const delayedRelease = await adapter.releaseRootBootstrapLease({
      tableName: 'registry',
      ownerIdentityDigest: digestA,
      transactionId: 'tx-gen-1',
      leaseToken: first.leaseToken!,
      expectedFencingGeneration: 1,
    });
    expect(delayedRelease.released).toBe(false);
    expect(delayedRelease.readBackStillOwned).toBe(false);
  });
});
