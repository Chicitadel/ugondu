/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Qualification / Legacy COR VPC Reconciliation & Quota Preflight
 * File           : cor-legacy-vpc-reconciler.test.js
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
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

function loadReconciler() {
    try {
        return require('../../server/engine-core/dist/assurance/cor-legacy-vpc-reconciler');
    } catch {
        const ts = require('typescript');
        const tsPath = path.resolve(__dirname, '../../server/engine-core/src/assurance/cor-legacy-vpc-reconciler.ts');
        const src = fs.readFileSync(tsPath, 'utf8');
        const transpiled = ts.transpileModule(src, {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
        });
        const m = { exports: {} };
        const fn = new Function('require', 'module', 'exports', '__filename', '__dirname', transpiled.outputText);
        fn(require, m, m.exports, tsPath, path.dirname(tsPath));
        return m.exports;
    }
}

const { CorCleanupExecutionError } = require('../../server/engine-core/dist/assurance/cor-cleanup-contract');
const { reconcileStaleTestVpcs, checkVpcQuotaPreflight } = loadReconciler();

test('Legacy COR VPC reconciliation: skips legacy VPCs without explicit authorization and never deletes customer VPCs', async () => {
    const deleteCalls = [];
    const mockEc2 = {
        send: async (cmd) => {
            const cmdName = cmd.constructor.name;
            if (cmdName === 'DescribeVpcsCommand') {
                const filterName = cmd.input?.Filters?.[0]?.Name;
                if (filterName === 'tag:UgonduOwner') return { Vpcs: [] };
                return {
                    Vpcs: [
                        { VpcId: 'vpc-customer-1', Tags: [{ Key: 'Name', Value: 'customer-prod' }] },
                        { VpcId: 'vpc-legacy-1', Tags: [{ Key: 'UgonduCOR', Value: 'true' }, { Key: 'UgonduTransactionId', Value: '40108036338' }] },
                        { VpcId: 'vpc-current-tx', Tags: [{ Key: 'UgonduCOR', Value: 'true' }, { Key: 'UgonduTransactionId', Value: 'tx-active-999' }] }
                    ]
                };
            }
            if (cmdName === 'DescribeNetworkInterfacesCommand') return { NetworkInterfaces: [] };
            if (cmdName === 'DescribeSecurityGroupsCommand') return { SecurityGroups: [] };
            if (cmdName === 'DescribeSubnetsCommand') return { Subnets: [] };
            if (cmdName === 'DeleteVpcCommand') {
                deleteCalls.push(cmd.input.VpcId);
                return {};
            }
            throw new Error(`Unexpected command: ${cmdName}`);
        }
    };

    const unauthorizedRes = await reconcileStaleTestVpcs(mockEc2, 'tx-active-999');
    assert.deepStrictEqual(unauthorizedRes.deletedVpcIds, []);
    assert.deepStrictEqual(deleteCalls, []);

    const authorizedRes = await reconcileStaleTestVpcs(mockEc2, 'tx-active-999', {
        legacyAuthorization: {
            approved: true,
            approvedBy: 'aws-admin@airroofers.eu',
            allowedTransactionIds: ['40108036338']
        }
    });
    assert.deepStrictEqual(authorizedRes.deletedVpcIds, ['vpc-legacy-1']);
    assert.deepStrictEqual(deleteCalls, ['vpc-legacy-1']);
});

test('Legacy COR VPC reconciliation: fails closed when active ENIs remain on legacy VPC', async () => {
    const mockEc2 = {
        send: async (cmd) => {
            const cmdName = cmd.constructor.name;
            if (cmdName === 'DescribeVpcsCommand') {
                const filterName = cmd.input?.Filters?.[0]?.Name;
                if (filterName === 'tag:UgonduOwner') return { Vpcs: [] };
                return {
                    Vpcs: [
                        { VpcId: 'vpc-legacy-eni', Tags: [{ Key: 'UgonduCOR', Value: 'true' }, { Key: 'UgonduTransactionId', Value: '40115508392' }] }
                    ]
                };
            }
            if (cmdName === 'DescribeNetworkInterfacesCommand') {
                return { NetworkInterfaces: [{ NetworkInterfaceId: 'eni-08a960325e67a90ef', Status: 'in-use' }] };
            }
            throw new Error(`Unexpected command: ${cmdName}`);
        }
    };

    await assert.rejects(
        async () => {
            await reconcileStaleTestVpcs(mockEc2, 'tx-active-999', {
                legacyAuthorization: {
                    approved: true,
                    approvedBy: 'aws-admin@airroofers.eu',
                    allowedTransactionIds: ['40115508392']
                }
            });
        },
        (err) => {
            assert.ok(err instanceof CorCleanupExecutionError);
            assert.strictEqual(err.resourceId, 'vpc-legacy-eni');
            assert.strictEqual(err.operation, 'DescribeNetworkInterfaces');
            return true;
        }
    );
});

test('VPC quota preflight: reports ok=false with orphaned COR VPC details when at quota', async () => {
    const mockEc2AtQuota = {
        send: async () => ({
            Vpcs: [
                { VpcId: 'vpc-default', Tags: [] },
                { VpcId: 'vpc-app', Tags: [] },
                { VpcId: 'vpc-cor-1', Tags: [{ Key: 'UgonduCOR', Value: 'true' }, { Key: 'UgonduTransactionId', Value: '40108036338' }] },
                { VpcId: 'vpc-cor-2', Tags: [{ Key: 'UgonduCOR', Value: 'true' }, { Key: 'UgonduTransactionId', Value: '40115508392' }] },
                { VpcId: 'vpc-cor-3', Tags: [{ Key: 'UgonduCOR', Value: 'true' }, { Key: 'UgonduTransactionId', Value: '40117045279' }] }
            ]
        })
    };

    const preflight = await checkVpcQuotaPreflight(mockEc2AtQuota, { maxVpcs: 5 });
    assert.strictEqual(preflight.ok, false);
    assert.strictEqual(preflight.currentCount, 5);
    assert.strictEqual(preflight.maxVpcs, 5);
    assert.strictEqual(preflight.orphanedCorVpcs.length, 3);
    assert.deepStrictEqual(
        preflight.orphanedCorVpcs.map((v) => v.vpcId),
        ['vpc-cor-1', 'vpc-cor-2', 'vpc-cor-3']
    );
});
