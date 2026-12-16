import {
  evaluateEditionQuota,
  parseEditionQuota,
  type EditionQuota,
} from '@ugondu/shared';

export interface ResolvedPluginQuota {
  quota: EditionQuota;
  label: string;
  errorCode?: 'EDITION_QUOTA_INVALID' | 'EDITION_QUOTA_RESOLUTION_REQUIRED';
}

export function resolvePluginQuota(value: unknown): ResolvedPluginQuota {
  const quota = parseEditionQuota(value);
  if (!quota) {
    return { quota: { kind: 'NOT_INCLUDED' }, label: '0', errorCode: 'EDITION_QUOTA_INVALID' };
  }
  if (quota.kind === 'NEGOTIATED' || quota.kind === 'POLICY_DEFINED') {
    return { quota, label: quota.kind, errorCode: 'EDITION_QUOTA_RESOLUTION_REQUIRED' };
  }
  return {
    quota,
    label: quota.kind === 'LIMITED' ? String(quota.value) : quota.kind === 'NOT_INCLUDED' ? '0' : 'unlimited',
  };
}

export function pluginQuotaAllows(quota: EditionQuota, requestedCount: number): boolean {
  return evaluateEditionQuota(quota, requestedCount);
}
