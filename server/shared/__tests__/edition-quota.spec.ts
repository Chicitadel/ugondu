import {
  evaluateEditionQuota,
  parseEditionQuota,
} from '../edition-quota';

describe('canonical edition quota semantics', () => {
  it('normalizes numeric legacy values only as LIMITED', () => {
    expect(parseEditionQuota(10)).toEqual({ kind: 'LIMITED', value: 10 });
    expect(parseEditionQuota(null)).toBeNull();
    expect(parseEditionQuota(Number.POSITIVE_INFINITY)).toBeNull();
    expect(parseEditionQuota('unlimited')).toBeNull();
  });

  it('enforces LIMITED and NOT_INCLUDED without coercion', () => {
    expect(evaluateEditionQuota({ kind: 'LIMITED', value: 10 }, 10)).toBe(true);
    expect(evaluateEditionQuota({ kind: 'LIMITED', value: 10 }, 11)).toBe(false);
    expect(evaluateEditionQuota({ kind: 'NOT_INCLUDED' }, 0)).toBe(false);
  });

  it('allows UNLIMITED without converting it to a numeric sentinel', () => {
    expect(evaluateEditionQuota({ kind: 'UNLIMITED' }, 1000000)).toBe(true);
    expect(evaluateEditionQuota({ kind: 'UNLIMITED' }, -1)).toBe(false);
    expect(evaluateEditionQuota({ kind: 'UNLIMITED' }, Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('fails closed for NEGOTIATED until an approved contract binding is supplied', () => {
    const quota = { kind: 'NEGOTIATED' } as const;
    expect(evaluateEditionQuota(quota, 1)).toBe(false);
    expect(evaluateEditionQuota(quota, 4, {
      kind: 'NEGOTIATED',
      limit: 5,
      contractReference: 'contract-123',
      approvalReference: 'approval-456',
    })).toBe(true);
    expect(evaluateEditionQuota(quota, 6, {
      kind: 'NEGOTIATED',
      limit: 5,
      contractReference: 'contract-123',
      approvalReference: 'approval-456',
    })).toBe(false);
  });

  it('fails closed for POLICY_DEFINED until signed policy resolution is verified', () => {
    const quota = { kind: 'POLICY_DEFINED' } as const;
    expect(evaluateEditionQuota(quota, 1)).toBe(false);
    expect(evaluateEditionQuota(quota, 1, {
      kind: 'POLICY_DEFINED',
      limit: 10,
      policyDigest: 'a'.repeat(64),
      signatureVerified: true,
    })).toBe(true);
    expect(evaluateEditionQuota(quota, 1, {
      kind: 'POLICY_DEFINED',
      limit: 10,
      policyDigest: 'invalid',
      signatureVerified: true,
    })).toBe(false);
  });
});
