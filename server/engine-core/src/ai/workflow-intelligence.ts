/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Engine Core / AI / Governed Workflow Intelligence
 * File           : workflow-intelligence.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-12-31
 * Last Modified  : 2026-12-31
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001 / SOC 2 / OWASP ASVS / NIST SP 800-53
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import * as crypto from 'crypto';
import {
    deriveAuthoritativeSupportMatrix,
    type AuthoritativeSupportMatrix,
    type ProviderQualificationTier,
} from '@ugondu/shared';
import {
    AiGatewayError,
    type CatalogModelEntry,
    type DataClassification,
    type DeploymentEnvironment,
    type InferenceRequest,
    type InferenceTask,
} from './contracts';
import { InferenceGateway } from './inference-gateway';

export type UgonduWorkflowCapabilityId =
    | 'natural_language_deployment'
    | 'environment_intelligence'
    | 'infrastructure_diagnostics'
    | 'deployment_intelligence'
    | 'security_intelligence'
    | 'recovery_intelligence'
    | 'operational_intelligence'
    | 'documentation_intelligence'
    | 'customer_assistance';

export type DeterministicGovernanceGate =
    | 'AUTHORIZATION'
    | 'POLICY'
    | 'ENTITLEMENT'
    | 'APPROVAL'
    | 'EXECUTION_ENGINE';

export const UGONDU_GOVERNED_WORKFLOWS: ReadonlyArray<{
    id: UgonduWorkflowCapabilityId;
    task: InferenceTask;
    defaultModelAlias: string;
    supportsModelFreeCoreFallback: boolean;
}> = Object.freeze([
    { id: 'natural_language_deployment', task: 'chat', defaultModelAlias: 'general-chat', supportsModelFreeCoreFallback: true },
    { id: 'environment_intelligence', task: 'classification', defaultModelAlias: 'deployment-classifier', supportsModelFreeCoreFallback: true },
    { id: 'infrastructure_diagnostics', task: 'code', defaultModelAlias: 'code-analyzer', supportsModelFreeCoreFallback: true },
    { id: 'deployment_intelligence', task: 'chat', defaultModelAlias: 'policy-advisor', supportsModelFreeCoreFallback: true },
    { id: 'security_intelligence', task: 'chat', defaultModelAlias: 'policy-advisor', supportsModelFreeCoreFallback: true },
    { id: 'recovery_intelligence', task: 'chat', defaultModelAlias: 'policy-advisor', supportsModelFreeCoreFallback: true },
    { id: 'operational_intelligence', task: 'chat', defaultModelAlias: 'general-chat', supportsModelFreeCoreFallback: true },
    { id: 'documentation_intelligence', task: 'chat', defaultModelAlias: 'general-chat', supportsModelFreeCoreFallback: true },
    { id: 'customer_assistance', task: 'chat', defaultModelAlias: 'general-chat', supportsModelFreeCoreFallback: true },
]);

export const MANDATORY_EXECUTION_GATES: ReadonlyArray<DeterministicGovernanceGate> = Object.freeze([
    'AUTHORIZATION',
    'POLICY',
    'ENTITLEMENT',
    'APPROVAL',
    'EXECUTION_ENGINE',
]);

export interface WorkflowIntelligenceInput {
    workflowId: UgonduWorkflowCapabilityId;
    tenantId: string;
    environment: DeploymentEnvironment;
    region: string;
    dataClassification: DataClassification;
    objective: string;
    targetProvider?: string;
    modelAlias?: string;
    correlationId?: string;
    deadlineMs?: number;
    preferModelFreeMode?: boolean;
    bypassGovernanceGates?: boolean;
    executeDirectly?: boolean;
}

export interface WorkflowIntelligenceProposal {
    proposalId: string;
    workflowId: UgonduWorkflowCapabilityId;
    executionMode: 'GOVERNED_INFERENCE' | 'GOVERNED_FALLBACK_MODEL' | 'MODEL_FREE_DETERMINISTIC_FALLBACK';
    proposalOnly: true;
    directExecutionPermitted: false;
    requiresDeterministicValidation: true;
    requiredGates: ReadonlyArray<DeterministicGovernanceGate>;
    targetProvider?: string;
    targetProviderTier?: ProviderQualificationTier;
    productionQualifiedTarget: boolean;
    recommendation: string;
    deterministicChecklist: string[];
    providerId: string;
    modelAlias: string;
    fallbackReasonCode?: string;
    correlationId: string;
}

const FALLBACK_ELIGIBLE_ERROR_CODES = new Set<string>([
    'PROVIDER_TIMEOUT',
    'PROVIDER_RATE_LIMITED',
    'RATE_LIMIT_EXCEEDED',
    'QUOTA_EXCEEDED',
    'CONCURRENCY_LIMIT_EXCEEDED',
    'UPSTREAM_UNAVAILABLE',
    'NETWORK_INTERRUPTED',
    'CIRCUIT_OPEN',
    'CREDENTIALS_MISSING',
    'CREDENTIALS_EXPIRED',
    'CREDENTIALS_INVALID',
    'AUTHENTICATION_FAILED',
    'NO_POLICY_EQUIVALENT_FALLBACK',
    'PROVIDER_DISABLED',
    'MODEL_DISABLED',
    'MODEL_NOT_FOUND',
]);

export class UgonduWorkflowIntelligenceEngine {
    private readonly gateway: InferenceGateway;
    private readonly matrixResolver: () => AuthoritativeSupportMatrix;

    constructor(deps?: {
        gateway?: InferenceGateway;
        matrixResolver?: () => AuthoritativeSupportMatrix;
    }) {
        this.gateway = deps?.gateway ?? new InferenceGateway();
        this.matrixResolver = deps?.matrixResolver ?? (() => deriveAuthoritativeSupportMatrix());
    }

    public listSupportedWorkflows(): typeof UGONDU_GOVERNED_WORKFLOWS {
        return UGONDU_GOVERNED_WORKFLOWS;
    }

    public resolveProviderTier(providerId?: string): {
        tier: ProviderQualificationTier;
        productionQualified: boolean;
    } {
        if (!providerId) {
            return { tier: 'PRODUCTION_QUALIFIED', productionQualified: true };
        }
        const normalized = providerId.trim().toLowerCase();
        const matrix = this.matrixResolver();
        const matchEntry = (p: { id: string; subProviders?: string[] }) =>
            p.id.toLowerCase() === normalized ||
            (Array.isArray(p.subProviders) && p.subProviders.some((s) => s.toLowerCase() === normalized));

        if (matrix.productionQualified.some(matchEntry)) {
            return { tier: 'PRODUCTION_QUALIFIED', productionQualified: true };
        }
        if (matrix.conditionallySupported.some(matchEntry)) {
            return { tier: 'CONDITIONALLY_SUPPORTED', productionQualified: false };
        }
        if (matrix.adapterAvailable.some(matchEntry)) {
            return { tier: 'ADAPTER_AVAILABLE', productionQualified: false };
        }
        return { tier: 'PLANNED_OR_UNQUALIFIED', productionQualified: false };
    }

    public async propose(input: WorkflowIntelligenceInput): Promise<WorkflowIntelligenceProposal> {
        if (input.bypassGovernanceGates === true || input.executeDirectly === true) {
            throw new AiGatewayError('UNAUTHORIZED_ADMIN', 'GOVERNANCE_BYPASS_PROHIBITED', 403);
        }

        const spec = UGONDU_GOVERNED_WORKFLOWS.find((w) => w.id === input.workflowId);
        if (!spec) {
            throw new AiGatewayError('INVALID_REQUEST', 'WORKFLOW_CAPABILITY_UNKNOWN', 400);
        }
        if (!input.tenantId || !input.tenantId.trim()) {
            throw new AiGatewayError('INVALID_REQUEST', 'TENANT_ID_REQUIRED', 400);
        }
        if (!input.objective || !input.objective.trim()) {
            throw new AiGatewayError('INVALID_REQUEST', 'WORKFLOW_OBJECTIVE_REQUIRED', 400);
        }

        const correlationId = input.correlationId?.trim() || `corr-wf-${crypto.randomUUID()}`;
        const proposalId = `prop-${crypto.randomUUID()}`;
        const providerAssessment = this.resolveProviderTier(input.targetProvider);

        if (input.preferModelFreeMode === true) {
            return this.buildModelFreeProposal(
                proposalId,
                input,
                providerAssessment.tier,
                providerAssessment.productionQualified,
                correlationId,
                'OPERATOR_SELECTED_MODEL_FREE_PATH'
            );
        }

        const availableModels: CatalogModelEntry[] = this.gateway.catalog.listModels(true);
        const chosenAlias =
            input.modelAlias ||
            availableModels.find((m: CatalogModelEntry) => m.alias === spec.defaultModelAlias)?.alias ||
            availableModels[0]?.alias ||
            spec.defaultModelAlias;

        const inferenceReq: InferenceRequest = {
            requestId: `req-${crypto.randomUUID()}`,
            tenantId: input.tenantId.trim(),
            productId: 'ugondu',
            environment: input.environment,
            task: spec.task,
            modelAlias: chosenAlias,
            region: input.region,
            dataClassification: input.dataClassification,
            deadlineMs: input.deadlineMs ?? 8000,
            correlationId,
            messages: [
                {
                    role: 'system',
                    content: `Ugondu governed workflow=${spec.id}; targetTier=${providerAssessment.tier}; proposalOnly=true.`,
                },
                {
                    role: 'user',
                    content: input.objective.trim(),
                },
            ],
        };

        try {
            const result = await this.gateway.invoke(inferenceReq);
            return {
                proposalId,
                workflowId: input.workflowId,
                executionMode: result.fallbackUsed ? 'GOVERNED_FALLBACK_MODEL' : 'GOVERNED_INFERENCE',
                proposalOnly: true,
                directExecutionPermitted: false,
                requiresDeterministicValidation: true,
                requiredGates: MANDATORY_EXECUTION_GATES,
                targetProvider: input.targetProvider,
                targetProviderTier: input.targetProvider ? providerAssessment.tier : undefined,
                productionQualifiedTarget: providerAssessment.productionQualified,
                recommendation: this.enforceTruthfulTierNotice(
                    result.output,
                    input.targetProvider,
                    providerAssessment.tier
                ),
                deterministicChecklist: this.buildDeterministicChecklist(input.workflowId, providerAssessment.tier),
                providerId: result.providerId,
                modelAlias: result.modelAlias,
                correlationId,
            };
        } catch (err: any) {
            const code = err instanceof AiGatewayError ? err.errorCode : 'UPSTREAM_UNAVAILABLE';
            if (spec.supportsModelFreeCoreFallback && FALLBACK_ELIGIBLE_ERROR_CODES.has(code)) {
                return this.buildModelFreeProposal(
                    proposalId,
                    input,
                    providerAssessment.tier,
                    providerAssessment.productionQualified,
                    correlationId,
                    code
                );
            }
            throw err;
        }
    }

    private enforceTruthfulTierNotice(
        rawRecommendation: string,
        targetProvider: string | undefined,
        tier: ProviderQualificationTier
    ): string {
        if (!targetProvider || tier === 'PRODUCTION_QUALIFIED') {
            return rawRecommendation;
        }
        return `QUALIFICATION_TIER_${tier}_${targetProvider}: ${rawRecommendation}`;
    }

    private buildDeterministicChecklist(
        workflowId: UgonduWorkflowCapabilityId,
        tier: ProviderQualificationTier
    ): string[] {
        const base = [
            'VERIFY_MANDATAG_ENTITLEMENT',
            'VALIDATE_V9_PERMISSION_CLOSURE',
            'REQUIRE_SIGNED_EXECUTION_PASSPORT',
            'PREPARE_URRE_ATOMIC_ROLLBACK_SNAPSHOT',
        ];
        if (tier !== 'PRODUCTION_QUALIFIED') {
            base.push(`ENFORCE_PROVIDER_QUALIFICATION_GUARD_${tier}`);
        }
        if (workflowId === 'recovery_intelligence') {
            base.push('VERIFY_DEISE_DRIFT_SNAPSHOT_BEFORE_RESTORE');
        }
        return base;
    }

    private buildModelFreeProposal(
        proposalId: string,
        input: WorkflowIntelligenceInput,
        tier: ProviderQualificationTier,
        productionQualified: boolean,
        correlationId: string,
        reasonCode: string
    ): WorkflowIntelligenceProposal {
        const baseGuidance = `DETERMINISTIC_PLAN:${input.workflowId}:provider=${input.targetProvider ?? 'default'}:tier=${tier}`;
        return {
            proposalId,
            workflowId: input.workflowId,
            executionMode: 'MODEL_FREE_DETERMINISTIC_FALLBACK',
            proposalOnly: true,
            directExecutionPermitted: false,
            requiresDeterministicValidation: true,
            requiredGates: MANDATORY_EXECUTION_GATES,
            targetProvider: input.targetProvider,
            targetProviderTier: input.targetProvider ? tier : undefined,
            productionQualifiedTarget: productionQualified,
            recommendation: this.enforceTruthfulTierNotice(baseGuidance, input.targetProvider, tier),
            deterministicChecklist: this.buildDeterministicChecklist(input.workflowId, tier),
            providerId: 'ugondu-deterministic-rule-engine',
            modelAlias: 'model-free-core-v1',
            fallbackReasonCode: reasonCode,
            correlationId,
        };
    }
}
