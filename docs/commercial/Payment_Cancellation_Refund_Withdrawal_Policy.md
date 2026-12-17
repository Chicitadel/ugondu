/******************************************************************************
 * Project        : Ugondu — Sovereign Core Platform
 * Module         : Commercial & Legal Policy Documentation
 * File           : Payment_Cancellation_Refund_Withdrawal_Policy.md
 * Version        : 1.1.0
 * Author         : Ignatus Chika Ujomor | Founder & System Architect
 * Organization   : AIR ROOFERS (Société par actions simplifiée, RCS Paris 943 432 534)
 * Created Date   : 2026-10-01
 * Last Modified  : 2026-12-14
 * Classification : COMMERCIAL_AUTHORITY | OPERATIONAL — APPROVED
 *
 * Governance:
 * - Corporate Policy Baseline — Approved & Operational
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 * - Modularization Enforced
 *
 * Standards:
 * - ISO/IEC 27001
 * - SOC 2 Type II Controls Alignment
 * - OWASP ASVS v4
 * - GDPR / RGPD (Regulation (EU) 2016/679) & French Loi Informatique et Libertés
 * - French Intellectual Property Code (Code de la propriété intellectuelle)
 * - French Consumer Code & Civil Code (Code de la consommation & Code civil)
 *
 * Signatures:
 * - Architecture Authority : Ignatus Chika Ujomor
 * - Corporate Authority    : AIR ROOFERS SASU
 * - Legal & Policy Office  : Air Roofers Corporate Legal & Compliance
 *
 * Copyright (c) 2025-2026 AIR ROOFERS SASU. All Rights Reserved.
 * Moral rights reserved by Ignatus Chika Ujomor under French CPI Art. L. 121-1.
 ******************************************************************************/

# Payment, Cancellation, Refund & Statutory Withdrawal Policy

**Product:** Ugondu — Sovereign Core Platform (`SKU-UGONDU-ENT`)  
**Commercial & Billing Authority:** AeroBill (`https://billing.airroofers.eu`)  
**Operating Company:** AIR ROOFERS (*Société par actions simplifiée à associé unique*, RCS Paris 943 432 534)  
**TVA Intracommunautaire:** FR89943432534  
**Billing Contact:** `billing@airroofers.eu` · `commercial@airroofers.eu`  
**Effective Date:** 2026-12-14  
**Document Version:** 1.1.0  
**Status:** ACTIVE — GOVERNANCE CERTIFIED

---

## 1. Federated Billing Architecture & Store Channel Interaction

1.1 **Exclusive Direct Billing Authority:** Across the Air Roofers ecosystem:
- **AeroBill (`billing.airroofers.eu`)** is the exclusive direct web commercial billing, EUR invoicing, VAT accounting, and refund engine;
- **Mandatag (`license.airroofers.eu`)** is the exclusive cryptographic entitlement and quota authority;
- **UGONDU** enforces entitlements locally or at service boundaries and never stores raw payment card numbers (PAN/CVV).

1.2 **Third-Party Mobile App Marketplaces (Google Play / Apple App Store):** Where a Consumer purchases a mobile edition upgrade of **UGONDU** directly through Google Play Billing or Apple In-App Purchase, payment processing, local currency display, subscription cancellation, and store-managed refund requests are governed directly by that marketplace's billing portal and statutory consumer rules, while Mandatag synchronizes the resulting verified entitlement.

1.3 **Free, Community & Pre-Launch Tiers:** Community, open civic, and pre-launch evaluation tiers carry **EUR 0.00** charge, require no payment method unless upgrading, and establish zero monetary refund liability.

---

## 2. Pricing, Euro (EUR) Denomination, VAT & Renewals

2.1 **Authoritative Currency:** Direct Air Roofers rate cards and AeroBill invoices are denominated exclusively in **Euros (EUR, €)**.

2.2 **Value Added Tax (TVA / EU OSS):**
- **Consumers (*Consommateurs*):** Prices are displayed **TTC (*Toutes Taxes Comprises*)**, inclusive of applicable French or EU Member State VAT.
- **Professionals & Enterprises (*Professionnels*):** Prices are quoted **HT (*Hors Taxes*)**. Validated EU cross-border VIES VAT numbers qualify for EU reverse-charge (*autoliquidation de la TVA*) where applicable.

2.3 **Automatic Renewal & One-Click Cancellation:** Recurring monthly or annual subscriptions renew automatically unless cancelled prior to the renewal timestamp via `https://billing.airroofers.eu` (including French Consumer Code Art. L. 215-1-1 electronic termination access) or the applicable mobile app store subscription screen. Cancellation stops future renewals while preserving access through the end of the already-paid billing cycle.

2.4 **Failed Payments & Grace Suspension:** If a recurring charge fails, AeroBill retries over a ten (10) calendar day grace window with email notice before transitioning the associated Mandatag capability token to `SUSPENDED` (reverting to free Community limits where a free tier exists).

---

## 3. Activation Event & Consumer Right of Withdrawal (*Droit de Rétractation*)

3.1 **Statutory 14-Day Consumer Right (French Consumer Code Art. L. 221-18):** EEA Consumers contracting remotely via AeroBill enjoy fourteen (14) calendar days from contract conclusion to withdraw without giving any reason, by emailing `billing@airroofers.eu` with their order reference or submitting the statutory withdrawal statement.

3.2 **Digital Content Waiver Upon Express Immediate Activation (Art. L. 221-28, 13°):** For standalone digital content / immediate license-token unlocking not supplied on a tangible medium, the 14-day right of withdrawal **ceases upon the Activation Event** (initial Mandatag license handshake, gated binary download, or consumption of paid quota units) **only when**:
1. The Consumer gave prior express consent to immediate commencement during the 14-day withdrawal window;
2. The Consumer expressly acknowledged loss of the withdrawal right upon commencement; and
3. Air Roofers delivered durable-medium confirmation (*support durable*, Art. L. 221-13).

3.3 **Digital Services Pro-Rata Rule (Art. L. 221-25):** For continuous hosted digital services where the Consumer expressly requested immediate start within the 14-day window, the Consumer retains the withdrawal right during those 14 days subject to paying the proportionate pro-rata amount for service days/units consumed prior to withdrawal notice.

3.4 **B2B / Professional Orders:** The statutory consumer right of withdrawal does **not** apply to Professional, Studio, NGO, Institutional, or Enterprise contracts (save solely within the narrow strict conditions of Art. L. 221-3 for off-premises micro-enterprises, which do not apply to online software procurement). All B2B fees are non-refundable once the entitlement is provisioned, except where expressly provided in an executed Enterprise SLA.

---

## 4. Statutory Digital Conformity & Chargeback Governance

4.1 **Consumer Statutory Conformity Guarantee (Art. L. 224-25-12 et seq.):** EEA Consumers benefit from the statutory guarantee of conformity for digital content and digital services supplied under contract, distinct from commercial warranties.

4.2 **Good-Faith Billing Resolution Prior to Chargebacks:** Initiating an unfounded bank chargeback against a validly delivered and activated digital entitlement without first contacting `billing@airroofers.eu` immediately suspends the disputed Mandatag license token pending payment-processor adjudication, preserving immutable Legal Checkout Records (terms SHA-256 hash, timestamp, IP, and durable-medium consent proof) under French Civil Code Article 1366.

---

## Governing Law, Consumer Mediation & Exclusive Jurisdiction

1. **Governing Law:** This instrument and any non-contractual obligations arising out of or in connection with **Ugondu — Sovereign Core Platform** are governed exclusively by **French substantive law** (*droit français*), excluding conflict-of-laws rules and expressly excluding the United Nations Convention on Contracts for the International Sale of Goods (CISG). Where you qualify as an EEA Consumer (*Consommateur*), you additionally retain any mandatory statutory protections of your country of habitual residence that cannot be derogated from by agreement under Regulation (EC) No 593/2008 (Rome I, Art. 6).
2. **Mandatory Amicable Resolution First:** Prior to initiating formal proceedings, any party raising a dispute shall submit a detailed written notice to `legal@airroofers.eu` allowing thirty (30) calendar days for good-faith amicable resolution.
3. **Free Consumer Mediation (*Médiation de la consommation* — Art. L. 612-1 & L. 616-1):** Unresolved consumer disputes may be referred free of charge by an EEA Consumer to Air Roofers' designated consumer mediator:
   - **CM2C — Centre de la Médiation de la Consommation de Conciliateurs de Justice**
   - Postal Address: `14 rue Saint Jean, 75017 Paris, France`
   - Online Referral: `https://www.cm2c.net` | Email: `cm2c@cm2c.net`
4. **Exclusive Jurisdiction of the Courts of Paris:** For all Professional, Enterprise, Institutional, and non-Consumer disputes (and for Consumer disputes to the fullest extent permitted by applicable law), exclusive territorial and subject-matter jurisdiction is vested in the **competent courts of Paris, France** (*Tribunal des activités économiques de Paris* or *Tribunal judiciaire de Paris*, including summary *référé* and intellectual-property chambers), notwithstanding plurality of defendants or third-party warranty claims.

---

## Corporate Legal Identification & Policy Cross-References

- **Legal Entity:** AIR ROOFERS, *Société par actions simplifiée à associé unique (SASU)*, Share Capital 500.00 €, **943 432 534 R.C.S. Paris**, Registered Office: **229 rue Saint-Honoré, 75001 Paris, France**, Intra-Community VAT: **FR89943432534**
- **Originating Author & System Architect:** Ignatus Chika Ujomor
- **Legal & Privacy Contacts:** `legal@airroofers.eu` · `privacy@airroofers.eu` · `security@airroofers.eu` · `billing@airroofers.eu`
- **Canonical Policy Portal:** `https://policies.airroofers.eu/?product=ugondu`
- **Product / Documentation Portal:** `https://ugondu.airroofers.eu`
- **Federated Authorities:** Entitlements `https://license.airroofers.eu/public/verify` · Billing `https://billing.airroofers.eu/` · Discovery Sitemap `https://support.airroofers.eu/docs/sitemap/`
