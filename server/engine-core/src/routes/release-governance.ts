/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Engine Core / Routes / Release Governance & Discovery
 * File           : release-governance.ts
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-12-31
 * Last Modified  : 2026-12-31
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
 * - ISO 27001 / SOC 2 Type II / OWASP ASVS / NIST SP 800-53
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { Router, Request, Response } from 'express';
import {
  buildUanNotificationBundle,
  deriveAuthoritativeSupportMatrix,
  evaluateClientUpdatePolicy,
  generatePublicErrorReference,
  getCentralizedEditionPricingMatrix,
  getPlainLanguageChangelogHighlights,
  getRelatedAirRoofersProducts,
} from '@ugondu/shared';
import {
  globalUniversalProviderEngine,
  UniversalExecutionError,
  type UniversalConnectionContext,
} from '../fabric/universal/universal-registry';

export const releaseGovernanceRouter = Router();

function sendGovernanceError(res: Response, status: number, error: string, message: string): void {
  const reference = generatePublicErrorReference();
  res.removeHeader('x-correlation-id');
  res.removeHeader('X-Correlation-ID');
  res.removeHeader('x-request-id');
  res.removeHeader('X-Request-ID');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Error-Reference', reference);
  res.status(status).json({ error, message, reference });
}

releaseGovernanceRouter.get('/update-manifest', (req: Request, res: Response) => {
  try {
    const installedVersion = String(req.query['clientVersion'] || '1.0.0');
    const securityCritical = String(req.query['enforceCritical'] || 'false') === 'true';
    const decision = evaluateClientUpdatePolicy({
      installedVersion,
      securityCriticalEnforcement: securityCritical,
    });
    res.status(200).json(decision);
  } catch {
    sendGovernanceError(res, 400, 'INVALID_CLIENT_VERSION', 'Invalid client version format.');
  }
});

releaseGovernanceRouter.get('/uan-notifications', (req: Request, res: Response) => {
  try {
    const installedVersion = String(req.query['clientVersion'] || '1.0.0');
    const locale = String(req.query['locale'] || req.headers['accept-language'] || 'en');
    const bundle = buildUanNotificationBundle({ installedVersion, locale });
    res.status(200).json(bundle);
  } catch {
    sendGovernanceError(res, 400, 'INVALID_NOTIFICATION_REQUEST', 'Invalid notification query parameters.');
  }
});

releaseGovernanceRouter.get('/capability-matrix', (_req: Request, res: Response) => {
  const matrix = deriveAuthoritativeSupportMatrix();
  res.status(200).json(matrix);
});

releaseGovernanceRouter.get('/editions-pricing', (_req: Request, res: Response) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    productId: 'prod_ugondu',
    priceSource: 'server-authoritative',
    pricingEndpoint: 'https://ugondu.airroofers.eu/api/pricing.php',
    editions: getCentralizedEditionPricingMatrix(),
  });
});

releaseGovernanceRouter.get('/changelog', (req: Request, res: Response) => {
  const locale = String(req.query['locale'] || req.headers['accept-language'] || 'en');
  res.status(200).json({
    productId: 'prod_ugondu',
    version: '1.0.1-rc.1',
    highlights: getPlainLanguageChangelogHighlights(locale),
  });
});

releaseGovernanceRouter.get('/related-products', (_req: Request, res: Response) => {
  res.status(200).json({
    sourceProductId: 'prod_ugondu',
    discoveryAuthority: 'https://products.airroofers.eu/products.json',
    relatedProducts: getRelatedAirRoofersProducts(),
  });
});

releaseGovernanceRouter.get('/provider-capabilities', (_req: Request, res: Response) => {
  const coverage = globalUniversalProviderEngine.verifyMandatoryScopeCoverage();
  res.status(200).json({
    productId: 'prod_ugondu',
    mandatoryScopeComplete: coverage.complete,
    missingFamilies: coverage.missingFamilies,
    providers: globalUniversalProviderEngine.describeRegisteredProviders(),
  });
});

releaseGovernanceRouter.post('/negotiate-capabilities', (req: Request, res: Response) => {
  try {
    const body = req.body ?? {};
    const provider = String(body.provider || '');
    const connection: UniversalConnectionContext = {
      targetId: String(body.targetId || 'preview-target'),
      host: String(body.host || 'preview.host.local'),
      subProvider: body.subProvider ? String(body.subProvider) : undefined,
      workloadMode: body.workloadMode ? String(body.workloadMode) : undefined,
      region: body.region ? String(body.region) : undefined,
      grantedPermissions: Array.isArray(body.grantedPermissions) ? body.grantedPermissions.map(String) : [],
      restrictedAutomationOperations: Array.isArray(body.restrictedAutomationOperations)
        ? body.restrictedAutomationOperations
        : undefined,
      allowNegotiatedSecureFallback: body.allowNegotiatedSecureFallback === true,
      credentialRef: {
        vaultKeyId: String(body.vaultKeyId || 'preview-vault-ref'),
        scope: 'preview',
        leastPrivilegeVerified: true,
      },
    };
    const plan = globalUniversalProviderEngine.negotiateCapabilities(provider, connection);
    res.status(200).json(plan);
  } catch (err: unknown) {
    const code = err instanceof UniversalExecutionError ? err.code : 'INVALID_CAPABILITY_NEGOTIATION_REQUEST';
    sendGovernanceError(res, 400, code, 'Invalid capability negotiation request.');
  }
});
