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
    displayName: 'Windows Local NTFS Release Target (PowerShell / Directory Junction / Verified Archive)',
    defaultOs: 'windows',
    primaryTransport: 'powershell-local',
    fallbackTransports: [],
    supportedSubProviders: ['windows', 'local-ntfs'],
    supportedWorkloads: ['artifact-release-directory'],
    transactionalRestoreStrategy: 'windows-tar-gz-snapshot-and-ntfs-junction-restore',
    permissionMap: {
      discover: ['windows:system:queryOsInfo', 'windows:fs:inspectReleaseRoot'],
      preflight: ['windows:acl:verifyWrite', 'windows:fs:verifyDiskSpace'],
      provision: ['windows:fs:createReleaseDir'],
      deploy: ['windows:fs:atomicJunctionSwap'],
      verify: ['windows:fs:verifyArtifactDigest'],
      repair: ['windows:fs:restoreReleaseJunction'],
      rollback: ['windows:fs:restorePreviousJunction'],
      cleanup: ['windows:fs:pruneOldReleases'],
    },
    stepBuilder: (op, req, neg, sub) => buildWindowsHostSteps(op, req, neg, sub),
  });
}

export function createLinuxUniversalAdapter(): BaseUniversalProviderAdapter {
  return new BaseUniversalProviderAdapter({
    familyId: 'linux',
    displayName: 'Linux POSIX Release Target (SSH / Verified Archive / Atomic Symlink)',
    defaultOs: 'linux',
    primaryTransport: 'ssh',
    fallbackTransports: [],
    supportedSubProviders: ['linux', 'ubuntu', 'debian', 'rhel'],
    supportedWorkloads: ['artifact-release-directory'],
    transactionalRestoreStrategy: 'posix-tar-gz-archive-and-atomic-symlink-swap',
    permissionMap: {
      discover: ['linux:ssh:unameAndDistro', 'linux:fs:inspectReleaseRoot'],
      preflight: ['linux:fs:checkQuotaAndInodes', 'linux:fs:verifyAtomicRename'],
      provision: ['linux:fs:createReleaseLayout'],
      deploy: ['linux:fs:atomicSymlinkSwap'],
      verify: ['linux:fs:verifyArtifactDigest'],
      repair: ['linux:fs:restoreOwnership'],
      rollback: ['linux:fs:revertCurrentSymlink'],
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
    displayName: 'VPS and Bare-Metal POSIX Release Target (Provider-Neutral SSH / Verified Archive)',
    defaultOs: 'linux',
    primaryTransport: 'ssh',
    fallbackTransports: [],
    supportedSubProviders: ['ssh-vps', 'ovhcloud', 'hetzner', 'digitalocean-droplet', 'linode', 'vultr', 'scaleway', 'bare-metal'],
    supportedWorkloads: ['artifact-release-directory'],
    transactionalRestoreStrategy: 'posix-tar-gz-archive-and-atomic-symlink-swap',
    permissionMap: {
      discover: ['vps:ssh:discoverHardwareAndOs'],
      preflight: ['vps:ssh:verifyKeyAuthAndSudoScope', 'vps:fs:checkDiskAndInodes'],
      provision: ['vps:fs:createReleaseLayout'],
      deploy: ['vps:fs:uploadSignedArchiveAndAtomicSwap'],
      verify: ['vps:fs:verifyActiveReleaseDigest'],
      repair: ['vps:fs:restoreReleaseOwnership'],
      rollback: ['vps:fs:restoreVerifiedReleaseArchive'],
      cleanup: ['vps:fs:removeOldArchivesAndTemp'],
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
    fallbackTransports: ['iac-runner', 'ssh', 'package-archive'],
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
