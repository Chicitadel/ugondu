/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Test-Only Simulated Contract Driver
 * File           : test-simulation-transport.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | TEST HARNESS ONLY
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { createHash } from 'crypto';
import canonicalize from 'canonicalize';
import {
  redactSensitiveData,
  TransactionalBackupSnapshot,
  TransportExecutionResult,
  TransportStepCommand,
  UniversalConnectionContext,
  UniversalExecutionError,
  UniversalLifecycleOperation,
  UniversalTransportDriver,
} from '../universal-execution-contract';

/**
 * Isolated test-only simulated transport driver.
 * Production execution rejects this driver fail-closed unless a contract test explicitly passes
 * `allowSimulatedTransportForTesting: true`, and all emitted receipts are stamped
 * `executionAuthenticity: 'SIMULATED_CONTRACT_TEST'`.
 */
export class SimulatedContractTransportDriver implements UniversalTransportDriver {
  public readonly driverId = 'ugondu-test-only-simulated-driver';
  public readonly driverMode = 'SIMULATED_TEST' as const;

  public async probeHost(conn: UniversalConnectionContext): Promise<{
    reachable: boolean;
    detectedOs?: string;
    detectedVersion?: string;
    controlPanel?: string;
    providerOperationId?: string;
  }> {
    if (!conn.host || !conn.host.trim()) {
      throw new UniversalExecutionError('UGONDU_HOST_ENDPOINT_REQUIRED');
    }
    return {
      reachable: true,
      detectedOs: conn.osHint ?? 'linux',
      detectedVersion: 'simulated-contract-v1',
      controlPanel: conn.subProvider,
      providerOperationId: `sim-probe-${conn.targetId}`,
    };
  }

  public async executeSteps(
    conn: UniversalConnectionContext,
    operation: UniversalLifecycleOperation,
    steps: ReadonlyArray<TransportStepCommand>
  ): Promise<TransportExecutionResult> {
    if (steps.length === 0) {
      throw new UniversalExecutionError('UGONDU_EMPTY_TRANSPORT_PLAN');
    }
    const stepDigests = steps.map((step) => {
      const serialized =
        canonicalize({
          targetId: conn.targetId,
          host: conn.host,
          operation,
          stepId: step.stepId,
          transport: step.transport,
          commandOrEndpoint: step.commandOrEndpoint,
          executableSpec: step.executableSpec,
          parameters: redactSensitiveData(step.parameters),
        }) ?? '{}';
      return createHash('sha256').update(serialized, 'utf8').digest('hex');
    });

    let createdBackup: TransactionalBackupSnapshot | undefined;
    if (operation === 'deploy') {
      const bkpSha = createHash('sha256')
        .update(`simulated-backup:${conn.targetId}:${steps[0].stepId}`, 'utf8')
        .digest('hex');
      createdBackup = {
        backupId: `sim_bkp_${bkpSha.slice(0, 12)}`,
        providerFamily: conn.providerFamily || 'simulated',
        targetId: conn.targetId,
        backupLocation: `sim://backups/${conn.targetId}/${bkpSha.slice(0, 12)}.tar.gz`,
        artifactDigestSha256: bkpSha,
        byteSize: 1024,
        restoreStrategy: 'simulated-contract-test-only',
        verifiedRestorable: true,
        createdAt: new Date().toISOString(),
      };
    }

    return {
      executedCount: steps.length,
      stepDigests,
      providerOperationIds: steps.map((s) => `sim-op-${s.stepId}`),
      observedBeforeState: `SIMULATED_PRE_${operation.toUpperCase()}`,
      observedState: `SIMULATED_${operation.toUpperCase()}_COMPLETE`,
      createdBackup,
      restoredBackupVerified: operation === 'rollback' ? true : undefined,
    };
  }
}
