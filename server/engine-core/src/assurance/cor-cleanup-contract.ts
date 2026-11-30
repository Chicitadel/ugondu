/******************************************************************************
 * Project        : Ugondu Platform
 * Module         : Server / Engine Core / Assurance / COR Cleanup Contract
 * File           : cor-cleanup-contract.ts
 * Version        : 2.0.0
 * Author         : Enterprise Architecture Council / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-10-25
 * Last Modified  : 2026-10-25
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 * - Zero String Hardcoding
 *
 * Standards:
 * - ISO 27001
 * - SOC 2
 * - OWASP ASVS
 * - NIST SP 800-53
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import {
    DescribeVpcsCommand,
    DescribeSubnetsCommand,
    DescribeSecurityGroupsCommand,
    DescribeNetworkInterfacesCommand,
    DeleteSecurityGroupCommand,
    DeleteSubnetCommand,
    DeleteVpcCommand
} from '@aws-sdk/client-ec2';
import { GetBucketTaggingCommand } from '@aws-sdk/client-s3';
import { __t } from '@ugondu/shared';

export interface CorResourceOwnership {
    runId: string;
    candidateSha: string;
    owner: 'ugondu-cor';
    createdAt: string;
    leaseExpiresAt: string;
}

export interface CorResourceEntry {
    type: string;
    id: string;
    createdAt: string;
    metadata?: Record<string, any>;
}

export class CorResourceManifest {
    public readonly ownership: CorResourceOwnership;
    private resources: Map<string, CorResourceEntry> = new Map();

    constructor(ownership: CorResourceOwnership) {
        this.ownership = ownership;
    }

    public registerResource(type: string, id: string, metadata?: Record<string, any>): CorResourceEntry {
        if (!id) {
            throw new Error(__t('messages.error.resource_id_required'));
        }
        const entry: CorResourceEntry = {
            type,
            id,
            createdAt: new Date().toISOString(),
            metadata
        };
        this.resources.set(`${type}:${id}`, entry);
        return entry;
    }

    public getResource(type: string, id: string): CorResourceEntry | undefined {
        return this.resources.get(`${type}:${id}`);
    }

    public listResources(): CorResourceEntry[] {
        return Array.from(this.resources.values());
    }

    public hasResource(type: string, id: string): boolean {
        return this.resources.has(`${type}:${id}`);
    }

    public unregisterResource(type: string, id: string): boolean {
        return this.resources.delete(`${type}:${id}`);
    }

    public toJSON(): object {
        return {
            ownership: this.ownership,
            resources: this.listResources()
        };
    }
}

export class CorCleanupExecutionError extends Error {
    public readonly resourceId?: string;
    public readonly operation?: string;
    public readonly originalError?: Error;

    constructor(message: string, context?: { resourceId?: string; operation?: string; originalError?: Error }) {
        super(message);
        this.name = 'CorCleanupExecutionError';
        this.resourceId = context?.resourceId;
        this.operation = context?.operation;
        this.originalError = context?.originalError;
        Object.setPrototypeOf(this, CorCleanupExecutionError.prototype);
    }
}

export class CorVpcDependencyTimeoutError extends CorCleanupExecutionError {
    constructor(message: string, context?: { resourceId?: string; operation?: string; originalError?: Error }) {
        super(message, context);
        this.name = 'CorVpcDependencyTimeoutError';
        Object.setPrototypeOf(this, CorVpcDependencyTimeoutError.prototype);
    }
}

export class CorTagVerificationAccessDeniedError extends Error {
    public readonly bucketName: string;
    public readonly originalError?: Error;

    constructor(message: string, context?: { bucketName?: string; originalError?: Error }) {
        super(message);
        this.name = 'CorTagVerificationAccessDeniedError';
        this.bucketName = context?.bucketName || '';
        this.originalError = context?.originalError;
        Object.setPrototypeOf(this, CorTagVerificationAccessDeniedError.prototype);
    }
}

export class CorTagVerificationError extends Error {
    public readonly bucketName: string;
    public readonly missingTags?: string[];
    public readonly originalError?: Error;

    constructor(message: string, context?: { bucketName?: string; missingTags?: string[]; originalError?: Error }) {
        super(message);
        this.name = 'CorTagVerificationError';
        this.bucketName = context?.bucketName || '';
        this.missingTags = context?.missingTags;
        this.originalError = context?.originalError;
        Object.setPrototypeOf(this, CorTagVerificationError.prototype);
    }
}

export interface LegacyCorCleanupAuthorization {
    approved: boolean;
    approvedBy: string;
    reason?: string;
    allowedTransactionIds?: string[];
}

export interface CleanupOptions {
    now?: number;
    manifest?: CorResourceManifest;
    legacyAuthorization?: LegacyCorCleanupAuthorization;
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

export interface CleanupResult {
    deletedVpcIds: string[];
    deletedSubnetIds: string[];
    deletedSecurityGroupIds: string[];
}

function resolveEc2Client(clientOrRegion: any) {
    if (clientOrRegion && typeof clientOrRegion.send === 'function') {
        return clientOrRegion;
    }
    if (clientOrRegion && clientOrRegion.ec2 && typeof clientOrRegion.ec2.send === 'function') {
        return clientOrRegion.ec2;
    }
    const region = typeof clientOrRegion === 'string' ? clientOrRegion : process.env.UGONDU_CERT_REGION || 'eu-west-3';
    const { EC2Client: Ec2SdkClient } = require('@aws-sdk/client-ec2');
    return new Ec2SdkClient({ region });
}

function isTimeoutError(err: any): boolean {
    if (!err) return false;
    const name = err.name || '';
    const code = err.code || '';
    const msg = typeof err.message === 'string' ? err.message.toLowerCase() : '';
    return name === 'TimeoutError' ||
           name === 'DependencyTimeout' ||
           code === 'ETIMEDOUT' ||
           code === 'ESOCKETTIMEDOUT' ||
           msg.includes('timeout');
}

function tagsToMap(tags?: Array<{ Key?: string; Value?: string }>): Record<string, string> {
    const tagMap: Record<string, string> = {};
    for (const t of tags || []) {
        if (t.Key && t.Value !== undefined) {
            tagMap[t.Key] = t.Value;
        }
    }
    return tagMap;
}

async function deleteVpcAndDirectDependencies(
    ec2: any,
    vpcId: string,
    result: CleanupResult,
    manifest?: CorResourceManifest
): Promise<void> {
    // Step A: Describe and delete non-default security groups
    let sgsResponse: any;
    try {
        sgsResponse = await ec2.send(new DescribeSecurityGroupsCommand({
            Filters: [{ Name: 'vpc-id', Values: [vpcId] }]
        }));
    } catch (err: any) {
        const msg = __t('cor.cleanup.describe_sgs_failed', { vpcId, error: err.message });
        const ctx = { resourceId: vpcId, operation: 'DescribeSecurityGroups', originalError: err };
        if (isTimeoutError(err)) {
            throw new CorVpcDependencyTimeoutError(msg, ctx);
        }
        throw new CorCleanupExecutionError(msg, ctx);
    }

    for (const sg of sgsResponse?.SecurityGroups || []) {
        if (sg.GroupId && sg.GroupName !== 'default') {
            try {
                await ec2.send(new DeleteSecurityGroupCommand({ GroupId: sg.GroupId }));
                result.deletedSecurityGroupIds.push(sg.GroupId);
                manifest?.unregisterResource('security-group', sg.GroupId);
            } catch (err: any) {
                const msg = __t('cor.cleanup.delete_sg_failed', { sgId: sg.GroupId, vpcId, error: err.message });
                const ctx = { resourceId: sg.GroupId, operation: 'DeleteSecurityGroup', originalError: err };
                if (isTimeoutError(err)) {
                    throw new CorVpcDependencyTimeoutError(msg, ctx);
                }
                throw new CorCleanupExecutionError(msg, ctx);
            }
        }
    }

    // Step B: Describe and delete subnets
    let subsResponse: any;
    try {
        subsResponse = await ec2.send(new DescribeSubnetsCommand({
            Filters: [{ Name: 'vpc-id', Values: [vpcId] }]
        }));
    } catch (err: any) {
        const msg = __t('cor.cleanup.describe_subnets_failed', { vpcId, error: err.message });
        const ctx = { resourceId: vpcId, operation: 'DescribeSubnets', originalError: err };
        if (isTimeoutError(err)) {
            throw new CorVpcDependencyTimeoutError(msg, ctx);
        }
        throw new CorCleanupExecutionError(msg, ctx);
    }

    for (const sub of subsResponse?.Subnets || []) {
        if (sub.SubnetId) {
            try {
                await ec2.send(new DeleteSubnetCommand({ SubnetId: sub.SubnetId }));
                result.deletedSubnetIds.push(sub.SubnetId);
                manifest?.unregisterResource('subnet', sub.SubnetId);
            } catch (err: any) {
                const msg = __t('cor.cleanup.delete_subnet_failed', { subnetId: sub.SubnetId, vpcId, error: err.message });
                const ctx = { resourceId: sub.SubnetId, operation: 'DeleteSubnet', originalError: err };
                if (isTimeoutError(err)) {
                    throw new CorVpcDependencyTimeoutError(msg, ctx);
                }
                throw new CorCleanupExecutionError(msg, ctx);
            }
        }
    }

    // Step C: Delete VPC
    try {
        await ec2.send(new DeleteVpcCommand({ VpcId: vpcId }));
        result.deletedVpcIds.push(vpcId);
        manifest?.unregisterResource('vpc', vpcId);
    } catch (err: any) {
        const msg = __t('cor.cleanup.delete_vpc_failed', { vpcId, error: err.message });
        const ctx = { resourceId: vpcId, operation: 'DeleteVpc', originalError: err };
        if (isTimeoutError(err)) {
            throw new CorVpcDependencyTimeoutError(msg, ctx);
        }
        throw new CorCleanupExecutionError(msg, ctx);
    }
}

export async function cleanupOwnedCorVpcs(
    clientOrRegion: any,
    currentRunId: string,
    options?: CleanupOptions
): Promise<CleanupResult> {
    const ec2 = resolveEc2Client(clientOrRegion);
    const now = options?.now !== undefined ? options.now : Date.now();
    const result: CleanupResult = {
        deletedVpcIds: [],
        deletedSubnetIds: [],
        deletedSecurityGroupIds: []
    };

    let vpcsResponse: any;
    try {
        vpcsResponse = await ec2.send(new DescribeVpcsCommand({
            Filters: [{ Name: 'tag:UgonduOwner', Values: ['ugondu-cor'] }]
        }));
    } catch (err: any) {
        throw new CorCleanupExecutionError(
            __t('cor.cleanup.describe_vpcs_failed', { error: err.message }),
            { operation: 'DescribeVpcs', originalError: err }
        );
    }

    for (const vpc of vpcsResponse?.Vpcs || []) {
        if (!vpc.VpcId) continue;
        const tagMap = tagsToMap(vpc.Tags);

        const ownerTag = tagMap['UgonduOwner'];
        const runIdTag = tagMap['UgonduRunId'];
        const leaseExpiresAtTag = tagMap['UgonduLeaseExpiresAt'];

        // Strict Ownership Enforcement:
        // 1. Must have UgonduOwner === 'ugondu-cor'
        if (ownerTag !== 'ugondu-cor') {
            continue;
        }

        // 2. Must have UgonduRunId and it must NOT match current active runId
        if (!runIdTag || runIdTag === currentRunId) {
            continue;
        }

        // 3. Must have UgonduLeaseExpiresAt and lease must have expired (Date.parse < now)
        if (!leaseExpiresAtTag) {
            continue;
        }

        const leaseExpiryTime = Date.parse(leaseExpiresAtTag);
        if (isNaN(leaseExpiryTime) || leaseExpiryTime >= now) {
            // Active lease or invalid lease date -> NEVER delete
            continue;
        }

        // Stale expired VPC with matching ownership tags qualifies for cleanup
        await deleteVpcAndDirectDependencies(ec2, vpc.VpcId, result, options?.manifest);
    }

    return result;
}

export async function cleanupStaleTestVpcs(
    regionOrClient: any,
    currentRunIdOrTxId: string,
    options?: CleanupOptions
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

        // Never delete non-COR or untagged VPCs, or the active transaction's VPC.
        if (corTag !== 'true' || !txId || txId === currentRunIdOrTxId) {
            continue;
        }
        if (allowedSet && !allowedSet.has(txId)) {
            continue;
        }
        // If modern ownership tags exist, leave them to cleanupOwnedCorVpcs lease rules.
        if (tagMap['UgonduOwner'] === 'ugondu-cor' && tagMap['UgonduLeaseExpiresAt']) {
            continue;
        }

        // Inspect network interfaces before attempting deletion: fail closed if active ENIs remain.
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

export interface S3TagVerificationOptions {
    expectedRunId?: string;
    expectedOwner?: string;
}

export async function verifyS3BucketTags(
    s3Client: any,
    bucketName: string,
    expectedTxId: string,
    options?: S3TagVerificationOptions
): Promise<{ verified: boolean; tagSet: Array<{ Key: string; Value: string }> }> {
    if (!s3Client || typeof s3Client.send !== 'function') {
        throw new CorTagVerificationError('Invalid S3 client provided for tag verification', { bucketName });
    }
    if (!bucketName) {
        throw new CorTagVerificationError(__t('bucket_name_required_for_tag_verification'));
    }
    if (!expectedTxId) {
        throw new CorTagVerificationError('Expected transaction ID is required for tag verification', { bucketName });
    }

    let tagResponse: any;
    try {
        tagResponse = await s3Client.send(new GetBucketTaggingCommand({ Bucket: bucketName }));
    } catch (err: any) {
        if (err.name === 'AccessDenied' || err.Code === 'AccessDenied' || err.$metadata?.httpStatusCode === 403) {
            throw new CorTagVerificationAccessDeniedError(
                __t('cor.cleanup.tag_verification_denied', { bucketName, error: err.message }),
                { bucketName, originalError: err }
            );
        }
        if (err.name === 'NoSuchTagSet' || err.Code === 'NoSuchTagSet' || err.$metadata?.httpStatusCode === 404) {
            tagResponse = { TagSet: [] };
        } else {
            throw new CorTagVerificationError(
                __t('cor.cleanup.tag_verification_failed', { bucketName, error: err.message }),
                { bucketName, originalError: err }
            );
        }
    }

    const tagSet: Array<{ Key: string; Value: string }> = Array.isArray(tagResponse?.TagSet) ? tagResponse.TagSet : [];
    const missing: string[] = [];

    const hasCOR = tagSet.some(t => t.Key === 'UgonduCOR' && t.Value === 'true');
    if (!hasCOR) missing.push('UgonduCOR=true');

    const hasTx = tagSet.some(t => t.Key === 'UgonduTransactionId' && t.Value === expectedTxId);
    if (!hasTx) missing.push(`UgonduTransactionId=${expectedTxId}`);

    if (options?.expectedRunId) {
        const hasRun = tagSet.some(t => t.Key === 'UgonduRunId' && t.Value === options.expectedRunId);
        if (!hasRun) missing.push(`UgonduRunId=${options.expectedRunId}`);
    }

    if (options?.expectedOwner) {
        const hasOwner = tagSet.some(t => t.Key === 'UgonduOwner' && t.Value === options.expectedOwner);
        if (!hasOwner) missing.push(`UgonduOwner=${options.expectedOwner}`);
    }

    if (missing.length > 0) {
        throw new CorTagVerificationError(
            __t('cor.cleanup.missing_ugondu_tags', { bucketName, tags: missing.join(', ') }),
            { bucketName, missingTags: missing }
        );
    }

    return { verified: true, tagSet };
}
