/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Universal Bootstrap & Cloud Provisioning Runtime
 * File           : UniversalBootstrapRuntime.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-10-26
 * Last Modified  : 2026-10-26
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Standards      : ISO 27001:2022 / SOC 2 Type II / OWASP ASVS 4.0.3 / NIST SP 800-53 Rev. 5
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { __t } from '@ugondu/shared/i18n';
import {
  ResourceNamingStrategy,
  type ResourceNameProfile,
  type ResourceNameRegistryPort,
  type ResourceNameReservationReceipt,
} from './ResourceNamingStrategy';
import {
  buildAuthorityGapDiagnosis,
  CLOUDFORMATION_RESOURCE_MAP,
  computePlanDigest,
  parseCloudFormationTemplateResources,
  validatePolicyPackAgainstContract,
} from './UniversalBootstrapCompiler';
import {
  POLICY_PACK_LIFECYCLE_STAGES,
  UNIVERSAL_BOOTSTRAP_LIFECYCLE_STAGES,
  type AuthorityGapDiagnosis,
  type CloudFormationResourceDescriptor,
  type DenialRootCauseCategory,
  type LoadedUniversalBootstrapGovernance,
  type LogicalBootstrapRoleId,
  type PlanBoundPolicyPack,
  type PlannedCloudOperation,
  type PlanOperationGraphResult,
  type PolicyPackContractValidationResult,
  type Route53DnsOperationInput,
  type SsmRunCommandOperationInput,
  type UniversalBootstrapBundleManifest,
  type UniversalBootstrapLifecycleStage,
  type UniversalCapabilitiesManifest,
  type UniversalEditionTier,
  type UniversalPolicyPackContract,
  type UniversalRoleCatalog,
} from './UniversalBootstrapTypes';

export * from './UniversalBootstrapTypes';
export * from './UniversalBootstrapCompiler';

export class UniversalBootstrapRuntime {
  public static resolveRepositoryRoot(customRootDir?: string): string {
    if (customRootDir) return path.resolve(customRootDir);
    const candidates = [process.cwd(), path.resolve(__dirname, '../../../..'), path.resolve(__dirname, '../../../../..')];
    for (const candidate of candidates) {
      if (fs.existsSync(path.join(candidate, '.governance/platform/bootstrap/universal-bootstrap-bundle.json'))) {
        return candidate;
      }
    }
    return candidates[0];
  }

  public static loadUniversalBootstrapBundle(
    customRootDir?: string,
    options?: { requireDetachedSignature?: boolean },
  ): LoadedUniversalBootstrapGovernance {
    const rootDir = UniversalBootstrapRuntime.resolveRepositoryRoot(customRootDir);
    const readJsonFile = <T>(relPath: string): T => {
      const fullPath = path.join(rootDir, relPath);
      if (!fs.existsSync(fullPath)) throw new Error(__t('uplm.error.missing_pack_yaml', { path: relPath }));
      return JSON.parse(fs.readFileSync(fullPath, 'utf8')) as T;
    };

    const bundle = readJsonFile<UniversalBootstrapBundleManifest>('.governance/platform/bootstrap/universal-bootstrap-bundle.json');
    const capabilities = readJsonFile<UniversalCapabilitiesManifest>('.governance/platform/bootstrap/universal-bootstrap-capabilities.json');
    const roleCatalog = readJsonFile<UniversalRoleCatalog>('.governance/platform/bootstrap/role-catalog.json');
    const policyPackContract = readJsonFile<UniversalPolicyPackContract>('.governance/platform/bootstrap/policy-pack-contract.json');
    const bundleSchema = readJsonFile<Record<string, unknown>>('.governance/platform/bootstrap/schemas/universal-bootstrap-bundle.schema.json');
    const roleCatalogSchema = readJsonFile<Record<string, unknown>>('.governance/platform/bootstrap/schemas/role-catalog.schema.json');
    const policyPackSchema = readJsonFile<Record<string, unknown>>('.governance/platform/bootstrap/schemas/policy-pack.schema.json');

    if (
      bundle.bundle_id !== 'ugondu.universal-bootstrap.bundle' ||
      bundle.task_id !== 'UG-UPLM-BOOTSTRAP-UNIVERSAL-001' ||
      bundle.bundle_invariants?.fail_closed !== true ||
      bundle.bundle_invariants?.unknown_or_missing_artifact_is_fatal !== true ||
      bundle.bundle_invariants?.runtime_permissions_must_not_exceed_approved_plan !== true ||
      bundle.bundle_invariants?.deployer_owns_resource_naming !== true ||
      bundle.bundle_invariants?.atomic_name_reservation_before_apply !== true ||
      bundle.bundle_invariants?.never_rename_existing_resources_automatically !== true ||
      bundle.bundle_invariants?.bootstrap_runtime_dependencies_must_be_manifested !== true ||
      bundle.bundle_invariants?.ambiguous_provider_create_must_preserve_reservation !== true ||
      bundle.bundle_invariants?.bootstrap_cli_uses_direct_bootstrap_entrypoints !== true ||
      bundle.bundle_invariants?.bootstrap_build_uses_scoped_workspace_configs !== true ||
      bundle.bundle_invariants?.bootstrap_cli_verifies_bundle_before_loading_runtime !== true ||
      bundle.bundle_invariants?.bootstrap_build_runs_only_after_signature_verification !== true ||
      bundle.bundle_invariants?.bundle_artifact_sort_is_locale_independent !== true ||
      bundle.bundle_invariants?.bootstrap_cli_enforces_required_runtime_dependency_set !== true
    ) {
      throw new Error('BUNDLE_INVARIANT_VIOLATION');
    }

    const requiredContents = bundle.required_package_contents;
    if (!Array.isArray(requiredContents) || requiredContents.length === 0) {
      throw new Error('BUNDLE_MANIFEST_CONTENTS_INVALID');
    }
    const artifactIds = new Set<string>();
    const artifactPaths = new Set<string>();
    const manifestedRequiredPaths = new Set<string>();
    const resolveManifestPath = (relativePath: string): string => {
      if (typeof relativePath !== 'string' || !relativePath.trim() || path.isAbsolute(relativePath) ||
          relativePath.split(/[\\/]/).includes('..')) {
        throw new Error('BUNDLE_MANIFEST_PATH_UNSAFE');
      }
      const fullPath = path.resolve(rootDir, relativePath);
      const relative = path.relative(rootDir, fullPath);
      if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
        throw new Error('BUNDLE_MANIFEST_PATH_UNSAFE');
      }
      return fullPath;
    };
    for (const item of requiredContents) {
      if (!item || typeof item.id !== 'string' || !item.id.trim() ||
          typeof item.path !== 'string' || typeof item.required !== 'boolean' ||
          typeof item.purpose !== 'string' || !item.purpose.trim()) {
        throw new Error('BUNDLE_MANIFEST_ARTIFACT_INVALID');
      }
      const normalizedPath = item.path.replace(/\\/g, '/');
      if (artifactIds.has(item.id) || artifactPaths.has(normalizedPath)) {
        throw new Error('BUNDLE_MANIFEST_DUPLICATE_ARTIFACT');
      }
      artifactIds.add(item.id);
      artifactPaths.add(normalizedPath);
      const fullPath = resolveManifestPath(item.path);
      if (item.required) {
        manifestedRequiredPaths.add(normalizedPath);
        if (!fs.existsSync(fullPath)) throw new Error(__t('uplm.error.missing_pack_yaml', { path: item.path }));
      }
    }

    const entrypoints = bundle.entrypoints;
    if (!entrypoints || typeof entrypoints !== 'object' || Array.isArray(entrypoints) ||
        Object.keys(entrypoints).length === 0) {
      throw new Error('BUNDLE_ENTRYPOINTS_INVALID');
    }
    for (const [entrypointId, relativePath] of Object.entries(entrypoints)) {
      if (typeof relativePath !== 'string') throw new Error(`BUNDLE_ENTRYPOINT_INVALID:${entrypointId}`);
      const normalizedPath = relativePath.replace(/\\/g, '/');
      if (!manifestedRequiredPaths.has(normalizedPath)) {
        throw new Error(`BUNDLE_ENTRYPOINT_NOT_MANIFESTED:${entrypointId}`);
      }
      if (!fs.existsSync(resolveManifestPath(relativePath))) {
        throw new Error(`BUNDLE_ENTRYPOINT_MISSING:${entrypointId}`);
      }
    }

    const requiredRuntimeDependencies = [
      "server/capabilities/src/continuity/UniversalBootstrapRuntime.ts",
      "server/capabilities/src/continuity/UniversalBootstrapCompiler.ts",
      "server/capabilities/src/continuity/UniversalBootstrapTypes.ts",
      "server/capabilities/src/continuity/CanonicalPolicyRegistry.ts",
      "server/capabilities/src/continuity/ResourceNamingStrategy.ts",
      "server/capabilities/src/continuity/RootBootstrapEngine.ts",
      "server/capabilities/src/continuity/AwsCliRootBootstrapTransport.ts",
      "server/capabilities/src/continuity/DynamoDbRootBootstrapLease.ts",
      "server/capabilities/src/continuity/DynamoDbResourceNameRegistry.ts",
      "server/capabilities/src/continuity/AwsLiveIamAttestationAdapter.ts",
      "server/capabilities/src/continuity/PermissionClosureEngine.ts",
      ".governance/platform/bootstrap/resource-naming-profile-catalog.json",
      ".governance/platform/bootstrap/resource-naming-coverage-matrix.json",
      "scripts/bootstrap/aws-root-bootstrap.mjs",
      "scripts/bootstrap/aws-normal-deployer-plan.mjs",
      "package.json",
      "package-lock.json",
      "server/capabilities/package.json",
      "server/capabilities/tsconfig.json",
      "server/capabilities/tsconfig.bootstrap.json",
      "server/shared/package.json",
      "server/shared/tsconfig.json",
      "server/shared/tsconfig.bootstrap.json",
      "server/shared/i18n.ts",
      "server/shared/locales/ar.json",
      "server/shared/locales/de.json",
      "server/shared/locales/en.json",
      "server/shared/locales/es.json",
      "server/shared/locales/fr.json",
      "server/shared/locales/hi.json",
      "server/shared/locales/it.json",
      "server/shared/locales/ja.json",
      "server/shared/locales/ko.json",
      "server/shared/locales/pt.json",
      "server/shared/locales/ru.json",
      "server/shared/locales/zh.json"
];
    for (const dependencyPath of requiredRuntimeDependencies) {
      if (!manifestedRequiredPaths.has(dependencyPath)) {
        throw new Error(`BUNDLE_RUNTIME_DEPENDENCY_NOT_MANIFESTED:${dependencyPath}`);
      }
    }

    const roleMap = new Map(roleCatalog.roles.map((r) => [r.role_id, r]));
    const mandatoryRoles: LogicalBootstrapRoleId[] = [
      'bootstrap_authority', 'runner_base', 'execution_role', 'iac_service_role',
      'workload_runtime_role', 'dns_certificate_role', 'state_artifact_role', 'observer_verifier',
    ];
    for (const rId of mandatoryRoles) {
      const role = roleMap.get(rId);
      if (!role || !role.scope || !Array.isArray(role.constraints) || role.constraints.length === 0) {
        throw new Error('ROLE_CATALOG_CONTRACT_INCOMPLETE');
      }
    }
    if (roleMap.get('runner_base')?.may_mutate_cloud_workloads !== false || roleMap.get('observer_verifier')?.may_mutate_cloud_workloads !== false) {
      throw new Error('ROLE_SEPARATION_INVARIANT_VIOLATION');
    }
    if (
      policyPackContract.coverage_model?.missing_mapping_behavior !== 'AUTHORITY_GAP' ||
      policyPackContract.coverage_model?.unknown_action_behavior !== 'fail-closed' ||
      policyPackContract.policy_safety_invariants?.administrator_access_default !== false ||
      policyPackContract.policy_safety_invariants?.self_escalation !== false ||
      policyPackContract.policy_safety_invariants?.success_without_readback !== false
    ) {
      throw new Error('POLICY_CONTRACT_INVARIANT_VIOLATION');
    }

    const publicKeyPem = process.env.UGONDU_BOOTSTRAP_PUBLIC_KEY_PEM;
    const signatureRequired =
      options?.requireDetachedSignature === true ||
      process.env.NODE_ENV === 'production' ||
      process.env.UGONDU_REQUIRE_BUNDLE_SIGNATURE === 'true';

    if (signatureRequired && !publicKeyPem?.trim()) {
      throw new Error('BUNDLE_TRUST_ANCHOR_MISSING');
    }
    if (publicKeyPem?.trim()) {
      const sigPath = path.join(rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.sig');
      const sigBase64 = process.env.UGONDU_BOOTSTRAP_SIGNATURE_BASE64?.trim()
        || (fs.existsSync(sigPath) ? fs.readFileSync(sigPath, 'utf8').trim() : '');
      const sigCheck = UniversalBootstrapRuntime.verifyDetachedBundleSignature({
        signatureBase64: sigBase64,
        publicKeyPem,
        customRootDir: rootDir,
      });
      if (!sigCheck.valid) {
        throw new Error(sigCheck.reason ?? 'BUNDLE_SIGNATURE_INVALID');
      }
    }

    return { rootDir, bundle, capabilities, roleCatalog, policyPackContract, schemas: { bundleSchema, roleCatalogSchema, policyPackSchema } };
  }

  public static parseCloudFormationTemplateResources(templateContent: string): CloudFormationResourceDescriptor[] {
    return parseCloudFormationTemplateResources(templateContent);
  }

  public static derivePlanOperationGraph(input: {
    customRootDir?: string;
    provider?: string; accountId: string; partition?: string; region: string; namingNamespace?: string;
    environment: string; projectSlug: string; transactionId: string;
    callerPrincipalArn: string; executionRoleArn: string; iacServiceRoleArn?: string;
    cloudFormationTemplateContent?: string; cloudFormationStackName?: string;
    terraformResources?: Array<{ address: string; type: string; values?: Record<string, unknown> }>;
    terraformBackend?: { stateBucket: string; stateKeyPrefix: string; lockTableName: string; kmsKeyArn?: string };
    dnsOperations?: Route53DnsOperationInput[];
    ssmOperations?: SsmRunCommandOperationInput[];
    providerOperations?: Array<{
      operationId: string;
      capabilityId: string;
      resourceFamily: string;
      logicalResourceId: string;
      resourceType: string;
      targetRoleId: LogicalBootstrapRoleId;
      providerActions: string[];
      verificationActions: string[];
      rollbackActions: string[];
      resourceArns: string[];
    }>;
    acmCertificateRequest?: { domainName: string; certificateUsage: 'CLOUDFRONT_VIEWER' | 'REGIONAL_ALB_OR_APIGW'; certificateRegion: string };
    cloudFrontDistribution?: { distributionId?: string; domainAliases: string[]; viewerCertificateArn?: string };
  }): PlanOperationGraphResult {
    const provider = input.provider ?? 'aws', partition = input.partition ?? 'aws';
    const operations: PlannedCloudOperation[] = [], unmappedResourceTypes: string[] = [];
    const capabilitySet = new Set<string>(), familySet = new Set<string>();

    if (input.acmCertificateRequest) {
      const { certificateUsage, certificateRegion, domainName } = input.acmCertificateRequest;
      const acmMismatch = (certificateUsage === 'CLOUDFRONT_VIEWER' && certificateRegion !== 'us-east-1') ||
        (certificateUsage === 'REGIONAL_ALB_OR_APIGW' && certificateRegion !== input.region);
      if (acmMismatch) {
        const planDigest = computePlanDigest({ input, operations: [], reason: 'ACM_REGION_VIOLATION' });
        return {
          status: 'AUTHORITY_GAP', exitCode: 1, provider, accountId: input.accountId, partition,
          region: input.region, environment: input.environment, projectSlug: input.projectSlug,
          transactionId: input.transactionId, planDigest, capabilityIds: [], resourceFamilies: [], operations: [],
          authorityGap: buildAuthorityGapDiagnosis({
            rootCauseCategory: 'WRONG_ACCOUNT_OR_REGION', callerPrincipalArn: input.callerPrincipalArn,
            targetAccountId: input.accountId, targetRegion: certificateRegion, targetRoleId: 'dns_certificate_role',
            targetRoleArn: input.executionRoleArn, deniedActions: ['acm:RequestCertificate'],
            affectedResourceArns: [`arn:${partition}:acm:${certificateRegion}:${input.accountId}:certificate/*`],
            unmappedResourceTypes: [`ACM_REGION_VIOLATION:${domainName}`], planDigest,
          }),
        };
      }
      capabilitySet.add('cap.tls.acm_certificate'); familySet.add('tls.acm_certificate');
      operations.push({
        operationId: `op-acm-${domainName.replace(/[^a-zA-Z0-9]/g, '-')}`, capabilityId: 'cap.tls.acm_certificate',
        resourceFamily: 'tls.acm_certificate', logicalResourceId: `AcmCert-${domainName}`,
        resourceType: 'AWS::CertificateManager::Certificate', targetRoleId: 'dns_certificate_role',
        providerActions: ['acm:RequestCertificate', 'acm:AddTagsToCertificate'],
        verificationActions: ['acm:DescribeCertificate', 'acm:GetCertificate', 'acm:ListCertificates'],
        rollbackActions: ['acm:DeleteCertificate'],
        resourceArns: [`arn:${partition}:acm:${certificateRegion}:${input.accountId}:certificate/*`],
        conditions: { StringEquals: { 'aws:RequestedRegion': certificateRegion } },
      });
    }

    if (input.cloudFormationTemplateContent) {
      const stackPattern = input.cloudFormationStackName ?? `${input.projectSlug}-${input.environment}-*`;
      capabilitySet.add('cap.iac.cloudformation_stack'); familySet.add('iac.cloudformation_stack');
      operations.push({
        operationId: `op-cfn-stack-${stackPattern.replace(/[^a-zA-Z0-9-]/g, '')}`, capabilityId: 'cap.iac.cloudformation_stack',
        resourceFamily: 'iac.cloudformation_stack', logicalResourceId: stackPattern, resourceType: 'AWS::CloudFormation::Stack',
        targetRoleId: 'execution_role',
        providerActions: ['cloudformation:ValidateTemplate', 'cloudformation:GetTemplateSummary', 'cloudformation:CreateChangeSet', 'cloudformation:DescribeChangeSet', 'cloudformation:ExecuteChangeSet', 'cloudformation:CreateStack', 'cloudformation:UpdateStack', 'cloudformation:DeleteChangeSet'],
        verificationActions: ['cloudformation:DescribeStacks', 'cloudformation:DescribeStackEvents', 'cloudformation:DescribeStackResources'],
        rollbackActions: ['cloudformation:CancelUpdateStack', 'cloudformation:DeleteStack'],
        resourceArns: [`arn:${partition}:cloudformation:${input.region}:${input.accountId}:stack/${stackPattern}/*`],
        conditions: { StringEquals: { 'aws:RequestedRegion': input.region } },
        passRoleTargetArn: input.iacServiceRoleArn,
        passRoleService: input.iacServiceRoleArn ? 'cloudformation.amazonaws.com' : undefined,
      });

      for (const res of parseCloudFormationTemplateResources(input.cloudFormationTemplateContent)) {
        const rule = CLOUDFORMATION_RESOURCE_MAP[res.resourceType];
        if (!rule) { unmappedResourceTypes.push(res.resourceType); continue; }
        capabilitySet.add(rule.capabilityId); familySet.add(rule.resourceFamily);
        operations.push({
          operationId: `op-cfn-res-${res.logicalId}`, capabilityId: rule.capabilityId, resourceFamily: rule.resourceFamily,
          logicalResourceId: res.logicalId, resourceType: res.resourceType, targetRoleId: rule.targetRoleId,
          providerActions: [...rule.createAndUpdateActions], verificationActions: [...rule.verifyActions], rollbackActions: [...rule.rollbackActions],
          resourceArns: rule.arnBuilder({ partition, region: input.region, accountId: input.accountId, projectSlug: input.projectSlug, environment: input.environment, logicalId: res.logicalId, properties: res.properties }),
          conditions: { StringEquals: { 'aws:RequestedRegion': input.region } },
          passRoleService: rule.requiresPassRole?.servicePrincipal,
          passRoleTargetArn: rule.requiresPassRole?.roleArnBuilder({ partition, accountId: input.accountId, projectSlug: input.projectSlug, environment: input.environment }),
        });
      }
    }

    if (input.terraformBackend) {
      const { stateBucket, stateKeyPrefix, lockTableName, kmsKeyArn } = input.terraformBackend;
      capabilitySet.add('cap.iac.terraform_workspace'); familySet.add('state.terraform_backend');
      const tfActions = ['s3:ListBucket', 's3:GetObject', 's3:PutObject', 's3:DeleteObject', 'dynamodb:GetItem', 'dynamodb:PutItem', 'dynamodb:DeleteItem'];
      const tfVerify = ['s3:GetBucketVersioning', 's3:GetEncryptionConfiguration', 'dynamodb:DescribeTable'];
      const tfArns = [`arn:${partition}:s3:::${stateBucket}`, `arn:${partition}:s3:::${stateBucket}/${stateKeyPrefix}*`, `arn:${partition}:dynamodb:${input.region}:${input.accountId}:table/${lockTableName}`];
      if (kmsKeyArn) { tfActions.push('kms:Decrypt', 'kms:Encrypt', 'kms:GenerateDataKey'); tfVerify.push('kms:DescribeKey'); tfArns.push(kmsKeyArn); }
      operations.push({
        operationId: `op-tf-backend-${stateBucket}`, capabilityId: 'cap.iac.terraform_workspace', resourceFamily: 'state.terraform_backend',
        logicalResourceId: `tf-backend-${stateBucket}`, resourceType: 'Terraform::Backend::S3DynamoDB', targetRoleId: 'state_artifact_role',
        providerActions: tfActions, verificationActions: tfVerify, rollbackActions: ['dynamodb:DeleteItem'], resourceArns: tfArns,
      });
    }

    if (input.terraformResources) {
      const tfMap: Record<string, string> = {
        aws_vpc: 'AWS::EC2::VPC', aws_internet_gateway: 'AWS::EC2::InternetGateway', aws_subnet: 'AWS::EC2::Subnet',
        aws_route_table: 'AWS::EC2::RouteTable', aws_route: 'AWS::EC2::Route', aws_route_table_association: 'AWS::EC2::SubnetRouteTableAssociation',
        aws_security_group: 'AWS::EC2::SecurityGroup', aws_iam_role: 'AWS::IAM::Role', aws_iam_instance_profile: 'AWS::IAM::InstanceProfile',
        aws_instance: 'AWS::EC2::Instance', aws_s3_bucket: 'AWS::S3::Bucket', aws_db_instance: 'AWS::RDS::DBInstance',
        aws_ecr_repository: 'AWS::ECR::Repository', aws_ecs_cluster: 'AWS::ECS::Cluster',
        aws_ecs_service: 'AWS::ECS::Service', aws_ecs_task_definition: 'AWS::ECS::TaskDefinition',
        aws_route53_record: 'AWS::Route53::RecordSet', aws_acm_certificate: 'AWS::CertificateManager::Certificate', aws_cloudfront_distribution: 'AWS::CloudFront::Distribution',
      };
      for (const tfRes of input.terraformResources) {
        const rule = tfMap[tfRes.type] ? CLOUDFORMATION_RESOURCE_MAP[tfMap[tfRes.type]] : undefined;
        if (!rule) { unmappedResourceTypes.push(tfRes.type); continue; }
        capabilitySet.add('cap.iac.terraform_workspace'); capabilitySet.add(rule.capabilityId); familySet.add(rule.resourceFamily);
        operations.push({
          operationId: `op-tf-res-${tfRes.address.replace(/[^a-zA-Z0-9_-]/g, '_')}`, capabilityId: rule.capabilityId, resourceFamily: rule.resourceFamily,
          logicalResourceId: tfRes.address, resourceType: tfMap[tfRes.type] ?? tfRes.type, targetRoleId: 'execution_role',
          providerActions: [...rule.createAndUpdateActions], verificationActions: [...rule.verifyActions], rollbackActions: [...rule.rollbackActions],
          resourceArns: rule.arnBuilder({ partition, region: input.region, accountId: input.accountId, projectSlug: input.projectSlug, environment: input.environment, logicalId: tfRes.address, properties: tfRes.values ?? {} }),
        });
      }
    }

    // Container discovery APIs are account/region inventory operations. Keep their
    // Resource="*" grants isolated to read-only actions; never merge them with mutations.
    if (operations.some((operation) => operation.resourceFamily.startsWith('container.'))) {
      capabilitySet.add('cap.workload.runtime_compute_data');
      familySet.add('container.discovery');
      operations.push(
        {
          operationId: 'op-ecr-discovery', capabilityId: 'cap.workload.runtime_compute_data',
          resourceFamily: 'container.discovery', logicalResourceId: 'ECRRepositoryInventory',
          resourceType: 'AWS::ECR::Repository::Discovery', targetRoleId: 'iac_service_role',
          providerActions: [], verificationActions: ['ecr:DescribeRepositories'],
          rollbackActions: [], resourceArns: ['*'],
          conditions: { StringEquals: { 'aws:RequestedRegion': input.region } },
        },
        {
          operationId: 'op-ecs-discovery', capabilityId: 'cap.workload.runtime_compute_data',
          resourceFamily: 'container.discovery', logicalResourceId: 'ECSClusterInventory',
          resourceType: 'AWS::ECS::Cluster::Discovery', targetRoleId: 'iac_service_role',
          providerActions: [], verificationActions: ['ecs:ListClusters'],
          rollbackActions: [], resourceArns: ['*'],
          conditions: { StringEquals: { 'aws:RequestedRegion': input.region } },
        },
      );
    }

    for (const dnsOp of input.dnsOperations ?? []) {
      const hasUnresolved =
        /\{\{.*\}\}/.test(dnsOp.hostedZoneId) ||
        /\{\{.*\}\}/.test(dnsOp.recordName) ||
        dnsOp.hostedZoneId.includes('*') ||
        dnsOp.recordName.includes('*');
      if (hasUnresolved) {
        unmappedResourceTypes.push(`UNRESOLVED_ROUTE53_SCOPE:${dnsOp.hostedZoneId}:${dnsOp.recordName}`);
        continue;
      }
      capabilitySet.add('cap.dns.route53_records'); familySet.add('dns.route53_record');
      const opSlug = `${dnsOp.hostedZoneId}-${dnsOp.recordName.replace(/[^a-zA-Z0-9]/g, '-')}`;
      const normalizedNames = dnsOp.normalizedRecordNames?.length
        ? dnsOp.normalizedRecordNames
        : [dnsOp.recordName.toLowerCase().replace(/\.$/, '')];
      const recordTypes = dnsOp.recordTypes?.length ? dnsOp.recordTypes : [dnsOp.recordType];
      const changeActions = dnsOp.allowedChangeActions?.length ? dnsOp.allowedChangeActions : [dnsOp.action];
      operations.push(
        {
          operationId: `op-r53-read-${opSlug}`, capabilityId: 'cap.dns.route53_records',
          resourceFamily: 'dns.route53_record', logicalResourceId: `${dnsOp.recordName}:${dnsOp.recordType}:read`, resourceType: 'AWS::Route53::HostedZone',
          targetRoleId: 'dns_certificate_role', providerActions: [],
          verificationActions: ['route53:GetHostedZone', 'route53:ListResourceRecordSets'],
          rollbackActions: [],
          resourceArns: [`arn:${partition}:route53:::hostedzone/${dnsOp.hostedZoneId}`],
        },
        {
          operationId: `op-r53-change-${opSlug}`, capabilityId: 'cap.dns.route53_records',
          resourceFamily: 'dns.route53_record', logicalResourceId: `${dnsOp.recordName}:${dnsOp.recordType}`, resourceType: 'AWS::Route53::RecordSet',
          targetRoleId: 'dns_certificate_role', providerActions: ['route53:ChangeResourceRecordSets'],
          verificationActions: [],
          rollbackActions: ['route53:ChangeResourceRecordSets'],
          resourceArns: [`arn:${partition}:route53:::hostedzone/${dnsOp.hostedZoneId}`],
          conditions: {
            'ForAllValues:StringEquals': {
              'route53:ChangeResourceRecordSetsNormalizedRecordNames': normalizedNames,
              'route53:ChangeResourceRecordSetsRecordTypes': recordTypes,
              'route53:ChangeResourceRecordSetsActions': changeActions,
            },
          },
        },
        {
          operationId: `op-r53-poll-${opSlug}`, capabilityId: 'cap.dns.route53_records',
          resourceFamily: 'dns.route53_record', logicalResourceId: `${dnsOp.recordName}:${dnsOp.recordType}:poll`, resourceType: 'AWS::Route53::Change',
          targetRoleId: 'dns_certificate_role', providerActions: [],
          verificationActions: ['route53:GetChange'],
          rollbackActions: [],
          resourceArns: [`arn:${partition}:route53:::change/*`],
        },
      );
    }

    for (const ssmOp of input.ssmOperations ?? []) {
      const hasUnresolved =
        !ssmOp.instanceId ||
        !ssmOp.documentArn ||
        /\{\{.*\}\}/.test(ssmOp.instanceId) ||
        /\{\{.*\}\}/.test(ssmOp.documentArn) ||
        ssmOp.instanceId.includes('*') ||
        ssmOp.documentArn.includes('*') ||
        (ssmOp.requiresCommandDigestApproval !== false && !ssmOp.commandDigestSha256);
      if (hasUnresolved) {
        unmappedResourceTypes.push(`UNRESOLVED_SSM_SCOPE:${ssmOp.instanceId || 'missing'}`);
        continue;
      }
      capabilitySet.add('cap.host.ssm_run_command');
      familySet.add('host.ssm_run_command');
      const ssmSlug = (ssmOp.operationId ?? ssmOp.instanceId).replace(/[^a-zA-Z0-9-]/g, '-');
      operations.push(
        {
          operationId: `op-ssm-send-${ssmSlug}`, capabilityId: 'cap.host.ssm_run_command',
          resourceFamily: 'host.ssm_run_command', logicalResourceId: ssmOp.instanceId, resourceType: 'AWS::SSM::SendCommand',
          targetRoleId: 'execution_role', providerActions: ['ssm:SendCommand'],
          verificationActions: [], rollbackActions: ['ssm:SendCommand'],
          resourceArns: [
            `arn:${partition}:ec2:${input.region}:${input.accountId}:instance/${ssmOp.instanceId}`,
            ssmOp.documentArn,
          ],
        },
        {
          operationId: `op-ssm-read-${ssmSlug}`, capabilityId: 'cap.host.ssm_run_command',
          resourceFamily: 'host.ssm_run_command', logicalResourceId: `${ssmOp.instanceId}:invocation`, resourceType: 'AWS::SSM::CommandInvocation',
          targetRoleId: 'execution_role', providerActions: [],
          verificationActions: ['ssm:GetCommandInvocation'], rollbackActions: [],
          resourceArns: ['*'],
        },
      );
    }

    for (const provOp of input.providerOperations ?? []) {
      if (!provOp.providerActions.length && !provOp.verificationActions.length) {
        unmappedResourceTypes.push(`UNMAPPED_PROVIDER_OP:${provOp.operationId}`);
        continue;
      }
      capabilitySet.add(provOp.capabilityId);
      familySet.add(provOp.resourceFamily);
      operations.push({ ...provOp });
    }

    if (input.cloudFrontDistribution) {
      capabilitySet.add('cap.cdn.cloudfront_distribution'); familySet.add('cdn.cloudfront_distribution');
      const cfArns = [`arn:${partition}:cloudfront::${input.accountId}:distribution/*`, `arn:${partition}:cloudfront::${input.accountId}:origin-access-control/*`];
      if (input.cloudFrontDistribution.viewerCertificateArn) cfArns.push(input.cloudFrontDistribution.viewerCertificateArn);
      operations.push({
        operationId: `op-cf-${input.cloudFrontDistribution.distributionId ?? 'new-distribution'}`, capabilityId: 'cap.cdn.cloudfront_distribution',
        resourceFamily: 'cdn.cloudfront_distribution', logicalResourceId: input.cloudFrontDistribution.distributionId ?? 'CloudFrontDistribution',
        resourceType: 'AWS::CloudFront::Distribution', targetRoleId: 'execution_role',
        providerActions: ['cloudfront:CreateDistributionWithTags', 'cloudfront:UpdateDistribution', 'cloudfront:TagResource', 'cloudfront:CreateOriginAccessControl', 'cloudfront:UpdateOriginAccessControl', 'cloudfront:CreateInvalidation', 'acm:DescribeCertificate', 'acm:GetCertificate'],
        verificationActions: ['cloudfront:GetDistribution', 'cloudfront:GetDistributionConfig', 'cloudfront:ListDistributions', 'cloudfront:GetOriginAccessControl', 'cloudfront:GetInvalidation'],
        rollbackActions: ['cloudfront:UpdateDistribution', 'cloudfront:DeleteDistribution'], resourceArns: cfArns,
      });
    }

    const resourceNameIntents: NonNullable<PlanOperationGraphResult['resourceNameIntents']> = [];
    try {
      const namingCatalogPath = path.join(UniversalBootstrapRuntime.resolveRepositoryRoot(input.customRootDir), '.governance/platform/bootstrap/resource-naming-profile-catalog.json');
      if (!fs.existsSync(namingCatalogPath)) throw new Error('RESOURCE_NAMING_PROFILE_CATALOG_MISSING');
      const namingCatalog = JSON.parse(fs.readFileSync(namingCatalogPath, 'utf8')) as {
        authority?: string;
        profiles?: Array<ResourceNameProfile & { nameAuthority?: string; immutableAfterCreate?: boolean }>;
        resourceNameExemptions?: Array<{ provider: string; resourceType: string; authority: 'PROVIDER_GENERATED' | 'CALLER_APPROVED_DOMAIN' | 'EXTERNAL_PREEXISTING_RESOURCE' | 'NON_RESOURCE_OPERATION'; reason: string }>;
      };
      if (
        namingCatalog.authority !== 'ugondu-deployer' ||
        !Array.isArray(namingCatalog.profiles) ||
        namingCatalog.profiles.length === 0 ||
        namingCatalog.profiles.some(profile =>
          profile.nameAuthority !== 'DEPLOYER_ASSIGNED' || profile.immutableAfterCreate !== true
        ) ||
        !Array.isArray(namingCatalog.resourceNameExemptions)
      ) {
        throw new Error('RESOURCE_NAMING_AUTHORITY_INVALID');
      }
      for (const operation of operations) {
        const matches = namingCatalog.profiles.filter((item) => item.provider === provider && item.resourceType === operation.resourceType);
        const exemptions = namingCatalog.resourceNameExemptions.filter((item) => item.provider === provider && item.resourceType === operation.resourceType);
        if (matches.length > 1 || exemptions.length > 1 || (matches.length === 1 && exemptions.length === 1)) {
          throw new Error(`RESOURCE_NAMING_PROFILE_AMBIGUOUS:${provider}:${operation.resourceType}`);
        }
        const profile = matches[0];
        if (!profile) {
          const exemption = exemptions[0];
          if (
            exemption &&
            ['PROVIDER_GENERATED', 'CALLER_APPROVED_DOMAIN', 'EXTERNAL_PREEXISTING_RESOURCE', 'NON_RESOURCE_OPERATION'].includes(exemption.authority) &&
            typeof exemption.reason === 'string' && exemption.reason.trim().length > 0
          ) continue;
          unmappedResourceTypes.push(`RESOURCE_NAMING_PROFILE_MISSING:${provider}:${operation.resourceType}`);
          continue;
        }
        const request = {
          organizationNamespace: input.namingNamespace ?? 'airroofers',
          productSlug: input.projectSlug,
          environment: input.environment,
          provider,
          accountOrTenantId: input.accountId,
          partitionOrCloud: partition,
          regionOrLocation: input.region,
          parentScope: operation.resourceArns[1] ?? operation.resourceFamily,
          resourceType: operation.resourceType,
          logicalResourceId: operation.logicalResourceId,
          deploymentKey: input.transactionId,
          profile,
        };
        resourceNameIntents.push({ profileId: profile.profileId, request, candidate: ResourceNamingStrategy.createCandidate(request) });
      }
    } catch (error) {
      unmappedResourceTypes.push(error instanceof Error ? error.message : 'RESOURCE_NAMING_PLAN_FAILED');
    }
    const planDigest = computePlanDigest({ provider, accountId: input.accountId, region: input.region, environment: input.environment, projectSlug: input.projectSlug, transactionId: input.transactionId, operations, resourceNameIntents, unmappedResourceTypes });
    if (unmappedResourceTypes.length > 0) {
      return {
        status: 'AUTHORITY_GAP', exitCode: 1, provider, accountId: input.accountId, partition, region: input.region,
        environment: input.environment, projectSlug: input.projectSlug, transactionId: input.transactionId, planDigest,
        capabilityIds: Array.from(capabilitySet), resourceFamilies: Array.from(familySet), operations, resourceNameIntents,
        authorityGap: buildAuthorityGapDiagnosis({
          rootCauseCategory: 'UNMAPPED_PLAN_OPERATION', callerPrincipalArn: input.callerPrincipalArn,
          targetAccountId: input.accountId, targetRegion: input.region, targetRoleId: 'execution_role',
          targetRoleArn: input.executionRoleArn, deniedActions: [], affectedResourceArns: [], unmappedResourceTypes, planDigest,
        }),
      };
    }

    return {
      status: 'READY', exitCode: 0, provider, accountId: input.accountId, partition, region: input.region,
      environment: input.environment, projectSlug: input.projectSlug, transactionId: input.transactionId, planDigest,
      capabilityIds: Array.from(capabilitySet), resourceFamilies: Array.from(familySet), operations, resourceNameIntents,
    };
  }

  public static applyNameReservationsToPlan(
    graph: PlanOperationGraphResult,
    receipts: ResourceNameReservationReceipt[],
  ): PlanOperationGraphResult {
    if (graph.status !== 'READY') throw new Error('AUTHORITY_GAP');
    const intents = graph.resourceNameIntents ?? [];
    if (receipts.length !== intents.length) throw new Error('RESOURCE_NAME_RESERVATION_SET_INCOMPLETE');
    const updated = intents.map((intent) => {
      const receipt = receipts.find((item) => item.ownerKey === intent.candidate.ownerKey);
      if (!receipt) throw new Error(`RESOURCE_NAME_RESERVATION_MISSING:${intent.candidate.ownerKey}`);
      ResourceNamingStrategy.assertReservationMatches(receipt, intent.request);
      return { ...intent, candidate: { candidate: receipt.candidate, scopeKey: receipt.scopeKey, ownerKey: receipt.ownerKey, identityDigest: receipt.identityDigest, collisionAttempt: receipt.collisionAttempt } };
    });
    const reservedRoleArns = graph.provider === 'aws'
      ? updated
          .filter((item) => item.request.resourceType === 'AWS::IAM::Role')
          .map((item) => `arn:${graph.partition}:iam::${graph.accountId}:role/${item.candidate.candidate}`)
      : [];
    const reservedClusterName = graph.provider === 'aws'
      ? updated.find((item) => item.request.resourceType === 'AWS::ECS::Cluster')?.candidate.candidate
      : undefined;
    const bindAwsPhysicalArns = (resourceType: string, physicalName: string, fallback: string[]): string[] => {
      if (graph.provider !== 'aws') return fallback;
      const p = graph.partition, r = graph.region, a = graph.accountId;
      switch (resourceType) {
        case 'AWS::CloudFormation::Stack': return [`arn:${p}:cloudformation:${r}:${a}:stack/${physicalName}/*`];
        case 'AWS::S3::Bucket': return [`arn:${p}:s3:::${physicalName}`];
        case 'AWS::IAM::Role': return [`arn:${p}:iam::${a}:role/${physicalName}`];
        case 'AWS::IAM::InstanceProfile': return [`arn:${p}:iam::${a}:instance-profile/${physicalName}`, ...(reservedRoleArns.length ? reservedRoleArns : [`arn:${p}:iam::${a}:role/*`])];
        case 'AWS::ECR::Repository': return [`arn:${p}:ecr:${r}:${a}:repository/${physicalName}`];
        case 'AWS::ECS::Cluster': return [`arn:${p}:ecs:${r}:${a}:cluster/${physicalName}`];
        case 'AWS::ECS::Service': return reservedClusterName ? [`arn:${p}:ecs:${r}:${a}:service/${reservedClusterName}/${physicalName}`, `arn:${p}:ecs:${r}:${a}:cluster/${reservedClusterName}`] : [`arn:${p}:ecs:${r}:${a}:service/*/${physicalName}`, `arn:${p}:ecs:${r}:${a}:cluster/*`];
        case 'AWS::ECS::TaskDefinition': return [`arn:${p}:ecs:${r}:${a}:task-definition/${physicalName}:*`];
        case 'AWS::RDS::DBInstance': return [`arn:${p}:rds:${r}:${a}:db:${physicalName}`, `arn:${p}:rds:${r}:${a}:subgrp:*`, `arn:${p}:rds:${r}:${a}:secgrp:*`];
        case 'AWS::RDS::DBSubnetGroup': return [`arn:${p}:rds:${r}:${a}:subgrp:${physicalName}`];
        case 'AWS::Logs::LogGroup': return [`arn:${p}:logs:${r}:${a}:log-group:${physicalName}`, `arn:${p}:logs:${r}:${a}:log-group:${physicalName}:*`];
        case 'AWS::Budgets::Budget': return [`arn:${p}:budgets::${a}:budget/${physicalName}`];
        case 'AWS::DynamoDB::Table': return [`arn:${p}:dynamodb:${r}:${a}:table/${physicalName}`];
        case 'AWS::KMS::Alias': return [`arn:${p}:kms:${r}:${a}:alias/${physicalName.replace(/^alias\//, '')}`];
        case 'AWS::IAM::ManagedPolicy': return [`arn:${p}:iam::${a}:policy/${physicalName}`];
        default: return fallback;
      }
    };
    const operations = graph.operations.map((operation) => {
      const intent = updated.find((item) => item.request.resourceType === operation.resourceType && item.request.logicalResourceId === operation.logicalResourceId);
      const boundPassRole = operation.passRoleTargetArn && reservedRoleArns.length === 1 && operation.passRoleTargetArn.endsWith(':*') === false && operation.passRoleTargetArn.includes('*')
        ? reservedRoleArns[0]
        : operation.passRoleTargetArn;
      if (!intent) return boundPassRole !== operation.passRoleTargetArn ? { ...operation, passRoleTargetArn: boundPassRole } : operation;
      const physicalName = intent.candidate.candidate;
      return {
        ...operation,
        deployerPhysicalName: physicalName,
        resourceArns: bindAwsPhysicalArns(operation.resourceType, physicalName, operation.resourceArns),
        ...(boundPassRole !== operation.passRoleTargetArn ? { passRoleTargetArn: boundPassRole } : {}),
      };
    });
    const resourceNameBindings = updated.map((intent) => ({
      profileId: intent.profileId,
      resourceType: intent.request.resourceType,
      logicalResourceId: intent.request.logicalResourceId,
      physicalName: intent.candidate.candidate,
      uniquenessScope: intent.request.profile.uniquenessScope,
    }));
    const planDigest = computePlanDigest({
      provider: graph.provider, accountId: graph.accountId, partition: graph.partition, region: graph.region,
      environment: graph.environment, projectSlug: graph.projectSlug, transactionId: graph.transactionId,
      operations, resourceNameIntents: updated, resourceNameBindings,
    });
    return { ...graph, operations, planDigest, resourceNameIntents: updated, resourceNameReservations: receipts, resourceNameBindings };
  }

  public static async recompilePlanAfterProviderNameConflict(input: {
    graph: PlanOperationGraphResult;
    conflictedResourceType: string;
    conflictedLogicalResourceId: string;
    ownershipVerifiedNegative: boolean;
    registry: ResourceNameRegistryPort;
    roleArns?: Partial<Record<LogicalBootstrapRoleId, string>>;
    maxCollisionAttempts?: number;
  }): Promise<{
    previousCandidate: string;
    tombstoned: true;
    nextReceipt: ResourceNameReservationReceipt;
    recompiledGraph: PlanOperationGraphResult;
    rolePolicyPacks: PlanBoundPolicyPack[];
  }> {
    if (input.graph.status !== 'READY') throw new Error('AUTHORITY_GAP');
    if (input.ownershipVerifiedNegative !== true) {
      throw new Error('PROVIDER_CONFLICT_OWNERSHIP_READBACK_REQUIRED');
    }
    const maxAttempts = input.maxCollisionAttempts ?? 8;
    if (!Number.isInteger(maxAttempts) || maxAttempts < 2 || maxAttempts > 32) {
      throw new Error('RESOURCE_NAME_COLLISION_LIMIT_INVALID');
    }
    const intents = input.graph.resourceNameIntents ?? [];
    const receipts = input.graph.resourceNameReservations ?? [];
    const targetIntent = intents.find(
      (item) =>
        item.request.resourceType === input.conflictedResourceType &&
        item.request.logicalResourceId === input.conflictedLogicalResourceId,
    );
    if (!targetIntent) {
      throw new Error(`PROVIDER_CONFLICT_INTENT_NOT_FOUND:${input.conflictedResourceType}:${input.conflictedLogicalResourceId}`);
    }
    const currentReceipt = receipts.find((item) => item.ownerKey === targetIntent.candidate.ownerKey);
    if (!currentReceipt) {
      throw new Error(`PROVIDER_CONFLICT_RESERVATION_MISSING:${targetIntent.candidate.ownerKey}`);
    }
    if (!input.registry.abortReservation) {
      throw new Error('RESOURCE_NAME_ABORT_NOT_SUPPORTED');
    }
    const abortOutcome = await input.registry.abortReservation(
      currentReceipt.scopeKey,
      currentReceipt.candidate,
      currentReceipt.ownerKey,
    );
    if (!abortOutcome.released) {
      throw new Error(`RESOURCE_NAME_ABORT_FAILED:${currentReceipt.candidate}`);
    }

    let nextReceipt: ResourceNameReservationReceipt | undefined;
    for (let attempt = currentReceipt.collisionAttempt + 1; attempt < maxAttempts; attempt += 1) {
      const candidate = ResourceNamingStrategy.createCandidate(targetIntent.request, attempt);
      const reserved = await input.registry.reserveName(candidate);
      if (reserved.status === 'COLLISION') continue;
      if (!reserved.reservationId) throw new Error('RESOURCE_NAME_RESERVATION_ID_MISSING');
      const receiptDigest = crypto
        .createHash('sha256')
        .update(JSON.stringify({ ...candidate, status: reserved.status, reservationId: reserved.reservationId }), 'utf8')
        .digest('hex');
      nextReceipt = {
        ...candidate,
        status: reserved.status,
        reservationId: reserved.reservationId,
        receiptDigest,
      };
      break;
    }
    if (!nextReceipt) {
      throw new Error('RESOURCE_NAME_COLLISION_BUDGET_EXHAUSTED');
    }

    const updatedReceipts = receipts.map((item) =>
      item.ownerKey === currentReceipt.ownerKey ? nextReceipt! : item,
    );
    const recompiledGraph = UniversalBootstrapRuntime.applyNameReservationsToPlan(input.graph, updatedReceipts);
    if (recompiledGraph.planDigest === input.graph.planDigest) {
      throw new Error('PROVIDER_CONFLICT_PLAN_DIGEST_UNCHANGED');
    }

    const rolePolicyPacks: PlanBoundPolicyPack[] = [];
    if (input.roleArns && recompiledGraph.provider === 'aws') {
      const mutatingRoles = Array.from(
        new Set(
          recompiledGraph.operations
            .map((op) => op.targetRoleId)
            .filter((roleId) => roleId !== 'runner_base' && roleId !== 'observer_verifier'),
        ),
      );
      for (const roleId of mutatingRoles) {
        const targetRoleArn = input.roleArns[roleId];
        if (!targetRoleArn) throw new Error(`MISSING_TARGET_ROLE_ARN:${roleId}`);
        rolePolicyPacks.push(
          UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
            graph: recompiledGraph,
            roleId,
            targetRoleArn,
          }),
        );
      }
    }

    return {
      previousCandidate: currentReceipt.candidate,
      tombstoned: true,
      nextReceipt,
      recompiledGraph,
      rolePolicyPacks,
    };
  }

  public static generatePlanBoundPolicyPack(input: {
    graph: PlanOperationGraphResult; roleId?: LogicalBootstrapRoleId; targetRoleArn: string;
    policyPackId?: string; version?: string; sessionLimitSeconds?: number; maxManagedPolicySizeChars?: number;
  }): PlanBoundPolicyPack {
    if (input.graph.status !== 'READY') throw new Error('AUTHORITY_GAP');
    const roleId: LogicalBootstrapRoleId = input.roleId ?? 'execution_role';
    if (roleId === 'runner_base' || roleId === 'observer_verifier') throw new Error('PROHIBITED_MUTATION_ROLE_BINDING');

    const roleOperations = input.graph.operations.filter((operation) => operation.targetRoleId === roleId);
    if (roleOperations.length === 0) throw new Error(`NO_OPERATIONS_FOR_ROLE:${roleId}`);
    const statements: Array<Record<string, unknown>> = [];
    for (let i = 0; i < roleOperations.length; i++) {
      const op = roleOperations[i], sidBase = op.operationId.replace(/[^a-zA-Z0-9]/g, '');
      const stmt: Record<string, unknown> = {
        Sid: `Allow${sidBase}${i + 1}`.slice(0, 64), Effect: 'Allow',
        Action: Array.from(new Set([...op.providerActions, ...op.verificationActions, ...op.rollbackActions])),
        Resource: op.resourceArns,
      };
      if (op.conditions && Object.keys(op.conditions).length > 0) stmt.Condition = op.conditions;
      statements.push(stmt);
      if (op.passRoleTargetArn && op.passRoleService) {
        statements.push({
          Sid: `PassRole${sidBase}${i + 1}`.slice(0, 64), Effect: 'Allow', Action: ['iam:PassRole'],
          Resource: [op.passRoleTargetArn], Condition: { StringEquals: { 'iam:PassedToService': op.passRoleService } },
        });
      }
    }

    const maxChars = input.maxManagedPolicySizeChars ?? 6144;
    const policyDocuments: PlanBoundPolicyPack['policy_documents'] = [];
    let currentBatch: Array<Record<string, unknown>> = [], partIndex = 1;
    const flushBatch = (batch: Array<Record<string, unknown>>, idx: number): void => {
      if (batch.length === 0) return;
      const doc = { Version: '2012-10-17' as const, Statement: batch };
      const compact = JSON.stringify(doc);
      policyDocuments.push({
        policy_name: `UgonduPlanPack-${input.graph.projectSlug}-${input.graph.environment}-${roleId}-P${idx}`,
        format: 'aws-iam-json-2012-10-17', document: doc,
        digest: crypto.createHash('sha256').update(compact, 'utf8').digest('hex'), compact_char_length: compact.length,
      });
    };
    for (const stmt of statements) {
      if (JSON.stringify({ Version: '2012-10-17', Statement: [...currentBatch, stmt] }).length > maxChars && currentBatch.length > 0) {
        flushBatch(currentBatch, partIndex++); currentBatch = [stmt];
      } else currentBatch.push(stmt);
    }
    flushBatch(currentBatch, partIndex);

    const nowIso = new Date().toISOString();
    const pack: PlanBoundPolicyPack = {
      policy_pack_id: input.policyPackId ?? `ugondu.plan-pack.${input.graph.projectSlug}.${input.graph.environment}.${roleId}`,
      version: input.version ?? '1.0.0', provider: input.graph.provider,
      capability_ids: Array.from(new Set(roleOperations.map((operation) => operation.capabilityId))),
      role_id: roleId,
      target_scope: {
        tenant_or_account_or_project: input.graph.accountId, partition_or_cloud: input.graph.partition,
        region_or_location: input.graph.region, environment: input.graph.environment,
        resource_families: Array.from(new Set(roleOperations.map((operation) => operation.resourceFamily))),
        resource_names_or_tags: [`UgonduTransactionId=${input.graph.transactionId}`, `Project=${input.graph.projectSlug}`, ...Array.from(new Set(roleOperations.filter((operation) => Boolean(operation.deployerPhysicalName)).map((operation) => `PhysicalName=${operation.deployerPhysicalName}`)))],
        operation_ids: roleOperations.map((operation) => operation.operationId), identity_ids: [input.targetRoleArn],
        network_or_namespace_scope_when_applicable: input.graph.region,
      },
      plan_digest: input.graph.planDigest, generated_at: nowIso, expires_at_or_session_limit: input.sessionLimitSeconds ?? 3600,
      policy_documents: policyDocuments,
      validation_receipts: [
        { stage: 'derive', status: 'PASS', checked_at: nowIso, detail: `Derived ${roleOperations.length} scoped operations for ${roleId}` },
        { stage: 'constrain', status: 'PASS', checked_at: nowIso, detail: 'Enforced account, region, resource ARN, and iam:PassRole conditions' },
        { stage: 'render', status: 'PASS', checked_at: nowIso, detail: `Rendered ${policyDocuments.length} policy document(s)` },
      ],
      approval_requirements: [{ gate_id: 'GATE_PLAN_DIGEST_APPROVAL', required: true, reason: 'IAM mutations require plan digest approval' }],
      rollback_strategy: { mode: 'DETERMINISTIC_REVERSE_DEPENDENCY_COMPENSATION', steps: ['Detach or revert newly created policy versions on failure'] },
      approval_record: null,
    };

    const validation = validatePolicyPackAgainstContract(pack);
    if (!validation.valid) throw new Error(`POLICY_PACK_VALIDATION_FAILED:${validation.violations.join('|')}`);
    pack.validation_receipts.push({ stage: 'validate', status: 'PASS', checked_at: nowIso, detail: 'Validated against policy-pack contract' });
    return pack;
  }

  public static validatePolicyPackAgainstContract(pack: PlanBoundPolicyPack): PolicyPackContractValidationResult {
    return validatePolicyPackAgainstContract(pack);
  }

  public static diagnoseBootstrapDenial(input: {
    rawErrorMessage: string; callerPrincipalArn: string; targetAccountId: string; targetRegion: string;
    targetRoleId?: LogicalBootstrapRoleId; targetRoleArn: string; deniedActions: string[];
    affectedResourceArns: string[]; planDigest: string;
  }): AuthorityGapDiagnosis {
    const msg = input.rawErrorMessage || '';
    let rootCauseCategory: DenialRootCauseCategory = 'IDENTITY_POLICY_MISSING';
    if (/service control policy|SCP/i.test(msg)) rootCauseCategory = 'SCP_DENY';
    else if (/permissions boundary/i.test(msg)) rootCauseCategory = 'PERMISSIONS_BOUNDARY_DENY';
    else if (/session policy/i.test(msg)) rootCauseCategory = 'SESSION_POLICY_DENY';
    else if (/explicit deny/i.test(msg)) rootCauseCategory = 'EXPLICIT_DENY_POLICY';
    else if (/sts:AssumeRole|trust policy/i.test(msg)) rootCauseCategory = 'TRUST_POLICY_DENY';
    else if (/resource-based policy/i.test(msg)) rootCauseCategory = 'RESOURCE_POLICY_DENY';
    else if (/kms:|key policy/i.test(msg)) rootCauseCategory = 'KMS_KEY_POLICY_DENY';
    else if (/iam:PassRole/i.test(msg) || input.deniedActions.includes('iam:PassRole')) rootCauseCategory = 'MISSING_PASS_ROLE';
    else if (/CreateServiceLinkedRole|AWSServiceRoleFor/i.test(msg) || input.deniedActions.includes('iam:CreateServiceLinkedRole')) rootCauseCategory = 'MISSING_SERVICE_LINKED_ROLE';
    else if (/wrong account|region mismatch|us-east-1/i.test(msg)) rootCauseCategory = 'WRONG_ACCOUNT_OR_REGION';

    return buildAuthorityGapDiagnosis({
      rootCauseCategory, callerPrincipalArn: input.callerPrincipalArn, targetAccountId: input.targetAccountId,
      targetRegion: input.targetRegion, targetRoleId: input.targetRoleId ?? 'execution_role',
      targetRoleArn: input.targetRoleArn, deniedActions: input.deniedActions,
      affectedResourceArns: input.affectedResourceArns, unmappedResourceTypes: [], planDigest: input.planDigest, rawDetail: msg,
    });
  }

  public static resolveUniversalCapabilityAccess(
    capabilityId: string, edition: UniversalEditionTier, customRootDir?: string
  ): {
    capabilityId: string; edition: UniversalEditionTier; supported: boolean;
    deliveryMode: 'AUTONOMOUS_OR_DELEGATED' | 'GUIDED_OPERATOR_HANDOFF'; description: string;
    requiredRoles: LogicalBootstrapRoleId[]; stages: UniversalBootstrapLifecycleStage[];
    governingPoliciesUrl: string; entitlementAuthority: string;
  } {
    const gov = UniversalBootstrapRuntime.loadUniversalBootstrapBundle(customRootDir);
    const awsCaps = (gov.capabilities.providers?.aws?.capabilities ?? {}) as Record<string, unknown>;
    const normalizedKey = capabilityId.replace(/^cap\.(iac|dns|tls|cdn|bootstrap|workload|host)\./, '');
    const aliasMap: Record<string, string> = {
      cloudformation_stack: 'cloudformation',
      terraform_workspace: 'terraform',
      route53_records: 'route53',
      acm_certificate: 'acm',
      cloudfront_distribution: 'cloudfront',
      ssm_run_command: 'systems_manager',
      policy_synthesis: 'iam_bootstrap',
      runtime_compute_data: 'workload_services',
    };
    const resolvedKey = awsCaps[normalizedKey] ? normalizedKey : aliasMap[normalizedKey];
    if (!resolvedKey || !awsCaps[resolvedKey]) {
      throw new Error('UNKNOWN_BOOTSTRAP_CAPABILITY');
    }
    const includesList = gov.capabilities.editions[edition]?.includes ?? [];
    return {
      capabilityId, edition, supported: includesList.length > 0,
      deliveryMode: edition === 'community' ? 'GUIDED_OPERATOR_HANDOFF' : 'AUTONOMOUS_OR_DELEGATED',
      description: includesList.join(', '), requiredRoles: ['runner_base', 'execution_role', 'observer_verifier'],
      stages: [...UNIVERSAL_BOOTSTRAP_LIFECYCLE_STAGES],
      governingPoliciesUrl: gov.capabilities.governance.legal_policy_authority,
      entitlementAuthority: gov.capabilities.governance.entitlement_authority,
    };
  }

  public static computeBundleArtifactManifestDigest(customRootDir?: string): {
    bundleSha256: string;
    artifactDigests: Array<{ path: string; sha256: string }>;
    manifestDigest: string;
  } {
    const rootDir = UniversalBootstrapRuntime.resolveRepositoryRoot(customRootDir);
    const bundleRaw = fs.readFileSync(path.join(rootDir, '.governance/platform/bootstrap/universal-bootstrap-bundle.json'), 'utf8');
    const bundle = JSON.parse(bundleRaw) as UniversalBootstrapBundleManifest;
    const bundleSha256 = crypto.createHash('sha256').update(bundleRaw, 'utf8').digest('hex');
    const artifactDigests = bundle.required_package_contents
      .filter((item) => item.required)
      .map((item) => {
        const content = fs.readFileSync(path.join(rootDir, item.path));
        return { path: item.path, sha256: crypto.createHash('sha256').update(content).digest('hex') };
      })
      .sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));
    const manifestDigest = computePlanDigest({ bundleSha256, artifactDigests });
    return { bundleSha256, artifactDigests, manifestDigest };
  }

  public static verifyDetachedBundleSignature(input: {
    signatureBase64: string;
    publicKeyPem: string;
    algorithm?: 'RSASSA_PSS_SHA_256' | 'ED25519';
    customRootDir?: string;
  }): { valid: boolean; manifestDigest: string; reason?: string } {
    if (!input.signatureBase64?.trim() || !input.publicKeyPem?.trim()) {
      return { valid: false, manifestDigest: '', reason: 'BUNDLE_SIGNATURE_MISSING' };
    }
    const { manifestDigest } = UniversalBootstrapRuntime.computeBundleArtifactManifestDigest(input.customRootDir);
    try {
      const alg = input.algorithm ?? 'RSASSA_PSS_SHA_256';
      const sigBuf = Buffer.from(input.signatureBase64, 'base64');
      const ok =
        alg === 'ED25519'
          ? crypto.verify(null, Buffer.from(manifestDigest, 'utf8'), input.publicKeyPem, sigBuf)
          : crypto.verify(
              'sha256',
              Buffer.from(manifestDigest, 'utf8'),
              { key: input.publicKeyPem, padding: crypto.constants.RSA_PKCS1_PSS_PADDING, saltLength: 32 },
              sigBuf,
            );
      return ok ? { valid: true, manifestDigest } : { valid: false, manifestDigest, reason: 'BUNDLE_SIGNATURE_INVALID' };
    } catch (err: unknown) {
      return { valid: false, manifestDigest, reason: err instanceof Error ? err.message : 'BUNDLE_SIGNATURE_VERIFY_ERROR' };
    }
  }
}
