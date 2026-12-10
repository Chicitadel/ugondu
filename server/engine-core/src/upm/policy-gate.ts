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
    roleIsolationVerified: boolean;
    operationCoveragePercent: number;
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
    resourceNameBindings?: Record<string, string>;
}

export interface GatingContext {
    intentHash: string;
    twinHash: string;
    ir: ArchitectureIR;
    policyVersion: string;
    envelope: CapabilityEnvelope;
    activePolicies: string[];
    permissionClosureProof?: PermissionClosureProofSummary;
    resourceNameBindings?: Record<string, string>;
}

export class UpmExecutionGate {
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

        const decision = await this.executePolicyRules(context);
        const authorizationId = decision.authorizationId || crypto.randomUUID();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

        const authPayload = {
            intentHash: context.intentHash,
            twinHash: context.twinHash,
            irHash,
            policyVersion: context.policyVersion,
            decisionStatus: decision.status,
            envelopeHash,
            authorizationId,
            expiresAt: expiresAt.toISOString(),
            permissionClosureProof: context.permissionClosureProof ?? null,
            resourceNameBindings: context.resourceNameBindings ?? {}
        };

        const cryptographicSeal = this.hashOf(authPayload);

        return {
            authorizationId,
            intentHash: context.intentHash,
            twinHash: context.twinHash,
            irHash,
            policyVersion: context.policyVersion,
            decision,
            envelopeHash,
            cryptographicSeal,
            expiresAt,
            ...(context.permissionClosureProof ? { permissionClosureProof: context.permissionClosureProof } : {}),
            ...(context.resourceNameBindings ? { resourceNameBindings: context.resourceNameBindings } : {}),
        };
    }

    private static async executePolicyRules(context: GatingContext): Promise<UpmDecision> {
        if (
            !context.permissionClosureProof || (context.permissionClosureProof.status !== 'CLOSED' ||
                !context.permissionClosureProof.roleIsolationVerified ||
                context.permissionClosureProof.operationCoveragePercent < 100)
        ) {
            return {
                status: 'DENY',
                evidence: {
                    policyId: 'UPM-PERMISSION-CLOSURE-001',
                    requirement: 'Permission closure proof must be CLOSED with 100% operation coverage and logical role isolation before APPLY.',
                    targetCapability: 'permission_closure',
                    observedState: `status=${context.permissionClosureProof?.status ?? 'MISSING'}, roleIsolation=${context.permissionClosureProof?.roleIsolationVerified ?? false}, coverage=${context.permissionClosureProof?.operationCoveragePercent ?? 0}%`,
                    affectedIrNodes: context.ir.nodes.map(n => n.id),
                    riskLevel: 'CRITICAL',
                    remediation: 'Run PermissionClosureEngine.provePermissionClosure and resolve all AUTHORITY_GAP findings before APPLY.'
                },
                timestamp: new Date(),
                policyVersion: context.policyVersion
            };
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
        if (!proof.roleIsolationVerified || proof.operationCoveragePercent < 100) {
            throw new Error('PERMISSION_CLOSURE_INCOMPLETE');
        }
        if (expectedPlanDigest && proof.planDigest !== expectedPlanDigest) {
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
        this.assertPermissionClosureBeforeApply(auth.permissionClosureProof, expected?.expectedPlanDigest);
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
            authorizationId: auth.authorizationId,
            expiresAt: auth.expiresAt.toISOString(),
            permissionClosureProof: auth.permissionClosureProof ?? null,
            resourceNameBindings: auth.resourceNameBindings ?? {}
        };
        const expectedSeal = this.hashOf(authPayload);

        if (expectedSeal !== auth.cryptographicSeal) {
            throw new Error(__t('messages.error.seal_mismatch'));
        }

        Logger.info(__t('messages.upm.authorization_verified'));
    }
}


