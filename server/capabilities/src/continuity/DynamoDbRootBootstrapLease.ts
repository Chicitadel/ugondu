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
  fencingGeneration: number;
  recoveredFromOwnerToken?: string;
  recoveredAt?: string;
  recoveryReason?: string;
  operatorAttestation?: string;
}

export interface DynamoDbRootBootstrapLeasePort {
  putIfAbsentOrReleased(record: RootBootstrapLeaseRecord, nowEpochSeconds: number): Promise<boolean>;
  getConsistent(scopeKey: string, candidate: string): Promise<RootBootstrapLeaseRecord | null>;
  renewIfOwnedAndUnexpired(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration: number;
    nowEpochSeconds: number;
    newLeaseExpiresAt: number;
  }): Promise<boolean>;
  releaseIfOwned(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration?: number;
  }): Promise<boolean>;
  recoverExpiredIfMatching(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    expectedStaleOwnerToken: string;
    expectedFencingGeneration: number;
    nowEpochSeconds: number;
    recoveredAtIso: string;
    recoveryReason: string;
    operatorAttestation: string;
  }): Promise<boolean>;
}

/** AWS CLI implementation. All reads are strongly consistent and writes are conditional. */
export class AwsCliDynamoDbRootBootstrapLeasePort implements DynamoDbRootBootstrapLeasePort {
  constructor(private readonly tableName: string, private readonly region: string) {
    if (!tableName || !region) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_CONFIG_INVALID');
  }

  public async putIfAbsentOrReleased(record: RootBootstrapLeaseRecord, nowEpochSeconds: number): Promise<boolean> {
    const key = JSON.stringify({ scopeKey: { S: record.scopeKey }, candidate: { S: record.candidate } });
    try {
      await execFileAsync('aws', [
        'dynamodb', 'update-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--key', key,
        '--update-expression',
        'SET ownerIdentityDigest = :digest, transactionId = :tx, leaseToken = :token, leaseExpiresAt = :exp, leaseState = :active, fencingGeneration = if_not_exists(fencingGeneration, :zero) + :one',
        // An expired ACTIVE lease is not automatically stealable: the old
        // process may still be alive and AWS KMS mutations cannot consume a
        // DynamoDB fencing token atomically. Only an absent or explicitly
        // RELEASED record can be acquired. Expired ACTIVE leases require
        // operator-confirmed recovery after proving the previous worker stopped.
        '--condition-expression', 'attribute_not_exists(scopeKey) OR (leaseState = :released AND leaseExpiresAt <= :now)',
        '--expression-attribute-values', JSON.stringify({
          ':digest': { S: record.ownerIdentityDigest },
          ':tx': { S: record.transactionId },
          ':token': { S: record.leaseToken },
          ':exp': { N: String(record.leaseExpiresAt) },
          ':active': { S: record.leaseState },
          ':released': { S: 'RELEASED' },
          ':now': { N: String(nowEpochSeconds) },
          ':zero': { N: '0' },
          ':one': { N: '1' },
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
        fencingGeneration: Number(parsed.Item.fencingGeneration?.N ?? 1),
        recoveredFromOwnerToken: parsed.Item.recoveredFromOwnerToken?.S,
        recoveredAt: parsed.Item.recoveredAt?.S,
        recoveryReason: parsed.Item.recoveryReason?.S,
        operatorAttestation: parsed.Item.operatorAttestation?.S,
      };
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      throw new Error(`DYNAMODB_BOOTSTRAP_LEASE_GET_FAILED:${message.trim()}`);
    }
  }

  public async renewIfOwnedAndUnexpired(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration: number;
    nowEpochSeconds: number;
    newLeaseExpiresAt: number;
  }): Promise<boolean> {
    const key = JSON.stringify({ scopeKey: { S: input.scopeKey }, candidate: { S: input.candidate } });
    try {
      await execFileAsync('aws', [
        'dynamodb', 'update-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--key', key,
        '--update-expression', 'SET leaseExpiresAt = :newExp',
        '--condition-expression',
        'ownerIdentityDigest = :digest AND transactionId = :transaction AND leaseToken = :token AND fencingGeneration = :gen AND leaseState = :active AND leaseExpiresAt > :now',
        '--expression-attribute-values', JSON.stringify({
          ':digest': { S: input.ownerIdentityDigest },
          ':transaction': { S: input.transactionId },
          ':token': { S: input.leaseToken },
          ':gen': { N: String(input.expectedFencingGeneration) },
          ':active': { S: 'ACTIVE' },
          ':now': { N: String(input.nowEpochSeconds) },
          ':newExp': { N: String(input.newLeaseExpiresAt) },
        }),
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/ConditionalCheckFailedException/i.test(message)) return false;
      throw new Error(`DYNAMODB_BOOTSTRAP_LEASE_RENEW_FAILED:${message.trim()}`);
    }
  }

  public async releaseIfOwned(input: {
    scopeKey: string;
    candidate: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration?: number;
  }): Promise<boolean> {
    const key = JSON.stringify({ scopeKey: { S: input.scopeKey }, candidate: { S: input.candidate } });
    const hasGen = Number.isInteger(input.expectedFencingGeneration) && (input.expectedFencingGeneration ?? 0) >= 1;
    const values: Record<string, { S?: string; N?: string }> = {
      ':digest': { S: input.ownerIdentityDigest },
      ':transaction': { S: input.transactionId },
      ':token': { S: input.leaseToken },
      ':active': { S: 'ACTIVE' },
      ':released': { S: 'RELEASED' },
      ':zero': { N: '0' },
    };
    if (hasGen) values[':gen'] = { N: String(input.expectedFencingGeneration) };
    try {
      await execFileAsync('aws', [
        'dynamodb', 'update-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--key', key,
        '--update-expression', 'SET leaseState = :released, leaseExpiresAt = :zero',
        '--condition-expression',
        hasGen
          ? 'ownerIdentityDigest = :digest AND transactionId = :transaction AND leaseToken = :token AND fencingGeneration = :gen AND leaseState = :active'
          : 'ownerIdentityDigest = :digest AND transactionId = :transaction AND leaseToken = :token AND leaseState = :active',
        '--expression-attribute-values', JSON.stringify(values),
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/ConditionalCheckFailedException/i.test(message)) return false;
      throw new Error(`DYNAMODB_BOOTSTRAP_LEASE_RELEASE_FAILED:${message.trim()}`);
    }
  }

  public async recoverExpiredIfMatching(input: {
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
    const key = JSON.stringify({ scopeKey: { S: input.scopeKey }, candidate: { S: input.candidate } });
    try {
      await execFileAsync('aws', [
        'dynamodb', 'update-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--key', key,
        '--update-expression',
        'SET leaseState = :released, leaseExpiresAt = :zero, fencingGeneration = fencingGeneration + :one, recoveredFromOwnerToken = :expectedToken, recoveredAt = :recoveredAt, recoveryReason = :reason, operatorAttestation = :attestation',
        '--condition-expression',
        'ownerIdentityDigest = :digest AND leaseState = :active AND leaseExpiresAt <= :now AND leaseToken = :expectedToken AND fencingGeneration = :expectedGen',
        '--expression-attribute-values', JSON.stringify({
          ':digest': { S: input.ownerIdentityDigest },
          ':active': { S: 'ACTIVE' },
          ':released': { S: 'RELEASED' },
          ':zero': { N: '0' },
          ':one': { N: '1' },
          ':now': { N: String(input.nowEpochSeconds) },
          ':expectedToken': { S: input.expectedStaleOwnerToken },
          ':expectedGen': { N: String(input.expectedFencingGeneration) },
          ':recoveredAt': { S: input.recoveredAtIso },
          ':reason': { S: input.recoveryReason },
          ':attestation': { S: input.operatorAttestation },
        }),
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      return true;
    } catch (err: unknown) {
      const message = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/ConditionalCheckFailedException/i.test(message)) return false;
      throw new Error(`DYNAMODB_BOOTSTRAP_LEASE_RECOVER_FAILED:${message.trim()}`);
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
  }): Promise<{ acquired: boolean; leaseToken?: string; fencingGeneration?: number; expiresAt?: string; detail?: string }> {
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
      fencingGeneration: 1,
    };
    const acquired = await this.port.putIfAbsentOrReleased(record, now);
    const readback = await this.port.getConsistent(record.scopeKey, record.candidate);
    if (!acquired) {
      return {
        acquired: false,
        detail: readback
          ? `Lease held by transaction ${readback.transactionId} (generation ${readback.fencingGeneration}) until epoch ${readback.leaseExpiresAt}`
          : 'Conditional lease acquisition failed and no consistent read-back was returned',
      };
    }
    if (!readback || readback.transactionId !== input.transactionId ||
        readback.leaseToken !== leaseToken || readback.ownerIdentityDigest !== input.ownerIdentityDigest ||
        readback.leaseExpiresAt !== record.leaseExpiresAt || readback.leaseState !== 'ACTIVE' ||
        !Number.isInteger(readback.fencingGeneration) || readback.fencingGeneration < 1) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_READBACK_MISMATCH');
    }
    return {
      acquired: true,
      leaseToken,
      fencingGeneration: readback.fencingGeneration,
      expiresAt: new Date(record.leaseExpiresAt * 1000).toISOString(),
    };
  }

  public async renewAndVerifyRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration: number;
    leaseTtlSeconds: number;
    nowEpochSeconds?: number;
  }): Promise<{ held: boolean; fencingGeneration?: number; expiresAt?: string; detail?: string }> {
    this.assertInput(input.tableName, input.ownerIdentityDigest, input.transactionId);
    if (!/^[a-f0-9]{64}$/.test(input.leaseToken)) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_TOKEN_INVALID');
    if (!Number.isInteger(input.expectedFencingGeneration) || input.expectedFencingGeneration < 1) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_GENERATION_INVALID');
    }
    if (input.leaseTtlSeconds < 60 || input.leaseTtlSeconds > 3600) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_TTL_INVALID');
    const now = input.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
    const newLeaseExpiresAt = now + input.leaseTtlSeconds;
    const scopeKey = this.scopeKey(input.ownerIdentityDigest);
    const candidate = 'ACTIVE';
    const renewed = await this.port.renewIfOwnedAndUnexpired({
      scopeKey,
      candidate,
      ownerIdentityDigest: input.ownerIdentityDigest,
      transactionId: input.transactionId,
      leaseToken: input.leaseToken,
      expectedFencingGeneration: input.expectedFencingGeneration,
      nowEpochSeconds: now,
      newLeaseExpiresAt,
    });
    const readback = await this.port.getConsistent(scopeKey, candidate);
    if (!renewed) {
      return {
        held: false,
        fencingGeneration: readback?.fencingGeneration,
        detail: readback
          ? `Lease fence rejected renewal (state=${readback.leaseState}, ownerTx=${readback.transactionId}, gen=${readback.fencingGeneration}, expiresAt=${readback.leaseExpiresAt})`
          : 'Lease record missing during renewal fence check',
      };
    }
    if (!readback || readback.ownerIdentityDigest !== input.ownerIdentityDigest ||
        readback.transactionId !== input.transactionId || readback.leaseToken !== input.leaseToken ||
        readback.fencingGeneration !== input.expectedFencingGeneration ||
        readback.leaseState !== 'ACTIVE' || readback.leaseExpiresAt !== newLeaseExpiresAt) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_RENEW_READBACK_MISMATCH');
    }
    return {
      held: true,
      fencingGeneration: readback.fencingGeneration,
      expiresAt: new Date(newLeaseExpiresAt * 1000).toISOString(),
    };
  }

  public async releaseRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    transactionId: string;
    leaseToken: string;
    expectedFencingGeneration?: number;
  }): Promise<{ released: boolean; readBackStillOwned: boolean; detail?: string }> {
    this.assertInput(input.tableName, input.ownerIdentityDigest, input.transactionId);
    if (!/^[a-f0-9]{64}$/.test(input.leaseToken)) throw new Error('DYNAMODB_BOOTSTRAP_LEASE_TOKEN_INVALID');
    const scopeKey = this.scopeKey(input.ownerIdentityDigest);
    const candidate = 'ACTIVE';
    const released = await this.port.releaseIfOwned({
      scopeKey, candidate, ownerIdentityDigest: input.ownerIdentityDigest,
      transactionId: input.transactionId, leaseToken: input.leaseToken,
      expectedFencingGeneration: input.expectedFencingGeneration,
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

  public async recoverExpiredRootBootstrapLease(input: {
    tableName: string;
    ownerIdentityDigest: string;
    expectedStaleOwnerToken: string;
    expectedFencingGeneration: number;
    operatorAttestation: string;
    recoveryReason: string;
    nowEpochSeconds?: number;
  }): Promise<{
    recovered: boolean;
    previousFencingGeneration?: number;
    newFencingGeneration?: number;
    recoveredAt?: string;
    detail?: string;
  }> {
    if (input.tableName !== this.tableName || !/^[a-f0-9]{64}$/.test(input.ownerIdentityDigest)) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_INPUT_INVALID');
    }
    if (!/^[a-f0-9]{64}$/.test(input.expectedStaleOwnerToken)) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_TOKEN_INVALID');
    }
    if (!Number.isInteger(input.expectedFencingGeneration) || input.expectedFencingGeneration < 1) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_GENERATION_INVALID');
    }
    const attestation = input.operatorAttestation.trim();
    const reason = input.recoveryReason.trim();
    if (attestation.length < 16 || reason.length < 8) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_RECOVERY_ATTESTATION_INVALID');
    }
    const now = input.nowEpochSeconds ?? Math.floor(Date.now() / 1000);
    const recoveredAtIso = new Date(now * 1000).toISOString();
    const scopeKey = this.scopeKey(input.ownerIdentityDigest);
    const candidate = 'ACTIVE';
    const recovered = await this.port.recoverExpiredIfMatching({
      scopeKey,
      candidate,
      ownerIdentityDigest: input.ownerIdentityDigest,
      expectedStaleOwnerToken: input.expectedStaleOwnerToken,
      expectedFencingGeneration: input.expectedFencingGeneration,
      nowEpochSeconds: now,
      recoveredAtIso,
      recoveryReason: reason,
      operatorAttestation: attestation,
    });
    const readback = await this.port.getConsistent(scopeKey, candidate);
    if (!recovered) {
      return {
        recovered: false,
        detail: readback
          ? `Expired-lease recovery rejected (state=${readback.leaseState}, gen=${readback.fencingGeneration}, expiresAt=${readback.leaseExpiresAt}, now=${now})`
          : 'No active lease record matched the target identity',
      };
    }
    if (!readback || readback.leaseState !== 'RELEASED' || readback.leaseExpiresAt !== 0 ||
        readback.fencingGeneration !== input.expectedFencingGeneration + 1 ||
        readback.recoveredFromOwnerToken !== input.expectedStaleOwnerToken ||
        readback.recoveredAt !== recoveredAtIso) {
      throw new Error('DYNAMODB_BOOTSTRAP_LEASE_RECOVERY_READBACK_MISMATCH');
    }
    return {
      recovered: true,
      previousFencingGeneration: input.expectedFencingGeneration,
      newFencingGeneration: readback.fencingGeneration,
      recoveredAt: recoveredAtIso,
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
