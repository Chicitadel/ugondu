/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Pluggable Universal Execution Engine
 * File           : universal-registry.ts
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

import {
  createAwsUniversalAdapter,
  createAzureUniversalAdapter,
  createDockerUniversalAdapter,
  createGcpUniversalAdapter,
  createKubernetesUniversalAdapter,
} from './adapters-cloud-container';
import {
  ControlPanelDriverProfile,
  createCpanelUniversalAdapter,
  createDirectAdminUniversalAdapter,
  ExtensibleControlPanelsUniversalAdapter,
} from './adapters-control-panels';
import {
  createLinuxUniversalAdapter,
  createMacosUniversalAdapter,
  createOnPremUniversalAdapter,
  createSshVpsUniversalAdapter,
  createWindowsUniversalAdapter,
} from './adapters-os-onprem';
import {
  CapabilityNegotiationPlan,
  createExecutionUuid,
  HostCapabilityDiscoveryProfile,
  ProviderQualificationStage,
  QUALIFICATION_STAGE_RANK,
  SignedOperationReceipt,
  TransactionalBackupSnapshot,
  UNIVERSAL_LIFECYCLE_OPERATIONS,
  UNIVERSAL_MANDATORY_FAMILIES,
  UniversalConnectionContext,
  UniversalExecutionError,
  UniversalLifecycleOperation,
  UniversalOperationRequest,
  UniversalProviderAdapter,
  UniversalTransportDriver,
} from './universal-execution-contract';

const FAMILY_ALIASES: Readonly<Record<string, string>> = Object.freeze({
  windows: 'windows',
  win32: 'windows',
  'windows-host': 'windows',
  iis: 'windows',
  winrm: 'windows',
  linux: 'linux',
  'linux-host': 'linux',
  systemd: 'linux',
  macos: 'macos',
  darwin: 'macos',
  'macos-host': 'macos',
  aws: 'aws',
  'aws-ecs-fargate': 'aws',
  fargate: 'aws',
  gcp: 'gcp',
  'google-cloud': 'gcp',
  'cloud-run': 'gcp',
  gke: 'gcp',
  azure: 'azure',
  'microsoft-azure': 'azure',
  aks: 'azure',
  'app-service': 'azure',
  kubernetes: 'kubernetes',
  k8s: 'kubernetes',
  helm: 'kubernetes',
  docker: 'docker',
  'docker-compose': 'docker',
  oci: 'docker',
  cpanel: 'cpanel',
  whm: 'cpanel',
  directadmin: 'directadmin',
  'ssh-vps': 'ssh-vps',
  vps: 'ssh-vps',
  'bare-metal': 'ssh-vps',
  baremetal: 'ssh-vps',
  dedicated: 'ssh-vps',
  'control-panels': 'control-panels',
  plesk: 'control-panels',
  cyberpanel: 'control-panels',
  ispconfig: 'control-panels',
  hestiacp: 'control-panels',
  cloudpanel: 'control-panels',
  'on-prem': 'on-prem',
  onprem: 'on-prem',
  'private-cloud': 'on-prem',
  proxmox: 'on-prem',
  vsphere: 'on-prem',
  openstack: 'on-prem',
});

const SUBPROVIDER_FROM_ALIAS: Readonly<Record<string, string>> = Object.freeze({
  plesk: 'plesk',
  cyberpanel: 'cyberpanel',
  ispconfig: 'ispconfig',
  hestiacp: 'hestiacp',
  cloudpanel: 'cloudpanel',
  proxmox: 'proxmox',
  vsphere: 'vsphere',
  openstack: 'openstack',
  whm: 'whm',
  helm: 'helm',
  'cloud-run': 'cloud-run',
  gke: 'gke',
  aks: 'aks',
  'app-service': 'app-service',
  iis: 'iis',
});

export interface TransactionalDeploymentOutcome {
  executionId: string;
  providerFamily: string;
  subProvider: string;
  status: 'DEPLOYED_AND_VERIFIED' | 'ROLLED_BACK_AND_RECOVERED';
  executionAuthenticity: 'LIVE_PROVIDER_VERIFIED' | 'SIMULATED_CONTRACT_TEST';
  backupSnapshot: TransactionalBackupSnapshot;
  receipts: SignedOperationReceipt[];
  failureCode?: string;
}

export class UniversalProviderExecutionEngine {
  private readonly adapters = new Map<string, UniversalProviderAdapter>();
  private readonly customAliases = new Map<string, string>();
  private readonly controlPanelsAdapter = new ExtensibleControlPanelsUniversalAdapter();

  constructor(registerBuiltins = true) {
    if (registerBuiltins) {
      const builtins: UniversalProviderAdapter[] = [
        createWindowsUniversalAdapter(),
        createLinuxUniversalAdapter(),
        createMacosUniversalAdapter(),
        createAwsUniversalAdapter(),
        createGcpUniversalAdapter(),
        createAzureUniversalAdapter(),
        createKubernetesUniversalAdapter(),
        createDockerUniversalAdapter(),
        createCpanelUniversalAdapter(),
        createDirectAdminUniversalAdapter(),
        createSshVpsUniversalAdapter(),
        this.controlPanelsAdapter,
        createOnPremUniversalAdapter(),
      ];
      for (const adapter of builtins) {
        this.registerProviderAdapter(adapter);
      }
    }
  }

  public registerProviderAdapter(
    adapter: UniversalProviderAdapter,
    aliases: ReadonlyArray<string> = []
  ): void {
    const id = String(adapter?.familyId || '').trim().toLowerCase();
    if (!id) {
      throw new UniversalExecutionError('UGONDU_PROVIDER_FAMILY_ID_REQUIRED');
    }
    for (const op of UNIVERSAL_LIFECYCLE_OPERATIONS) {
      if (!Array.isArray(adapter.requiredPermissionsFor(op))) {
        throw new UniversalExecutionError('UGONDU_PROVIDER_CONTRACT_INCOMPLETE', { familyId: id, operation: op });
      }
    }
    this.adapters.set(id, adapter);
    this.customAliases.set(id, id);
    for (const alias of aliases) {
      const clean = alias.trim().toLowerCase();
      if (clean) this.customAliases.set(clean, id);
    }
  }

  public registerControlPanelProfile(profile: ControlPanelDriverProfile): void {
    this.controlPanelsAdapter.registerControlPanelProfile(profile);
    this.customAliases.set(profile.panelId.trim().toLowerCase(), 'control-panels');
  }

  public resolveProvider(rawName: string): {
    adapter: UniversalProviderAdapter;
    inferredSubProvider?: string;
  } {
    const norm = String(rawName || '').trim().toLowerCase();
    if (!norm) {
      throw new UniversalExecutionError('UGONDU_PROVIDER_NOT_REGISTERED');
    }
    const familyId = this.customAliases.get(norm) ?? FAMILY_ALIASES[norm];
    const adapter = familyId ? this.adapters.get(familyId) : undefined;
    if (!adapter) {
      throw new UniversalExecutionError('UGONDU_PROVIDER_NOT_REGISTERED', { requestedProvider: rawName });
    }
    const inferredSub =
      SUBPROVIDER_FROM_ALIAS[norm] ??
      (familyId === 'control-panels' && norm !== 'control-panels' ? norm : undefined);
    return { adapter, inferredSubProvider: inferredSub };
  }

  public listRegisteredFamilies(): string[] {
    return Array.from(this.adapters.keys());
  }

  public verifyMandatoryScopeCoverage(): { complete: boolean; missingFamilies: string[] } {
    const missing = UNIVERSAL_MANDATORY_FAMILIES.filter((f) => !this.adapters.has(f));
    return { complete: missing.length === 0, missingFamilies: missing };
  }

  public async discoverCapabilities(
    providerOrAlias: string,
    connection: UniversalConnectionContext,
    driver?: UniversalTransportDriver,
    options?: { allowSimulatedTransportForTesting?: boolean }
  ): Promise<HostCapabilityDiscoveryProfile> {
    const { adapter, inferredSubProvider } = this.resolveProvider(providerOrAlias);
    const effectiveConn =
      inferredSubProvider && !connection.subProvider
        ? { ...connection, subProvider: inferredSubProvider }
        : connection;
    return adapter.discover(effectiveConn, driver, options);
  }

  public negotiateCapabilities(
    providerOrAlias: string,
    connection: UniversalConnectionContext,
    requestedOperations: ReadonlyArray<UniversalLifecycleOperation> = UNIVERSAL_LIFECYCLE_OPERATIONS
  ): CapabilityNegotiationPlan {
    const { adapter, inferredSubProvider } = this.resolveProvider(providerOrAlias);
    const effectiveConn =
      inferredSubProvider && !connection.subProvider
        ? { ...connection, subProvider: inferredSubProvider }
        : connection;
    return adapter.negotiate(effectiveConn, requestedOperations);
  }

  public async executeOperation(
    providerOrAlias: string,
    operation: UniversalLifecycleOperation,
    request: UniversalOperationRequest
  ): Promise<SignedOperationReceipt> {
    const { adapter, inferredSubProvider } = this.resolveProvider(providerOrAlias);
    const effectiveReq =
      inferredSubProvider && !request.connection.subProvider
        ? { ...request, connection: { ...request.connection, subProvider: inferredSubProvider } }
        : request;
    return adapter.executeOperation(operation, effectiveReq);
  }

  public async executeTransactionalDeployment(
    providerOrAlias: string,
    request: UniversalOperationRequest
  ): Promise<TransactionalDeploymentOutcome> {
    const executionId = request.executionId || `tx_${createExecutionUuid()}`;
    const receipts: SignedOperationReceipt[] = [];
    const baseReq: UniversalOperationRequest = { ...request, executionId };

    const discoverReceipt = await this.executeOperation(providerOrAlias, 'discover', baseReq);
    receipts.push(discoverReceipt);

    const preflightReceipt = await this.executeOperation(providerOrAlias, 'preflight', baseReq);
    receipts.push(preflightReceipt);

    const provisionReceipt = await this.executeOperation(providerOrAlias, 'provision', baseReq);
    receipts.push(provisionReceipt);

    let activeBackup: TransactionalBackupSnapshot | undefined = request.existingBackup;

    try {
      const deployReceipt = await this.executeOperation(providerOrAlias, 'deploy', baseReq);
      receipts.push(deployReceipt);
      activeBackup = deployReceipt.backupSnapshot;

      if (!activeBackup || activeBackup.verifiedRestorable !== true) {
        throw new UniversalExecutionError('UGONDU_BACKUP_SNAPSHOT_MISSING');
      }

      const verifyReceipt = await this.executeOperation(providerOrAlias, 'verify', {
        ...baseReq,
        existingBackup: activeBackup,
      });
      receipts.push(verifyReceipt);

      const cleanupReceipt = await this.executeOperation(providerOrAlias, 'cleanup', {
        ...baseReq,
        existingBackup: activeBackup,
      });
      receipts.push(cleanupReceipt);

      return {
        executionId,
        providerFamily: deployReceipt.providerFamily,
        subProvider: deployReceipt.subProvider,
        status: 'DEPLOYED_AND_VERIFIED',
        executionAuthenticity: deployReceipt.executionAuthenticity,
        backupSnapshot: activeBackup,
        receipts,
      };
    } catch (err: any) {
      // Fail closed: never synthesize a fake pre-stage backup if a real verified backup does not exist.
      if (
        !activeBackup ||
        activeBackup.verifiedRestorable !== true ||
        !activeBackup.backupLocation ||
        !/^[a-f0-9]{64}$/i.test(activeBackup.artifactDigestSha256)
      ) {
        throw err instanceof UniversalExecutionError
          ? err
          : new UniversalExecutionError('UGONDU_VERIFIED_BACKUP_REQUIRED_FOR_ROLLBACK');
      }

      const rollbackReq: UniversalOperationRequest = {
        ...baseReq,
        existingBackup: activeBackup,
        simulateFailureAtOperation: undefined,
      };
      const rollbackReceipt = await this.executeOperation(providerOrAlias, 'rollback', rollbackReq);
      receipts.push(rollbackReceipt);

      const restoredDigest =
        rollbackReceipt.observedArtifactDigestSha256 &&
        /^[a-f0-9]{64}$/i.test(rollbackReceipt.observedArtifactDigestSha256)
          ? rollbackReceipt.observedArtifactDigestSha256
          : baseReq.artifactDigestSha256;

      const repairVerifyReceipt = await this.executeOperation(providerOrAlias, 'verify', {
        ...rollbackReq,
        artifactDigestSha256: restoredDigest,
      });
      receipts.push(repairVerifyReceipt);

      return {
        executionId,
        providerFamily: rollbackReceipt.providerFamily,
        subProvider: rollbackReceipt.subProvider,
        status: 'ROLLED_BACK_AND_RECOVERED',
        executionAuthenticity: rollbackReceipt.executionAuthenticity,
        backupSnapshot: rollbackReceipt.backupSnapshot ?? activeBackup,
        receipts,
        failureCode: err instanceof UniversalExecutionError ? err.code : 'UGONDU_DEPLOYMENT_ROLLED_BACK',
      };
    }
  }

  public assertQualificationStageAtLeast(
    actualStage: ProviderQualificationStage,
    minimumStage: ProviderQualificationStage,
    providerFamily: string
  ): void {
    if (QUALIFICATION_STAGE_RANK[actualStage] < QUALIFICATION_STAGE_RANK[minimumStage]) {
      throw new UniversalExecutionError('UGONDU_QUALIFICATION_STAGE_INSUFFICIENT', {
        providerFamily,
        actualStage,
        minimumStage,
      });
    }
  }

  public describeRegisteredProviders(): Array<{
    familyId: string;
    displayName: string;
    primaryTransport: string;
    fallbackTransports: ReadonlyArray<string>;
    supportedSubProviders: ReadonlyArray<string>;
    supportedWorkloads: ReadonlyArray<string>;
    transactionalRestoreStrategy: string;
    lifecycleOperations: ReadonlyArray<UniversalLifecycleOperation>;
  }> {
    return Array.from(this.adapters.values()).map((a) => ({
      familyId: a.familyId,
      displayName: a.displayName,
      primaryTransport: a.primaryTransport,
      fallbackTransports: a.fallbackTransports,
      supportedSubProviders:
        a instanceof ExtensibleControlPanelsUniversalAdapter
          ? a.listRegisteredPanelIds()
          : a.supportedSubProviders,
      supportedWorkloads: a.supportedWorkloads,
      transactionalRestoreStrategy: a.transactionalRestoreStrategy,
      lifecycleOperations: UNIVERSAL_LIFECYCLE_OPERATIONS,
    }));
  }
}

export const globalUniversalProviderEngine = new UniversalProviderExecutionEngine(true);

export * from './universal-execution-contract';
export * from './live-transport-posix-ssh';
export * from './live-transport-windows';
export * from './live-transport-api-oci';
export * from './base-universal-adapter';
export * from './adapters-cloud-container';
export * from './adapters-os-onprem';
export * from './adapters-control-panels';
