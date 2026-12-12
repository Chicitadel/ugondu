/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Capabilities / Normal Deployer Plan & ARN Binding Tests
 * File           : normal-deployer-plan-binding.spec.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika UJOMOR / Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU (RCS Paris 943 432 534)
 * Created Date   : 2026-12-12
 * Classification : ENTERPRISE
 *
 * Governance     : Corporate Policy Governed (https://policies.airroofers.eu)
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { ResourceNamingStrategy, UniversalBootstrapRuntime } from '../continuity';

describe('Normal Deployer Reserved Physical Name & Policy Pack Binding', () => {
  it('binds reserved DEPLOYER_ASSIGNED physical names directly into AWS operation ARNs and policy pack target_scope', async () => {
    const templateContent = JSON.stringify({
      AWSTemplateFormatVersion: '2010-09-09',
      Resources: {
        ArtifactBucket: { Type: 'AWS::S3::Bucket', Properties: {} },
        AppRepository: { Type: 'AWS::ECR::Repository', Properties: {} },
        AppCluster: { Type: 'AWS::ECS::Cluster', Properties: {} },
        AppService: { Type: 'AWS::ECS::Service', Properties: {} },
        WorkloadRole: { Type: 'AWS::IAM::Role', Properties: {} },
        WorkloadProfile: { Type: 'AWS::IAM::InstanceProfile', Properties: {} },
      },
    });

    const preGraph = UniversalBootstrapRuntime.derivePlanOperationGraph({
      customRootDir: UniversalBootstrapRuntime.resolveRepositoryRoot(),
      accountId: '971671216490',
      region: 'eu-west-3',
      environment: 'staging',
      namingNamespace: 'airroofers',
      projectSlug: 'akpati',
      transactionId: 'tx-normal-bind-001',
      callerPrincipalArn: 'arn:aws:iam::971671216490:user/UgonduPhysicalTest',
      executionRoleArn: 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
      iacServiceRoleArn: 'arn:aws:iam::971671216490:role/UgonduIacServiceRole',
      cloudFormationTemplateContent: templateContent,
    });
    expect(preGraph.status).toBe('READY');
    expect(preGraph.resourceNameIntents).toHaveLength(7);

    const receipts = await Promise.all(
      (preGraph.resourceNameIntents ?? []).map((intent) =>
        ResourceNamingStrategy.reserve(intent.request, {
          reserveName: async (candidate) => ({
            status: 'RESERVED',
            reservationId: `res-${candidate.identityDigest.slice(0, 12)}`,
          }),
        }),
      ),
    );

    const boundGraph = UniversalBootstrapRuntime.applyNameReservationsToPlan(preGraph, receipts);
    expect(boundGraph.planDigest).not.toBe(preGraph.planDigest);

    const s3Op = boundGraph.operations.find((op) => op.resourceType === 'AWS::S3::Bucket');
    const cfnOp = boundGraph.operations.find((op) => op.resourceType === 'AWS::CloudFormation::Stack');
    const ecrOp = boundGraph.operations.find((op) => op.resourceType === 'AWS::ECR::Repository');
    const clusterOp = boundGraph.operations.find((op) => op.resourceType === 'AWS::ECS::Cluster');
    const serviceOp = boundGraph.operations.find((op) => op.resourceType === 'AWS::ECS::Service');
    const roleOp = boundGraph.operations.find((op) => op.resourceType === 'AWS::IAM::Role');
    const profileOp = boundGraph.operations.find((op) => op.resourceType === 'AWS::IAM::InstanceProfile');

    expect(s3Op?.deployerPhysicalName).toMatch(/^ar-airroofers-akpati-staging-/);
    expect(s3Op?.resourceArns).toEqual([`arn:aws:s3:::${s3Op?.deployerPhysicalName}`]);
    expect(cfnOp?.resourceArns).toEqual([
      `arn:aws:cloudformation:eu-west-3:971671216490:stack/${cfnOp?.deployerPhysicalName}/*`,
    ]);
    expect(ecrOp?.resourceArns).toEqual([
      `arn:aws:ecr:eu-west-3:971671216490:repository/${ecrOp?.deployerPhysicalName}`,
    ]);
    expect(serviceOp?.resourceArns).toEqual([
      `arn:aws:ecs:eu-west-3:971671216490:service/${clusterOp?.deployerPhysicalName}/${serviceOp?.deployerPhysicalName}`,
      `arn:aws:ecs:eu-west-3:971671216490:cluster/${clusterOp?.deployerPhysicalName}`,
    ]);
    expect(profileOp?.resourceArns).toEqual([
      `arn:aws:iam::971671216490:instance-profile/${profileOp?.deployerPhysicalName}`,
      `arn:aws:iam::971671216490:role/${roleOp?.deployerPhysicalName}`,
    ]);

    const iacPack = UniversalBootstrapRuntime.generatePlanBoundPolicyPack({
      graph: boundGraph,
      roleId: 'iac_service_role',
      targetRoleArn: 'arn:aws:iam::971671216490:role/UgonduIacServiceRole',
    });
    expect(iacPack.target_scope.resource_names_or_tags).toContain(
      `PhysicalName=${s3Op?.deployerPhysicalName}`,
    );
    expect(
      JSON.stringify(iacPack.policy_documents),
    ).toContain(`arn:aws:s3:::${s3Op?.deployerPhysicalName}`);

    // Verify collision recompilation updates both physical name and policy-pack Resource ARN
    const recompiled = await UniversalBootstrapRuntime.recompilePlanAfterProviderNameConflict({
      graph: boundGraph,
      conflictedResourceType: 'AWS::S3::Bucket',
      conflictedLogicalResourceId: 'ArtifactBucket',
      ownershipVerifiedNegative: true,
      registry: {
        reserveName: async (candidate) => ({
          status: 'RESERVED',
          reservationId: `res-retry-${candidate.collisionAttempt}`,
        }),
        abortReservation: async () => ({ released: true }),
      },
      roleArns: {
        execution_role: 'arn:aws:iam::971671216490:role/UgonduExecutionRole',
        iac_service_role: 'arn:aws:iam::971671216490:role/UgonduIacServiceRole',
      },
    });
    expect(recompiled.nextReceipt.collisionAttempt).toBe(1);
    expect(recompiled.nextReceipt.candidate).not.toBe(s3Op?.deployerPhysicalName);
    const updatedIacPack = recompiled.rolePolicyPacks.find((p) => p.role_id === 'iac_service_role');
    expect(JSON.stringify(updatedIacPack?.policy_documents)).toContain(
      `arn:aws:s3:::${recompiled.nextReceipt.candidate}`,
    );
    expect(JSON.stringify(updatedIacPack?.policy_documents)).not.toContain(
      `arn:aws:s3:::${s3Op?.deployerPhysicalName}`,
    );
  });
});
