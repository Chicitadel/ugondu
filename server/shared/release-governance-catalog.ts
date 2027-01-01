/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Shared / Editions Pricing & Ecosystem Catalog
 * File           : release-governance-catalog.ts
 * Version        : 1.1.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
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

import type {
  CentralizedEditionPriceItem,
  RelatedAirRoofersProduct,
} from './release-governance';

export const LOCALIZED_HIGHLIGHTS: Record<string, {
  subject: string;
  intro: string;
  cta: string;
  items: Array<{ slug: string; title: string; summary: string }>;
}> = {
  en: {
    subject: 'Ugondu Update Available — Safer Status Checks, Universal 13-Family Host Engine & Smarter Guidance',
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
        title: 'Clear 5-Stage Universal Hosting Support Labels',
        summary: 'All 13 required hosting and cloud families now run on one unified execution layer and clearly show whether each target is Production-Qualified, Physically Qualified, Integration-Tested, Adapter-Implemented, or Required.',
      },
      {
        slug: 'language-and-defaults',
        title: 'Saved Language, Region & Mobile Long-Press Explainers',
        summary: 'Your chosen language, default cloud provider, and region stay safely saved, and mobile users can press-and-hold any control for instant plain-language guidance.',
      },
    ],
  },
  fr: {
    subject: 'Mise à jour Ugondu disponible — Statut protégé, moteur universel 13 familles et aide guidée',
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
        title: 'Qualification universelle transparente en 5 étapes',
        summary: 'Les 13 familles de plateformes requises fonctionnent sur un moteur unifié et affichent clairement leur niveau exact (Qualifié Production, Qualifié Physique, Testé Intégration, Adaptateur Implémenté ou Requis).',
      },
      {
        slug: 'language-and-defaults',
        title: 'Préférences de langue et aide mobile par appui prolongé',
        summary: 'Votre langue et votre région restent enregistrées, et un appui prolongé sur mobile affiche l’explication claire de chaque commande.',
      },
    ],
  },
};

export function buildCentralizedEditionPricingMatrix(): CentralizedEditionPriceItem[] {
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
      capabilitiesSummary: 'Single-operator AWS qualified delivery plus integration-tested multi-host/panel/container workflows & atomic rollback.',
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

export function buildRelatedAirRoofersProducts(): RelatedAirRoofersProduct[] {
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
