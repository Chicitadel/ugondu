/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Continuity / DynamoDB Root Bootstrap Lease
 * File           : DynamoDbRootBootstrapLease.ts
 * Version        : 1.0.0
 * Created Date   : 2026-12-10
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { execFile } from 'child_process';
import * as crypto from 'crypto';
import { promisify } from 'util';

const execFileAsync = promisify(execFile);

export interface RootBootstrapLeaseRecord {
  scopeKey: string;
  candidate: string;
  ownerIdentityDigest: string;
  transactionId: string;
  leaseToken: string;
  leaseExpiresAt: number;
  leaseState: 'ACTIVE' | 'RELEASED';
}

export interface DynamoDbRootBootstrapLeasePort {
  putIfAbsentOrReleased(record: RootBootstrapLeaseRecord, nowEpochSeconds: number): Promise<boolean>;
  getConsistent(scopeKey: string, candidate: string): Promise<RootBootstrapLeaseRecord | null>;
  releaseIfOwned(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
  }): Promise<boolean>;
}

/** AWS CLI implementation. All reads are strongly consistent and writes are conditional. */
export class AwsCliDynamoDbRootBootstrapLeasePort implements DynamoDbRootBootstrapLeasePort {
  constructor(private readonly tableName: string, private readonly region: string) {
    if (!tableName || !region) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_CONFIG_INVALID');
  }

  public async putIfAbsentOrReleased(record: RootBootstrapLeaseRecord, nowEpochSeconds: number): Promise<boolean> {
    const item = JSON.stringify({
      scopeKey: { S: record.scopeKey },
      candidate: { S: record.candidate },
      ownerIdentityDigest: { S: record.ownerIdentityDigest },
      transactionId: { S: record.transactionId },
      leaseToken: { S: record.leaseToken },
      leaseExpiresAt: { N: String(record.leaseExpiresAt) },
      leaseState: { S: record.leaseState },
    });
    try {
      await execFileAsync('aws', [
        'dynamodb', 'put-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--item', item,
        // An expired ACTIVE lease is not automatically stealable: the old
        // process may still be alive and AWS KMS mutations cannot consume a
        // DynamoDB fencing token atomically. Only an absent or explicitly
        // RELEASED record can be acquired. Expired ACTIVE leases require
        // operator-confirmed recovery after proving the previous worker stopped.
        '--condition-expression', 'attribute_not_exists(scopeKey) OR (leaseState = :released AND leaseExpiresAt <= :now)',
        '--expression-attribute-values', JSON.stringify({
          ':released': { S: 'RELEASED' },
          ':now': { N: String(nowEpochSeconds) },
        }),
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/ConditionalCheckFailedException/i.test(message)) return false;
      throw new Error(`DYNAMODB_BOOTSTRAP_LEASE_PUT_FAILED:${message.trim()}`);
    }
  }

  public async getConsistent(scopeKey: string, candidate: string): Promise<RootBootstrapLeaseRecord | null> {
    const key = JSON.stringify({ scopeKey: { S: scopeKey }, candidate: { S: candidate } });
    try {
      const { stdout } = await execFileAsync('aws', [
        'dynamodb', 'get-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--key', key,
        '--consistent-read',
        '--output', 'json',
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      const parsed = JSON.parse(stdout || '{}') as { Item?: Record<string, { S?: string; N?: string }> };
      if (!parsed.Item) return null;
      return {
        scopeKey: parsed.Item.scopeKey?.S ?? '',
        candidate: parsed.Item.candidate?.S ?? '',
        ownerIdentityDigest: parsed.Item.ownerIdentityDigest?.S ?? '',
        transactionId: parsed.Item.transactionId?.S ?? '',
        leaseToken: parsed.Item.leaseToken?.S ?? '',
        leaseExpiresAt: Number(parsed.Item.leaseExpiresAt?.N ?? 0),
        leaseState: parsed.Item.leaseState?.S === 'RELEASED' ? 'RELEASED' : 'ACTIVE',
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      throw new Error(`DYNAMODB_BOOTSTRAP_LEASE_GET_FAILED:${message.trim()}`);
    }
  }

  public async releaseIfOwned(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
  }): Promise<boolean> {
    const key = JSON.stringify({ scopeKey: { S: input.scopeKey }, candidate: { S: input.candidate } });
    const values = JSON.stringify({
      ':digest': { S: input.ownerIdentityDigest },
      ':transaction': { S: input.transactionId },
      ':token': { S: input.leaseToken },
      ':active': { S: 'ACTIVE' },
      ':released': { S: 'RELEASED' },
      ':zero': { N: '0' },
    });
    try {
      await execFileAsync('aws', [
        'dynamodb', 'update-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--key', key,
        '--update-expression', 'SET leaseState = :released, leaseExpiresAt = :zero',
        '--condition-expression', 'ownerIdentityDigest = :digest AND transactionId = :transaction AND leaseToken = :token AND leaseState = :active',
        '--expression-attribute-values', values,
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/ConditionalCheckFailedException/i.test(message)) return false;
      throw new Error(`DYNAMODB_BOOTSTRAP_LEASE_RELEASE_FAILED:${message.trim()}`);
    }
  }
}

export class DynamoDbRootBootstrapLeaseAdapter {
  constructor(
    private readonly tableName: string,
    private readonly port: DynamoDbRootBootstrapLeasePort,
  ) {
    if (!tableName) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_CONFIG_INVALID');
  }

  public async acquireRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseTtlSeconds: number;
  }): Promise<{ acquired: boolean; leaseToken?: string; expiresAt?: string; detail?: string }> {
    this.assertInput(input.tableName, input.ownerIdentityDigest, input.transactionId);
    if (input.leaseTtlSeconds < 60 || input.leaseTtlSeconds > 3600) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_TTL_INVALID');
    const now = Math.floor(Date.now() / 1000);
    const leaseToken = crypto.randomBytes(32).toString('hex');
    const record: RootBootstrapLeaseRecord = {
      scopeKey: this.scopeKey(input.ownerIdentityDigest),
      candidate: 'ACTIVE',
      ownerIdentityDigest: input.ownerIdentityDigest,
      transactionId: input.transactionId,
      leaseToken,
      leaseExpiresAt: now + input.leaseTtlSeconds,
      leaseState: 'ACTIVE',
    };
    const acquired = await this.port.putIfAbsentOrReleased(record, now);
    const readback = await this.port.getConsistent(record.scopeKey, record.candidate);
    if (!acquired) {
      return {
        acquired: false,
        detail: readback
          ? `Lease held by transaction ${readback.transactionId} until epoch ${readback.leaseExpiresAt}`
          : 'Conditional lease acquisition failed and no consistent read-back was returned',
      };
    }
    if (!readback || readback.transactionId !== input.transactionId ||
        readback.leaseToken !== leaseToken || readback.ownerIdentityDigest !== input.ownerIdentityDigest ||
        readback.leaseExpiresAt !== record.leaseExpiresAt || readback.leaseState !== 'ACTIVE') {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_READBACK_MISMATCH');
    }
    return { acquired: true, leaseToken, expiresAt: new Date(record.leaseExpiresAt * 1000).toISOString() };
  }

  public async releaseRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
  }): Promise<{ released: boolean; readBackStillOwned: boolean; detail?: string }> {
    this.assertInput(input.tableName, input.ownerIdentityDigest, input.transactionId);
    if (!/^[a-f0-9]{64}$/.test(input.leaseToken)) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_TOKEN_INVALID');
    const scopeKey = this.scopeKey(input.ownerIdentityDigest);
    const candidate = 'ACTIVE';
    const released = await this.port.releaseIfOwned({
      scopeKey, candidate, ownerIdentityDigest: input.ownerIdentityDigest,
      transactionId: input.transactionId, leaseToken: input.leaseToken,
    });
    const readback = await this.port.getConsistent(scopeKey, candidate);
    const owned = !!readback && readback.ownerIdentityDigest === input.ownerIdentityDigest &&
      readback.transactionId === input.transactionId && readback.leaseToken === input.leaseToken &&
      readback.leaseState === 'ACTIVE';
    const verifiedReleased = !!readback && readback.ownerIdentityDigest === input.ownerIdentityDigest &&
      readback.transactionId === input.transactionId && readback.leaseToken === input.leaseToken &&
      readback.leaseState === 'RELEASED' && readback.leaseExpiresAt === 0;
    return {
      released: (released || verifiedReleased) && verifiedReleased,
      readBackStillOwned: owned,
      detail: verifiedReleased ? undefined : 'Lease release could not be proven by consistent owner-token read-back',
    };
  }

  private assertInput(tableName: string, identityDigest: string, transactionId: string): void {
    if (tableName !== this.tableName || !/^[a-f0-9]{64}$/.test(identityDigest) || !transactionId.trim()) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_INPUT_INVALID');
    }
  }

  private scopeKey(identityDigest: string): string {
    return `__UGONDU_ROOT_BOOTSTRAP_LEASE__:${identityDigest}`;
  }
}
