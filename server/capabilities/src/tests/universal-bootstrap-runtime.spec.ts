/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Universal Bootstrap & Cloud Provisioning Tests
 * File           : universal-bootstrap-runtime.spec.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-10-26
 * Last Modified  : 2026-10-26
 * Classification : ENTERPRISE
 *
 * Governance:
 * - Corporate Policy Governed (https://policies.airroofers.eu)
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001:2022 / SOC 2 Type II / OWASP ASVS 4.0.3 / NIST SP 800-53 Rev. 5
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import * as fs from 'fs';
import * as path from 'path';
import {
  CanonicalPolicyRegistry,
  PermissionClosureEngine,
  ResourceNamingAuthority,
  UniversalBootstrapRuntime,
  UNIVERSAL_BOOTSTRAP_LIFECYCLE_STAGES,
  POLICY_PACK_LIFECYCLE_STAGES,
} from '../continuity';

describe('UniversalBootstrapRuntime (UG-UPLM-BOOTSTRAP-UNIVERSAL-001)', () => {
  const repoRoot = UniversalBootstrapRuntime.resolveRepositoryRoot();
  const dumcholuTemplatePath = path.join(
    repoRoot,
    'infrastructure/aws/dumcholu-pilot-staging.yaml'
  );

  it('loads and validates the canonical universal bootstrap governance bundle via CanonicalPolicyRegistry', () => {
    const registry = new CanonicalPolicyRegistry();
    const gov = registry.getUniversalBootstrapGovernance(repoRoot);

    expect(gov.bundle.bundle_id).toBe('ugondu.universal-bootstrap.bundle');
    expect(gov.bundle.task_id).toBe('UG-UPLM-BOOTSTRAP-UNIVERSAL-001');
    expect(gov.bundle.bundle_invariants.fail_closed).toBe(true);
    expect(gov.capabilities.governance.legal_policy_authority).toBe(
      'https://policies.airroofers.eu'
    );
    expect(UNIVERSAL_BOOTSTRAP_LIFECYCLE_STAGES).toHaveLength(12);
    expect(POLICY_PACK_LIFECYCLE_STAGES).toHaveLength(9);

    const roles = registry.listUniversalCatalogRoles(repoRoot);
    expect(roles.map((r) => r.role_id)).toEqual(
      expect.arrayContaining([
        'bootstrap_authority',
        'runner_base',
        'execution_role',
        'iac_service_role',
        'workload_runtime_role',
        'dns_certificate_role',
        'state_artifact_role',
        'observer_verifier',
      ])
    );
    const runner = roles.find((r) => r.role_id === 'runner_base');
    expect(runner?.may_mutate_cloud_workloads).toBe(false);
    expect(runner?.scope.length).toBeGreaterThan(10);
  });

  it('parses infrastructure/aws/dumcholu-pilot-staging.yaml and derives a plan-bound policy pack', () => {
    expect(fs.existsSync(dumcholuTemplatePath)).toBe(true);
    const templateContent = fs.readFileSync(dumcholuTemplatePath, 'utf8');
    const resources =
      UniversalBootstrapRuntime.parseCloudFormationTemplateResources(templateContent);

    expect(resources).toHaveLength(15);
    expect(resources.map((r) => r.logicalId)).toEqual(
      expect.arrayContaining([
        'MonthlyCostBudget',
        'PilotVPC',
        'InternetGateway',
        'AttachGateway',
        'PublicSubnet',
        'PublicRouteTable',
        'DefaultPublicRoute',
        'SubnetRouteTableAssociation',
        'SharedWebSecurityGroup',
        'DumcholuBackendSecurityGroup',
        'UgonduBackendSecurityGroup',
        'UUVBackendSecurityGroup',
        'PilotInstanceRole',
        'PilotInstanceProfile',
        'PilotHostInstance',
      ])
    );

    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'dumcholu',
      transactionId: 'tx-dumcholu-staging-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      iacServiceRoleArn: 'arn:aws:iam::971671216490:role/UgonduIacServiceRole',
      cloudFormationTemplateContent: templateContent,
      cloudFormationStackName: 'dumcholu-staging-stack',
    });

    expect(graph.status).toBe('READY');
    expect(graph.exitCode).toBe(0);
    expect(graph.operations.length).toBe(16);
    const budgetOperation = graph.operations.find((operation) => operation.resourceType === 'AWS::Budgets::Budget');
    expect(budgetOperation?.capabilityId).toBe('cap.cost.aws_budget');
    expect(budgetOperation?.resourceArns).toContain(
      'arn:aws:budgets::971671216490:budget/airroofers-staging-monthly-cost-budget',
    );
    expect(budgetOperation?.providerActions).toEqual(
      expect.arrayContaining(['budgets:ModifyBudget']),
    );
    expect(budgetOperation?.verificationActions).toContain('budgets:ViewBudget');
    expect(budgetOperation?.rollbackActions).toContain('budgets:ModifyBudget');
    expect(graph.capabilityIds).toEqual(
      expect.arrayContaining([
        'cap.iac.cloudformation_stack',
        'cap.workload.runtime_compute_data',
        'cap.bootstrap.policy_synthesis',
      ])
    );

    const pack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph,
      roleId: 'execution_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
    });

    expect(pack.plan_digest).toBe(graph.planDigest);
    expect(pack.policy_documents.length).toBeGreaterThanOrEqual(1);
    const validation = UniversalBootstrapRuntime.validatePolicyPackAgainstContract(pack);
    expect(validation.valid).toBe(true);
    expect(validation.violations).toHaveLength(0);
  });

  it('fails closed with AUTHORITY_GAP when a template or plan contains an unmapped resource type', () => {
    const unknownTemplate = [
      "AWSTemplateFormatVersion: '2010-09-09'",
      'Resources:',
      '  UnknownResource:',
      '    Type: AWS::Quantum::UnmappedWidget',
      '    Properties:',
      '      Name: test',
    ].join('\n');

    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'dumcholu',
      transactionId: 'tx-unmapped-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      cloudFormationTemplateContent: unknownTemplate,
    });

    expect(graph.status).toBe('AUTHORITY_GAP');
    expect(graph.exitCode).toBe(1);
    expect(graph.authorityGap?.terminalStatus).toBe('AUTHORITY_GAP');
    expect(graph.authorityGap?.rootCauseCategory).toBe('UNMAPPED_PLAN_OPERATION');
    expect(graph.authorityGap?.unmappedResourceTypes).toContain('AWS::Quantum::UnmappedWidget');
    expect(graph.authorityGap?.mutationsAttemptedAfterGap).toBe(0);

    expect(() =>
      UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
        graph,
        targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      })
    ).toThrow('AUTHORITY_GAP');
  });

  it('enforces ACM us-east-1 for CloudFront viewer certificates and target region for regional services', () => {
    const badCloudFrontCert = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'production',
      projectSlug: 'ugondu',
      transactionId: 'tx-acm-bad-cf',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      acmCertificateRequest: {
        domainName: 'ugondu.airroofers.eu',
        certificateUsage: 'CLOUDFRONT_VIEWER',
        certificateRegion: 'eu-west-3',
      },
    });
    expect(badCloudFrontCert.status).toBe('AUTHORITY_GAP');
    expect(badCloudFrontCert.exitCode).toBe(1);
    expect(badCloudFrontCert.authorityGap?.rootCauseCategory).toBe('WRONG_ACCOUNT_OR_REGION');

    const validCloudFrontDnsStack = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'production',
      projectSlug: 'ugondu',
      transactionId: 'tx-acm-valid-cf',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      acmCertificateRequest: {
        domainName: 'ugondu.airroofers.eu',
        certificateUsage: 'CLOUDFRONT_VIEWER',
        certificateRegion: 'us-east-1',
      },
      dnsOperations: [
        {
          hostedZoneId: 'Z0123456789ABCDEF',
          recordName: '_acme-challenge.ugondu.airroofers.eu',
          recordType: 'CNAME',
          action: 'UPSERT',
        },
      ],
      cloudFrontDistribution: {
        domainAliases: ['ugondu.airroofers.eu'],
        viewerCertificateArn:
          'arn:aws:acm:us-east-1:971671216490:certificate/11111111-2222-3333-4444-555555555555',
      },
    });

    expect(validCloudFrontDnsStack.status).toBe('READY');
    expect(validCloudFrontDnsStack.exitCode).toBe(0);
    expect(validCloudFrontDnsStack.capabilityIds).toEqual(
      expect.arrayContaining([
        'cap.tls.acm_certificate',
        'cap.dns.route53_records',
        'cap.cdn.cloudfront_distribution',
      ])
    );
  });

  it('derives Terraform S3 + DynamoDB + KMS state backend and resource permissions', () => {
    const tfGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'ugondu',
      transactionId: 'tx-tf-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      terraformBackend: {
        stateBucket: 'airroofers-terraform-state-eu-west-3',
        stateKeyPrefix: 'ugondu/staging/',
        lockTableName: 'airroofers-terraform-locks',
        kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/mrk-1234567890',
      },
      terraformResources: [
        { address: 'aws_vpc.main', type: 'aws_vpc' },
        { address: 'aws_s3_bucket.artifacts', type: 'aws_s3_bucket' },
      ],
    });

    expect(tfGraph.status).toBe('READY');
    expect(tfGraph.capabilityIds).toContain('cap.iac.terraform_workspace');
    const pack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph: tfGraph,
      roleId: 'state_artifact_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduStateArtifactRole',
    });
    expect(UniversalBootstrapRuntime.validatePolicyPackAgainstContract(pack).valid).toBe(true);
  });

  it('rejects overbroad actions, unscoped iam:PassRole, and runner_base workload mutation bindings', () => {
    const tfGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'ugondu',
      transactionId: 'tx-guard-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      terraformResources: [{ address: 'aws_vpc.main', type: 'aws_vpc' }],
    });

    expect(() =>
      UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
        graph: tfGraph,
        roleId: 'runner_base',
        targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      })
    ).toThrow('PROHIBITED_MUTATION_ROLE_BINDING');

    const validPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph: tfGraph,
      roleId: 'execution_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
    });

    const tamperedPack = JSON.parse(JSON.stringify(validPack));
    tamperedPack.policy_documents[0].document.Statement.push({
      Sid: 'ForbiddenBroad',
      Effect: 'Allow',
      Action: ['cloudformation:*', 'iam:PassRole'],
      Resource: ['*'],
    });

    const validation = UniversalBootstrapRuntime.validatePolicyPackAgainstContract(tamperedPack);
    expect(validation.valid).toBe(false);
    expect(validation.violations).toEqual(
      expect.arrayContaining([
        'OVERBROAD_ACTION_PROHIBITED:cloudformation:*',
        'UNSCOPED_IAM_PASS_ROLE_WILDCARD_RESOURCE',
        'UNSCOPED_IAM_PASS_ROLE_MISSING_PASSED_TO_SERVICE',
      ])
    );
  });

  it('diagnoses SCP, permissions boundary, trust policy, and missing iam:PassRole denials accurately', () => {
    const scpDenial = UniversalBootstrapRuntime.diagnoseBootstrapDenial({
      rawErrorMessage:
        'User: arn:aws:sts::971671216490:assumed-role/UgonduCORExecutionRole/tx is not authorized to perform: ec2:RunInstances with an explicit deny in a service control policy',
      callerPrincipalArn: 'arn:aws:sts::971671216490:assumed-role/UgonduCORExecutionRole/tx',
      targetAccountId: '971671216490',
      targetRegion: 'eu-west-3',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      deniedActions: ['ec2:RunInstances'],
      affectedResourceArns: ['arn:aws:ec2:eu-west-3:971671216490:instance/*'],
      planDigest: 'a'.repeat(64),
    });
    expect(scpDenial.terminalStatus).toBe('AUTHORITY_GAP');
    expect(scpDenial.exitCode).toBe(1);
    expect(scpDenial.rootCauseCategory).toBe('SCP_DENY');
    expect(scpDenial.mutationsAttemptedAfterGap).toBe(0);
    expect(
      scpDenial.remediationOptions.optionBOperatorHandoff.leastPrivilegePolicyDocument
    ).toBeDefined();

    const boundaryDenial = UniversalBootstrapRuntime.diagnoseBootstrapDenial({
      rawErrorMessage: 'AccessDenied: denied by permissions boundary',
      callerPrincipalArn: 'arn:aws:sts::971671216490:assumed-role/UgonduCORExecutionRole/tx',
      targetAccountId: '971671216490',
      targetRegion: 'eu-west-3',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      deniedActions: ['iam:CreateRole'],
      affectedResourceArns: ['arn:aws:iam::971671216490:role/dumcholu-*'],
      planDigest: 'b'.repeat(64),
    });
    expect(boundaryDenial.rootCauseCategory).toBe('PERMISSIONS_BOUNDARY_DENY');
  });

  it('resolves capability access across Community, Professional, and Enterprise editions with non-dead-end paths', () => {
    const commCfn = UniversalBootstrapRuntime.resolveUniversalCapabilityAccess(
      'cap.iac.cloudformation_stack',
      'community',
      repoRoot
    );
    expect(commCfn.supported).toBe(true);
    expect(commCfn.deliveryMode).toBe('GUIDED_OPERATOR_HANDOFF');
    expect(commCfn.governingPoliciesUrl).toBe('https://policies.airroofers.eu');

    const entCfn = UniversalBootstrapRuntime.resolveUniversalCapabilityAccess(
      'cap.iac.cloudformation_stack',
      'enterprise',
      repoRoot
    );
    expect(entCfn.supported).toBe(true);
    expect(entCfn.deliveryMode).toBe('AUTONOMOUS_OR_DELEGATED');
  });

  it('rejects Route53 condition sets broader than one exact record, type and action', () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490', region: 'eu-west-3', environment: 'staging',
      projectSlug: 'akpati', transactionId: 'tx-dns-overbroad-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      dnsOperations: [{
        hostedZoneId: 'Z0123456789ABCDEF', recordName: 'staging.example.test',
        recordType: 'A', action: 'UPSERT',
        normalizedRecordNames: ['staging.example.test', 'api.example.test'],
        recordTypes: ['A', 'AAAA'], allowedChangeActions: ['UPSERT', 'DELETE'],
      }],
    });
    expect(graph.status).toBe('AUTHORITY_GAP');
    expect(graph.authorityGap?.unmappedResourceTypes.join('|') ?? '').toContain('UNRESOLVED_ROUTE53_SCOPE_OR_OVERBROAD_CONDITION');
  });

  it('keeps generated policy packs isolated to operations assigned to the selected logical role', () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490', region: 'eu-west-3', environment: 'staging', projectSlug: 'akpati',
      transactionId: 'tx-role-isolation-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      cloudFormationTemplateContent: JSON.stringify({ Resources: {
        Host: { Type: 'AWS::EC2::Instance', Properties: {} },
        Dns: { Type: 'AWS::Route53::RecordSet', Properties: { HostedZoneId: 'Z0123456789ABCDEF' } },
      }}),
      dnsOperations: [{ hostedZoneId: 'Z0123456789ABCDEF', recordName: 'staging.example.test', recordType: 'A', action: 'UPSERT' }],
    });
    expect(graph.status).toBe('READY');
    const dnsPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph, roleId: 'dns_certificate_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduDnsCertificateRole',
    });
    const dnsActions = dnsPack.policy_documents.flatMap((doc) => doc.document.Statement)
      .flatMap((statement) => Array.isArray(statement.Action) ? statement.Action : [statement.Action]);
    expect(dnsActions).toContain('route53:ChangeResourceRecordSets');
    expect(dnsActions).not.toContain('ec2:RunInstances');
    expect(() => UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph, roleId: 'workload_runtime_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/AkpatiRuntimeRole',
    })).toThrow('NO_OPERATIONS_FOR_ROLE:workload_runtime_role');
  });

  it('derives app-name-independent ECR/ECS permissions and isolates wildcard inventory reads', () => {
    const template = JSON.stringify({
      Resources: {
        AppRepository: { Type: 'AWS::ECR::Repository', Properties: {} },
        AppCluster: { Type: 'AWS::ECS::Cluster', Properties: {} },
        AppTask: { Type: 'AWS::ECS::TaskDefinition', Properties: {} },
        AppService: { Type: 'AWS::ECS::Service', Properties: {} },
      },
    });
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'production',
      projectSlug: 'customer-portal',
      transactionId: 'tx-customer-portal-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      cloudFormationTemplateContent: template,
      cloudFormationStackName: 'customer-portal-production',
    });

    expect(graph.status).toBe('READY');
    expect(graph.exitCode).toBe(0);
    expect(graph.authorityGap).toBeUndefined();
    const repository = graph.operations.find((op) => op.resourceType === 'AWS::ECR::Repository');
    const cluster = graph.operations.find((op) => op.resourceType === 'AWS::ECS::Cluster');
    const task = graph.operations.find((op) => op.resourceType === 'AWS::ECS::TaskDefinition');
    const service = graph.operations.find((op) => op.resourceType === 'AWS::ECS::Service');
    expect(repository?.resourceArns).toContain('arn:aws:ecr:eu-west-3:971671216490:repository/customer-portal-production-*');
    expect(cluster?.resourceArns).toContain('arn:aws:ecs:eu-west-3:971671216490:cluster/customer-portal-production-*');
    expect(task?.resourceArns).toContain('arn:aws:ecs:eu-west-3:971671216490:task-definition/customer-portal-production-*:*');
    expect(service?.resourceArns).toContain('arn:aws:ecs:eu-west-3:971671216490:service/customer-portal-production-*/*');
    expect(task?.passRoleService).toBe('ecs-tasks.amazonaws.com');

    const pack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph,
      roleId: 'iac_service_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduIacServiceRole',
    });
    const statements = pack.policy_documents.flatMap((doc) => doc.document.Statement);
    const ecrInventory = statements.find((statement) =>
      (Array.isArray(statement.Action) ? statement.Action : [statement.Action]).includes('ecr:DescribeRepositories')
      && (Array.isArray(statement.Resource) ? statement.Resource : [statement.Resource]).includes('*')
    );
    const ecsInventory = statements.find((statement) =>
      (Array.isArray(statement.Action) ? statement.Action : [statement.Action]).includes('ecs:ListClusters')
      && (Array.isArray(statement.Resource) ? statement.Resource : [statement.Resource]).includes('*')
    );
    expect(ecrInventory).toBeDefined();
    expect(ecsInventory).toBeDefined();
    expect(ecrInventory?.Action).toEqual(['ecr:DescribeRepositories']);
    expect(ecsInventory?.Action).toEqual(['ecs:ListClusters']);
    expect(pack.target_scope.operation_ids).not.toContain('op-cfn-stack-customer-portal-production');
    expect(UniversalBootstrapRuntime.validatePolicyPackAgainstContract(pack).valid).toBe(true);
  });

  it('maps Terraform ECR and ECS resource types through the same universal bootstrap compiler', () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'new-client-app',
      transactionId: 'tx-new-client-app-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      terraformResources: [
        { address: 'aws_ecr_repository.app', type: 'aws_ecr_repository' },
        { address: 'aws_ecs_cluster.app', type: 'aws_ecs_cluster' },
        { address: 'aws_ecs_task_definition.app', type: 'aws_ecs_task_definition' },
        { address: 'aws_ecs_service.app', type: 'aws_ecs_service' },
      ],
    });
    expect(graph.status).toBe('READY');
    expect(graph.operations.map((op) => op.resourceFamily)).toEqual(
      expect.arrayContaining(['container.ecr_repository', 'container.ecs_cluster', 'container.ecs_task_definition', 'container.ecs_service', 'container.discovery'])
    );
    expect(graph.operations.some((op) => op.verificationActions.includes('ecs:ListClusters'))).toBe(true);
    expect(graph.operations.some((op) => op.verificationActions.includes('ecr:DescribeRepositories'))).toBe(true);
  });

  it('compiles scoped SSM + Route53 operations and proves full permission closure with effective IAM evaluation', async () => {
    const graph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-akpati-closure-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      ssmOperations: [{
        instanceId: 'i-09d077ebb3f9dfa83',
        documentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiDeploy',
        commandDigestSha256: 'a'.repeat(64),
        rollbackDocumentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiRollback',
        rollbackCommandDigestSha256: 'b'.repeat(64),
        requiresCommandDigestApproval: true,
      }],
      dnsZoneDiscoveryOperations: [{
        dnsName: 'akpati.example',
        expectedHostedZoneId: 'Z0123456789ABCDEF',
      }],
      secretOperations: [
        { secretName: 'AKPATI_MANDATAG_API_KEY', secretArn: 'arn:aws:secretsmanager:eu-west-3:971671216490:secret:akpati/mandatag-abc123', kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/123e4567-e89b-12d3-a456-426614174000' },
        { secretName: 'AEROBILL_API_KEY', secretArn: 'arn:aws:secretsmanager:eu-west-3:971671216490:secret:akpati/aerobill-def456', kmsKeyArn: 'arn:aws:kms:eu-west-3:971671216490:key/123e4567-e89b-12d3-a456-426614174000' },
      ],
      dnsOperations: [{
        hostedZoneId: 'Z0123456789ABCDEF',
        recordName: 'staging.akpati.example',
        recordType: 'A',
        action: 'UPSERT',
      }],
    });
    expect(graph.status).toBe('READY');

    const execPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph,
      roleId: 'execution_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
    });
    const dnsPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph,
      roleId: 'dns_certificate_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduDnsCertificateRole',
    });
    const workloadPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph,
      roleId: 'workload_runtime_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduWorkloadRuntimeRole',
    });

    const closure = PermissionClosureEngine.provePermissionClosure({
      graph,
      executionIrHash: 'f'.repeat(64),
      roleArns: {
        runner_base: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
        execution_role: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
        dns_certificate_role: 'arn:aws:iam::971671216490:role/UgonduDnsCertificateRole',
        workload_runtime_role: 'arn:aws:iam::971671216490:role/UgonduWorkloadRuntimeRole',
      },
      effectiveIamByRole: {
        execution_role: {
          callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
          targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
          trustPolicy: {
            Statement: [{ Effect: 'Allow', Action: 'sts:AssumeRole', Principal: { AWS: 'arn:aws:iam::971671216490:role/UgonduCORRunner' } }],
          },
          identityPolicies: execPack.policy_documents.map((d) => ({ Statement: d.document.Statement as any })),
          serviceControlPolicies: [{ Statement: [{ Effect: 'Allow', Action: '*', Resource: '*' }] }],
          readBackVerified: true,
          policyLayerInventoryComplete: true,
        },
        dns_certificate_role: {
          callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
          targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduDnsCertificateRole',
          trustPolicy: {
            Statement: [{ Effect: 'Allow', Action: 'sts:AssumeRole', Principal: { AWS: 'arn:aws:iam::971671216490:role/UgonduCORRunner' } }],
          },
          identityPolicies: dnsPack.policy_documents.map((d) => ({ Statement: d.document.Statement as any })),
          serviceControlPolicies: [{ Statement: [{ Effect: 'Allow', Action: '*', Resource: '*' }] }],
          readBackVerified: true,
          policyLayerInventoryComplete: true,
        },
        workload_runtime_role: {
          callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
          targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduWorkloadRuntimeRole',
          trustPolicy: {
            Statement: [{ Effect: 'Allow', Action: 'sts:AssumeRole', Principal: { AWS: 'arn:aws:iam::971671216490:role/UgonduCORRunner' } }],
          },
          identityPolicies: workloadPack.policy_documents.map((d) => ({ Statement: d.document.Statement as any })),
          serviceControlPolicies: [{ Statement: [{ Effect: 'Allow', Action: '*', Resource: '*' }] }],
          readBackVerified: true,
          policyLayerInventoryComplete: true,
        },
      },
      namingProof: (await ResourceNamingAuthority.reservePlanNames({
        planDigest: graph.planDigest,
        identities: [{
          organizationId: 'Air Roofers', tenantId: 'tenant-akpati', productId: 'Akpati',
          applicationId: 'gateway', environment: 'staging', componentId: 'deployment',
          resourceType: 'AWS::ECS::Service', provider: 'aws', providerScope: '971671216490/eu-west-3',
        }],
        store: {
          reserveAtomically: async (request) => ({
            status: 'RESERVED', reservationId: 'reservation-' + request.canonicalKey.slice(0, 12),
            canonicalKey: request.canonicalKey, name: request.candidateName, registryVersion: 'test-registry-v1',
          }),
        },
      })).proof,
      requireEffectiveIamReadback: true,
      runtimePrerequisites: ['Verify SSM node online', 'Retrieve AKPATI_MANDATAG_API_KEY and AEROBILL_API_KEY'],
      secretNamesRequired: ['AKPATI_MANDATAG_API_KEY', 'AEROBILL_API_KEY'],
    });

    expect(closure.status).toBe('CLOSED');
    expect(closure.exitCode).toBe(0);
    expect(closure.operationCoveragePercent).toBe(100);
    expect(closure.roleIsolationVerified).toBe(true);
    expect(closure.effectiveIam.status).toBe('EFFECTIVE');
    expect(closure.wildcardExceptions.map((w) => w.action)).toEqual(['ssm:DescribeInstanceInformation', 'ssm:GetCommandInvocation', 'ssm:ListCommandInvocations', 'route53:ListHostedZonesByName', 'route53:GetChange']);
    expect(closure.firstUseBootstrap.noIncrementalAdjustment).toBe(true);
    expect(closure.rolePolicyPacks).toHaveLength(3);
  });

  it('fails closed with AUTHORITY_GAP when SCP denies or capability is unknown or placeholders remain', async () => {
    expect(() => UniversalBootstrapRuntime.resolveUniversalCapabilityAccess(
      'cap.nonexistent.capability',
      'enterprise',
      repoRoot
    )).toThrow('UNKNOWN_BOOTSTRAP_CAPABILITY');

    const badGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-akpati-bad-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      ssmOperations: [{
        instanceId: 'i-09d077ebb3f9dfa83',
        documentArn: '{{PINNED_APPROVED_SSM_DOCUMENT_ARN}}',
        requiresCommandDigestApproval: true,
      }],
    });
    expect(badGraph.status).toBe('AUTHORITY_GAP');
    expect(badGraph.exitCode).toBe(1);

    const readyGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-akpati-scp-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      ssmOperations: [{
        instanceId: 'i-09d077ebb3f9dfa83',
        documentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiDeploy',
        commandDigestSha256: 'b'.repeat(64),
        rollbackDocumentArn: 'arn:aws:ssm:eu-west-3:971671216490:document/UgonduAkpatiRollback',
        rollbackCommandDigestSha256: 'c'.repeat(64),
        requiresCommandDigestApproval: true,
      }],
    });
    const execPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph: readyGraph,
      roleId: 'execution_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
    });
    const scpBlocked = PermissionClosureEngine.provePermissionClosure({
      graph: readyGraph,
      executionIrHash: 'e'.repeat(64),
      roleArns: {
        runner_base: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
        execution_role: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
      },
      effectiveIamByRole: {
        execution_role: {
          callerPrincipalArn: 'arn:aws:iam::971671216490:role/UgonduCORRunner',
          targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduCORExecutionRole',
          identityPolicies: execPack.policy_documents.map((d) => ({ Statement: d.document.Statement as any })),
          serviceControlPolicies: [{ Statement: [{ Effect: 'Deny', Action: 'ssm:SendCommand', Resource: '*' }] }],
          readBackVerified: true,
        },
      },
      namingProof: (await ResourceNamingAuthority.reservePlanNames({
        planDigest: readyGraph.planDigest,
        identities: [{
          organizationId: 'Air Roofers', tenantId: 'tenant-akpati', productId: 'Akpati',
          applicationId: 'gateway', environment: 'staging', componentId: 'ssm-deployment',
          resourceType: 'AWS::SSM::Document', provider: 'aws', providerScope: '971671216490/eu-west-3',
        }],
        store: {
          reserveAtomically: async (request) => ({
            status: 'RESERVED', reservationId: 'reservation-' + request.canonicalKey.slice(0, 12),
            canonicalKey: request.canonicalKey, name: request.candidateName, registryVersion: 'test-registry-v1',
          }),
        },
      })).proof,
      requireEffectiveIamReadback: true,
      runtimePrerequisites: ['Verify SSM node online'],
    });
    expect(scpBlocked.status).toBe('AUTHORITY_GAP');
    expect(scpBlocked.effectiveIam.scpSatisfied).toBe(false);
    expect(scpBlocked.effectiveIam.explicitDeniesFound).toBeGreaterThan(0);

    const azureGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      provider: 'azure',
      accountId: 'sub-123',
      region: 'westeurope',
      environment: 'staging',
      projectSlug: 'akpati',
      transactionId: 'tx-azure-001',
      callerPrincipalArn: 'sp://runner',
      executionRoleArn: 'sp://executor',
      providerOperations: [{
        operationId: 'op-az-rg',
        capabilityId: 'cap.iac.azure_rg',
        resourceFamily: 'iac.resource_group',
        logicalResourceId: 'rg-akpati',
        resourceType: 'Microsoft.Resources/resourceGroups',
        targetRoleId: 'execution_role',
        providerActions: ['Microsoft.Resources/subscriptions/resourceGroups/write'],
        verificationActions: ['Microsoft.Resources/subscriptions/resourceGroups/read'],
        rollbackActions: ['Microsoft.Resources/subscriptions/resourceGroups/delete'],
        resourceArns: ['/subscriptions/sub-123/resourceGroups/rg-akpati'],
      }],
    });
    const azureClosure = PermissionClosureEngine.provePermissionClosure({
      graph: azureGraph,
      executionIrHash: 'd'.repeat(64),
      roleArns: { execution_role: 'sp://executor' },
      runtimePrerequisites: ['Verify Azure SP'],
    });
    expect(azureClosure.status).toBe('AUTHORITY_GAP');
    expect(azureClosure.qualificationStatus).toBe('UNQUALIFIED');
  });
});
