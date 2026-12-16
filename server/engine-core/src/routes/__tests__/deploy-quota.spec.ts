import { resolvePluginQuota, pluginQuotaAllows } from '../deploy-quota';

describe('deployment plugin quota admission', () => {
  it('accepts a limited quota and enforces its exact ceiling', () => {
    const result = resolvePluginQuota(10);
    expect(result.errorCode).toBeUndefined();
    expect(result.quota).toEqual({ kind: 'LIMITED', value: 10 });
    expect(pluginQuotaAllows(result.quota, 10)).toBe(true);
    expect(pluginQuotaAllows(result.quota, 11)).toBe(false);
  });

  it('accepts explicit unlimited without numeric Infinity', () => {
    const result = resolvePluginQuota({ kind: 'UNLIMITED' });
    expect(result.errorCode).toBeUndefined();
    expect(pluginQuotaAllows(result.quota, 100000)).toBe(true);
  });

  it('blocks unresolved negotiated and policy-defined quotas', () => {
    expect(resolvePluginQuota({ kind: 'NEGOTIATED' }).errorCode).toBe('EDITION_QUOTA_RESOLUTION_REQUIRED');
    expect(resolvePluginQuota({ kind: 'POLICY_DEFINED' }).errorCode).toBe('EDITION_QUOTA_RESOLUTION_REQUIRED');
  });

  it('denies unavailable and invalid quotas without fail-open coercion', () => {
    const unavailable = resolvePluginQuota({ kind: 'NOT_INCLUDED' });
    expect(unavailable.label).toBe('0');
    expect(pluginQuotaAllows(unavailable.quota, 1)).toBe(false);
    expect(resolvePluginQuota(null).errorCode).toBe('EDITION_QUOTA_INVALID');
    expect(resolvePluginQuota('unlimited').errorCode).toBe('EDITION_QUOTA_INVALID');
  });
});
