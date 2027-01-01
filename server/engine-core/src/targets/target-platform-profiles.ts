/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : Engine Core — Target Platform Profiles (13 Mandatory Families)
 * File           : target-platform-profiles.ts
 * Version        : 1.2.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE
 *
 * Governance:
 * - Corporate Policy Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001 / SOC 2 / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import type {
  DeploymentStrategyType,
  SupportedTargetPlatform,
  TargetContext,
  TargetDiscoveryResult,
  TargetPlanStep,
} from './target-adapter-contract';

export interface PlatformProfile {
  platform: SupportedTargetPlatform;
  osFamily: TargetDiscoveryResult['osFamily'];
  defaultStrategy: DeploymentStrategyType;
  runtimeCapabilities: string[];
  primaryResources: string[];
  defaultRisk: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  buildPlatformSteps: (ctx: TargetContext, strategy: DeploymentStrategyType) => TargetPlanStep[];
}

export const PLATFORM_PROFILES: PlatformProfile[] = [
  {
    platform: 'linux',
    osFamily: 'posix',
    defaultStrategy: 'atomic',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'CREATE_DIRECTORY', 'SYMLINK', 'SYNC_ENVIRONMENT', 'SERVICE_RESTART', 'PRUNE_RELEASES'],
    primaryResources: ['LinuxReleaseDirectory', 'SystemdServiceUnit', 'AtomicSymlink'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'linux' }, compensatingAction: 'CLEANUP_WORKSPACE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, os: 'linux', serviceManager: 'systemd', targetPath: `/var/www/${ctx.projectId ?? 'app'}` }, compensatingAction: 'RESTORE_SYMLINK' },
    ],
  },
  {
    platform: 'windows',
    osFamily: 'windows',
    defaultStrategy: 'atomic',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'CREATE_DIRECTORY', 'JUNCTION_SWAP', 'SYNC_ENVIRONMENT', 'WINDOWS_SERVICE_RESTART', 'PRUNE_RELEASES'],
    primaryResources: ['WindowsReleaseDirectory', 'WindowsService', 'IISApplicationPool'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'windows' }, compensatingAction: 'CLEANUP_WORKSPACE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, os: 'windows', serviceManager: 'scm', targetPath: `C:\\inetpub\\wwwroot\\${ctx.projectId ?? 'app'}` }, compensatingAction: 'RESTORE_JUNCTION' },
    ],
  },
  {
    platform: 'macos',
    osFamily: 'posix',
    defaultStrategy: 'atomic',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'CREATE_DIRECTORY', 'SYMLINK', 'SYNC_ENVIRONMENT', 'LAUNCHD_RELOAD', 'PRUNE_RELEASES'],
    primaryResources: ['DarwinReleaseBundle', 'LaunchdDaemon', 'AtomicSymlink'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'macos' }, compensatingAction: 'CLEANUP_WORKSPACE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, os: 'macos', serviceManager: 'launchd', targetPath: `/usr/local/var/ugondu/${ctx.projectId ?? 'app'}` }, compensatingAction: 'RESTORE_SYMLINK' },
    ],
  },
  {
    platform: 'docker',
    osFamily: 'container',
    defaultStrategy: 'container-swap',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'BUILD_CONTAINER_IMAGE', 'SYNC_ENVIRONMENT', 'CONTAINER_SWAP', 'PRUNE_RELEASES'],
    primaryResources: ['DockerContainerImage', 'DockerContainerRuntime', 'DockerNetworkBinding'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'docker' }, compensatingAction: 'CLEANUP_BUILD_CONTEXT' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, runtime: 'docker', securityFlags: ['--read-only', '--cap-drop=ALL', '--security-opt=no-new-privileges'] }, compensatingAction: 'ROLLBACK_CONTAINER_IMAGE' },
    ],
  },
  {
    platform: 'aws-ecs-fargate',
    osFamily: 'cloud-managed',
    defaultStrategy: 'blue-green',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'CREATE_CONTAINER_REGISTRY', 'BUILD_CONTAINER_IMAGE', 'PUSH_CONTAINER_IMAGE', 'CREATE_TASK_DEFINITION', 'DEPLOY_FARGATE', 'SYNC_ENVIRONMENT'],
    primaryResources: ['EcsTaskDefinition', 'EcsFargateService', 'AlbTargetGroupBinding'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'aws-ecs-fargate' }, compensatingAction: 'CLEANUP_WORKSPACE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, provider: 'aws', computeEngine: 'fargate', launchType: 'FARGATE' }, compensatingAction: 'DEREGISTER_TASK_DEFINITION' },
    ],
  },
  {
    platform: 'gcp',
    osFamily: 'cloud-managed',
    defaultStrategy: 'blue-green',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'BUILD_CONTAINER_IMAGE', 'PUSH_ARTIFACT_REGISTRY', 'DEPLOY_CLOUD_RUN_OR_GCE', 'SYNC_ENVIRONMENT', 'PRUNE_RELEASES'],
    primaryResources: ['GcpCloudRunRevision', 'GcpComputeInstanceGroup', 'GcpCloudStorageBucket'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'gcp' }, compensatingAction: 'CLEANUP_WORKSPACE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, provider: 'gcp', services: ['gce', 'cloud-run', 'gke', 'gcs'] }, compensatingAction: 'RESTORE_CLOUD_RUN_TRAFFIC_SPLIT' },
    ],
  },
  {
    platform: 'azure',
    osFamily: 'cloud-managed',
    defaultStrategy: 'blue-green',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'VALIDATE_ARM_BICEP', 'DEPLOY_APP_SERVICE_SLOT', 'SWAP_PRODUCTION_SLOT', 'SYNC_ENVIRONMENT', 'PRUNE_RELEASES'],
    primaryResources: ['AzureAppServiceSlot', 'AzureVirtualMachineScaleSet', 'AzureBlobContainer'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'azure' }, compensatingAction: 'CLEANUP_WORKSPACE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, provider: 'azure', services: ['vms', 'app-service', 'aks', 'blob-storage'] }, compensatingAction: 'SWAP_BACK_STAGING_SLOT' },
    ],
  },
  {
    platform: 'kubernetes',
    osFamily: 'container',
    defaultStrategy: 'rolling-update',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'RENDER_MANIFESTS', 'APPLY_DEPLOYMENT', 'SYNC_ENVIRONMENT', 'ROLLOUT_STATUS', 'PRUNE_RELEASES'],
    primaryResources: ['KubernetesDeployment', 'KubernetesService', 'KubernetesPodTemplate'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'kubernetes' }, compensatingAction: 'CLEANUP_MANIFEST_STAGING' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, orchestrator: 'kubernetes', maxUnavailable: 0, maxSurge: '25%' }, compensatingAction: 'ROLLOUT_UNDO_DEPLOYMENT' },
    ],
  },
  {
    platform: 'cpanel',
    osFamily: 'shared-panel',
    defaultStrategy: 'quota-sync',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'SYNC_ENVIRONMENT', 'COPY_FILE', 'CREATE_DIRECTORY', 'SERVICE_RESTART', 'PRUNE_RELEASES'],
    primaryResources: ['CPanelPublicHtml', 'CPanelPhpFpmPool'],
    defaultRisk: 'MEDIUM',
    buildPlatformSteps: (ctx) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'cpanel' }, compensatingAction: 'CLEANUP_STAGING_ARCHIVE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy: 'quota-sync', panel: 'cpanel', preservePermissions: true }, compensatingAction: 'RESTORE_ACCOUNT_SNAPSHOT' },
    ],
  },
  {
    platform: 'directadmin',
    osFamily: 'shared-panel',
    defaultStrategy: 'quota-sync',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'SYNC_ENVIRONMENT', 'COPY_FILE', 'CREATE_DIRECTORY', 'SERVICE_RESTART', 'PRUNE_RELEASES'],
    primaryResources: ['DirectAdminDomainRoot', 'DirectAdminAppPool'],
    defaultRisk: 'MEDIUM',
    buildPlatformSteps: (ctx) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'directadmin' }, compensatingAction: 'CLEANUP_STAGING_ARCHIVE' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy: 'quota-sync', panel: 'directadmin', preservePermissions: true }, compensatingAction: 'RESTORE_DOMAIN_BACKUP' },
    ],
  },
  {
    platform: 'ssh-vps',
    osFamily: 'posix',
    defaultStrategy: 'atomic',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'SSH_RELEASE_UPLOAD', 'SYMLINK', 'SYNC_ENVIRONMENT', 'SERVICE_RESTART', 'PRUNE_RELEASES'],
    primaryResources: ['VpsReleaseDirectory', 'VpsSystemService', 'VpsTlsVirtualHost'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'ssh-vps' }, compensatingAction: 'CLEANUP_REMOTE_STAGING' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, transport: 'ssh', targetPath: `/srv/ugondu/${ctx.projectId ?? 'app'}` }, compensatingAction: 'RESTORE_PREVIOUS_RELEASE_SYMLINK' },
    ],
  },
  {
    platform: 'control-panels',
    osFamily: 'shared-panel',
    defaultStrategy: 'quota-sync',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'PANEL_API_OR_SSH_FALLBACK', 'SYNC_ENVIRONMENT', 'SSL_PROVISION', 'SERVICE_RESTART', 'PRUNE_RELEASES'],
    primaryResources: ['ControlPanelWebDomain', 'ControlPanelDatabaseBinding', 'ControlPanelSslCertificate'],
    defaultRisk: 'MEDIUM',
    buildPlatformSteps: (ctx) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'control-panels' }, compensatingAction: 'CLEANUP_PANEL_STAGING' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy: 'quota-sync', supportedPanels: ['plesk', 'cyberpanel', 'ispconfig', 'hestiacp', 'cloudpanel'] }, compensatingAction: 'RESTORE_PANEL_DOMAIN_SNAPSHOT' },
    ],
  },
  {
    platform: 'on-prem',
    osFamily: 'posix',
    defaultStrategy: 'atomic',
    runtimeCapabilities: ['FETCH_REPOSITORY', 'AGENT_ATTESTATION', 'IAC_APPLY', 'SYNC_ENVIRONMENT', 'SERVICE_RESTART', 'PRUNE_RELEASES'],
    primaryResources: ['OnPremAgentWorkload', 'PrivateCloudStateSnapshot', 'OnPremServiceEndpoint'],
    defaultRisk: 'LOW',
    buildPlatformSteps: (ctx, strategy) => [
      { action: 'FETCH_REPOSITORY', payload: { url: ctx.repositoryUrl, branch: ctx.branch, platform: 'on-prem' }, compensatingAction: 'CLEANUP_AGENT_STAGING' },
      { action: 'SYNC_ENVIRONMENT', payload: { strategy, transports: ['mtls-agent', 'ssh', 'winrm', 'iac'] }, compensatingAction: 'RESTORE_IAC_AND_AGENT_SNAPSHOT' },
    ],
  },
];
