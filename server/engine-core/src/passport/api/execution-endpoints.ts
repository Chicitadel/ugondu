/******************************************************************************
 * Project : Ugondu — Universal Delivery Operating System
 * Module         : Passport API
 * File           : execution-endpoints.ts
 * Version        : 1.0.0
 * Author         : Air Roofers Engineering
 * Organization   : Air Roofers
 * Created Date   : 2026-10-01
 * Last Modified  : 2026-10-01
 * Classification : ENTERPRISE
 *
 * Governance:
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO 27001
 * - SOC 2
 * - OWASP ASVS
 * - NIST
 *
 * Signatures:
 * - Architecture Authority
 * - Security Authority
 * - Governance Authority
 * - Deployment Authority
 *
 * Copyright (c) 2026 Air Roofers
 * All Rights Reserved.
 ******************************************************************************/

// @ts-ignore
import { __t, Logger } from '@ugondu/shared';
import { Router, Request, Response } from 'express';
import { GatekeeperService } from '../gatekeeper/gatekeeper-service';

export function setupExecutionEndpoints(router: Router): void {
  const gatekeeper = new GatekeeperService();

  router.post('/execute/:passportId', async (req: Request, res: Response) => {
    try {
      const { passportId } = req.params;
      const executionContext = req.body.context || {};

      const receipt = await gatekeeper.execute(passportId, executionContext);

      res.status(200).json({
        success: true,
        data: receipt
      });
    } catch (error) {
      Logger.warn(__t('ui.responses.execution_denied_by_gatekeeper'), {
        route: 'gatekeeper/execute',
        diagnostic: Logger.redact(error instanceof Error ? { message: error.message } : { value: String(error) }),
      });
      res.status(403).json({
        success: false,
        error: __t('ui.responses.execution_denied_by_gatekeeper')
      });
    }
  });
}
