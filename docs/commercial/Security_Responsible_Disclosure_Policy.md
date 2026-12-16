/******************************************************************************
 * Project        : Ugondu — Sovereign Core Platform
 * Module         : Commercial & Legal Policy Documentation
 * File           : Security_Responsible_Disclosure_Policy.md
 * Version        : 1.2.0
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

# Security & Responsible Vulnerability Disclosure Policy

**Product:** Ugondu — Sovereign Core Platform  
**Security Authority:** Air Roofers Security Engineering (`security@airroofers.eu`)  
**Canonical `security.txt` Alignment:** RFC 9116  
**Effective Date:** 2026-12-14  
**Document Version:** 1.2.0  
**Status:** ACTIVE — GOVERNANCE CERTIFIED

---

## 1. Security Architecture Baseline

**AIR ROOFERS SASU** engineers **Ugondu — Sovereign Core Platform** under a defense-in-depth, zero-trust security model aligned with ISO/IEC 27001, SOC 2 security principles, and OWASP ASVS v4:

- **Cryptographic Standards:** Authenticated `AES-256-GCM` encryption for protected payloads; `TLS 1.3` transport security; `Argon2id` / salted modern credential hashing; `SHA-256` content addressing; and `Ed25519` asymmetric signatures sealing policy manifests, software updates, and Mandatag capability tokens (`https://license.airroofers.eu`).
- **Least-Privilege & Input Hygiene:** Strict schema validation, parameterized queries, output escaping, CSRF/CORS origin enforcement, and rate-limited public endpoints.
- **Data Minimization:** Offline-first execution wherever architecturally supported, zero keystroke harvesting, and strict separation between billing (`AeroBill`), licensing (`Mandatag`), and product workspaces.

---

## 2. Coordinated Vulnerability Disclosure & Safe Harbor

Air Roofers welcomes good-faith security research that helps keep users and infrastructure safe.

### 2.1 How to Submit a Vulnerability Report
Send an encrypted or confidential report directly to **`security@airroofers.eu`** containing:
1. Affected product (`UGONDU`), exact version/commit or URL, and target environment;
2. Clear, reproducible proof-of-concept steps (using **only your own test account**);
3. Observed impact assessment and suggested remediation (if any).

### 2.2 Target Triage & Remediation Timeline
- **Acknowledgment:** Within **48 hours** of receipt;
- **Initial Severity Triage:** Within **5 business days**;
- **Critical Patch / Mitigation Target:** Prioritized emergency remediation prior to coordinated public disclosure (90-day standard embargo unless mutually extended).

### 2.3 Conditional Legal Safe Harbor (French Penal Code Art. 323-1 et seq.)
Provided a researcher acts strictly in good faith and complies with **all** Rules of Engagement in Section 2.4 below, Air Roofers SASU commits **not** to initiate civil lawsuits or criminal referrals under Articles 323-1 to 323-7 of the French *Code pénal* (*accès ou maintien frauduleux dans un STAD*) solely for the authorized verification of a genuine security flaw.

*Note on Discretionary Recognition:* Unless separately invited into a written paid bug-bounty engagement, vulnerability submissions are voluntary and do not create an automatic entitlement to monetary bounties or employment; Air Roofers may offer hall-of-fame acknowledgment at its sole discretion.

### 2.4 Strict Rules of Engagement (Mandatory Conditions)
Safe harbor is **immediately void** if any testing involves:
- Accessing, downloading, modifying, or deleting real data belonging to any other user, citizen, creator, or customer (stop immediately at minimal harmless proof of concept, e.g., `whoami` / metadata echo on your own test account);
- Denial-of-Service (DoS / DDoS), automated high-volume fuzzing/scanners against production endpoints, spam flooding, or resource exhaustion;
- Social engineering, phishing, physical intrusion, extortion, or ransom demands;
- Attacking third-party client websites, upstream hosting providers, app stores, or non-Air Roofers domains without their separate written consent;
- Publicly disclosing unpatched vulnerability details before Air Roofers has released a fix or before expiration of the coordinated disclosure window.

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
