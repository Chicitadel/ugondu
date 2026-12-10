import { __t } from '@ugondu/shared';
import { Logger } from '@ugondu/shared';
import * as crypto from 'crypto';
import canonicalize from 'canonicalize';
import { ArchitectureIR } from '../fabric/engine/ProvisioningTypes';

export type UpmDecisionStatus = 'ALLOW' | 'ALLOW_WITH_CONDITIONS' | 'REVIEW_REQUIRED' | 'DENY';

export interface UpmDecisionEvidence {
    policyId: string;
    requirement: string;
    targetCapability: string;
    observedState: string;
    affectedIrNodes: string[];
    riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
    remediation: string;
}

export interface UpmDecision {
    status: UpmDecisionStatus;
    evidence?: UpmDecisionEvidence;
    timestamp: Date;
    policyVersion: string;
    authorizationId?: string;
}

export interface PermissionClosureProofSummary {
    closureId: string;
    status: 'CLOSED' | 'AUTHORITY_GAP';
    planDigest: string;
    executionIrHash?: string;
    roleIsolationVerified: boolean;
    operationCoveragePercent: number;
    lifecycleStageCoveragePercent?: number;
    namingReservationVerified?: boolean;
    effectiveIamReadbackVerified?: boolean;
}

export interface AuthorizationExpectations {
    intentHash: string;
    twinHash: string;
    envelopeHash: string;
    policyVersion: string;
    requirePermissionClosure?: boolean;
    expectedPlanDigest?: string;
}

export interface CapabilityEnvelope {
    edition: string;
    allowedActions: string[];
    tenantId: string;
}

export interface ExecutionAuthorization {
    authorizationId: string;
    intentHash: string;
    twinHash: string;
    irHash: string;
    policyVersion: string;
    decision: UpmDecision;
    envelopeHash: string;
    cryptographicSeal: string;
    expiresAt: Date;
    permissionClosureProof?: PermissionClosureProofSummary;
    requirePermissionClosure?: boolean;
    expectedPlanDigest?: string;
}

export interface GatingContext {
    intentHash: string;
    twinHash: string;
    ir: ArchitectureIR;
    policyVersion: string;
    envelope: CapabilityEnvelope;
    activePolicies: string[];
    permissionClosureProof?: PermissionClosureProofSummary;
    requirePermissionClosure?: boolean;
    expectedPlanDigest?: string;
}

export class UpmExecutionGate {
    public static digestExecutionIr(ir: ArchitectureIR): string { return this.hashOf(ir); }

    private static hashOf(obj: any): string {
        if (!process.env.UGONDU_UPM_SECRET) {
            throw new Error(__t('msg_security_violation_ugondu_upm_secret_is'));
        }
        const canonical = canonicalize(obj) || '{}';
        return crypto.createHmac('sha256', process.env.UGONDU_UPM_SECRET).update(canonical, 'utf8').digest('hex');
    }

    public static async evaluate(context: GatingContext): Promise<ExecutionAuthorization> {
        if (context.envelope.allowedActions.some(action => action === '*' || action.includes('*'))) { throw new Error('WILDCARD_CAPABILITY_NOT_PERMITTED'); }
        Logger.info(__t('messages.upm.evaluating_ir_gate'));

        const irHash = this.hashOf(context.ir);
        const envelopeHash = this.hashOf(context.envelope);

        const decision = await this.executePolicyRules(context, irHash);

        const authPayload = {
            intentHash: context.intentHash,
            twinHash: context.twinHash,
            irHash,
            policyVersion: context.policyVersion,
            decisionStatus: decision.status,
            envelopeHash,
            requirePermissionClosure: context.requirePermissionClosure === true,
            expectedPlanDigest: context.expectedPlanDigest ?? null,
            permissionClosureProof: context.permissionClosureProof ?? null,
        };

        const cryptographicSeal = this.hashOf(authPayload);

        return {
            authorizationId: decision.authorizationId || crypto.randomUUID(),
            intentHash: context.intentHash,
            twinHash: context.twinHash,
            irHash,
            policyVersion: context.policyVersion,
            decision,
            envelopeHash,
            cryptographicSeal,
            expiresAt: new Date(Date.now() + 15 * 60 * 1000),
            ...(context.permissionClosureProof ? { permissionClosureProof: context.permissionClosureProof } : {}),
            ...(context.requirePermissionClosure ? { requirePermissionClosure: true, expectedPlanDigest: context.expectedPlanDigest } : {}),
        };
    }

    private static async executePolicyRules(context: GatingContext, irHash: string): Promise<UpmDecision> {
        if (context.requirePermissionClosure === true) {
            const proof = context.permissionClosureProof;
            if (!context.expectedPlanDigest || !proof || proof.planDigest !== context.expectedPlanDigest || proof.executionIrHash !== irHash ||
                proof.status !== 'CLOSED' || !proof.roleIsolationVerified ||
                proof.operationCoveragePercent < 100 || proof.lifecycleStageCoveragePercent !== 100 ||
                proof.namingReservationVerified !== true || proof.effectiveIamReadbackVerified !== true) {
                return {
                    status: 'DENY',
                    evidence: {
                        policyId: 'UPM-PERMISSION-CLOSURE-001',
                        requirement: 'A plan-digest-bound closure proof, complete lifecycle coverage, Ugondu name reservation, effective IAM readback and role isolation are mandatory before APPLY.',
                        targetCapability: 'permission_closure',
                        observedState: proof ? 'status=' + proof.status + ', planDigest=' + proof.planDigest : 'missing closure proof',
                        affectedIrNodes: context.ir.nodes.map(n => n.id),
                        riskLevel: 'CRITICAL',
                        remediation: 'Run PermissionClosureEngine.provePermissionClosure and resolve all AUTHORITY_GAP findings before APPLY.'
                    },
                    timestamp: new Date(),
                    policyVersion: context.policyVersion
                };
            }
        }

        const requiredActions = new Set<string>();
        for (const node of context.ir.nodes) {
            const action = (node as any).operation || node.provider;
            requiredActions.add(action);
        }

        const missing = Array.from(requiredActions).filter(action => !context.envelope.allowedActions.includes(action));

        if (missing.length > 0) {
            return {
                status: 'DENY',
                evidence: {
                    policyId: 'UPM-CAPABILITY-001',
                    requirement: __t('edition_capability_envelope_mu'),
                    targetCapability: missing.join(', '),
                    observedState: __t('capability_or_operation_not_pr'),
                    affectedIrNodes: context.ir.nodes.filter(n => missing.includes((n as any).operation || n.provider)).map(n => n.id),
                    riskLevel: 'HIGH',
                    remediation: 'Upgrade edition or modify intent to use authorized capabilities/operations.'
                },
                timestamp: new Date(),
                policyVersion: context.policyVersion
            };
        }

        return {
            status: 'ALLOW',
            timestamp: new Date(),
            policyVersion: context.policyVersion,
            authorizationId: crypto.randomUUID()
        };
    }

    public static assertPermissionClosureBeforeApply(
        proof: PermissionClosureProofSummary | undefined,
        expectedPlanDigest?: string
    ): void {
        if (!proof) {
            throw new Error('PERMISSION_CLOSURE_REQUIRED_BEFORE_APPLY');
        }
        if (proof.status !== 'CLOSED') {
            throw new Error(`PERMISSION_CLOSURE_NOT_CLOSED:${proof.status}`);
        }
        if (!proof.roleIsolationVerified || proof.operationCoveragePercent < 100 || proof.lifecycleStageCoveragePercent !== 100) {
            throw new Error('PERMISSION_CLOSURE_INCOMPLETE');
        }
        if (proof.namingReservationVerified !== true) throw new Error('UGONDU_RESOURCE_NAMING_RESERVATION_REQUIRED');
        if (proof.effectiveIamReadbackVerified !== true) throw new Error('EFFECTIVE_IAM_READBACK_REQUIRED');
        if (!expectedPlanDigest || !/^[a-f0-9]{64}$/i.test(expectedPlanDigest)) {
            throw new Error('PERMISSION_CLOSURE_EXPECTED_PLAN_DIGEST_REQUIRED');
        }
        if (proof.planDigest !== expectedPlanDigest) {
            throw new Error('PERMISSION_CLOSURE_PLAN_DIGEST_MISMATCH');
        }
    }

    public static verifyAuthorization(auth: ExecutionAuthorization, executionIr: ArchitectureIR, expected?: AuthorizationExpectations): void {
        if (expected) {
            if (auth.intentHash !== expected.intentHash) throw new Error('INTENT_HASH_MISMATCH');
            if (auth.twinHash !== expected.twinHash) throw new Error('TWIN_HASH_MISMATCH');
            if (auth.envelopeHash !== expected.envelopeHash) throw new Error('ENVELOPE_HASH_MISMATCH');
            if (auth.policyVersion !== expected.policyVersion) throw new Error('POLICY_VERSION_MISMATCH');
        }
        const requireClosure = expected?.requirePermissionClosure === true || auth.requirePermissionClosure === true;
        if (requireClosure) {
            if (expected?.requirePermissionClosure === true && auth.requirePermissionClosure !== true) {
                throw new Error('PERMISSION_CLOSURE_REQUIRED_IN_AUTHORIZATION');
            }
            const expectedDigest = expected?.expectedPlanDigest ?? auth.expectedPlanDigest;
            if (auth.expectedPlanDigest && expectedDigest !== auth.expectedPlanDigest) {
                throw new Error('PERMISSION_CLOSURE_PLAN_DIGEST_MISMATCH');
            }
            this.assertPermissionClosureBeforeApply(auth.permissionClosureProof, expectedDigest);
            if (auth.permissionClosureProof?.executionIrHash !== auth.irHash) throw new Error('PERMISSION_CLOSURE_IR_HASH_MISMATCH');
        }
        Logger.info(__t('messages.upm.verifying_authorization', { id: auth.authorizationId }));

        if (new Date() > auth.expiresAt) {
            throw new Error(__t('messages.error.execution_authorization_expired'));
        }

        if (auth.decision.status !== 'ALLOW' && auth.decision.status !== 'ALLOW_WITH_CONDITIONS') {
            throw new Error(__t('messages.error.execution_authorization_denied', { status: auth.decision.status }));
        }

        const executionIrHash = this.hashOf(executionIr);
        if (executionIrHash !== auth.irHash) {
            throw new Error(__t('messages.error.ir_hash_mismatch'));
        }

        const authPayload = {
            intentHash: auth.intentHash,
            twinHash: auth.twinHash,
            irHash: auth.irHash,
            policyVersion: auth.policyVersion,
            decisionStatus: auth.decision.status,
            envelopeHash: auth.envelopeHash,
            requirePermissionClosure: auth.requirePermissionClosure === true,
            expectedPlanDigest: auth.expectedPlanDigest ?? null,
            permissionClosureProof: auth.permissionClosureProof ?? null,
        };
        const expectedSeal = this.hashOf(authPayload);

        if (expectedSeal !== auth.cryptographicSeal) {
            throw new Error(__t('messages.error.seal_mismatch'));
        }

        Logger.info(__t('messages.upm.authorization_verified'));
    }
}


