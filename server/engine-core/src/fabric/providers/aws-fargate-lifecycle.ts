/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Provider Fabric - Real AWS Fargate Lifecycle
 * File           : aws-fargate-lifecycle.ts
 * Version        : 1.0.0
 * Author         : Enterprise Architecture Council / Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-12-02
 * Last Modified  : 2026-12-02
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

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { __t, translateProviderError } from '@ugondu/shared';
import {
  EC2Client,
  DescribeVpcsCommand,
  DescribeSubnetsCommand,
  DescribeSecurityGroupsCommand
} from '@aws-sdk/client-ec2';
import {
  ECRClient,
  GetAuthorizationTokenCommand,
  DescribeRepositoriesCommand,
  DescribeImagesCommand
} from '@aws-sdk/client-ecr';
import {
  ECSClient,
  DescribeClustersCommand,
  CreateClusterCommand,
  DeleteClusterCommand,
  RegisterTaskDefinitionCommand,
  DeregisterTaskDefinitionCommand,
  CreateServiceCommand,
  UpdateServiceCommand,
  DeleteServiceCommand,
  DescribeServicesCommand
} from '@aws-sdk/client-ecs';
import { STSClient, GetCallerIdentityCommand } from '@aws-sdk/client-sts';

export interface FargateClients {
  ec2: EC2Client;
  ecr: ECRClient;
  ecs: ECSClient;
  sts: STSClient;
  transactionId: string;
  execDocker?: (args: string[], input?: string) => string;
}

function defaultExecDocker(args: string[], input?: string): string {
  return execFileSync('docker', args, {
    encoding: 'utf8',
    input,
    stdio: ['pipe', 'pipe', 'pipe']
  }).trim();
}

export async function buildRealContainerImage(
  dockerfile: string,
  tag: string,
  execDocker: (args: string[], input?: string) => string = defaultExecDocker
): Promise<{ id: string }> {
  const resolved = path.isAbsolute(dockerfile) ? dockerfile : path.resolve(process.cwd(), dockerfile);
  if (!fs.existsSync(resolved)) {
    throw new Error(__t('error.fargate.provider_not_implemented', { detail: `DOCKERFILE_NOT_FOUND:${resolved}` }));
  }
  execDocker(['build', '-f', resolved, '-t', tag, path.dirname(resolved)]);
  const imageId = execDocker(['image', 'inspect', '--format', '{{.Id}}', tag]);
  if (!imageId) {
    throw new Error(__t('error.fargate.provider_not_implemented', { detail: `DOCKER_IMAGE_INSPECT_FAILED:${tag}` }));
  }
  return { id: imageId };
}

export async function removeRealContainerImage(
  tagOrId: string,
  execDocker: (args: string[], input?: string) => string = defaultExecDocker
): Promise<void> {
  if (!tagOrId) return;
  try {
    execDocker(['rmi', '-f', tagOrId]);
  } catch {
    // Ignore already-removed local image during cleanup
  }
}

export async function pushRealContainerImage(
  clients: FargateClients,
  imageId: string,
  repositoryName: string
): Promise<{ id: string; digest: string }> {
  const execDocker = clients.execDocker || defaultExecDocker;
  const authRes = await clients.ecr.send(new GetAuthorizationTokenCommand({}));
  const authData = authRes.authorizationData?.[0];
  if (!authData?.authorizationToken || !authData?.proxyEndpoint) {
    throw new Error(__t('error.fargate.provider_not_implemented', { detail: 'ECR_AUTHORIZATION_TOKEN_MISSING' }));
  }
  const decoded = Buffer.from(authData.authorizationToken, 'base64').toString('utf8');
  const sepIdx = decoded.indexOf(':');
  const username = sepIdx >= 0 ? decoded.slice(0, sepIdx) : 'AWS';
  const password = sepIdx >= 0 ? decoded.slice(sepIdx + 1) : decoded;
  const registryHost = authData.proxyEndpoint.replace(/^https?:\/\//, '');

  execDocker(['login', '--username', username, '--password-stdin', registryHost], password);

  const repoRes = await clients.ecr.send(new DescribeRepositoriesCommand({ repositoryNames: [repositoryName] }));
  const repositoryUri = repoRes.repositories?.[0]?.repositoryUri;
  if (!repositoryUri) {
    throw new Error(__t('ecr_repository_creation_failed'));
  }

  const imageTag = 'cert-build';
  const remoteRef = `${repositoryUri}:${imageTag}`;
  execDocker(['tag', imageId, remoteRef]);
  execDocker(['push', remoteRef]);

  const imgRes = await clients.ecr.send(new DescribeImagesCommand({
    repositoryName,
    imageIds: [{ imageTag }]
  }));
  const digest = imgRes.imageDetails?.[0]?.imageDigest;
  if (!digest || !digest.startsWith('sha256:')) {
    throw new Error(__t('error.cert.fargate.missing_digest'));
  }
  return { id: `${repositoryUri}@${digest}`, digest };
}

export async function registerRealTaskDefinition(
  clients: FargateClients,
  family: string,
  image: string
): Promise<{ id: string }> {
  const identity = await clients.sts.send(new GetCallerIdentityCommand({}));
  const accountId = identity.Account;
  const region = await clients.ecs.config.region();
  if (!accountId || !region) {
    throw new Error(__t('task_definition_registration_f'));
  }
  const resolvedImage = image.includes('.dkr.ecr.') ? image : `${accountId}.dkr.ecr.${region}.amazonaws.com/${image}`;
  const executionRoleArn = `arn:aws:iam::${accountId}:role/ecsTaskExecutionRole`;
  const res = await clients.ecs.send(new RegisterTaskDefinitionCommand({
    family,
    networkMode: 'awsvpc',
    requiresCompatibilities: ['FARGATE'],
    cpu: '256',
    memory: '512',
    executionRoleArn,
    containerDefinitions: [{
      name: family,
      image: resolvedImage,
      essential: true
    }],
    tags: [
      { key: 'UgonduCOR', value: 'true' },
      { key: 'UgonduTransactionId', value: clients.transactionId }
    ]
  }));
  const arn = res.taskDefinition?.taskDefinitionArn;
  if (!arn) throw new Error(__t('task_definition_registration_f'));
  return { id: arn };
}

export async function deregisterRealTaskDefinition(clients: FargateClients, taskDefinitionArn: string): Promise<void> {
  if (!taskDefinitionArn) return;
  try {
    await clients.ecs.send(new DeregisterTaskDefinitionCommand({ taskDefinition: taskDefinitionArn }));
  } catch (err: any) {
    if (/NotFound|Missing|ClientException/i.test(String(err?.name || '') + String(err?.message || ''))) return;
    throw translateProviderError('AWS', err, { action: 'deleteTaskDefinition', taskDefinitionArn });
  }
}

export async function createRealContainerService(
  clients: FargateClients,
  clusterName: string,
  serviceName: string,
  taskDefinitionArn: string,
  desiredCount = 1
): Promise<{ id: string }> {
  const clusterRes = await clients.ecs.send(new DescribeClustersCommand({ clusters: [clusterName] }));
  const activeCluster = clusterRes.clusters?.find((c) => c.clusterName === clusterName && c.status === 'ACTIVE');
  if (!activeCluster) {
    const created = await clients.ecs.send(new CreateClusterCommand({
      clusterName,
      tags: [
        { key: 'UgonduCOR', value: 'true' },
        { key: 'UgonduTransactionId', value: clients.transactionId }
      ]
    }));
    if (!created.cluster?.clusterName) throw new Error(__t('ecs_cluster_creation_failed'));
  }

  const vpcs = await clients.ec2.send(new DescribeVpcsCommand({ Filters: [{ Name: 'isDefault', Values: ['true'] }] }));
  const vpcId = vpcs.Vpcs?.[0]?.VpcId;
  if (!vpcId) throw new Error(__t('ecs_service_creation_failed'));

  const subs = await clients.ec2.send(new DescribeSubnetsCommand({ Filters: [{ Name: 'vpc-id', Values: [vpcId] }] }));
  const subnets = (subs.Subnets || []).map((s) => s.SubnetId!).filter(Boolean).slice(0, 2);
  const sgs = await clients.ec2.send(new DescribeSecurityGroupsCommand({
    Filters: [{ Name: 'vpc-id', Values: [vpcId] }, { Name: 'group-name', Values: ['default'] }]
  }));
  const securityGroups = (sgs.SecurityGroups || []).map((g) => g.GroupId!).filter(Boolean).slice(0, 1);
  if (subnets.length === 0 || securityGroups.length === 0) {
    throw new Error(__t('ecs_service_creation_failed'));
  }

  const res = await clients.ecs.send(new CreateServiceCommand({
    cluster: clusterName,
    serviceName,
    taskDefinition: taskDefinitionArn,
    desiredCount,
    launchType: 'FARGATE',
    networkConfiguration: {
      awsvpcConfiguration: { subnets, securityGroups, assignPublicIp: 'ENABLED' }
    },
    tags: [
      { key: 'UgonduCOR', value: 'true' },
      { key: 'UgonduTransactionId', value: clients.transactionId }
    ]
  }));
  const serviceArn = res.service?.serviceArn;
  if (!serviceArn) throw new Error(__t('ecs_service_creation_failed'));
  return { id: serviceArn };
}

export async function deleteRealContainerService(
  clients: FargateClients,
  serviceArnOrName: string,
  clusterName?: string
): Promise<void> {
  if (!serviceArnOrName) return;
  let cluster = clusterName;
  let service = serviceArnOrName;
  const arnParts = serviceArnOrName.match(/^arn:[^:]+:ecs:[^:]+:[^:]+:service\/([^/]+)\/(.+)$/);
  if (arnParts) {
    cluster = cluster || arnParts[1];
    service = arnParts[2];
  }
  if (!cluster) return;
  try {
    await clients.ecs.send(new UpdateServiceCommand({ cluster, service, desiredCount: 0 }));
    await clients.ecs.send(new DeleteServiceCommand({ cluster, service, force: true }));
    let drained = false;
    for (let i = 0; i < 90; i++) {
      const desc = await clients.ecs.send(new DescribeServicesCommand({ cluster, services: [service] })).catch((e: any) => {
        if (/NotFound|ClusterNotFound|ServiceNotFound/i.test(String(e?.name || '') + String(e?.message || ''))) return null;
        throw e;
      });
      const status = desc?.services?.[0]?.status;
      if (!desc?.services?.length || status === 'INACTIVE') { drained = true; break; }
      await new Promise((r) => setTimeout(r, 2000));
    }
    if (!drained) throw new Error(__t('error.fargate.provider_not_implemented', { detail: 'FARGATE_SERVICE_DRAIN_TIMEOUT' }));
  } catch (err: any) {
    if (!/NotFound|ClusterNotFound|ServiceNotFound/i.test(String(err?.name || '') + String(err?.message || ''))) {
      throw translateProviderError('AWS', err, { action: 'deleteContainerService', cluster, service });
    }
  }
  try {
    await clients.ecs.send(new DeleteClusterCommand({ cluster }));
  } catch (err: any) {
    if (!/NotFound|ClusterNotFound|ClusterContains/i.test(String(err?.name || '') + String(err?.message || ''))) {
      throw translateProviderError('AWS', err, { action: 'deleteEcsCluster', cluster });
    }
  }
}

export async function deployRealFargate(
  clients: FargateClients,
  params: { clusterName: string; serviceName: string; taskDefinitionArn: string }
): Promise<{ id: string; clusterName: string; serviceName: string; previousTaskDefinitionArn?: string }> {
  const desc = await clients.ecs.send(new DescribeServicesCommand({
    cluster: params.clusterName,
    services: [params.serviceName]
  }));
  const previousTaskDefinitionArn = desc.services?.[0]?.taskDefinition;
  await clients.ecs.send(new UpdateServiceCommand({
    cluster: params.clusterName,
    service: params.serviceName,
    taskDefinition: params.taskDefinitionArn,
    forceNewDeployment: true
  }));
  return {
    id: `${params.clusterName}/${params.serviceName}`,
    clusterName: params.clusterName,
    serviceName: params.serviceName,
    previousTaskDefinitionArn
  };
}

export async function rollbackRealFargateDeployment(
  clients: FargateClients,
  params: { clusterName?: string; serviceName?: string; previousTaskDefinitionArn?: string } | string
): Promise<void> {
  if (typeof params === 'string' || !params?.clusterName || !params?.serviceName || !params?.previousTaskDefinitionArn) {
    throw new Error(__t('error.fargate.provider_not_implemented', { detail: 'FARGATE_ROLLBACK_PREVIOUS_REVISION_REQUIRED' }));
  }
  await clients.ecs.send(new UpdateServiceCommand({
    cluster: params.clusterName,
    service: params.serviceName,
    taskDefinition: params.previousTaskDefinitionArn,
    forceNewDeployment: true
  }));
}
