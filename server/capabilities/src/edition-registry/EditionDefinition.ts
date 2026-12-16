/******************************************************************************
 * Project        : Ugondu — Universal Delivery Operating System
 * Module         : CEG — Edition Registry
 * File           : EditionDefinition.ts
 * Version        : 1.0.0
 * Author         : Ujomor Systems Engineering & Governance Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-10-02
 * Last Modified  : 2026-10-23
 * Classification : ENTERPRISE
 *
 * Governance:
 * - Corporate Governed
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 *
 * Standards:
 * - ISO 27001 / SOC 2 / OWASP ASVS 5.0 / NIST SP 800-53
 *
 * Copyright (c) 2026 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

/**
 * Ugondu canonical edition hierarchy (5 tiers).
 * Aligned with Air Roofers platform standard AR-STD-PKG-005.
 *
 * NOTE: DEVELOPER tier from EAORCS maps to FREE in Ugondu
 * (Ugondu is delivery-focused, not IDE-focused).
 * OEM and MSP are commercial overlays — NOT ranked editions.
 * They MUST NOT appear in EDITION_RANK or capability inheritance.
 */
import { CEG_EDITION_QUOTAS, CegEdition, legacyNumericQuota } from '@ugondu/shared';
export { CEG_EDITION_QUOTAS };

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

/**
 * Edition ranks for capability inheritance.
 * Higher rank = superset of all lower ranks.
 * FREE is maintained as a backward-compatible alias for COMMUNITY (rank 1).
 * NEVER use these ranks to make authorization decisions (that is CEG/Mandatag territory).
 */
export const EDITION_RANK: Record<UgonduEdition, number> = {
  FREE:         1,
  COMMUNITY:    1,
  PROFESSIONAL: 2,
  BUSINESS:     3,
  ENTERPRISE:   4,
  SOVEREIGN:    5,
};

/**
 * Normalize legacy edition aliases (e.g., FREE -> COMMUNITY) where canonical tier names are needed.
 * @deprecated Deprecated since v1.0.0. 'FREE' edition alias is deprecated; use 'COMMUNITY'.
 */
export function normalizeEdition(value: string): UgonduEdition | undefined {
  const upper = value.trim().toUpperCase();
  if (upper === 'FREE') {
    process.emitWarning(
      "[UGONDU_DEPRECATION] Edition alias 'FREE' is deprecated and will be removed in a future release. Use 'COMMUNITY' instead.",
      'DeprecationWarning'
    );
    return 'COMMUNITY';
  }
  return UGONDU_EDITIONS.find((e) => e === upper);
}

/** Check if edition A is at least as privileged as edition B. */
export function meetsEditionRequirement(
  actual:   UgonduEdition,
  required: UgonduEdition
): boolean {
  return EDITION_RANK[actual] >= EDITION_RANK[required];
}

/** Parse a string to UgonduEdition. Returns undefined if unrecognized. */
export function parseEdition(value: string): UgonduEdition | undefined {
  return UGONDU_EDITIONS.find((e) => e === value.toUpperCase());
}

/**
 * @interface EditionLimits
 * @deprecated Compatibility projection only. Authorization must use EDITION_QUOTAS
 * and evaluateEditionQuota; null does not encode unlimited, negotiated,
 * policy-defined or not-included semantics.
 */
export interface EditionLimits {
  maxWorkspaces: number | null;
  maxEnvironments: number | null;
  maxTargets: number | null;
  maxDeploymentsPerMonth: number | null;
  maxFleetNodes: number | null;
  maxAiRequestsPerMonth: number | null;
}

export const EDITION_QUOTAS = CEG_EDITION_QUOTAS;

function legacyLimitsFor(edition: CegEdition): EditionLimits {
  const quota = CEG_EDITION_QUOTAS[edition];
  return {
    maxWorkspaces: legacyNumericQuota(quota.workspaces),
    maxEnvironments: legacyNumericQuota(quota.environments),
    maxTargets: legacyNumericQuota(quota.targets),
    maxDeploymentsPerMonth: legacyNumericQuota(quota.deploymentsPerMonth),
    maxFleetNodes: legacyNumericQuota(quota.fleetNodes),
    maxAiRequestsPerMonth: legacyNumericQuota(quota.aiRequestsPerMonth),
  };
}

/** @deprecated Use EDITION_QUOTAS for every entitlement decision. */
export const EDITION_LIMITS: Record<UgonduEdition, EditionLimits> = {
  FREE: legacyLimitsFor('COMMUNITY'),
  COMMUNITY: legacyLimitsFor('COMMUNITY'),
  PROFESSIONAL: legacyLimitsFor('PROFESSIONAL'),
  BUSINESS: legacyLimitsFor('BUSINESS'),
  ENTERPRISE: legacyLimitsFor('ENTERPRISE'),
  SOVEREIGN: legacyLimitsFor('SOVEREIGN'),
};
