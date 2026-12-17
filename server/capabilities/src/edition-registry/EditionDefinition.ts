import { CEG_EDITION_LIMITS, type CegEditionLimits } from '@ugondu/shared';

/**
 * Canonical Ugondu edition hierarchy. OEM/MSP are commercial overlays, not editions.
 * DEVELOPER maps to COMMUNITY; FREE remains a deprecated compatibility alias.
 */
export const CANONICAL_UGONDU_EDITIONS = [
  'COMMUNITY',
  'PROFESSIONAL',
  'BUSINESS',
  'ENTERPRISE',
  'SOVEREIGN',
] as const;

export const UGONDU_EDITIONS = [
  'FREE',
  'COMMUNITY',
  'PROFESSIONAL',
  'BUSINESS',
  'ENTERPRISE',
  'SOVEREIGN',
] as const;

export type UgonduEdition = typeof UGONDU_EDITIONS[number];

export const EDITION_RANK: Record<UgonduEdition, number> = {
  FREE: 1,
  COMMUNITY: 1,
  PROFESSIONAL: 2,
  BUSINESS: 3,
  ENTERPRISE: 4,
  SOVEREIGN: 5,
};

export function normalizeEdition(value: string): UgonduEdition | undefined {
  const upper = value.trim().toUpperCase();
  if (upper === 'FREE') {
    process.emitWarning(
      "[UGONDU_DEPRECATION] Edition alias 'FREE' is deprecated. Use 'COMMUNITY'.",
      'DeprecationWarning',
    );
    return 'COMMUNITY';
  }
  return UGONDU_EDITIONS.find((edition) => edition === upper);
}

export function meetsEditionRequirement(actual: UgonduEdition, required: UgonduEdition): boolean {
  return EDITION_RANK[actual] >= EDITION_RANK[required];
}

export function parseEdition(value: string): UgonduEdition | undefined {
  return normalizeEdition(value);
}

export type EditionLimits = CegEditionLimits;

/** Server-enforced Section 20 quotas, sourced from the shared canonical CEG catalog. */
export const EDITION_LIMITS: Record<UgonduEdition, EditionLimits> = {
  FREE: CEG_EDITION_LIMITS.COMMUNITY,
  COMMUNITY: CEG_EDITION_LIMITS.COMMUNITY,
  PROFESSIONAL: CEG_EDITION_LIMITS.PROFESSIONAL,
  BUSINESS: CEG_EDITION_LIMITS.BUSINESS,
  ENTERPRISE: CEG_EDITION_LIMITS.ENTERPRISE,
  SOVEREIGN: CEG_EDITION_LIMITS.SOVEREIGN,
};
