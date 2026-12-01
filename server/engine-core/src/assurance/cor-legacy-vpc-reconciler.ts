/******************************************************************************
 * Project        : Ugondu Platform
 * Module         : Server / Engine Core / Assurance / Legacy COR VPC Reconciler
 * File           : cor-legacy-vpc-reconciler.ts
 * Version        : 1.0.0
 * Author         : Enterprise Architecture Council / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-11-30
 * Last Modified  : 2026-11-30
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { DescribeVpcsCommand, DescribeNetworkInterfacesCommand } from '@aws-sdk/client-ec2';
import { __t } from '@ugondu/shared';
import {
    CleanupOptions,
    CleanupResult,
    CorCleanupExecutionError,
    cleanupOwnedCorVpcs,
    deleteVpcAndDirectDependencies,
    resolveEc2Client,
    tagsToMap
} from './cor-cleanup-contract';

export interface LegacyCorCleanupAuthorization {
    approved: boolean;
    approvedBy: string;
    reason?: string;
    allowedTransactionIds?: string[];
}

export interface OrphanedCorVpcInfo {
    vpcId: string;
    transactionId?: string;
    runId?: string;
    owner?: string;
}

export interface VpcQuotaPreflightResult {
    ok: boolean;
    currentCount: number;
    maxVpcs: number;
    orphanedCorVpcs: OrphanedCorVpcInfo[];
}

export async function reconcileStaleTestVpcs(
    regionOrClient: any,
    currentRunIdOrTxId: string,
    options?: CleanupOptions & { legacyAuthorization?: LegacyCorCleanupAuthorization }
): Promise<CleanupResult> {
    const result = await cleanupOwnedCorVpcs(regionOrClient, currentRunIdOrTxId, options);
    const auth = options?.legacyAuthorization;
    if (!auth || auth.approved !== true || typeof auth.approvedBy !== 'string' || !auth.approvedBy.trim()) {
        return result;
    }

    const ec2 = resolveEc2Client(regionOrClient);
    let legacyVpcsResponse: any;
    try {
        legacyVpcsResponse = await ec2.send(new DescribeVpcsCommand({
            Filters: [{ Name: 'tag:UgonduCOR', Values: ['true'] }]
        }));
    } catch (err: any) {
        throw new CorCleanupExecutionError(
            __t('cor.cleanup.describe_vpcs_failed', { error: err.message }),
            { operation: 'DescribeVpcs', originalError: err }
        );
    }

    const allowedSet = Array.isArray(auth.allowedTransactionIds) && auth.allowedTransactionIds.length > 0
        ? new Set(auth.allowedTransactionIds)
        : null;

    for (const vpc of legacyVpcsResponse?.Vpcs || []) {
        if (!vpc.VpcId || result.deletedVpcIds.includes(vpc.VpcId)) continue;
        const tagMap = tagsToMap(vpc.Tags);
        const corTag = tagMap['UgonduCOR'];
        const txId = tagMap['UgonduTransactionId'];

        if (corTag !== 'true' || !txId || txId === currentRunIdOrTxId) {
            continue;
        }
        if (allowedSet && !allowedSet.has(txId)) {
            continue;
        }
        if (tagMap['UgonduOwner'] === 'ugondu-cor' && tagMap['UgonduLeaseExpiresAt']) {
            continue;
        }

        let enisResponse: any;
        try {
            enisResponse = await ec2.send(new DescribeNetworkInterfacesCommand({
                Filters: [{ Name: 'vpc-id', Values: [vpc.VpcId] }]
            }));
        } catch (err: any) {
            throw new CorCleanupExecutionError(
                `Failed to inspect network interfaces for legacy COR VPC ${vpc.VpcId}: ${err.message}`,
                { resourceId: vpc.VpcId, operation: 'DescribeNetworkInterfaces', originalError: err }
            );
        }

        const activeEnis = (enisResponse?.NetworkInterfaces || []).filter((eni: any) => eni.NetworkInterfaceId);
        if (activeEnis.length > 0) {
            throw new CorCleanupExecutionError(
                `Legacy COR VPC ${vpc.VpcId} (tx=${txId}) has ${activeEnis.length} active network interface(s); clean up attached compute/database dependencies before VPC deletion.`,
                { resourceId: vpc.VpcId, operation: 'DescribeNetworkInterfaces' }
            );
        }

        await deleteVpcAndDirectDependencies(ec2, vpc.VpcId, result, options?.manifest);
    }

    return result;
}

export async function checkVpcQuotaPreflight(
    clientOrRegion: any,
    options?: { maxVpcs?: number }
): Promise<VpcQuotaPreflightResult> {
    const ec2 = resolveEc2Client(clientOrRegion);
    const maxVpcs = options?.maxVpcs ?? 5;
    let vpcsResponse: any;
    try {
        vpcsResponse = await ec2.send(new DescribeVpcsCommand({}));
    } catch (err: any) {
        throw new CorCleanupExecutionError(
            __t('cor.cleanup.describe_vpcs_failed', { error: err.message }),
            { operation: 'DescribeVpcs', originalError: err }
        );
    }

    const vpcs = vpcsResponse?.Vpcs || [];
    const orphanedCorVpcs: OrphanedCorVpcInfo[] = [];
    for (const vpc of vpcs) {
        if (!vpc.VpcId) continue;
        const tagMap = tagsToMap(vpc.Tags);
        if (tagMap['UgonduOwner'] === 'ugondu-cor' || tagMap['UgonduCOR'] === 'true') {
            orphanedCorVpcs.push({
                vpcId: vpc.VpcId,
                transactionId: tagMap['UgonduTransactionId'],
                runId: tagMap['UgonduRunId'],
                owner: tagMap['UgonduOwner']
            });
        }
    }

    return {
        ok: vpcs.length < maxVpcs,
        currentCount: vpcs.length,
        maxVpcs,
        orphanedCorVpcs
    };
}
