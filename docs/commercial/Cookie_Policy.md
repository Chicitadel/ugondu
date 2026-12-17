/******************************************************************************
 * Project        : Ugondu — Sovereign Core Platform
 * Module         : Commercial & Legal Policy Documentation
 * File           : Cookie_Policy.md
 * Version        : 1.0.0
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

# Cookie & Local Browser Storage Policy

**Product:** Ugondu — Sovereign Core Platform (`https://ugondu.airroofers.eu`)  
**Data Controller:** AIR ROOFERS (*Société par actions simplifiée à associé unique*, RCS Paris 943 432 534)  
**Regulatory Alignment:** EU ePrivacy Directive 2002/58/EC, French *Loi Informatique et Libertés* Art. 82, CNIL Cookie Guidelines, and GDPR  
**Effective Date:** 2026-12-14  
**Document Version:** 1.0.0  
**Status:** ACTIVE — GOVERNANCE CERTIFIED

---

## 1. Zero Third-Party Ad-Tech & Tracking Guarantee

Web portals associated with **Ugondu — Sovereign Core Platform** (`https://ugondu.airroofers.eu` and `*.airroofers.eu`) enforce a strict privacy-first posture:
- **Zero third-party advertising cookies**, behavioral retargeting pixels, or cross-site ad-network trackers;
- **Zero silent analytics persistence without affirmative opt-in consent:** Any optional readership or interaction telemetry operates strictly fail-closed (`consent_analytics === true`) and never executes without the visitor's prior affirmative choice.

---

## 2. Inventory of Cookies & Local Browser Storage

| Name / Storage Key | Category | Purpose | Duration | Consent Basis (CNIL / Art. 82) |
|---|---|---|---|---|
| `PHPSESSID` / Authenticated Session Cookie | **Strictly Necessary** | Maintains authenticated portal session with `Secure`, `HttpOnly`, and `SameSite` flags. | Session (cleared on logout/close) | Exempt (strictly necessary for requested service) |
| `csrf_token` / Security Nonce | **Strictly Necessary** | Protects forms and API mutations against Cross-Site Request Forgery (CSRF). | Session | Exempt (essential security control) |
| `ar-policy-theme` / UI Theme & Accessibility Preference | **Functional (User-Requested)** | Remembers visitor-selected Dark/Light high-contrast display theme or collapsed TOC state in `localStorage`. | Persistent in browser until cleared | Exempt (explicit user interface preference) |
| `ar_cookie_consent` | **Strictly Necessary** | Records visitor's affirmative accept/decline choice so consent banners are respected deterministically. | Up to 6 months (per CNIL recommendation) | Exempt (consent proof storage) |
| Optional First-Party Analytics (only where applicable & opted-in) | **Optional Analytics** | Anonymized page engagement metrics where offered on editorial/public portals. | Disabled by default unless opted in | **Prior Express Opt-In Consent Required** |

---

## 3. Managing, Withdrawing, or Clearing Storage

Visitors may review, withdraw opt-in consent, or clear cookies and `localStorage` at any time via:
1. The portal's privacy/cookie preference control (where optional analytics exist); or
2. Standard browser privacy controls (Chrome, Firefox, Safari, Edge *Clear browsing data / Site settings*). Blocking strictly necessary session/CSRF cookies may prevent authenticated login while public read-only documentation and policy verification remain accessible.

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
