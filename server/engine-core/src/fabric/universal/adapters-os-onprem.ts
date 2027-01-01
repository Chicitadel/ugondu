/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Native OS, Bare-Metal VPS & On-Prem Adapters
 * File           : adapters-os-onprem.ts
 * Version        : 2.0.0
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

function buildPosixHostSteps(
  family: string,
  operation: UniversalLifecycleOperation,
  req: UniversalOperationRequest,
  negotiated: NegotiatedOperationCapability,
  subProvider: string
): ReadonlyArray<TransportStepCommand> {
  const transport = negotiated.selectedTransport as TransportProtocol;
  return [
    {
      stepId: `${family}-${operation}`,
      transport,
      commandOrEndpoint: `POSIX_SSH:${operation}`,
      parameters: {
        targetId: req.connection.targetId,
        host: req.connection.host,
        subProvider,
        releaseVersion: req.releaseVersion,
        artifactDigestSha256: req.artifactDigestSha256,
      },
      executableSpec: {
        kind: 'posix-release-lifecycle',
        lifecycleAction: operation,
        releaseVersion: req.releaseVersion,
        expectedDigestSha256:
          operation === 'rollback'
            ? req.existingBackup?.artifactDigestSha256 || req.artifactDigestSha256
            : req.artifactDigestSha256,
        backupId: req.existingBackup?.backupId,
        backupLocation: req.existingBackup?.backupLocation,
      },
    },
  ];
}

function buildWindowsHostSteps(
  operation: UniversalLifecycleOperation,
  req: UniversalOperationRequest,
  negotiated: NegotiatedOperationCapability,
  subProvider: string
): ReadonlyArray<TransportStepCommand> {
  const transport = negotiated.selectedTransport as TransportProtocol;
  return [
    {
      stepId: `windows-${operation}`,
      transport,
      commandOrEndpoint: `WINDOWS_PS_NTFS:${operation}`,
      parameters: {
        targetId: req.connection.targetId,
        host: req.connection.host,
        subProvider,
        releaseVersion: req.releaseVersion,
        artifactDigestSha256: req.artifactDigestSha256,
      },
      executableSpec: {
        kind: 'windows-release-lifecycle',
        lifecycleAction: operation,
        releaseVersion: req.releaseVersion,
        expectedDigestSha256:
          operation === 'rollback'
            ? req.existingBackup?.artifactDigestSha256 || req.artifactDigestSha256
            : req.artifactDigestSha256,
        backupId: req.existingBackup?.backupId,
        backupLocation: req.existingBackup?.backupLocation,
      },
    },
  ];
}

function buildOnPremSteps(
  operation: UniversalLifecycleOperation,
  req: UniversalOperationRequest,
  negotiated: NegotiatedOperationCapability,
  subProvider: string
): ReadonlyArray<TransportStepCommand> {
  const transport = negotiated.selectedTransport as TransportProtocol;
  if (transport === 'ssh' || transport === 'package-archive') {
    return buildPosixHostSteps('on-prem', operation, req, negotiated, subProvider);
  }
  if (transport === 'winrm') {
    return buildWindowsHostSteps(operation, req, negotiated, subProvider);
  }
  const method = operation === 'discover' || operation === 'verify' ? 'GET' : 'POST';
  const path = `/v1/agent/lifecycle/${operation}`;
  const params: Record<string, unknown> = {
    targetId: req.connection.targetId,
    subProvider,
    releaseVersion: req.releaseVersion,
    artifactDigestSha256: req.artifactDigestSha256,
    ...(operation === 'rollback' ? { backupId: req.existingBackup?.backupId } : {}),
  };
  return [
    {
      stepId: `on-prem-${operation}`,
      transport,
      commandOrEndpoint: `${method} ${path}`,
      parameters: params,
      executableSpec: {
        kind: 'http-api',
        method,
        path,
        ...(method === 'GET' ? {} : { body: params }),
        expectedStatuses: [200, 201, 202, 204],
      },
    },
  ];
}

export function createWindowsUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'windows',
    displayName: 'Windows Server & Workstation (PowerShell / IIS / Services / WinRM)',
    defaultOs: 'windows',
    primaryTransport: 'winrm',
    fallbackTransports: ['secure-agent', 'ssh', 'package-archive'],
    supportedSubProviders: ['windows', 'iis', 'windows-service', 'powershell-dsc', 'winrm'],
    supportedWorkloads: ['iis-site', 'windows-service', 'powershell-app', 'dotnet-worker', 'native-binary'],
    transactionalRestoreStrategy: 'windows-tar-gz-snapshot-and-ntfs-junction-restore',
    fallbackWorkflowId: 'windows-signed-msix-zip-agent-swap',
    fallbackPermission: 'windows:agent:deployPackage',
    permissionMap: {
      discover: ['windows:system:queryOsInfo', 'windows:scm:queryServices'],
      preflight: ['windows:acl:verifyWrite', 'windows:iis:validateConfig'],
      provision: ['windows:fs:createReleaseDir', 'windows:iis:ensureAppPool'],
      deploy: ['windows:fs:atomicJunctionSwap', 'windows:scm:restartService'],
      verify: ['windows:scm:verifyRunning', 'windows:http:probeReadiness'],
      repair: ['windows:iis:recycleAppPool', 'windows:acl:repairPermissions'],
      rollback: ['windows:fs:restorePreviousJunction', 'windows:scm:restartService'],
      cleanup: ['windows:fs:pruneOldReleases'],
    },
    stepBuilder: (op, req, neg, sub) => buildWindowsHostSteps(op, req, neg, sub),
  });
}

export function createLinuxUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'linux',
    displayName: 'Linux Host (SSH / systemd / Apache / Nginx / PHP-FPM)',
    defaultOs: 'linux',
    primaryTransport: 'ssh',
    fallbackTransports: ['secure-agent', 'package-archive'],
    supportedSubProviders: ['linux', 'systemd', 'nginx', 'apache', 'php-fpm', 'ubuntu', 'debian', 'rhel'],
    supportedWorkloads: ['systemd-daemon', 'nginx-php-fpm', 'apache-vhost', 'node-service', 'static-web'],
    transactionalRestoreStrategy: 'posix-tar-gz-archive-and-atomic-symlink-swap',
    fallbackWorkflowId: 'linux-agent-signed-tarball-swap',
    fallbackPermission: 'linux:agent:applyArchive',
    permissionMap: {
      discover: ['linux:ssh:unameAndDistro', 'linux:systemd:listUnits'],
      preflight: ['linux:fs:checkQuotaAndInodes', 'linux:webserver:configTest'],
      provision: ['linux:fs:createReleaseLayout', 'linux:systemd:writeUnit'],
      deploy: ['linux:fs:atomicSymlinkSwap', 'linux:systemd:reloadOrRestart'],
      verify: ['linux:systemd:isActive', 'linux:http:localReadinessCheck'],
      repair: ['linux:fs:restoreOwnership', 'linux:systemd:restartFailed'],
      rollback: ['linux:fs:revertCurrentSymlink', 'linux:systemd:reloadOrRestart'],
      cleanup: ['linux:fs:pruneRetainedReleases'],
    },
    stepBuilder: (op, req, neg, sub) => buildPosixHostSteps('linux', op, req, neg, sub),
  });
}

export function createMacosUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'macos',
    displayName: 'macOS Host & Native CLI (SSH / launchd / Service & Application Workflows)',
    defaultOs: 'macos',
    primaryTransport: 'ssh',
    fallbackTransports: ['secure-agent', 'package-archive'],
    supportedSubProviders: ['macos', 'launchd', 'darwin-arm64', 'darwin-amd64'],
    supportedWorkloads: ['launchd-daemon', 'launchd-agent', 'macos-app-bundle', 'posix-service'],
    transactionalRestoreStrategy: 'posix-tar-gz-archive-and-atomic-symlink-swap',
    fallbackWorkflowId: 'macos-signed-pkg-archive-workflow',
    fallbackPermission: 'macos:pkg:installSignedArchive',
    permissionMap: {
      discover: ['macos:system:swVers', 'macos:launchd:printDomain'],
      preflight: ['macos:codesign:verifySignature', 'macos:fs:verifyPermissions'],
      provision: ['macos:fs:createBundleDir', 'macos:launchd:installPlist'],
      deploy: ['macos:fs:atomicSymlinkSwap', 'macos:launchd:kickstartService'],
      verify: ['macos:launchd:verifyPidAndExitCode', 'macos:http:probeService'],
      repair: ['macos:launchd:bootoutAndBootstrap'],
      rollback: ['macos:fs:restorePreviousBundleSymlink', 'macos:launchd:kickstartService'],
      cleanup: ['macos:fs:pruneArchivedBundles'],
    },
    stepBuilder: (op, req, neg, sub) => buildPosixHostSteps('macos', op, req, neg, sub),
  });
}

export function createSshVpsUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'ssh-vps',
    displayName: 'VPS, Bare-Metal & Dedicated Servers (Provider-Neutral SSH & OS Automation)',
    defaultOs: 'linux',
    primaryTransport: 'ssh',
    fallbackTransports: ['secure-agent', 'package-archive'],
    supportedSubProviders: ['ssh-vps', 'ovhcloud', 'hetzner', 'digitalocean-droplet', 'linode', 'vultr', 'scaleway', 'bare-metal'],
    supportedWorkloads: ['fullstack-web', 'reverse-proxy-tls', 'systemd-app', 'container-host', 'database-replica'],
    transactionalRestoreStrategy: 'posix-tar-gz-archive-and-atomic-symlink-swap',
    fallbackWorkflowId: 'vps-sftp-signed-release-bundle',
    fallbackPermission: 'vps:sftp:uploadBundle',
    permissionMap: {
      discover: ['vps:ssh:discoverHardwareAndOs', 'vps:network:inspectFirewall'],
      preflight: ['vps:ssh:verifyKeyAuthAndSudoScope', 'vps:tls:checkCertExpiry'],
      provision: ['vps:os:ensurePackagesAndDirectories', 'vps:firewall:applyLeastPrivilegePorts'],
      deploy: ['vps:deploy:uploadSignedReleaseAndAtomicSwap', 'vps:service:gracefulReload'],
      verify: ['vps:verify:processAndTlsReadiness'],
      repair: ['vps:repair:reconcileVhostAndRestartDaemon'],
      rollback: ['vps:rollback:restoreVerifiedReleaseArchive'],
      cleanup: ['vps:cleanup:removeOldArchivesAndTemp'],
    },
    stepBuilder: (op, req, neg, sub) => buildPosixHostSteps('ssh-vps', op, req, neg, sub),
  });
}

export function createOnPremUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'on-prem',
    displayName: 'On-Premises & Private Cloud (mTLS Agent / SSH / WinRM / Private API / IaC)',
    defaultOs: 'linux',
    primaryTransport: 'secure-agent',
    fallbackTransports: ['iac-runner', 'ssh', 'winrm', 'package-archive'],
    supportedSubProviders: ['on-prem', 'private-cloud', 'proxmox', 'vsphere', 'openstack', 'terraform-iac', 'ansible-iac', 'airgapped-bundle'],
    supportedWorkloads: ['agent-managed-service', 'private-vm-cluster', 'terraform-module', 'ansible-playbook', 'airgapped-package'],
    transactionalRestoreStrategy: 'onprem-iac-state-snapshot-and-mtls-agent-transactional-rollback',
    fallbackWorkflowId: 'onprem-signed-offline-bundle-transfer',
    fallbackPermission: 'onprem:bundle:importSigned',
    permissionMap: {
      discover: ['onprem:agent:attestIdentityAndInventory'],
      preflight: ['onprem:policy:validateNetworkBoundaryAndStateLock'],
      provision: ['onprem:iac:applyInfrastructurePlan'],
      deploy: ['onprem:agent:transactionalArtifactDeploy'],
      verify: ['onprem:verify:attestHealthAndChecksum'],
      repair: ['onprem:repair:reconcileAgentAndIacDrift'],
      rollback: ['onprem:rollback:restoreVerifiedSnapshotAndState'],
      cleanup: ['onprem:cleanup:releaseStateLockAndPruneStaging'],
    },
    stepBuilder: (op, req, neg, sub) => buildOnPremSteps(op, req, neg, sub),
  });
}
