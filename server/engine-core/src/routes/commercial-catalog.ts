/****************************************************************************** 
 * Project        : Ugondu — Universal Delivery Intelligence Platform
 * Module         : Engine Core / Public Commercial Catalogue Proxy
 * File           : commercial-catalog.ts
 * Version        : 1.0.0
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Classification : INTERNAL | PUBLIC-READ-ONLY-ROJECTION
 *
 * Governance:
 * - AeroBill is the sole price and checkout authority.
 * - Mandatag remains the entitlement authority.
 * - The browser never receives an AeroBill credential or internal service URL.
 * - Only the fixed Ugondu catalogue path is proxied.
 *
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import { Router, Request, Response } from 'express';

const CANONICAL_EDITIONS = new Set([
  'community',
  'professional',
  'business',
  'enterprise',
  'sovereign',
]);

type HardenedGet = (
  url: string,
  options?: { headers?: Record<string, string>; timeout?: number }
) => Promise<string>;

export interface CommercialCatalogProxyOptions {
  billingGatewayBaseUrl: string;
  get: HardenedGet;
}

function isSafeCheckoutUrl(value: unknown, edition: string, planId: string): boolean {
  if (value === null) return true;
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' &&
      url.hostname === 'billing.airroofers.eu' &&
      url.pathname === '/products/ugondu/checkout' &&
      url.searchParams.get('edition') === edition &&
      url.searchParams.get('planId') === planId;
  } catch {
    return false;
  }
}

function isCatalogResponse(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const catalog = value as Record<string, unknown>;
  if (catalog.authority !== 'AeroBill' || catalog.product !== 'ugondu') return false;
  if (catalog.catalogStatus !== 'ACTIVE' && catalog.catalogStatus !== 'NO_ACTIVE_CANONICAL_PLANS') return false;
  if (!Array.isArray(catalog.editions) || typeof catalog.fetchedAt !== 'string' ||
      !Number.isFinite(Date.parse(catalog.fetchedAt))) return false;

  const seen = new Set<string>();
  for (const raw of catalog.editions) {
    if (!raw || typeof raw !== 'object') return false;
    const item = raw as Record<string, unknown>;
    if (typeof item.id !== 'string' || !/^PLN_[A-Z0-9_]{3,80}$/.test(item.id)) return false;
    if (typeof item.canonicalEdition !== 'string' || !CANONICAL_EDITIONS.has(item.canonicalEdition)) return false;
    if (seen.has(item.canonicalEdition)) return false;
    seen.add(item.canonicalEdition);
    if (typeof item.name !== 'string' || !item.name.trim()) return false;
    if (item.currency !== null && (typeof item.currency !== 'string' || !/^[A-Z]{3}$/.test(item.currency))) return false;
    for (const key of ['monthlyCents', 'annualCents', 'paygUnitCents']) {
      const amount = item[key];
      if (amount !== null && (typeof amount !== 'number' || !Number.isSafeInteger(amount) || amount < 0)) return false;
    }
    if (!Array.isArray(item.billingIntervals) ||
        item.billingIntervals.some((interval) => interval !== 'monthly' && interval !== 'annual')) return false;
    if (!isSafeCheckoutUrl(item.checkoutUrl, item.canonicalEdition, item.id)) return false;
  }
  return true;
}

export function createCommercialCatalogProxyRouter(options: CommercialCatalogProxyOptions) {
  const router = Router();

  router.get('/catalog', async (req: Request, res: Response) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');

    const rawProduct = req.query['product'];
    const product = rawProduct === undefined ? 'ugondu' :
      typeof rawProduct === 'string' ? rawProduct.trim().toLowerCase() : '';
    if (product !== 'ugondu') {
      return res.status(404).json({ error: 'CATALOG_PRODUCT_NOT_FOUND' });
    }

    const rawCountry = req.query['country'];
    if (rawCountry !== undefined && typeof rawCountry !== 'string') {
      return res.status(400).json({ error: 'INVALID_CATALOG_COUNTRY' });
    }
    const country = typeof rawCountry === 'string' ? rawCountry.trim().toUpperCase() : '';
    if (country && !/^[A-Z]{2}$/.test(country)) {
      return res.status(400).json({ error: 'INVALID_CATALOG_COUNTRY' });
    }

    try {
      const base = options.billingGatewayBaseUrl.replace(/\/+$/, '') + '/';
      const upstreamUrl = new URL('catalog', base);
      upstreamUrl.searchParams.set('product', 'ugondu');
      if (country) upstreamUrl.searchParams.set('country', country);

      const raw = await options.get(upstreamUrl.toString(), {
        headers: { Accept: 'application/json' },
        timeout: 3000,
      });
      const payload = JSON.parse(raw);
      if (!isCatalogResponse(payload)) {
        return res.status(502).json({ error: 'CATALOG_UPSTREAM_INVALID' });
      }
      return res.status(200).json(payload);
    } catch {
      return res.status(503).json({
        error: 'CATALOG_UNAVAILABLE',
        authority: 'AeroBill',
        product: 'ugondu',
      });
    }
  });

  return router;
}
