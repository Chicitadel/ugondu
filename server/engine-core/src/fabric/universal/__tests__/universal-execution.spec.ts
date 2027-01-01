/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Provider Fabric — Universal 13-Family Contract Matrix Spec
 * File           : universal-execution.spec.ts
 * Version        : 2.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-01
 * Classification : ENTERPRISE | INTERNAL
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { createHash, generateKeyPairSync } from 'crypto';
import {
  BaseUniversalProviderAdapter,
  UNIVERSAL_LIFECYCLE_OPERATIONS,
  UNIVERSAL_MANDATORY_FAMILIES,
  UniversalProviderExecutionEngine,
  verifyOperationReceiptSignature,
  type UniversalConnectionContext,
  type UniversalSecurityAuthorization,
} from '../universal-registry';
import { SimulatedContractTransportDriver } from './test-simulation-transport';

const ARTIFACT_V2_SHA = createHash('sha256').update('ugondu-verified-release-v1.0.1-rc.1-payload', 'utf8').digest('hex');

function makeAuth(useEd25519 = false): {
  auth: UniversalSecurityAuthorization;
  verifyKey?: ReturnType<typeof generateKeyPairSync>['publicKey'];
} {
  if (useEd25519) {
    const { privateKey, publicKey } = generateKeyPairSync('ed25519');
    return {
      auth: {
        tenantId: 'tenant_airroofers',
        passportId: 'pp_universal_ed25519',
        authorizedActor: 'operator@airroofers.eu',
        mandatagEntitlementVerified: true,
        signingPrivateKey: privateKey,
        signingPublicKey: publicKey,
        keyId: 'ed25519_test_key_01',
      },
      verifyKey: publicKey,
    };
  }
  return {
    auth: {
      tenantId: 'tenant_airroofers',
      passportId: 'pp_universal_hmac',
      authorizedActor: 'operator@airroofers.eu',
      mandatagEntitlementVerified: true,
      hmacSecret: 'isolated-test-hmac-signing-key-2027',
      keyId: 'hmac_test_key_01',
    },
  };
}

function makeConnection(family: string, extra?: Partial<UniversalConnectionContext>): UniversalConnectionContext {
  return {
    targetId: `target-${family}-01`,
    host: `${family}.staging.airroofers.internal`,
    grantedPermissions: [`${family}:*`],
    credentialRef: {
      vaultKeyId: `vault://ugondu/${family}/least-priv-cred`,
      scope: 'deployment-least-privilege',
      leastPrivilegeVerified: true,
    },
    metadata: {
      environment: 'staging',
      apiToken: 'Bearer secret-live-bearer-should-never-leak',
      databaseUrl: 'postgres://ugondu:SuperSecretDbPass!@db.internal:5432/app',
    },
    ...extra,
  };
}

describe('Isolated 13-Family Contract, Redaction & Capability Negotiation Matrix (SIMULATED_CONTRACT_TEST)', () => {
  const simDriver = new SimulatedContractTransportDriver();

  it('registers all 13 mandatory families, stamps receipts SIMULATED_CONTRACT_TEST, and redacts secrets', async () => {
    const engine = new UniversalProviderExecutionEngine(true);
    const coverage = engine.verifyMandatoryScopeCoverage();
    expect(coverage.complete).toBe(true);
    expect(coverage.missingFamilies).toEqual([]);
    expect(engine.listRegisteredFamilies().sort()).toEqual([...UNIVERSAL_MANDATORY_FAMILIES].sort());

    const { auth, verifyKey } = makeAuth(true);

    for (const family of UNIVERSAL_MANDATORY_FAMILIES) {
      const conn = makeConnection(family);
      const discovery = await engine.discoverCapabilities(family, conn, simDriver, {
        allowSimulatedTransportForTesting: true,
      });
      expect(discovery.providerFamily).toBe(family);
      expect(discovery.executionAuthenticity).toBe('SIMULATED_CONTRACT_TEST');
      expect(discovery.missingPermissions).toEqual([]);
      expect(discovery.transactionalRecoverySupported).toBe(true);

      const negotiation = engine.negotiateCapabilities(family, conn);
      expect(negotiation.allRequestedExecutable).toBe(true);

      const outcome = await engine.executeTransactionalDeployment(family, {
        connection: conn,
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V2_SHA,
        releaseVersion: '1.0.1-rc.1',
        transportDriver: simDriver,
        allowSimulatedTransportForTesting: true,
      });
      expect(outcome.status).toBe('DEPLOYED_AND_VERIFIED');
      expect(outcome.backupSnapshot.verifiedRestorable).toBe(true);
      expect(outcome.receipts.map((r) => r.operation)).toEqual([
        'discover',
        'preflight',
        'provision',
        'deploy',
        'verify',
        'cleanup',
      ]);

      for (const receipt of outcome.receipts) {
        expect(receipt.executionAuthenticity).toBe('SIMULATED_CONTRACT_TEST');
        expect(receipt.signatureAlgorithm).toBe('Ed25519');
        expect(verifyOperationReceiptSignature(receipt, { publicKey: verifyKey })).toBe(true);
        expect(JSON.stringify(receipt.redactedMetadata)).not.toContain('secret-live-bearer');
        expect(JSON.stringify(receipt.redactedMetadata)).not.toContain('SuperSecretDbPass');
        expect(receipt.redactedMetadata['apiToken']).toBe('[REDACTED_SECRET]');
      }

      const repairReceipt = await engine.executeOperation(family, 'repair', {
        connection: conn,
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V2_SHA,
        releaseVersion: '1.0.1-rc.1',
        existingBackup: outcome.backupSnapshot,
        transportDriver: simDriver,
        allowSimulatedTransportForTesting: true,
      });
      expect(repairReceipt.operation).toBe('repair');
      expect(repairReceipt.outcome).toBe('COMPLETED');
      expect(repairReceipt.executionAuthenticity).toBe('SIMULATED_CONTRACT_TEST');

      const rollbackReceipt = await engine.executeOperation(family, 'rollback', {
        connection: conn,
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V2_SHA,
        releaseVersion: '1.0.1-rc.1',
        existingBackup: outcome.backupSnapshot,
        transportDriver: simDriver,
        allowSimulatedTransportForTesting: true,
      });
      expect(rollbackReceipt.operation).toBe('rollback');
      expect(rollbackReceipt.outcome).toBe('ROLLED_BACK');
      expect(rollbackReceipt.executionAuthenticity).toBe('SIMULATED_CONTRACT_TEST');
    }
  });

  it('supports Plesk, CyberPanel, ISPConfig, HestiaCP, and CloudPanel and negotiates SECURE_FALLBACK when API automation is restricted', async () => {
    const engine = new UniversalProviderExecutionEngine(true);
    const { auth } = makeAuth(false);
    const panels = ['plesk', 'cyberpanel', 'ispconfig', 'hestiacp', 'cloudpanel'] as const;

    for (const panel of panels) {
      const restrictedNoConsent = makeConnection('control-panels', {
        subProvider: panel,
        restrictedAutomationOperations: ['deploy'],
        allowNegotiatedSecureFallback: false,
      });
      const rejectedPlan = engine.negotiateCapabilities(panel, restrictedNoConsent, ['deploy']);
      expect(rejectedPlan.allRequestedExecutable).toBe(false);
      expect(rejectedPlan.operations.deploy.mode).toBe('UNSUPPORTED');
      expect(rejectedPlan.operations.deploy.blockedReasonCode).toBe('SECURE_FALLBACK_CONSENT_REQUIRED');

      await expect(
        engine.executeOperation(panel, 'deploy', {
          connection: restrictedNoConsent,
          authorization: auth,
          artifactDigestSha256: ARTIFACT_V2_SHA,
          releaseVersion: '1.0.1-rc.1',
          transportDriver: simDriver,
          allowSimulatedTransportForTesting: true,
        })
      ).rejects.toMatchObject({ code: 'UGONDU_CAPABILITY_NEGOTIATION_REJECTED' });

      const restrictedWithConsent = makeConnection('control-panels', {
        subProvider: panel,
        restrictedAutomationOperations: ['deploy'],
        allowNegotiatedSecureFallback: true,
      });
      const fallbackPlan = engine.negotiateCapabilities(panel, restrictedWithConsent, ['deploy']);
      expect(fallbackPlan.allRequestedExecutable).toBe(true);
      expect(fallbackPlan.operations.deploy.mode).toBe('SECURE_FALLBACK');
      expect(fallbackPlan.operations.deploy.selectedTransport).toBe('ssh');
      expect(fallbackPlan.operations.deploy.disclosureCode).toBe('AUTOMATION_RESTRICTED_NEGOTIATED_SECURE_FALLBACK');

      const receipt = await engine.executeOperation(panel, 'deploy', {
        connection: restrictedWithConsent,
        authorization: auth,
        artifactDigestSha256: ARTIFACT_V2_SHA,
        releaseVersion: '1.0.1-rc.1',
        transportDriver: simDriver,
        allowSimulatedTransportForTesting: true,
      });
      expect(receipt.subProvider).toBe(panel);
      expect(receipt.negotiatedMode).toBe('SECURE_FALLBACK');
      expect(receipt.transportUsed).toBe('ssh');
      expect(receipt.executionAuthenticity).toBe('SIMULATED_CONTRACT_TEST');
      expect(
        verifyOperationReceiptSignature(receipt, { hmacSecret: 'isolated-test-hmac-signing-key-2027' })
      ).toBe(true);
    }
  });

  it('allows adding new hosting providers and control panels dynamically without modifying engine code', async () => {
    const engine = new UniversalProviderExecutionEngine(true);
    const { auth } = makeAuth(false);

    engine.registerControlPanelProfile({
      panelId: 'virtualmin',
      displayName: 'Virtualmin GPL / Pro Hosting Panel',
      apiProtocol: 'VIRTUALMIN_REMOTE_HTTP_API',
      endpoints: {
        discover: '/virtual-server/remote.cgi?program=list-System-info',
        preflight: '/virtual-server/remote.cgi?program=list-domains',
        provision: '/virtual-server/remote.cgi?program=create-domain',
        deploy: '/virtual-server/remote.cgi?program=deploy-archive',
        verify: '/virtual-server/remote.cgi?program=validate-domains',
        repair: '/virtual-server/remote.cgi?program=fix-domain-permissions',
        rollback: '/virtual-server/remote.cgi?program=restore-domain',
        cleanup: '/virtual-server/remote.cgi?program=delete-staging',
      },
    });

    const vmReceipt = await engine.executeOperation('virtualmin', 'deploy', {
      connection: makeConnection('control-panels', { subProvider: 'virtualmin' }),
      authorization: auth,
      artifactDigestSha256: ARTIFACT_V2_SHA,
      releaseVersion: '1.0.1-rc.1',
      transportDriver: simDriver,
      allowSimulatedTransportForTesting: true,
    });
    expect(vmReceipt.subProvider).toBe('virtualmin');
    expect(vmReceipt.outcome).toBe('COMPLETED');
    expect(vmReceipt.executionAuthenticity).toBe('SIMULATED_CONTRACT_TEST');

    const customAdapter = new BaseUniversalProviderAdapter({
      familyId: 'sovereign-eu-cloud',
      displayName: 'Sovereign EU Cloud Provider',
      defaultOs: 'linux',
      primaryTransport: 'cloud-sdk',
      fallbackTransports: ['ssh'],
      supportedSubProviders: ['sovereign-eu-cloud'],
      supportedWorkloads: ['container-vm'],
      transactionalRestoreStrategy: 'sovereign-volume-snapshot-rollback',
      permissionMap: Object.fromEntries(
        UNIVERSAL_LIFECYCLE_OPERATIONS.map((op) => [op, [`sovereign:${op}`]])
      ) as any,
      stepBuilder: (op, req, neg) => [
        {
          stepId: `sovereign-${op}`,
          transport: neg.selectedTransport === 'none' ? 'cloud-sdk' : neg.selectedTransport,
          commandOrEndpoint: `/v1/sovereign/${op}`,
          parameters: { targetId: req.connection.targetId },
          executableSpec: {
            kind: 'http-api',
            method: op === 'discover' || op === 'preflight' || op === 'verify' ? 'GET' : 'POST',
            path: `/v1/sovereign/${op}`,
          },
        },
      ],
    });

    engine.registerProviderAdapter(customAdapter, ['sovereign-cloud']);
    const customOutcome = await engine.executeTransactionalDeployment('sovereign-cloud', {
      connection: makeConnection('sovereign-eu-cloud'),
      authorization: auth,
      artifactDigestSha256: ARTIFACT_V2_SHA,
      releaseVersion: '1.0.1-rc.1',
      transportDriver: simDriver,
      allowSimulatedTransportForTesting: true,
    });
    expect(customOutcome.status).toBe('DEPLOYED_AND_VERIFIED');
    expect(customOutcome.providerFamily).toBe('sovereign-eu-cloud');
  });
});
