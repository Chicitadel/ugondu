/**
 * Canonical tagged quota model shared by CEG, Mandatag adapters and runtime consumers.
 * NULL and numeric sentinels are deliberately not used for unlimited/contractual limits.
 */
export type EditionQuota =
  | { readonly kind: 'LIMITED'; readonly value: number }
  | { readonly kind: 'UNLIMITED' }
  | { readonly kind: 'NEGOTIATED' }
  | { readonly kind: 'POLICY_DEFINED' }
  | { readonly kind: 'NOT_INCLUDED' };

export type EditionRetention =
  | { readonly kind: 'FIXED'; readonly iso8601: 'P30D' | 'P90D' | 'P1Y' | 'P7Y' }
  | { readonly kind: 'POLICY_DEFINED' };

export type EditionQuotaResolution =
  | {
      readonly kind: 'NEGOTIATED';
      readonly limit: number;
      readonly contractReference: string;
      readonly approvalReference: string;
    }
  | {
      readonly kind: 'POLICY_DEFINED';
      readonly limit: number;
      readonly policyDigest: string;
      readonly signatureVerified: true;
    };

export function isEditionQuota(value: unknown): value is EditionQuota {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  switch (candidate.kind) {
    case 'LIMITED':
      return Number.isSafeInteger(candidate.value) && Number(candidate.value) >= 0;
    case 'UNLIMITED':
    case 'NEGOTIATED':
    case 'POLICY_DEFINED':
    case 'NOT_INCLUDED':
      return true;
    default:
      return false;
  }
}

/**
 * Parses the tagged representation. Numeric values are accepted only as an explicit
 * legacy migration form and are normalized to LIMITED. null, Infinity, NaN and
 * ambiguous strings are rejected rather than interpreted as unlimited.
 */
export function parseEditionRetention(value: unknown): EditionRetention | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const candidate = value as Record<string, unknown>;
  if (candidate.kind === 'POLICY_DEFINED') return { kind: 'POLICY_DEFINED' };
  if (
    candidate.kind === 'FIXED'
    && ['P30D', 'P90D', 'P1Y', 'P7Y'].includes(String(candidate.iso8601))
  ) {
    return { kind: 'FIXED', iso8601: candidate.iso8601 as 'P30D' | 'P90D' | 'P1Y' | 'P7Y' };
  }
  return null;
}

export function parseEditionQuota(value: unknown): EditionQuota | null {
  if (typeof value === 'number') {
    return Number.isSafeInteger(value) && value >= 0
      ? { kind: 'LIMITED', value }
      : null;
  }
  if (!isEditionQuota(value)) return null;
  return value.kind === 'LIMITED'
    ? { kind: 'LIMITED', value: value.value }
    : { kind: value.kind } as EditionQuota;
}

/**
 * Evaluates a requested quantity against an edition quota.
 * NEGOTIATED and POLICY_DEFINED require a separately verified binding; without one
 * they fail closed. POLICY_DEFINED bindings must originate from signature-verified
 * sovereign policy resolution, not caller-supplied request fields.
 */
export function evaluateEditionQuota(
  quota: EditionQuota,
  requested: number,
  resolution?: EditionQuotaResolution,
): boolean {
  if (!Number.isSafeInteger(requested) || requested < 0) return false;
  switch (quota.kind) {
    case 'LIMITED':
      return Number.isSafeInteger(quota.value) && quota.value >= 0 && requested <= quota.value;
    case 'UNLIMITED':
      return true;
    case 'NOT_INCLUDED':
      return false;
    case 'NEGOTIATED':
      return resolution?.kind === 'NEGOTIATED'
        && Number.isSafeInteger(resolution.limit)
        && resolution.limit >= 0
        && typeof resolution.contractReference === 'string'
        && resolution.contractReference.trim().length > 0
        && typeof resolution.approvalReference === 'string'
        && resolution.approvalReference.trim().length > 0
        && requested <= resolution.limit;
    case 'POLICY_DEFINED':
      return resolution?.kind === 'POLICY_DEFINED'
        && resolution.signatureVerified === true
        && Number.isSafeInteger(resolution.limit)
        && resolution.limit >= 0
        && /^[a-f0-9]{64}$/i.test(resolution.policyDigest)
        && requested <= resolution.limit;
  }
}
