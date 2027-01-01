/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Shared / Centralized Release Governance & Discovery
 * File           : release-governance.ts
 * Version        : 1.1.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2026-12-31
 * Last Modified  : 2027-01-01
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
 * Copyright (c) 2027 Air Roofers SASU. All Rights Reserved.
 ******************************************************************************/

import * as fs from 'fs';
import * as path from 'path';
import {
  buildCentralizedEditionPricingMatrix,
  buildRelatedAirRoofersProducts,
  LOCALIZED_HIGHLIGHTS,
} from './release-governance-catalog';

export type ProviderQualificationStage =
  | 'REQUIRED'
  | 'ADAPTER_IMPLEMENTED'
  | 'INTEGRATION_TESTED'
  | 'PHYSICALLY_QUALIFIED'
  | 'PRODUCTION_QUALIFIED';

export type ProviderQualificationTier =
  | 'PRODUCTION_QUALIFIED'
  | 'CONDITIONALLY_SUPPORTED'
  | 'ADAPTER_AVAILABLE'
  | 'PLANNED_OR_UNQUALIFIED';

export interface AuthoritativeProviderRecord {
  id: string;
  category: 'host_provider' | 'os_architecture' | 'ide_integration';
  platformId: string;
  productScope: 'REQUIRED' | 'OPTIONAL';
  qualificationStage: ProviderQualificationStage;
  tier: ProviderQualificationTier;
  qualificationStatus: string;
  supportClaim: string;
  physicalGateVerified: boolean;
  subProviders?: string[];
  secureFallbackWorkflow?: string;
  publicClaimRule: string;
}

export interface AuthoritativeSupportMatrix {
  schemaVersion: string;
  sourceRegistry: string;
  generatedAt: string;
  qualificationStages: ReadonlyArray<ProviderQualificationStage>;
  stages: {
    productionQualified: AuthoritativeProviderRecord[];
    physicallyQualified: AuthoritativeProviderRecord[];
    integrationTested: AuthoritativeProviderRecord[];
    adapterImplemented: AuthoritativeProviderRecord[];
    requiredScope: AuthoritativeProviderRecord[];
  };
  productionQualified: AuthoritativeProviderRecord[];
  conditionallySupported: AuthoritativeProviderRecord[];
  adapterAvailable: AuthoritativeProviderRecord[];
  plannedOrUnqualified: AuthoritativeProviderRecord[];
}

export type UpdateEnforcementAction =
  | 'MANDATORY_ENFORCED_UPDATE'
  | 'PROMPT_BACKGROUND_UPDATE'
  | 'UP_TO_DATE';

export interface ClientUpdatePolicyDecision {
  productId: string;
  installedVersion: string;
  latestVersion: string;
  minimumSupportedVersion: string;
  action: UpdateEnforcementAction;
  allowExecution: boolean;
  requiresUserConsentForBackgroundInstall: boolean;
  changelogUrl: string;
  downloadUrl: string;
}

export interface PlainLanguageHighlight {
  slug: string;
  title: string;
  summary: string;
  changelogUrl: string;
}

export interface UanNotificationBundle {
  productId: string;
  version: string;
  locale: string;
  enforcementAction: UpdateEnforcementAction;
  channels: {
    inApp: { headline: string; body: string; ctaLabel: string; ctaUrl: string };
    device: { title: string; body: string; deepLink: string };
    email: {
      subject: string;
      intro: string;
      highlights: PlainLanguageHighlight[];
      primaryActionLabel: string;
      primaryActionUrl: string;
    };
  };
}

export interface CentralizedEditionPriceItem {
  editionId: 'free' | 'starter' | 'pro' | 'team' | 'enterprise';
  displayName: string;
  aerobillPlanCode: string;
  currency: 'EUR';
  billingCycleDays: 30;
  serverAuthorityUrl: string;
  referencePriceEur: number;
  cartCheckoutUrl: string;
  preventDuplicateActiveSubscription: true;
  activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY';
  capabilitiesSummary: string;
}

export interface RelatedAirRoofersProduct {
  productId: string;
  slug: string;
  name: string;
  category: string;
  summary: string;
  url: string;
  docsUrl: string;
}

const SUPPORTED_UAN_LOCALES = [
  'en', 'fr', 'de', 'es', 'it', 'ar', 'pt', 'nl', 'ja', 'ko', 'zh', 'hi',
] as const;

export const CANONICAL_QUALIFICATION_STAGES: ReadonlyArray<ProviderQualificationStage> = Object.freeze([
  'REQUIRED',
  'ADAPTER_IMPLEMENTED',
  'INTEGRATION_TESTED',
  'PHYSICALLY_QUALIFIED',
  'PRODUCTION_QUALIFIED',
]);

export function parseSemverTuple(version: string): [number, number, number] {
  const cleaned = String(version || '').trim().replace(/^v/i, '').split('-')[0];
  const parts = cleaned.split('.');
  if (parts.length < 2 || parts.length > 3) {
    throw new Error('SEMVER_FORMAT_INVALID');
  }
  const nums = [parts[0], parts[1], parts[2] ?? '0'].map((p) => {
    if (!/^\d+$/.test(p)) throw new Error('SEMVER_FORMAT_INVALID');
    return Number(p);
  });
  return [nums[0], nums[1], nums[2]];
}

export function compareSemver(a: string, b: string): number {
  const [a0, a1, a2] = parseSemverTuple(a);
  const [b0, b1, b2] = parseSemverTuple(b);
  if (a0 !== b0) return a0 < b0 ? -1 : 1;
  if (a1 !== b1) return a1 < b1 ? -1 : 1;
  if (a2 !== b2) return a2 < b2 ? -1 : 1;
  return 0;
}

export function evaluateClientUpdatePolicy(params: {
  installedVersion: string;
  latestVersion?: string;
  minimumSupportedVersion?: string;
  securityCriticalEnforcement?: boolean;
}): ClientUpdatePolicyDecision {
  const latestVersion = params.latestVersion ?? '1.0.1';
  const minimumSupportedVersion = params.minimumSupportedVersion ?? '1.0.0';
  const cmpMin = compareSemver(params.installedVersion, minimumSupportedVersion);
  const cmpLatest = compareSemver(params.installedVersion, latestVersion);

  const changelogUrl = 'https://ugondu.airroofers.eu/#changelog';
  const downloadUrl = 'https://github.com/Chicitadel/ugondu/releases';

  if (cmpMin < 0 || (params.securityCriticalEnforcement === true && cmpLatest < 0)) {
    return {
      productId: 'prod_ugondu',
      installedVersion: params.installedVersion,
      latestVersion,
      minimumSupportedVersion,
      action: 'MANDATORY_ENFORCED_UPDATE',
      allowExecution: false,
      requiresUserConsentForBackgroundInstall: false,
      changelogUrl,
      downloadUrl,
    };
  }

  if (cmpLatest < 0) {
    return {
      productId: 'prod_ugondu',
      installedVersion: params.installedVersion,
      latestVersion,
      minimumSupportedVersion,
      action: 'PROMPT_BACKGROUND_UPDATE',
      allowExecution: true,
      requiresUserConsentForBackgroundInstall: true,
      changelogUrl,
      downloadUrl,
    };
  }

  return {
    productId: 'prod_ugondu',
    installedVersion: params.installedVersion,
    latestVersion,
    minimumSupportedVersion,
    action: 'UP_TO_DATE',
    allowExecution: true,
    requiresUserConsentForBackgroundInstall: false,
    changelogUrl,
    downloadUrl,
  };
}

function normalizeUanLocale(rawLocale?: string): string {
  const base = String(rawLocale || 'en').trim().toLowerCase().split(/[-_]/)[0];
  return (SUPPORTED_UAN_LOCALES as readonly string[]).includes(base) ? base : 'en';
}

export function getPlainLanguageChangelogHighlights(locale?: string): PlainLanguageHighlight[] {
  const norm = normalizeUanLocale(locale);
  const pack = LOCALIZED_HIGHLIGHTS[norm] ?? LOCALIZED_HIGHLIGHTS.en;
  return pack.items.map((item) => ({
    slug: item.slug,
    title: item.title,
    summary: item.summary,
    changelogUrl: `https://ugondu.airroofers.eu/#changelog-${item.slug}`,
  }));
}

export function buildUanNotificationBundle(params: {
  installedVersion: string;
  latestVersion?: string;
  minimumSupportedVersion?: string;
  securityCriticalEnforcement?: boolean;
  locale?: string;
}): UanNotificationBundle {
  const locale = normalizeUanLocale(params.locale);
  const policy = evaluateClientUpdatePolicy(params);
  const pack = LOCALIZED_HIGHLIGHTS[locale] ?? LOCALIZED_HIGHLIGHTS.en;
  const highlights = getPlainLanguageChangelogHighlights(locale);

  return {
    productId: 'prod_ugondu',
    version: policy.latestVersion,
    locale,
    enforcementAction: policy.action,
    channels: {
      inApp: { headline: pack.subject, body: pack.intro, ctaLabel: pack.cta, ctaUrl: policy.changelogUrl },
      device: { title: pack.subject, body: highlights[0].summary, deepLink: policy.changelogUrl },
      email: {
        subject: pack.subject,
        intro: pack.intro,
        highlights,
        primaryActionLabel: pack.cta,
        primaryActionUrl: policy.downloadUrl,
      },
    },
  };
}

function findTargetMatrixPath(customRoot?: string): string {
  const candidates = [
    customRoot ? path.join(customRoot, 'config', 'qualification', 'target-matrix.json') : '',
    path.resolve(process.cwd(), 'config', 'qualification', 'target-matrix.json'),
    path.resolve(__dirname, '..', '..', 'config', 'qualification', 'target-matrix.json'),
    path.resolve(__dirname, '..', '..', '..', 'config', 'qualification', 'target-matrix.json'),
  ].filter(Boolean);

  for (const c of candidates) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error('TARGET_MATRIX_NOT_FOUND');
}

function inferHostQualificationStage(hp: Record<string, any>): ProviderQualificationStage {
  const declared = String(hp.qualificationStage || '').trim() as ProviderQualificationStage;
  if (CANONICAL_QUALIFICATION_STAGES.includes(declared)) {
    if (declared === 'PRODUCTION_QUALIFIED' && hp.physicalGateVerified !== true) {
      throw new Error('PRODUCTION_QUALIFIED_REQUIRES_PHYSICAL_GATE');
    }
    return declared;
  }
  if (hp.qualificationStatus === 'tested' && hp.supportClaim === 'supported' && hp.physicalGateVerified === true) {
    return 'PRODUCTION_QUALIFIED';
  }
  if (hp.physicalGateVerified === true) {
    return 'PHYSICALLY_QUALIFIED';
  }
  if (hp.integrationTested === true || hp.qualificationStatus === 'tested' || hp.qualificationStatus === 'partial') {
    return 'INTEGRATION_TESTED';
  }
  if (hp.adapterImplemented === true) {
    return 'ADAPTER_IMPLEMENTED';
  }
  return 'REQUIRED';
}

export function deriveAuthoritativeSupportMatrix(customRoot?: string): AuthoritativeSupportMatrix {
  const matrixPath = findTargetMatrixPath(customRoot);
  const raw = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));

  const stages: AuthoritativeSupportMatrix['stages'] = {
    productionQualified: [],
    physicallyQualified: [],
    integrationTested: [],
    adapterImplemented: [],
    requiredScope: [],
  };

  const productionQualified: AuthoritativeProviderRecord[] = [];
  const conditionallySupported: AuthoritativeProviderRecord[] = [];
  const adapterAvailable: AuthoritativeProviderRecord[] = [];
  const plannedOrUnqualified: AuthoritativeProviderRecord[] = [];

  for (const hp of raw.targets?.hostProviders ?? []) {
    const physicalVerified = Boolean(hp.physicalGateVerified === true);
    const stage = inferHostQualificationStage(hp);
    const productScope: 'REQUIRED' | 'OPTIONAL' = hp.productScope === 'OPTIONAL' ? 'OPTIONAL' : 'REQUIRED';

    let tier: ProviderQualificationTier = 'PLANNED_OR_UNQUALIFIED';
    let rule = 'Mandatory product scope declared; physical qualification required before production claims.';

    if (stage === 'PRODUCTION_QUALIFIED') {
      tier = 'PRODUCTION_QUALIFIED';
      rule = 'Full physical gate, operational, and recovery evidence verified; eligible for production support claims.';
    } else if (stage === 'PHYSICALLY_QUALIFIED' || hp.qualificationStatus === 'tested') {
      tier = 'CONDITIONALLY_SUPPORTED';
      rule = 'Adapter integration-tested across all 8 lifecycle operations; full production sign-off pending physical host receipts.';
    } else if (stage === 'INTEGRATION_TESTED') {
      tier = 'ADAPTER_AVAILABLE';
      rule = 'Adapter and authenticated transport driver integration-tested on disposable target; full physical host receipts required before production claims.';
    } else if (stage === 'ADAPTER_IMPLEMENTED') {
      tier = 'ADAPTER_AVAILABLE';
      rule = 'Adapter and authenticated transport driver implemented; live provider integration receipts required before Stage 3 promotion.';
    }

    const rec: AuthoritativeProviderRecord = {
      id: hp.provider,
      category: 'host_provider',
      platformId: hp.platformId,
      productScope,
      qualificationStage: stage,
      tier,
      qualificationStatus: hp.qualificationStatus,
      supportClaim: hp.supportClaim,
      physicalGateVerified: physicalVerified,
      subProviders: Array.isArray(hp.subProviders) ? hp.subProviders : undefined,
      secureFallbackWorkflow: typeof hp.secureFallbackWorkflow === 'string' ? hp.secureFallbackWorkflow : undefined,
      publicClaimRule: rule,
    };

    if (stage === 'PRODUCTION_QUALIFIED') stages.productionQualified.push(rec);
    else if (stage === 'PHYSICALLY_QUALIFIED') stages.physicallyQualified.push(rec);
    else if (stage === 'INTEGRATION_TESTED') stages.integrationTested.push(rec);
    else if (stage === 'ADAPTER_IMPLEMENTED') stages.adapterImplemented.push(rec);
    else stages.requiredScope.push(rec);

    if (tier === 'PRODUCTION_QUALIFIED') productionQualified.push(rec);
    else if (tier === 'CONDITIONALLY_SUPPORTED') conditionallySupported.push(rec);
    else if (tier === 'ADAPTER_AVAILABLE') adapterAvailable.push(rec);
    else plannedOrUnqualified.push(rec);
  }

  for (const osTarget of raw.targets?.osArchitectures ?? []) {
    const native = Boolean(osTarget.nativeExecutionVerified === true);
    const stage: ProviderQualificationStage =
      osTarget.qualificationStatus === 'tested' && native ? 'PRODUCTION_QUALIFIED' : 'INTEGRATION_TESTED';
    const tier: ProviderQualificationTier =
      stage === 'PRODUCTION_QUALIFIED' ? 'PRODUCTION_QUALIFIED' : 'CONDITIONALLY_SUPPORTED';
    const rec: AuthoritativeProviderRecord = {
      id: osTarget.target,
      category: 'os_architecture',
      platformId: osTarget.platformId,
      productScope: 'REQUIRED',
      qualificationStage: stage,
      tier,
      qualificationStatus: osTarget.qualificationStatus,
      supportClaim: osTarget.supportClaim,
      physicalGateVerified: native,
      publicClaimRule: native
        ? 'Native runner execution verified in hosted CI.'
        : 'Cross-compiled binary verified; native hardware gate pending.',
    };
    if (stage === 'PRODUCTION_QUALIFIED') {
      stages.productionQualified.push(rec);
      productionQualified.push(rec);
    } else {
      stages.integrationTested.push(rec);
      conditionallySupported.push(rec);
    }
  }

  return {
    schemaVersion: String(raw.schemaVersion || '1.0.0'),
    sourceRegistry: 'config/qualification/target-matrix.json',
    generatedAt: new Date().toISOString(),
    qualificationStages: CANONICAL_QUALIFICATION_STAGES,
    stages,
    productionQualified,
    conditionallySupported,
    adapterAvailable,
    plannedOrUnqualified,
  };
}

export function getCentralizedEditionPricingMatrix(): CentralizedEditionPriceItem[] {
  return buildCentralizedEditionPricingMatrix();
}

export function getRelatedAirRoofersProducts(): RelatedAirRoofersProduct[] {
  return buildRelatedAirRoofersProducts();
}
