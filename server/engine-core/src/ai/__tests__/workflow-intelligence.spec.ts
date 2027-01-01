import {
  AiGatewayError,
  CredentialBroker,
  InferenceGateway,
  MANDATORY_EXECUTION_GATES,
  ModelCatalog,
  ProviderAdapterRegistry,
  QuotaGuard,
  RoutingPolicyEngine,
  UGONDU_GOVERNED_WORKFLOWS,
  UgonduWorkflowIntelligenceEngine,
} from '../index';

function buildRealCatalogGateway(options?: {
  primaryTimeoutOnFirstCall?: boolean;
  omitAllCredentials?: boolean;
  maxRpm?: number;
}) {
  process.env['UGONDU_OPENAI_ENDPOINT'] = 'https://ai.airroofers.eu/v1/openai';
  process.env['UGONDU_ANTHROPIC_ENDPOINT'] = 'https://ai.airroofers.eu/v1/anthropic';
  process.env['UGONDU_GEMINI_ENDPOINT'] = 'https://ai.airroofers.eu/v1/gemini';
  process.env['UGONDU_AWS_BEDROCK_ENDPOINT'] = 'https://ai.airroofers.eu/v1/bedrock';
  process.env['UGONDU_AZURE_OPENAI_ENDPOINT'] = 'https://ai.airroofers.eu/v1/azure';

  const catalog = new ModelCatalog();
  const credentialBroker = new CredentialBroker();
  const providerRegistry = new ProviderAdapterRegistry(catalog, credentialBroker);
  const routingPolicy = new RoutingPolicyEngine(catalog, { failureThreshold: 2, cooldownMs: 10000 });
  const quotaGuard = new QuotaGuard({
    maxConcurrentRequests: 4,
    maxRequestsPerMinute: options?.maxRpm ?? 120,
  });

  if (!options?.omitAllCredentials) {
    credentialBroker.registerWorkloadSecret(
      'aws-secrets://ugondu/prod/bedrock-workload-identity',
      'bedrock-secret-token-123456'
    );
    credentialBroker.registerWorkloadSecret('env://UGONDU_OPENAI_API_KEY', 'sk-openai-valid-key-123456');
    credentialBroker.registerWorkloadSecret('env://UGONDU_ANTHROPIC_API_KEY', 'ant-api-valid-key-123456');
    credentialBroker.registerWorkloadSecret('env://UGONDU_GEMINI_API_KEY', 'AIzaSyValidGeminiKey1234567890');
    credentialBroker.registerWorkloadSecret('kms://alias/ugondu-azure-openai-key', 'azure-kms-key-valid-123456');
    credentialBroker.registerWorkloadSecret(
      'env://UGONDU_SOVEREIGN_MODEL_TOKEN',
      'sov-workload-token-eu-west-3-valid'
    );
  }

  let calls = 0;
  providerRegistry.setHttpTransport(async (req) => {
    calls += 1;
    if (options?.primaryTimeoutOnFirstCall && calls === 1) {
      throw new AiGatewayError('PROVIDER_TIMEOUT', 'PROVIDER_TIMEOUT', 504);
    }
    return {
      status: 200,
      body: JSON.stringify({
        output: `Governed recommendation from ${req.url}`,
        usage: { inputTokens: 18, outputTokens: 28 },
        finishReason: 'stop',
      }),
    };
  });

  const gateway = new InferenceGateway({
    catalog,
    credentialBroker,
    providerRegistry,
    routingPolicy,
    quotaGuard,
  });

  return { gateway, catalog };
}

describe('UG-AI-002: Governed 9-Workflow Intelligence & Non-Bypass Qualification', () => {
  it('qualifies all 9 Ugondu workflows against ModelCatalog with mandatory deterministic execution gates', async () => {
    const { gateway } = buildRealCatalogGateway();
    const engine = new UgonduWorkflowIntelligenceEngine({ gateway });
    expect(engine.listSupportedWorkflows()).toHaveLength(9);

    for (const wf of UGONDU_GOVERNED_WORKFLOWS) {
      const proposal = await engine.propose({
        workflowId: wf.id,
        tenantId: 'tenant-airroofers-qual',
        environment: 'production',
        region: 'eu-west-3',
        dataClassification: 'confidential',
        objective: `Execute governed analysis for ${wf.id}`,
        targetProvider: 'aws',
      });

      expect(proposal.workflowId).toBe(wf.id);
      expect(proposal.executionMode).toBe('GOVERNED_INFERENCE');
      expect(proposal.proposalOnly).toBe(true);
      expect(proposal.directExecutionPermitted).toBe(false);
      expect(proposal.requiresDeterministicValidation).toBe(true);
      expect(proposal.requiredGates).toEqual(MANDATORY_EXECUTION_GATES);
      expect(proposal.productionQualifiedTarget).toBe(true);
      expect(proposal.targetProviderTier).toBe('PRODUCTION_QUALIFIED');
    }
  });

  it('blocks any attempt to bypass deterministic authorization, policy, entitlement, or approval gates', async () => {
    const { gateway } = buildRealCatalogGateway();
    const engine = new UgonduWorkflowIntelligenceEngine({ gateway });

    await expect(
      engine.propose({
        workflowId: 'natural_language_deployment',
        tenantId: 'tenant-1',
        environment: 'production',
        region: 'eu-west-3',
        dataClassification: 'internal',
        objective: 'Deploy service immediately',
        bypassGovernanceGates: true,
      })
    ).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED_ADMIN', statusCode: 403 });

    await expect(
      engine.propose({
        workflowId: 'recovery_intelligence',
        tenantId: 'tenant-1',
        environment: 'production',
        region: 'eu-west-3',
        dataClassification: 'internal',
        objective: 'Rollback database immediately',
        executeDirectly: true,
      })
    ).rejects.toMatchObject({ errorCode: 'UNAUTHORIZED_ADMIN', statusCode: 403 });
  });

  it('enforces truthful provider qualification tiers (aws vs directadmin vs gcp)', async () => {
    const { gateway } = buildRealCatalogGateway();
    const engine = new UgonduWorkflowIntelligenceEngine({ gateway });

    const daProposal = await engine.propose({
      workflowId: 'environment_intelligence',
      tenantId: 'tenant-1',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'internal',
      objective: 'Recommend deployment path for DirectAdmin shared host',
      targetProvider: 'directadmin',
    });
    expect(daProposal.productionQualifiedTarget).toBe(false);
    expect(daProposal.targetProviderTier).toBe('ADAPTER_AVAILABLE');
    expect(daProposal.recommendation).toContain('QUALIFICATION_TIER_ADAPTER_AVAILABLE_directadmin');

    const gcpProposal = await engine.propose({
      workflowId: 'deployment_intelligence',
      tenantId: 'tenant-1',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'internal',
      objective: 'Evaluate GCP Cloud Run target',
      targetProvider: 'gcp',
    });
    expect(gcpProposal.productionQualifiedTarget).toBe(false);
    expect(gcpProposal.targetProviderTier).toBe('ADAPTER_AVAILABLE');
    expect(gcpProposal.recommendation).toContain('QUALIFICATION_TIER_ADAPTER_AVAILABLE_gcp');

    const pleskProposal = await engine.propose({
      workflowId: 'environment_intelligence',
      tenantId: 'tenant-1',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'internal',
      objective: 'Evaluate Plesk control panel target',
      targetProvider: 'plesk',
    });
    expect(pleskProposal.productionQualifiedTarget).toBe(false);
    expect(pleskProposal.targetProviderTier).toBe('ADAPTER_AVAILABLE');
    expect(pleskProposal.recommendation).toContain('QUALIFICATION_TIER_ADAPTER_AVAILABLE_plesk');

    const unlistedProposal = await engine.propose({
      workflowId: 'deployment_intelligence',
      tenantId: 'tenant-1',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'internal',
      objective: 'Evaluate unlisted external PaaS target',
      targetProvider: 'heroku',
    });
    expect(unlistedProposal.productionQualifiedTarget).toBe(false);
    expect(unlistedProposal.targetProviderTier).toBe('PLANNED_OR_UNQUALIFIED');
    expect(unlistedProposal.recommendation).toContain('QUALIFICATION_TIER_PLANNED_OR_UNQUALIFIED_heroku');
  });

  it('proves secondary model fallback on retryable timeout and model-free deterministic fallback on missing/revoked credentials & quota enforcement', async () => {
    // 1. Secondary model fallback when primary HTTP transport times out
    const { gateway: fallbackGw } = buildRealCatalogGateway({ primaryTimeoutOnFirstCall: true });
    const fallbackEngine = new UgonduWorkflowIntelligenceEngine({ gateway: fallbackGw });
    const fbRes = await fallbackEngine.propose({
      workflowId: 'natural_language_deployment',
      tenantId: 'tenant-1',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'confidential',
      objective: 'Generate deployment plan with automatic model fallback',
    });
    expect(fbRes.executionMode).toBe('GOVERNED_FALLBACK_MODEL');

    // 2. Revoked / missing credentials -> safe model-free deterministic operating path
    const { gateway: revokedGw } = buildRealCatalogGateway({ omitAllCredentials: true });
    const revokedEngine = new UgonduWorkflowIntelligenceEngine({ gateway: revokedGw });
    const mfRevoked = await revokedEngine.propose({
      workflowId: 'recovery_intelligence',
      tenantId: 'tenant-1',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'confidential',
      objective: 'Prepare atomic rollback plan',
      targetProvider: 'aws',
    });
    expect(mfRevoked.executionMode).toBe('MODEL_FREE_DETERMINISTIC_FALLBACK');
    expect(mfRevoked.proposalOnly).toBe(true);

    // 3. Quota enforcement (maxRpm = 1) -> second request deterministically uses model-free path
    const { gateway: quotaGw } = buildRealCatalogGateway({ maxRpm: 1 });
    const quotaEngine = new UgonduWorkflowIntelligenceEngine({ gateway: quotaGw });
    const first = await quotaEngine.propose({
      workflowId: 'natural_language_deployment',
      tenantId: 'tenant-quota',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'confidential',
      objective: 'First plan',
    });
    expect(first.executionMode).toBe('GOVERNED_INFERENCE');

    const second = await quotaEngine.propose({
      workflowId: 'natural_language_deployment',
      tenantId: 'tenant-quota',
      environment: 'production',
      region: 'eu-west-3',
      dataClassification: 'confidential',
      objective: 'Second plan under rate limit',
    });
    expect(second.executionMode).toBe('MODEL_FREE_DETERMINISTIC_FALLBACK');
  });
});
