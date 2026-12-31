/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Shared / Centralized Release Governance & Discovery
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

import * as fs from 'fs';
import * as path from 'path';

export type ProviderQualificationTier =
  | 'PRODUCTION_QUALIFIED'
  | 'CONDITIONALLY_SUPPORTED'
  | 'ADAPTER_AVAILABLE'
  | 'PLANNED_OR_UNQUALIFIED';

export interface AuthoritativeProviderRecord {
  id: string;
  category: 'host_provider' | 'os_architecture' | 'ide_integration';
  platformId: string;
  tier: ProviderQualificationTier;
  qualificationStatus: string;
  supportClaim: string;
  physicalGateVerified: boolean;
  publicClaimRule: string;
}

export interface AuthoritativeSupportMatrix {
  schemaVersion: string;
  sourceRegistry: string;
  generatedAt: string;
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

const LOCALIZED_HIGHLIGHTS: Record<string, {
  subject: string;
  intro: string;
  cta: string;
  items: Array<{ slug: string; title: string; summary: string }>;
}> = {
  en: {
    subject: 'Ugondu Update Available — Safer Status Checks, Clearer Host Support & Smarter Guidance',
    intro: 'A new Ugondu update is ready. Every improvement below is written in plain everyday language so you can review what changed and open any item for full details.',
    cta: 'Review Update & Upgrade Now',
    items: [
      {
        slug: 'health-privacy',
        title: 'Private Server Status Checks',
        summary: 'Public status links now confirm whether Ugondu is up without revealing internal server names or version details.',
      },
      {
        slug: 'smart-guidance',
        title: 'Guided Deployment & Recovery Suggestions',
        summary: 'Ask for plain-English help planning a release, checking server issues, or recovering a broken site while keeping final approval in your hands.',
      },
      {
        slug: 'honest-host-support',
        title: 'Clear Hosting Support Labels',
        summary: 'Every hosting provider now shows whether it is fully tested in production, available through an adapter, or planned next.',
      },
      {
        slug: 'language-and-defaults',
        title: 'Saved Language & Region Preferences',
        summary: 'Your chosen language, default cloud provider, and region stay safely saved when updating settings.',
      },
    ],
  },
  fr: {
    subject: 'Mise à jour Ugondu disponible — Statut protégé, support hébergeurs clair et aide guidée',
    intro: 'Une nouvelle mise à jour Ugondu est prête. Chaque nouveauté est expliquée simplement afin que vous puissiez comprendre son utilité et lire les détails en un clic.',
    cta: 'Voir les nouveautés et mettre à jour',
    items: [
      {
        slug: 'health-privacy',
        title: 'Vérifications de disponibilité plus discrètes',
        summary: 'Les liens publics confirment que le service fonctionne sans exposer les détails internes du serveur.',
      },
      {
        slug: 'smart-guidance',
        title: 'Conseils guidés de déploiement et restauration',
        summary: 'Obtenez des recommandations claires pour préparer une mise en ligne ou réparer un site tout en gardant la décision finale.',
      },
      {
        slug: 'honest-host-support',
        title: 'Niveaux de prise en charge transparents par hébergeur',
        summary: 'Chaque plateforme affiche clairement si elle est qualifiée en production, disponible via adaptateur ou prévue.',
      },
      {
        slug: 'language-and-defaults',
        title: 'Préférences de langue et de région préservées',
        summary: 'Votre langue, votre hébergeur par défaut et votre région restent enregistrés en toute sécurité.',
      },
    ],
  },
};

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
      inApp: {
        headline: pack.subject,
        body: pack.intro,
        ctaLabel: pack.cta,
        ctaUrl: policy.changelogUrl,
      },
      device: {
        title: pack.subject,
        body: highlights[0].summary,
        deepLink: policy.changelogUrl,
      },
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

export function deriveAuthoritativeSupportMatrix(customRoot?: string): AuthoritativeSupportMatrix {
  const matrixPath = findTargetMatrixPath(customRoot);
  const raw = JSON.parse(fs.readFileSync(matrixPath, 'utf8'));

  const productionQualified: AuthoritativeProviderRecord[] = [];
  const conditionallySupported: AuthoritativeProviderRecord[] = [];
  const adapterAvailable: AuthoritativeProviderRecord[] = [];
  const plannedOrUnqualified: AuthoritativeProviderRecord[] = [];

  for (const hp of raw.targets?.hostProviders ?? []) {
    const physicalVerified = Boolean(hp.physicalGateVerified === true);
    let tier: ProviderQualificationTier = 'PLANNED_OR_UNQUALIFIED';
    let rule = 'Planned or unverified; must not be advertised as active deployment target.';

    if (hp.qualificationStatus === 'tested' && hp.supportClaim === 'supported' && physicalVerified) {
      tier = 'PRODUCTION_QUALIFIED';
      rule = 'Physically qualified in hosted gate; eligible for production support claims.';
      productionQualified.push({
        id: hp.provider, category: 'host_provider', platformId: hp.platformId, tier,
        qualificationStatus: hp.qualificationStatus, supportClaim: hp.supportClaim,
        physicalGateVerified: physicalVerified, publicClaimRule: rule,
      });
    } else if (hp.qualificationStatus === 'tested') {
      tier = 'CONDITIONALLY_SUPPORTED';
      rule = 'Integration-tested adapter; conditionally supported pending candidate physical host receipt.';
      conditionallySupported.push({
        id: hp.provider, category: 'host_provider', platformId: hp.platformId, tier,
        qualificationStatus: hp.qualificationStatus, supportClaim: hp.supportClaim,
        physicalGateVerified: physicalVerified, publicClaimRule: rule,
      });
    } else if (hp.qualificationStatus === 'partial') {
      tier = 'ADAPTER_AVAILABLE';
      rule = 'Adapter implemented; physical host cutover and rollback receipts pending.';
      adapterAvailable.push({
        id: hp.provider, category: 'host_provider', platformId: hp.platformId, tier,
        qualificationStatus: hp.qualificationStatus, supportClaim: hp.supportClaim,
        physicalGateVerified: physicalVerified, publicClaimRule: rule,
      });
    } else {
      plannedOrUnqualified.push({
        id: hp.provider, category: 'host_provider', platformId: hp.platformId, tier,
        qualificationStatus: hp.qualificationStatus, supportClaim: hp.supportClaim,
        physicalGateVerified: false, publicClaimRule: rule,
      });
    }
  }

  for (const osTarget of raw.targets?.osArchitectures ?? []) {
    const native = Boolean(osTarget.nativeExecutionVerified === true);
    if (osTarget.qualificationStatus === 'tested' && native) {
      productionQualified.push({
        id: osTarget.target, category: 'os_architecture', platformId: osTarget.platformId,
        tier: 'PRODUCTION_QUALIFIED', qualificationStatus: osTarget.qualificationStatus,
        supportClaim: osTarget.supportClaim, physicalGateVerified: true,
        publicClaimRule: 'Native runner execution verified in hosted CI.',
      });
    } else {
      conditionallySupported.push({
        id: osTarget.target, category: 'os_architecture', platformId: osTarget.platformId,
        tier: 'CONDITIONALLY_SUPPORTED', qualificationStatus: osTarget.qualificationStatus,
        supportClaim: osTarget.supportClaim, physicalGateVerified: false,
        publicClaimRule: 'Cross-compiled binary verified; native hardware gate pending.',
      });
    }
  }

  return {
    schemaVersion: String(raw.schemaVersion || '1.0.0'),
    sourceRegistry: 'config/qualification/target-matrix.json',
    generatedAt: new Date().toISOString(),
    productionQualified,
    conditionallySupported,
    adapterAvailable,
    plannedOrUnqualified,
  };
}

export function getCentralizedEditionPricingMatrix(): CentralizedEditionPriceItem[] {
  const authority = 'https://billing.airroofers.eu/api/v1/catalog?product=ugondu';
  const baseCart = 'https://billing.airroofers.eu/checkout?product=ugondu';
  return [
    {
      editionId: 'free', displayName: 'Free', aerobillPlanCode: 'PLN_UGONDU_FREE',
      currency: 'EUR', billingCycleDays: 30, serverAuthorityUrl: authority, referencePriceEur: 0,
      cartCheckoutUrl: `${baseCart}&edition=free&mode=activate`,
      preventDuplicateActiveSubscription: true, activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Local CLI diagnostics (doctor), offline plan preview, single-project permission check & 12 CLI locales.',
    },
    {
      editionId: 'starter', displayName: 'Starter', aerobillPlanCode: 'PLN_UGONDU_STARTER',
      currency: 'EUR', billingCycleDays: 30, serverAuthorityUrl: authority, referencePriceEur: 19,
      cartCheckoutUrl: `${baseCart}&edition=starter&mode=subscribe_or_extend`,
      preventDuplicateActiveSubscription: true, activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Single-operator AWS qualified delivery plus adapter-supported VPS/container workflows & atomic rollback.',
    },
    {
      editionId: 'pro', displayName: 'Pro', aerobillPlanCode: 'PLN_UGONDU_PRO',
      currency: 'EUR', billingCycleDays: 30, serverAuthorityUrl: authority, referencePriceEur: 49,
      cartCheckoutUrl: `${baseCart}&edition=pro&mode=subscribe_or_extend`,
      preventDuplicateActiveSubscription: true, activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Multi-environment pipelines, drift detection (DEISE), durable restoration (URRE), V9 policy-pack compilation & signed receipts.',
    },
    {
      editionId: 'team', displayName: 'Team', aerobillPlanCode: 'PLN_UGONDU_TEAM',
      currency: 'EUR', billingCycleDays: 30, serverAuthorityUrl: authority, referencePriceEur: 149,
      cartCheckoutUrl: `${baseCart}&edition=team&mode=subscribe_or_extend`,
      preventDuplicateActiveSubscription: true, activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Concurrent multi-operator lease fencing, shared environment locks, delegated approvals & CI release automation.',
    },
    {
      editionId: 'enterprise', displayName: 'Enterprise', aerobillPlanCode: 'PLN_UGONDU_ENTERPRISE',
      currency: 'EUR', billingCycleDays: 30, serverAuthorityUrl: authority, referencePriceEur: 499,
      cartCheckoutUrl: `${baseCart}&edition=enterprise&mode=subscribe_or_extend`,
      preventDuplicateActiveSubscription: true, activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Dedicated customer KMS trust roots, IAM Access Analyzer gates, private plugin registries & enterprise compliance SLA.',
    },
  ];
}

export function getRelatedAirRoofersProducts(): RelatedAirRoofersProduct[] {
  return [
    { productId: 'prod_akpati', slug: 'akpati', name: 'Akpati: Pro Camera & Studio', category: 'Computational Imaging & Field Evidence', summary: 'Computational magnification camera, Live Event Director, and SHA-256 field media custody.', url: 'https://akpati.io/', docsUrl: 'https://support.airroofers.eu/docs/akpati/' },
    { productId: 'prod_nein', slug: 'nein', name: 'NEIN Civic: Election Integrity', category: 'Civic Transparency & Verification', summary: 'Polling unit lookup, cryptographic result-sheet evidence capture, and multi-source tally reconciliation.', url: 'https://nein-civic.org/', docsUrl: 'https://nein-civic.org/orientation' },
    { productId: 'prod_dumcholu', slug: 'dumcholu', name: 'Dumcholu', category: 'Cross-Border Opportunity & Mobility', summary: 'Country-adaptive administrative guides, opportunity discovery, and structured workflow checklists.', url: 'https://dumcholu.com/', docsUrl: 'https://support.airroofers.eu/docs/dumcholu/' },
    { productId: 'prod_wazobiakey', slug: 'wazobiakey', name: 'WazobiaKey', category: 'Multilingual Input Systems', summary: 'Precision Nigerian and international multilingual keyboard across Android and iOS.', url: 'https://airroofers.eu/?page=products#wazobiakey', docsUrl: 'https://support.airroofers.eu/docs/wazobiakey/' },
    { productId: 'prod_azerty_plus', slug: 'azerty-plus', name: 'AZERTY+', category: 'Multilingual Input Systems', summary: 'Enhanced French and European typographic AZERTY keyboard for mobile and desktop workflows.', url: 'https://airroofers.eu/?page=products#azerty-plus', docsUrl: 'https://support.airroofers.eu/docs/azerty-plus/' },
    { productId: 'prod_ukwuanikey', slug: 'ukwuanikey', name: 'UkwuaniKey', category: 'Multilingual Input Systems', summary: 'Dedicated tonal diacritic and orthographic keyboard for Ukwuani and regional languages.', url: 'https://airroofers.eu/?page=products#ukwuanikey', docsUrl: 'https://support.airroofers.eu/docs/ukwuanikey/' },
    { productId: 'prod_mandatag', slug: 'mandatag', name: 'Mandatag', category: 'Entitlement & Cryptographic Licensing', summary: 'Fail-closed Ed25519 capability verification and license governance across all Air Roofers products.', url: 'https://license.airroofers.eu/public/verify', docsUrl: 'https://support.airroofers.eu/docs/mandatag/' },
    { productId: 'prod_aerobill', slug: 'aerobill', name: 'AeroBill', category: 'Federated Billing & Settlement', summary: 'Multi-currency edition pricing, prepaid credit metering, and signed webhook reconciliation.', url: 'https://billing.airroofers.eu/', docsUrl: 'https://support.airroofers.eu/docs/aerobill/' },
  ];
}
