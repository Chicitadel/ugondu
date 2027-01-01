/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Cloud & Container Universal Adapters
 * File           : adapters-cloud-container.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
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
 * - ISO 27001 / SOC 2 Type II / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { BaseUniversalProviderAdapter } from './base-universal-adapter';
import {
  NegotiatedOperationCapability,
  TransportProtocol,
  TransportStepCommand,
  UniversalLifecycleOperation,
  UniversalOperationRequest,
} from './universal-execution-contract';

function buildCloudSteps(
  family: string,
  operation: UniversalLifecycleOperation,
  req: UniversalOperationRequest,
  negotiated: NegotiatedOperationCapability,
  subProvider: string,
  actionPrefix: string
): ReadonlyArray<TransportStepCommand> {
  const transport = negotiated.selectedTransport as TransportProtocol;
  const baseParams = {
    targetId: req.connection.targetId,
    region: req.connection.region ?? 'eu-west-3',
    subProvider,
    workloadMode: req.connection.workloadMode ?? 'default',
    releaseVersion: req.releaseVersion,
    artifactDigestSha256: req.artifactDigestSha256,
  };

  switch (operation) {
    case 'discover':
      return [
        { stepId: `${family}-discover-account`, transport, commandOrEndpoint: `${actionPrefix}:DISCOVER_TOPOLOGY`, parameters: baseParams },
      ];
    case 'preflight':
      return [
        { stepId: `${family}-preflight-iam`, transport, commandOrEndpoint: `${actionPrefix}:VERIFY_IAM_AND_QUOTAS`, parameters: baseParams },
        { stepId: `${family}-preflight-network`, transport, commandOrEndpoint: `${actionPrefix}:VALIDATE_HEALTH_ENDPOINTS`, parameters: baseParams },
      ];
    case 'provision':
      return [
        {
          stepId: `${family}-provision-infra`,
          transport,
          commandOrEndpoint: `${actionPrefix}:PROVISION_COMPUTE_AND_STORAGE`,
          parameters: baseParams,
          compensatingStep: `${actionPrefix}:DEPROVISION_STAGED_RESOURCES`,
        },
      ];
    case 'deploy':
      return [
        {
          stepId: `${family}-snapshot-predeploy`,
          transport,
          commandOrEndpoint: `${actionPrefix}:CAPTURE_PREDEPLOY_REVISION_SNAPSHOT`,
          parameters: baseParams,
        },
        {
          stepId: `${family}-atomic-cutover`,
          transport,
          commandOrEndpoint: `${actionPrefix}:DEPLOY_REVISION_AND_SHIFT_TRAFFIC`,
          parameters: baseParams,
          compensatingStep: `${actionPrefix}:REVERT_TRAFFIC_TO_PREVIOUS_REVISION`,
        },
      ];
    case 'verify':
      return [
        { stepId: `${family}-verify-readiness`, transport, commandOrEndpoint: `${actionPrefix}:VERIFY_LIVE_READINESS_PROBES`, parameters: baseParams },
        { stepId: `${family}-verify-digest`, transport, commandOrEndpoint: `${actionPrefix}:VERIFY_RUNNING_IMAGE_DIGEST`, parameters: baseParams },
      ];
    case 'repair':
      return [
        { stepId: `${family}-reconcile-drift`, transport, commandOrEndpoint: `${actionPrefix}:RECONCILE_DESIRED_STATE_DRIFT`, parameters: baseParams },
      ];
    case 'rollback':
      return [
        {
          stepId: `${family}-restore-revision`,
          transport,
          commandOrEndpoint: `${actionPrefix}:RESTORE_SNAPSHOT_REVISION`,
          parameters: { ...baseParams, backupId: req.existingBackup?.backupId ?? 'required' },
        },
      ];
    case 'cleanup':
      return [
        { stepId: `${family}-prune-staging`, transport, commandOrEndpoint: `${actionPrefix}:CLEANUP_SUPERSEDED_ARTIFACTS`, parameters: baseParams },
      ];
  }
}

export function createAwsUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'aws',
    displayName: 'Amazon Web Services (EC2 / ECS Fargate / RDS / S3 / ALB)',
    defaultOs: 'linux',
    primaryTransport: 'cloud-sdk',
    fallbackTransports: ['iac-runner'],
    supportedSubProviders: ['aws', 'ecs-fargate', 'ec2', 'rds-s3', 'lambda'],
    supportedWorkloads: ['ecs-fargate', 'ec2-instance', 'rds-postgres', 's3-static-cdn', 'vpc-stack'],
    transactionalRestoreStrategy: 'ecs-task-revision-blue-green-and-rds-snapshot-urra',
    fallbackWorkflowId: 'aws-cloudformation-iac-fallback',
    fallbackPermission: 'aws:cloudformation:execute',
    permissionMap: {
      discover: ['aws:sts:getCallerIdentity', 'aws:ecs:describeClusters'],
      preflight: ['aws:iam:simulatePrincipalPolicy', 'aws:ec2:describeVpcs'],
      provision: ['aws:ec2:runInstances', 'aws:ecs:registerTaskDefinition', 'aws:s3:putObject'],
      deploy: ['aws:ecs:updateService', 'aws:ecr:batchGetImage'],
      verify: ['aws:ecs:describeServices', 'aws:elbv2:describeTargetHealth'],
      repair: ['aws:ecs:updateService', 'aws:cloudwatch:describeAlarms'],
      rollback: ['aws:ecs:updateService', 'aws:rds:restoreDBInstanceFromDBSnapshot'],
      cleanup: ['aws:ecs:deregisterTaskDefinition', 'aws:ecr:batchDeleteImage'],
    },
    stepBuilder: (op, req, neg, sub) => buildCloudSteps('aws', op, req, neg, sub, 'AWS_SDK'),
  });
}

export function createGcpUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'gcp',
    displayName: 'Google Cloud Platform (GCE / Cloud Run / GKE / Cloud Storage)',
    defaultOs: 'linux',
    primaryTransport: 'cloud-sdk',
    fallbackTransports: ['iac-runner', 'oci-cli'],
    supportedSubProviders: ['gcp', 'cloud-run', 'gce', 'gke', 'gcs'],
    supportedWorkloads: ['cloud-run-service', 'gce-vm', 'gke-workload', 'cloud-storage-bucket'],
    transactionalRestoreStrategy: 'gcp-cloud-run-revision-traffic-rollback-and-disk-snapshot',
    fallbackWorkflowId: 'gcp-cloud-deploy-iac-bundle',
    fallbackPermission: 'gcp:clouddeploy:release',
    permissionMap: {
      discover: ['gcp:resourcemanager.projects.get', 'gcp:run.services.list'],
      preflight: ['gcp:iam.roles.get', 'gcp:compute.regions.get'],
      provision: ['gcp:compute.instances.create', 'gcp:storage.buckets.create', 'gcp:container.clusters.get'],
      deploy: ['gcp:run.services.update', 'gcp:compute.instanceGroupManagers.update'],
      verify: ['gcp:run.revisions.get', 'gcp:monitoring.timeSeries.list'],
      repair: ['gcp:run.services.update', 'gcp:compute.instances.reset'],
      rollback: ['gcp:run.services.updateTraffic', 'gcp:compute.disks.createSnapshot'],
      cleanup: ['gcp:run.revisions.delete', 'gcp:artifactregistry.versions.delete'],
    },
    stepBuilder: (op, req, neg, sub) => buildCloudSteps('gcp', op, req, neg, sub, 'GCP_API'),
  });
}

export function createAzureUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'azure',
    displayName: 'Microsoft Azure (VMs / App Service / AKS / Blob Storage)',
    defaultOs: 'linux',
    primaryTransport: 'cloud-sdk',
    fallbackTransports: ['iac-runner'],
    supportedSubProviders: ['azure', 'app-service', 'virtual-machines', 'aks', 'blob-storage'],
    supportedWorkloads: ['app-service', 'virtual-machines', 'aks', 'container-apps', 'blob-storage', 'arm-bicep'],
    transactionalRestoreStrategy: 'azure-app-service-slot-swap-and-arm-deployment-rollback',
    fallbackWorkflowId: 'azure-arm-bicep-template-workflow',
    fallbackPermission: 'azure:resources.deployments.write',
    permissionMap: {
      discover: ['azure:resources.subscriptions.read', 'azure:web.sites.read'],
      preflight: ['azure:authorization.permissions.read', 'azure:resources.deployments.validate'],
      provision: ['azure:compute.virtualMachines.write', 'azure:storage.storageAccounts.write', 'azure:containerservice.managedClusters.write'],
      deploy: ['azure:web.sites.slots.swap', 'azure:resources.deployments.write'],
      verify: ['azure:web.sites.read', 'azure:insights.metrics.read'],
      repair: ['azure:web.sites.restart', 'azure:resources.deployments.write'],
      rollback: ['azure:web.sites.slots.swap', 'azure:compute.restorePoints.write'],
      cleanup: ['azure:resources.deployments.delete', 'azure:containerregistry.manifests.delete'],
    },
    stepBuilder: (op, req, neg, sub) => buildCloudSteps('azure', op, req, neg, sub, 'AZURE_ARM'),
  });
}

export function createKubernetesUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'kubernetes',
    displayName: 'Kubernetes (Generic K8s API / Helm / Manifests / Rollout)',
    defaultOs: 'linux',
    primaryTransport: 'k8s-api',
    fallbackTransports: ['iac-runner'],
    supportedSubProviders: ['kubernetes', 'helm', 'kustomize', 'eks', 'gke', 'aks', 'k3s'],
    supportedWorkloads: ['deployment', 'statefulset', 'helm-release', 'daemonset', 'ingress-service'],
    transactionalRestoreStrategy: 'kubernetes-replicaset-revision-and-helm-atomic-rollback',
    fallbackWorkflowId: 'kubernetes-signed-manifest-bundle',
    fallbackPermission: 'k8s:manifests:apply',
    permissionMap: {
      discover: ['k8s:discovery:serverVersion', 'k8s:namespaces:get'],
      preflight: ['k8s:authorization:selfSubjectAccessReviews', 'k8s:quotas:list'],
      provision: ['k8s:namespaces:create', 'k8s:configmaps:update', 'k8s:services:apply'],
      deploy: ['k8s:deployments:patch', 'k8s:helm:upgrade'],
      verify: ['k8s:deployments:rolloutStatus', 'k8s:pods:readiness'],
      repair: ['k8s:deployments:reconcile', 'k8s:pods:evictUnhealthy'],
      rollback: ['k8s:deployments:rolloutUndo', 'k8s:helm:rollback'],
      cleanup: ['k8s:replicasets:pruneOld', 'k8s:jobs:cleanupCompleted'],
    },
    stepBuilder: (op, req, neg, sub) => buildCloudSteps('kubernetes', op, req, neg, sub, 'K8S_API'),
  });
}

export function createDockerUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'docker',
    displayName: 'Docker & OCI (Images / Registries / Compose / Container Lifecycle)',
    defaultOs: 'linux',
    primaryTransport: 'oci-cli',
    fallbackTransports: ['ssh', 'package-archive'],
    supportedSubProviders: ['docker', 'docker-compose', 'oci-registry', 'podman', 'containerd'],
    supportedWorkloads: ['compose-stack', 'oci-container', 'multi-arch-image', 'registry-mirror'],
    transactionalRestoreStrategy: 'oci-immutable-digest-retag-and-container-swap-rollback',
    fallbackWorkflowId: 'oci-tarball-ssh-load-swap',
    fallbackPermission: 'docker:ssh:archiveLoad',
    permissionMap: {
      discover: ['docker:system:info', 'docker:images:list'],
      preflight: ['docker:compose:configValidate', 'docker:registry:authCheck'],
      provision: ['docker:network:create', 'docker:volume:create'],
      deploy: ['docker:image:pullByDigest', 'docker:compose:upDetached'],
      verify: ['docker:container:inspectHealth', 'docker:image:verifyDigest'],
      repair: ['docker:container:recreateUnhealthy'],
      rollback: ['docker:compose:rollbackDigest'],
      cleanup: ['docker:image:pruneDangling', 'docker:buildx:pruneCache'],
    },
    stepBuilder: (op, req, neg, sub) => buildCloudSteps('docker', op, req, neg, sub, 'OCI_ENGINE'),
  });
}
