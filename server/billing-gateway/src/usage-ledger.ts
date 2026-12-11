/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Billing Gateway — Durable Usage Metering & Webhook Ledger
 * File           : usage-ledger.ts
 * Version        : 2026.4.0-LTS
 * Author         : Ignatus Chika Ujomor
 * Organization   : Air Roofers SASU / Enterprise Governance
 * Created Date   : 2026-11-14
 * Last Modified  : 2026-11-14
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 * - Commercial Sovereignty: AeroBill APR Authority
 *
 * Standards:
 * - ISO 27001 / SOC 2 / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import fs from 'fs';
import path from 'path';
import { createHash, randomBytes } from 'crypto';
import { resolveLicenseStoreDirectory } from './db';
import { AeroBillClient, defaultAeroBillClient } from './aerobill-client';

export interface UsageMeterEntry {
    eventId: string;
    tenantId: string;
    metric: string;
    quantity: number;
    timestamp: string;
    payloadHash: string;
    status: 'RECONCILED' | 'QUEUED_RETRY';
    attempts: number;
    lastAttemptAt: string;
    reconciledAt?: string;
    metadata?: Record<string, unknown>;
}

export class UsageMeterLedger {
    private entries = new Map<string, UsageMeterEntry>();
    private ledgerPath: string | null = null;
    private initializationError: Error | null = null;

    constructor(dataDirectory?: string) {
        try {
            const configuredDirectory = dataDirectory || process.env.DATA_DIR;
            if (process.env.NODE_ENV === 'production' && !configuredDirectory?.trim()) {
                throw new Error('USAGE_LEDGER_DATA_DIR_REQUIRED');
            }
            const dir = resolveLicenseStoreDirectory(configuredDirectory);
            this.ledgerPath = path.join(dir, 'usage-ledger.json');
            this.load();
        } catch (error) {
            this.initializationError = error instanceof Error ? error : new Error('USAGE_LEDGER_UNAVAILABLE');
        }
    }

    isReady(): boolean {
        return Boolean(this.ledgerPath && !this.initializationError);
    }

    private assertReady(): void {
        if (!this.isReady()) {
            throw new Error(this.initializationError?.message || 'USAGE_LEDGER_UNAVAILABLE');
        }
    }

    private load(): void {
        this.assertPath();
        if (!fs.existsSync(this.ledgerPath!)) return;
        const raw = fs.readFileSync(this.ledgerPath!, 'utf8');
        let parsed: unknown;
        try {
            parsed = JSON.parse(raw);
        } catch {
            throw new Error('USAGE_LEDGER_INVALID_DATA');
        }
        if (!Array.isArray(parsed)) throw new Error('USAGE_LEDGER_INVALID_DATA');
        const normalized = new Map<string, UsageMeterEntry>();
        for (const item of parsed) {
            if (
                !item || typeof item !== 'object' ||
                typeof item.eventId !== 'string' || !item.eventId ||
                typeof item.tenantId !== 'string' || !item.tenantId ||
                typeof item.metric !== 'string' || !item.metric ||
                typeof item.quantity !== 'number' || !Number.isFinite(item.quantity) || item.quantity <= 0 ||
                typeof item.timestamp !== 'string' || Number.isNaN(Date.parse(item.timestamp)) ||
                typeof item.payloadHash !== 'string' ||
                !['RECONCILED', 'QUEUED_RETRY'].includes(item.status) ||
                !Number.isInteger(item.attempts) || item.attempts < 0 ||
                typeof item.lastAttemptAt !== 'string'
            ) {
                throw new Error('USAGE_LEDGER_INVALID_DATA');
            }
            normalized.set(item.eventId, item as UsageMeterEntry);
        }
        this.entries = normalized;
    }

    private assertPath(): void {
        if (!this.ledgerPath) throw new Error('USAGE_LEDGER_UNAVAILABLE');
    }

    private persist(): void {
        this.assertReady();
        const tmp = `${this.ledgerPath}.tmp.${process.pid}.${randomBytes(8).toString('hex')}`;
        let fd: number | undefined;
        try {
            fd = fs.openSync(tmp, 'wx', 0o600);
            fs.writeFileSync(fd, JSON.stringify(Array.from(this.entries.values()), null, 2), 'utf8');
            fs.fsyncSync(fd);
            fs.closeSync(fd);
            fd = undefined;
            fs.renameSync(tmp, this.ledgerPath!);
            fs.chmodSync(this.ledgerPath!, 0o600);
            if (process.platform !== 'win32') {
                const dirFd = fs.openSync(path.dirname(this.ledgerPath!), 'r');
                try { fs.fsyncSync(dirFd); } finally { fs.closeSync(dirFd); }
            }
        } catch (error) {
            if (fd !== undefined) {
                try { fs.closeSync(fd); } catch { /* best effort cleanup */ }
            }
            try { fs.unlinkSync(tmp); } catch { /* temporary file may not exist */ }
            this.initializationError = error instanceof Error ? error : new Error('USAGE_LEDGER_PERSISTENCE_FAILED');
            throw new Error('USAGE_LEDGER_PERSISTENCE_FAILED');
        }
    }

    static computePayloadHash(tenantId: string, metric: string, quantity: number, timestamp: string): string {
        return createHash('sha256')
            .update(JSON.stringify({ tenantId, metric, quantity, timestamp }))
            .digest('hex');
    }

    getEntry(eventId: string): UsageMeterEntry | undefined {
        return this.entries.get(eventId);
    }

    listPending(): UsageMeterEntry[] {
        return Array.from(this.entries.values()).filter((e) => e.status === 'QUEUED_RETRY');
    }

    clear(): void {
        this.assertReady();
        const previous = this.entries;
        this.entries = new Map();
        try {
            this.persist();
        } catch (error) {
            this.entries = previous;
            throw error;
        }
    }

    async recordAndDispatch(
        input: { eventId: string; tenantId: string; metric: string; quantity: number; timestamp: string; metadata?: Record<string, unknown> },
        client: AeroBillClient = defaultAeroBillClient,
        correlationId?: string
    ): Promise<{ outcome: 'RECONCILED' | 'QUEUED_RETRY' | 'IDEMPOTENT_REPLAY' | 'CONFLICT'; entry: UsageMeterEntry }> {
        this.assertReady();
        const payloadHash = UsageMeterLedger.computePayloadHash(
            input.tenantId,
            input.metric,
            input.quantity,
            input.timestamp
        );
        const existing = this.entries.get(input.eventId);
        if (existing) {
            if (existing.payloadHash !== payloadHash) {
                return { outcome: 'CONFLICT', entry: existing };
            }
            if (existing.status === 'RECONCILED') {
                return { outcome: 'IDEMPOTENT_REPLAY', entry: existing };
            }
        }

        const nowIso = new Date().toISOString();
        const entry: UsageMeterEntry = existing ?? {
            eventId: input.eventId,
            tenantId: input.tenantId,
            metric: input.metric,
            quantity: input.quantity,
            timestamp: input.timestamp,
            payloadHash,
            status: 'QUEUED_RETRY',
            attempts: 0,
            lastAttemptAt: nowIso,
            metadata: input.metadata,
        };

        entry.attempts += 1;
        entry.lastAttemptAt = nowIso;
        entry.status = 'QUEUED_RETRY';
        this.entries.set(entry.eventId, entry);

        // Persist the retryable event before contacting AeroBill. If persistence
        // fails, roll back any new in-memory entry and do not send an unrecoverable event.
        try {
            this.persist();
        } catch (error) {
            if (!existing) {
                this.entries.delete(entry.eventId);
            }
            throw error;
        }

        try {
            await client.reportUsageMeter({
                eventId: input.eventId,
                tenantId: input.tenantId,
                metric: input.metric,
                quantity: input.quantity,
                timestamp: input.timestamp,
                metadata: input.metadata,
                correlationId,
            });
        } catch {
            return { outcome: 'QUEUED_RETRY', entry };
        }

        entry.status = 'RECONCILED';
        entry.reconciledAt = new Date().toISOString();
        this.persist();
        return { outcome: 'RECONCILED', entry };
    }

    async flushPending(client: AeroBillClient = defaultAeroBillClient, correlationId?: string): Promise<{ reconciled: number; remaining: number }> {
        this.assertReady();
        let reconciled = 0;
        for (const pending of this.listPending()) {
            const res = await this.recordAndDispatch(pending, client, correlationId);
            if (res.outcome === 'RECONCILED') {
                reconciled++;
            }
        }
        return { reconciled, remaining: this.listPending().length };
    }
}

export const usageLedger = new UsageMeterLedger();
