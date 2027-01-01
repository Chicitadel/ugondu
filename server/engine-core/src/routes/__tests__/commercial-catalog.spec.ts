import { Request, Response } from 'express';
import { createCommercialCatalogProxyRouter } from '../commercial-catalog';

const validCatalog = {
  authority: 'AeroBill',
  product: 'ugondu',
  catalogStatus: 'ACTIVE',
  fetchedAt: '2027-01-01T18:00:00.000Z',
  editions: [{
    id: 'PLN_UGONDU_PRO',
    canonicalEdition: 'professional',
    edition: 'professional',
    name: 'Ugondu Professional',
    currency: 'EUR',
    monthlyCents: 4900,
    annualCents: 49000,
    billingIntervals: ['monthly', 'annual'],
    validityDays: null,
    pricingModel: 'SUBSCRIPTION',
    paygUnitCents: null,
    paygUnitLabel: '',
    checkoutUrl: 'https://billing.airroofers.eu/products/ugondu/checkout?edition=professional&planId=PLN_UGONDU_PRO',
  }],
};

async function invoke(
  router: any,
  query: Record<string, unknown> = {}
): Promise<{ status: number; body: any; headers: Record<string, string> }> {
  const layer = router.stack.find((item: any) => item.route && item.route.path === '/catalog');
  if (!layer) throw new Error('Catalogue proxy route missing');
  const handler = layer.route.stack[0].handle;
  let status = 200;
  let body: any;
  const headers: Record<string, string> = {};
  const req = { query } as unknown as Request;
  const res = {
    setHeader(name: string, value: string) { headers[name] = value; return this; },
    status(code: number) { status = code; return this; },
    json(value: any) { body = value; return this; },
  } as unknown as Response;
  await handler(req, res, () => undefined);
  return { status, body, headers };
}

describe('Public AeroBill commercial catalogue proxy', () => {
  it('proxies only the fixed Ugondu catalogue and returns a validated server price projection', async () => {
    const get = jest.fn().mockResolvedValue(JSON.stringify(validCatalog));
    const router = createCommercialCatalogProxyRouter({
      billingGatewayBaseUrl: 'http://billing-gateway:4002/v1',
      get,
    });
    const result = await invoke(router, { product: 'UGONDU', country: 'fr' });

    expect(result.status).toBe(200);
    expect(result.body).toEqual(validCatalog);
    expect(result.headers['Cache-Control']).toBe('no-store');
    expect(result.headers['X-Content-Type-Options']).toBe('nosniff');
    expect(get).toHaveBeenCalledTimes(1);
    expect(get.mock.calls[0][0]).toBe('http://billing-gateway:4002/v1/catalog?product=ugondu&country=FR');
    expect(get.mock.calls[0][1]).toEqual({
      headers: { Accept: 'application/json' },
      timeout: 3000,
    });
    expect(get.mock.calls[0][1].headers).not.toHaveProperty('Authorization');
  });

  it('rejects unknown products without making an upstream request', async () => {
    const get = jest.fn();
    const router = createCommercialCatalogProxyRouter({
      billingGatewayBaseUrl: 'http://billing-gateway:4002/v1',
      get,
    });
    const result = await invoke(router, { product: 'other' });
    expect(result.status).toBe(404);
    expect(result.body).toEqual({ error: 'CATALOG_PRODUCT_NOT_FOUND' });
    expect(get).not.toHaveBeenCalled();
  });

  it('rejects malformed or repeated country parameters before proxying', async () => {
    const get = jest.fn();
    const router = createCommercialCatalogProxyRouter({
      billingGatewayBaseUrl: 'http://billing-gateway:4002/v1',
      get,
    });
    expect((await invoke(router, { country: 'FRA' })).status).toBe(400);
    expect((await invoke(router, { country: ['FR', 'NG'] })).status).toBe(400);
    expect(get).not.toHaveBeenCalled();
  });

  it('fails closed when AeroBill returns a malformed or duplicate-edition catalogue', async () => {
    const malformed = { ...validCatalog, editions: [validCatalog.editions[0], validCatalog.editions[0]] };
    const get = jest.fn().mockResolvedValue(JSON.stringify(malformed));
    const router = createCommercialCatalogProxyRouter({
      billingGatewayBaseUrl: 'http://billing-gateway:4002/v1',
      get,
    });
    const result = await invoke(router);
    expect(result.status).toBe(502);
    expect(result.body).toEqual({ error: 'CATALOG_UPSTREAM_INVALID' });
  });

  it('does not disclose internal service or upstream error details on authority failure', async () => {
    const get = jest.fn().mockRejectedValue(new Error('billing-gateway internal host and bearer secret'));
    const router = createCommercialCatalogProxyRouter({
      billingGatewayBaseUrl: 'http://billing-gateway:4002/v1',
      get,
    });
    const result = await invoke(router);
    expect(result.status).toBe(503);
    expect(result.body).toEqual({
      error: 'CATALOG_UNAVAILABLE',
      authority: 'AeroBill',
      product: 'ugondu',
    });
    expect(JSON.stringify(result.body)).not.toMatch(/billing-gateway|bearer secret/i);
  });

  it('rejects checkout URLs outside the approved AeroBill host and path', async () => {
    const bad = JSON.parse(JSON.stringify(validCatalog));
    bad.editions[0].checkoutUrl = 'https://attacker.example/checkout?edition=professional&planId=PLN_UGONDU_PRO';
    const get = jest.fn().mockResolvedValue(JSON.stringify(bad));
    const router = createCommercialCatalogProxyRouter({
      billingGatewayBaseUrl: 'http://billing-gateway:4002/v1',
      get,
    });
    const result = await invoke(router);
    expect(result.status).toBe(502);
  });
});
