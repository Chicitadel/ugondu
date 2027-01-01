/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Base Universal Adapter Implementation
 * File           : base-universal-adapter.ts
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

import { productionTransportDriverRouter } from './live-transport-api-oci';
import {
  CapabilityNegotiationMode,
  CapabilityNegotiationPlan,
  createExecutionUuid,
  HostCapabilityDiscoveryProfile,
  NegotiatedOperationCapability,
  redactSensitiveData,
  SignedOperationReceipt,
  signOperationReceipt,
  TransactionalBackupSnapshot,
  TransportProtocol,
  TransportStepCommand,
  UNIVERSAL_LIFECYCLE_OPERATIONS,
  UniversalConnectionContext,
  UniversalExecutionError,
  UniversalLifecycleOperation,
  UniversalOperationRequest,
  UniversalProviderAdapter,
  UniversalTransportDriver,
} from './universal-execution-contract';

export interface BaseAdapterProfileConfig {
  familyId: string;
  displayName: string;
  defaultOs: string;
  primaryTransport: TransportProtocol;
  fallbackTransports: ReadonlyArray<TransportProtocol>;
  supportedSubProviders: ReadonlyArray<string>;
  supportedWorkloads: ReadonlyArray<string>;
  transactionalRestoreStrategy: string;
  fallbackWorkflowId?: string;
  permissionMap: Record<UniversalLifecycleOperation, ReadonlyArray<string>>;
  fallbackPermission?: string;
  stepBuilder: (
    operation: UniversalLifecycleOperation,
    req: UniversalOperationRequest,
    negotiated: NegotiatedOperationCapability,
    subProvider: string
  ) => ReadonlyArray<TransportStepCommand>;
}

function resolveEnforcedTransportDriver(
  driver: UniversalTransportDriver | undefined,
  allowSimulatedTransportForTesting?: boolean
): UniversalTransportDriver {
  const effective = driver ?? productionTransportDriverRouter;
  if (!effective || typeof effective.probeHost !== 'function' || typeof effective.executeSteps !== 'function') {
    throw new UniversalExecutionError('UGONDU_REAL_TRANSPORT_DRIVER_REQUIRED');
  }
  if (effective.driverMode !== 'LIVE_AUTHENTICATED' && allowSimulatedTransportForTesting !== true) {
    throw new UniversalExecutionError('UGONDU_SIMULATED_TRANSPORT_PROHIBITED_IN_PRODUCTION', {
      driverId: effective.driverId,
      driverMode: effective.driverMode,
    });
  }
  return effective;
}

export class BaseUniversalProviderAdapter implements UniversalProviderAdapter {
  public readonly familyId: string;
  public readonly displayName: string;
  public readonly primaryTransport: TransportProtocol;
  public readonly fallbackTransports: ReadonlyArray<TransportProtocol>;
  public readonly supportedSubProviders: ReadonlyArray<string>;
  public readonly supportedWorkloads: ReadonlyArray<string>;
  public readonly transactionalRestoreStrategy: string;
  public readonly fallbackWorkflowId?: string;

  constructor(private readonly cfg: BaseAdapterProfileConfig) {
    this.familyId = cfg.familyId;
    this.displayName = cfg.displayName;
    this.primaryTransport = cfg.primaryTransport;
    this.fallbackTransports = cfg.fallbackTransports;
    this.supportedSubProviders = cfg.supportedSubProviders;
    this.supportedWorkloads = cfg.supportedWorkloads;
    this.transactionalRestoreStrategy = cfg.transactionalRestoreStrategy;
    this.fallbackWorkflowId = cfg.fallbackWorkflowId;
  }

  protected resolveSubProvider(conn: UniversalConnectionContext): string {
    const raw = (conn.subProvider || this.supportedSubProviders[0] || this.familyId).trim().toLowerCase();
    if (!this.supportedSubProviders.includes(raw)) {
      throw new UniversalExecutionError('UGONDU_SUBPROVIDER_UNSUPPORTED', {
        familyId: this.familyId,
        requestedSubProvider: raw,
        supportedSubProviders: this.supportedSubProviders,
      });
    }
    return raw;
  }

  public requiredPermissionsFor(
    operation: UniversalLifecycleOperation,
    _subProvider?: string
  ): ReadonlyArray<string> {
    return this.cfg.permissionMap[operation] ?? [];
  }

  public async discover(
    conn: UniversalConnectionContext,
    driver?: UniversalTransportDriver,
    options?: { allowSimulatedTransportForTesting?: boolean }
  ): Promise<HostCapabilityDiscoveryProfile> {
    if (!conn.targetId || !conn.targetId.trim()) {
      throw new UniversalExecutionError('UGONDU_TARGET_ID_REQUIRED');
    }
    if (!conn.credentialRef?.vaultKeyId || conn.credentialRef.leastPrivilegeVerified !== true) {
      throw new UniversalExecutionError('UGONDU_LEAST_PRIVILEGE_CREDENTIAL_REQUIRED');
    }
    const effectiveDriver = resolveEnforcedTransportDriver(driver, options?.allowSimulatedTransportForTesting);
    const subProvider = this.resolveSubProvider({ ...conn, providerFamily: this.familyId });
    const probe = await effectiveDriver.probeHost({ ...conn, providerFamily: this.familyId, subProvider });
    if (!probe.reachable) {
      throw new UniversalExecutionError('UGONDU_TARGET_HOST_UNREACHABLE', { targetId: conn.targetId });
    }

    const allRequired = new Set<string>();
    for (const op of UNIVERSAL_LIFECYCLE_OPERATIONS) {
      for (const perm of this.requiredPermissionsFor(op, subProvider)) {
        allRequired.add(perm);
      }
    }
    const grantedSet = new Set(conn.grantedPermissions);
    const hasWildcard = grantedSet.has(`${this.familyId}:*`);
    const missing = hasWildcard ? [] : Array.from(allRequired).filter((perm) => !grantedSet.has(perm));

    return {
      targetId: conn.targetId,
      providerFamily: this.familyId,
      subProvider,
      detectedOs: probe.detectedOs || conn.osHint || this.cfg.defaultOs,
      detectedVersion: probe.detectedVersion || 'unknown',
      controlPanel: probe.controlPanel,
      primaryTransport: this.primaryTransport,
      fallbackTransports: this.fallbackTransports,
      supportedWorkloads: this.supportedWorkloads,
      grantedPermissions: [...conn.grantedPermissions],
      missingPermissions: missing,
      restrictedOperations: [...(conn.restrictedAutomationOperations ?? [])],
      transactionalRecoverySupported: true,
      transportDriverId: effectiveDriver.driverId,
      executionAuthenticity:
        effectiveDriver.driverMode === 'LIVE_AUTHENTICATED' ? 'LIVE_PROVIDER_VERIFIED' : 'SIMULATED_CONTRACT_TEST',
      discoveredAt: new Date().toISOString(),
    };
  }

  public negotiate(
    conn: UniversalConnectionContext,
    operations: ReadonlyArray<UniversalLifecycleOperation> = UNIVERSAL_LIFECYCLE_OPERATIONS
  ): CapabilityNegotiationPlan {
    const subProvider = this.resolveSubProvider(conn);
    const restricted = new Set(conn.restrictedAutomationOperations ?? []);
    const granted = new Set(conn.grantedPermissions);
    const hasFamilyWildcard = granted.has(`${this.familyId}:*`);

    const negotiatedMap = {} as Record<UniversalLifecycleOperation, NegotiatedOperationCapability>;
    let allExecutable = true;

    for (const op of UNIVERSAL_LIFECYCLE_OPERATIONS) {
      const reqPerms = this.requiredPermissionsFor(op, subProvider);
      const missingPerms = hasFamilyWildcard ? [] : reqPerms.filter((p) => !granted.has(p));
      const isRestrictedOnPrimary = restricted.has(op);

      let mode: CapabilityNegotiationMode = 'SUPPORTED';
      let selectedTransport: TransportProtocol | 'none' = this.primaryTransport;
      let fallbackWorkflowId: string | undefined;
      let disclosureCode: string | undefined;
      let blockedReasonCode: string | undefined;

      if (isRestrictedOnPrimary) {
        const fallbackTransport = this.fallbackTransports[0];
        const fallbackPerm = this.cfg.fallbackPermission;
        const hasFallbackPerm = hasFamilyWildcard || !fallbackPerm || granted.has(fallbackPerm);

        if (fallbackTransport && conn.allowNegotiatedSecureFallback === true && hasFallbackPerm) {
          mode = 'SECURE_FALLBACK';
          selectedTransport = fallbackTransport;
          fallbackWorkflowId = this.fallbackWorkflowId || `${this.familyId}-secure-fallback`;
          disclosureCode = 'AUTOMATION_RESTRICTED_NEGOTIATED_SECURE_FALLBACK';
        } else {
          mode = 'UNSUPPORTED';
          selectedTransport = 'none';
          blockedReasonCode = !fallbackTransport
            ? 'PRIMARY_AUTOMATION_RESTRICTED_NO_FALLBACK'
            : conn.allowNegotiatedSecureFallback !== true
              ? 'SECURE_FALLBACK_CONSENT_REQUIRED'
              : 'SECURE_FALLBACK_PERMISSION_MISSING';
        }
      } else if (missingPerms.length > 0) {
        mode = 'UNSUPPORTED';
        selectedTransport = 'none';
        blockedReasonCode = 'LEAST_PRIVILEGE_PERMISSION_MISSING';
      } else if (conn.workloadMode && !this.supportedWorkloads.includes(conn.workloadMode)) {
        mode = 'UNSUPPORTED';
        selectedTransport = 'none';
        blockedReasonCode = 'WORKLOAD_MODE_UNSUPPORTED';
      } else if (conn.workloadMode) {
        mode = 'CONDITIONAL';
      }

      if (operations.includes(op) && mode === 'UNSUPPORTED') {
        allExecutable = false;
      }

      negotiatedMap[op] = {
        operation: op,
        mode,
        selectedTransport,
        requiredPermissions: reqPerms,
        missingPermissions: missingPerms,
        fallbackWorkflowId,
        disclosureCode,
        blockedReasonCode,
      };
    }

    return {
      targetId: conn.targetId,
      providerFamily: this.familyId,
      subProvider,
      allRequestedExecutable: allExecutable,
      operations: negotiatedMap,
      negotiatedAt: new Date().toISOString(),
    };
  }

  public buildOperationSteps(
    operation: UniversalLifecycleOperation,
    req: UniversalOperationRequest,
    negotiated: NegotiatedOperationCapability
  ): ReadonlyArray<TransportStepCommand> {
    const subProvider = this.resolveSubProvider(req.connection);
    return this.cfg.stepBuilder(operation, req, negotiated, subProvider);
  }

  public async executeOperation(
    operation: UniversalLifecycleOperation,
    req: UniversalOperationRequest
  ): Promise<SignedOperationReceipt> {
    const auth = req.authorization;
    if (!auth?.tenantId || !auth?.passportId || !auth?.authorizedActor || auth.mandatagEntitlementVerified !== true) {
      throw new UniversalExecutionError('UGONDU_EXPLICIT_AUTHORIZATION_REQUIRED');
    }
    if (!req.connection.credentialRef?.vaultKeyId || req.connection.credentialRef.leastPrivilegeVerified !== true) {
      throw new UniversalExecutionError('UGONDU_LEAST_PRIVILEGE_CREDENTIAL_REQUIRED');
    }
    if (!/^[a-f0-9]{64}$/i.test(req.artifactDigestSha256)) {
      throw new UniversalExecutionError('UGONDU_ARTIFACT_DIGEST_INVALID');
    }

    const driver = resolveEnforcedTransportDriver(req.transportDriver, req.allowSimulatedTransportForTesting);

    if (operation === 'rollback') {
      const existing = req.existingBackup;
      if (
        !existing ||
        existing.verifiedRestorable !== true ||
        !existing.backupLocation ||
        !/^[a-f0-9]{64}$/i.test(existing.artifactDigestSha256)
      ) {
        throw new UniversalExecutionError('UGONDU_VERIFIED_BACKUP_REQUIRED_FOR_ROLLBACK');
      }
    }

    const plan = this.negotiate(req.connection, [operation]);
    const negotiated = plan.operations[operation];
    if (negotiated.mode === 'UNSUPPORTED' || negotiated.selectedTransport === 'none') {
      throw new UniversalExecutionError('UGONDU_CAPABILITY_NEGOTIATION_REJECTED', {
        providerFamily: this.familyId,
        operation,
        blockedReasonCode: negotiated.blockedReasonCode,
        missingPermissions: negotiated.missingPermissions,
      });
    }

    if (req.simulateFailureAtOperation === operation) {
      throw new UniversalExecutionError('UGONDU_SIMULATED_OPERATION_FAULT', {
        providerFamily: this.familyId,
        operation,
      });
    }

    const effectiveConn: UniversalConnectionContext = {
      ...req.connection,
      providerFamily: this.familyId,
      subProvider: plan.subProvider,
    };
    const steps = this.buildOperationSteps(operation, { ...req, connection: effectiveConn }, negotiated);
    const execution = await driver.executeSteps(effectiveConn, operation, steps);

    let backupSnapshot: TransactionalBackupSnapshot | undefined = req.existingBackup;
    if (operation === 'deploy') {
      if (execution.createdBackup) {
        if (
          execution.createdBackup.verifiedRestorable !== true ||
          !execution.createdBackup.backupLocation ||
          !/^[a-f0-9]{64}$/i.test(execution.createdBackup.artifactDigestSha256)
        ) {
          throw new UniversalExecutionError('UGONDU_BACKUP_VERIFICATION_FAILED');
        }
        backupSnapshot = {
          ...execution.createdBackup,
          providerFamily: this.familyId,
          restoreStrategy: execution.createdBackup.restoreStrategy || this.transactionalRestoreStrategy,
        };
      }
    }

    if (operation === 'rollback') {
      if (execution.restoredBackupVerified !== true) {
        throw new UniversalExecutionError('UGONDU_ROLLBACK_RESTORE_UNVERIFIED');
      }
      if (backupSnapshot) {
        backupSnapshot = { ...backupSnapshot, restoreDrillVerified: true };
      }
    }

    const redactedMetadata = (redactSensitiveData(req.connection.metadata ?? {}) ?? {}) as Record<string, unknown>;
    const executionId = req.executionId || `exec_${createExecutionUuid()}`;

    return signOperationReceipt(
      {
        receiptId: `rcpt_${createExecutionUuid()}`,
        executionId,
        providerFamily: this.familyId,
        subProvider: plan.subProvider,
        operation,
        outcome: operation === 'rollback' ? 'ROLLED_BACK' : 'COMPLETED',
        executionAuthenticity:
          driver.driverMode === 'LIVE_AUTHENTICATED' ? 'LIVE_PROVIDER_VERIFIED' : 'SIMULATED_CONTRACT_TEST',
        transportDriverId: driver.driverId,
        providerOperationIds: execution.providerOperationIds,
        observedBeforeState: execution.observedBeforeState,
        observedAfterState: execution.observedState,
        observedArtifactDigestSha256: execution.observedArtifactDigestSha256,
        negotiatedMode: negotiated.mode,
        transportUsed: negotiated.selectedTransport,
        targetId: req.connection.targetId,
        tenantId: auth.tenantId,
        passportId: auth.passportId,
        authorizedActor: auth.authorizedActor,
        stepsExecuted: execution.executedCount,
        stepDigests: execution.stepDigests,
        backupSnapshot,
        redactedMetadata,
        issuedAt: new Date().toISOString(),
      },
      auth
    );
  }
}
