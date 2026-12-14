/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Engine Core - Discovery
 * File           : kubernetes-adapter.ts
 * Version        : 2.0.0
 * Author         : Ujomor Systems Engineering Authority
 * Organization   : Air Roofers Ltd
 * Created Date   : 2026-10-03
 * Classification : ENTERPRISE
 *
 * Governance:
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Copyright (c) 2026 Air Roofers
 * All Rights Reserved.
 ******************************************************************************/

import { IProviderAdapter } from '../provider-discovery';
import { ObservationEvent, ObservationStatus, Fact } from '../../model/observation';
import { Logger, __t } from '@ugondu/shared';
import * as crypto from 'crypto';

export interface KubernetesAdapterCredentials {
  // Strict typed credentials provided by runtime Twin mapping
  secretRef?: string;
  endpoint?: string;
  region?: string;
}

/**
 * @class KubernetesAdapter
 * @description Native capability resolution engine for kubernetes using dynamic SDK imports.
 * @classification ENTERPRISE
 */
export class KubernetesAdapter implements IProviderAdapter {
  public readonly id: string = 'kubernetes';

  constructor(private readonly credentials: KubernetesAdapterCredentials) {}

  public async discover(targetId: string): Promise<ObservationEvent> {
    const startTime = Date.now();
    const facts: Fact[] = [];

    try {
      // Dynamic import to prevent monolithic bloat when kubernetes is not targeted
      let sdk: any;
      try {
        // @ts-ignore
        sdk = await import('@kubernetes/client-node');
      } catch (err: any) {
        Logger.warn(__t('messages.discovery.sdk_missing', { provider: this.id, error: err.message }));
        return this.createEvent(targetId, ObservationStatus.NOT_SUPPORTED, [], startTime, [err.message]);
      }

      // Live capability probing
      const client = new sdk.KubeConfig();
      if (typeof client.loadFromDefault === 'function') {
        client.loadFromDefault();
      }
      Logger.info(__t('messages.discovery.probing_provider', { provider: this.id, targetId }));

      const rawResponse = await client.makeApiClient(sdk.CoreV1Api).listNode();
      const response = rawResponse && typeof rawResponse === 'object' && 'body' in rawResponse ? rawResponse.body : rawResponse;

      facts.push({
        id: crypto.randomUUID(),
        key: 'kubernetes.nodes.raw',
        value: response,
        confidenceScore: 1.0,
        observedAt: new Date(),
        source: this.id
      });

      return this.createEvent(targetId, ObservationStatus.OBSERVED, facts, startTime);

    } catch (error: any) {
      Logger.error(__t('messages.discovery.probe_failed', { provider: this.id, error: error.message }));
      return this.createEvent(targetId, ObservationStatus.FAILED, [], startTime, [error.message]);
    }
  }

  private createEvent(targetId: string, status: ObservationStatus, facts: Fact[], startTime: number, errors?: string[]): ObservationEvent {
    return {
      eventId: crypto.randomUUID(),
      timestamp: new Date(),
      targetId,
      status,
      facts,
      errors,
      executionDurationMs: Date.now() - startTime
    };
  }
}
