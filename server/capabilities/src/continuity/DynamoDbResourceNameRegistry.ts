/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Durable DynamoDB Resource Name Registry
 * File           : DynamoDbResourceNameRegistry.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-10
 * Last Modified  : 2026-12-10
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Standards      : ISO 27001:2022 / SOC 2 Type II / OWASP ASVS 4.0.3 / NIST SP 800-53 Rev. 5
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { execFile } from 'child_process';
import * as crypto from 'crypto';
import { promisify } from 'util';
import type {
  NameReservationResult,
  ResourceNameCandidate,
  ResourceNameRegistryPort,
} from './ResourceNamingStrategy';

const execFileAsync = promisify(execFile);

export interface DynamoDbReservedNameRecord {
  scopeKey: string;
  candidate: string;
  ownerKey: string;
  identityDigest: string;
  reservationId: string;
  collisionAttempt: number;
  reservedAt: string;
}

export interface DynamoDbAtomicTransport {
  putItemIfAbsentOrOwned(record: DynamoDbReservedNameRecord): Promise<{ conditionalCheckFailed: boolean }>;
  getItemConsistent(scopeKey: string, candidate: string): Promise<DynamoDbReservedNameRecord | null>;
  deleteItemIfOwned(scopeKey: string, candidate: string, ownerKey: string): Promise<{ deleted: boolean }>;
}

export class AwsCliDynamoDbTransport implements DynamoDbAtomicTransport {
  constructor(
    private readonly tableName: string,
    private readonly region: string,
  ) {
    if (!tableName || !region) {
      throw new Error('DYNAMODB_REGISTRY_CONFIG_INVALID');
    }
  }

  public async putItemIfAbsentOrOwned(record: DynamoDbReservedNameRecord): Promise<{ conditionalCheckFailed: boolean }> {
    const item = JSON.stringify({
      scopeKey: { S: record.scopeKey },
      candidate: { S: record.candidate },
      ownerKey: { S: record.ownerKey },
      identityDigest: { S: record.identityDigest },
      reservationId: { S: record.reservationId },
      collisionAttempt: { N: String(record.collisionAttempt) },
      reservedAt: { S: record.reservedAt },
    });
    try {
      await execFileAsync('aws', [
        'dynamodb', 'put-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--item', item,
        '--condition-expression', 'attribute_not_exists(scopeKey)',
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      return { conditionalCheckFailed: false };
    } catch (err: unknown) {
      const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/ConditionalCheckFailedException/i.test(msg)) {
        return { conditionalCheckFailed: true };
      }
      throw new Error(`DYNAMODB_PUT_FAILED:${msg.trim()}`);
    }
  }

  public async getItemConsistent(scopeKey: string, candidate: string): Promise<DynamoDbReservedNameRecord | null> {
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
        ownerKey: parsed.Item.ownerKey?.S ?? '',
        identityDigest: parsed.Item.identityDigest?.S ?? '',
        reservationId: parsed.Item.reservationId?.S ?? '',
        collisionAttempt: Number(parsed.Item.collisionAttempt?.N ?? 0),
        reservedAt: parsed.Item.reservedAt?.S ?? '',
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      throw new Error(`DYNAMODB_GET_FAILED:${msg.trim()}`);
    }
  }

  public async deleteItemIfOwned(scopeKey: string, candidate: string, ownerKey: string): Promise<{ deleted: boolean }> {
    const key = JSON.stringify({ scopeKey: { S: scopeKey }, candidate: { S: candidate } });
    const exprValues = JSON.stringify({ ':owner': { S: ownerKey } });
    try {
      await execFileAsync('aws', [
        'dynamodb', 'delete-item',
        '--region', this.region,
        '--table-name', this.tableName,
        '--key', key,
        '--condition-expression', 'ownerKey = :owner',
        '--expression-attribute-values', exprValues,
      ], { encoding: 'utf8', maxBuffer: 1024 * 1024 });
      return { deleted: true };
    } catch (err: unknown) {
      const msg = err instanceof Error ? `${err.message} ${(err as { stderr?: string }).stderr ?? ''}` : String(err);
      if (/ConditionalCheckFailedException/i.test(msg)) {
        return { deleted: false };
      }
      throw new Error(`DYNAMODB_DELETE_FAILED:${msg.trim()}`);
    }
  }
}

export class DynamoDbResourceNameRegistry implements ResourceNameRegistryPort {
  constructor(private readonly transport: DynamoDbAtomicTransport) {}

  public async reserveName(input: ResourceNameCandidate): Promise<NameReservationResult> {
    const reservationId = `res-${crypto.createHash('sha256').update(`${input.scopeKey}:${input.candidate}:${input.ownerKey}`).digest('hex').slice(0, 16)}`;
    const record: DynamoDbReservedNameRecord = {
      scopeKey: input.scopeKey,
      candidate: input.candidate,
      ownerKey: input.ownerKey,
      identityDigest: input.identityDigest,
      reservationId,
      collisionAttempt: input.collisionAttempt,
      reservedAt: new Date().toISOString(),
    };

    const putResult = await this.transport.putItemIfAbsentOrOwned(record);
    const readback = await this.transport.getItemConsistent(input.scopeKey, input.candidate);

    if (putResult.conditionalCheckFailed) {
      if (!readback) {
        return { status: 'COLLISION', existingOwnerKey: 'UNKNOWN_CONCURRENT_OWNER' };
      }
      if (readback.ownerKey === input.ownerKey && readback.identityDigest === input.identityDigest) {
        return { status: 'ALREADY_RESERVED_BY_OWNER', reservationId: readback.reservationId };
      }
      return { status: 'COLLISION', existingOwnerKey: readback.ownerKey };
    }

    if (!readback || readback.ownerKey !== input.ownerKey || readback.identityDigest !== input.identityDigest || !readback.reservationId) {
      throw new Error('DYNAMODB_RESERVATION_READBACK_MISMATCH');
    }

    return {
      status: readback.reservationId === reservationId ? 'RESERVED' : 'ALREADY_RESERVED_BY_OWNER',
      reservationId: readback.reservationId,
    };
  }

  public async releaseReservation(scopeKey: string, candidate: string, ownerKey: string): Promise<{ deleted: boolean }> {
    return this.transport.deleteItemIfOwned(scopeKey, candidate, ownerKey);
  }
}
