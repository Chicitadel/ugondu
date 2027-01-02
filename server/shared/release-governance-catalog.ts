/******************************************************************************
 * Project        : Ugondu — Universal Deployment Intelligence Platform
 * Module         : Server / Shared / Editions Pricing & Ecosystem Catalog
 * File           : release-governance-catalog.ts
 * Version        : 1.2.0
 * Author         : Ignatus Chika Ujomor & Ujomor Systems Engineering Authority
 * Organization   : Air Roofers SASU
 * Created Date   : 2027-01-01
 * Last Modified  : 2027-01-02
 * Classification : ENTERPRISE | INTERNAL
 *
 * Governance:
 * - Corporate Policy Governed (Zero Hardcoded Prices / Zero Internal Billing Leakage)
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

export { LOCALIZED_HIGHLIGHTS } from './release-governance-highlights';

export function buildCentralizedEditionPricingMatrix(): CentralizedEditionPriceItem[] {
  const pricingEndpoint = 'https://ugondu.airroofers.eu/api/pricing.php';
  const baseCheckout = 'https://ugondu.airroofers.eu/api/checkout.php';
  return [
    {
      editionId: 'community',
      displayName: 'Community',
      priceSource: 'server-authoritative',
      pricingEndpoint,
      checkoutEndpoint: `${baseCheckout}?edition=community`,
      preventDuplicateActiveSubscription: true,
      activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Local CLI diagnostics, offline plan preview, single-project permission check, and 12 CLI locales.',
    },
    {
      editionId: 'professional',
      displayName: 'Professional',
      priceSource: 'server-authoritative',
      pricingEndpoint,
      checkoutEndpoint: `${baseCheckout}?edition=professional`,
      preventDuplicateActiveSubscription: true,
      activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Single-operator production AWS delivery plus integration-tested multi-host, container, and control-panel workflows with atomic rollback.',
    },
    {
      editionId: 'business',
      displayName: 'Business',
      priceSource: 'server-authoritative',
      pricingEndpoint,
      checkoutEndpoint: `${baseCheckout}?edition=business`,
      preventDuplicateActiveSubscription: true,
      activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Multi-environment pipelines, drift detection, durable restoration, policy-pack compilation, and signed deployment receipts.',
    },
    {
      editionId: 'enterprise',
      displayName: 'Enterprise',
      priceSource: 'server-authoritative',
      pricingEndpoint,
      checkoutEndpoint: `${baseCheckout}?edition=enterprise`,
      preventDuplicateActiveSubscription: true,
      activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Concurrent multi-operator lease fencing, shared environment locks, delegated approvals, and CI/CD release automation.',
    },
    {
      editionId: 'sovereign',
      displayName: 'Sovereign',
      priceSource: 'server-authoritative',
      pricingEndpoint,
      checkoutEndpoint: `${baseCheckout}?edition=sovereign`,
      preventDuplicateActiveSubscription: true,
      activeSubscriberPolicy: 'EXTEND_OR_UPGRADE_ONLY',
      capabilitiesSummary: 'Government-class isolated trust roots, offline sovereign bundles, private plugin registries, and dedicated compliance SLA.',
    },
  ];
}

export function buildRelatedAirRoofersProducts(): RelatedAirRoofersProduct[] {
  return [
    { productId: 'prod_akpati', slug: 'akpati', name: 'Akpati: Pro Camera & Studio', category: 'Computational Imaging & Field Evidence', summary: 'Computational magnification camera, Live Event Director, and cryptographic field media custody.', url: 'https://akpati.io/', docsUrl: 'https://support.airroofers.eu/docs/akpati/' },
    { productId: 'prod_nein', slug: 'nein', name: 'NEIN Civic: Election Integrity', category: 'Civic Transparency & Verification', summary: 'Polling unit lookup, cryptographic result-sheet evidence capture, and multi-source tally reconciliation.', url: 'https://nein-civic.org/', docsUrl: 'https://nein-civic.org/orientation' },
    { productId: 'prod_dumcholu', slug: 'dumcholu', name: 'Dumcholu', category: 'Cross-Border Opportunity & Mobility', summary: 'Country-adaptive administrative guides, opportunity discovery, and structured workflow checklists.', url: 'https://dumcholu.com/', docsUrl: 'https://support.airroofers.eu/docs/dumcholu/' },
    { productId: 'prod_wazobiakey', slug: 'wazobiakey', name: 'WazobiaKey', category: 'Multilingual Input Systems', summary: 'Precision Nigerian and international multilingual keyboard across Android and iOS.', url: 'https://airroofers.eu/?page=products#wazobiakey', docsUrl: 'https://support.airroofers.eu/docs/wazobiakey/' },
    { productId: 'prod_azerty_plus', slug: 'azerty-plus', name: 'AZERTY+', category: 'Multilingual Input Systems', summary: 'Enhanced French and European typographic AZERTY keyboard for mobile and desktop workflows.', url: 'https://airroofers.eu/?page=products#azerty-plus', docsUrl: 'https://support.airroofers.eu/docs/azerty-plus/' },
    { productId: 'prod_ukwuanikey', slug: 'ukwuanikey', name: 'UkwuaniKey', category: 'Multilingual Input Systems', summary: 'Dedicated tonal diacritic and orthographic keyboard for Ukwuani and regional languages.', url: 'https://airroofers.eu/?page=products#ukwuanikey', docsUrl: 'https://support.airroofers.eu/docs/ukwuanikey/' },
  ];
}
