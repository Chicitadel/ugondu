/******************************************************************************
 * Project        : Ugondu — Sovereign Core Platform
 * Module         : Commercial & Legal Policy Documentation
 * File           : Privacy_Policy.md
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

# Privacy Policy

**Product:** Ugondu — Sovereign Core Platform  
**Data Controller (Platform Operations):** AIR ROOFERS (*Société par actions simplifiée à associé unique*, RCS Paris 943 432 534)  
**Registered Seat:** 229 rue Saint-Honoré, 75001 Paris, France  
**Privacy & DPO Contact:** `privacy@airroofers.eu` · `dpo@airroofers.eu`  
**Effective Date:** 2026-12-14  
**Document Version:** 1.0.0  
**Status:** ACTIVE — GOVERNANCE CERTIFIED

---

## 1. Controller Identity, Regulatory Alignment & Privacy-by-Design

**AIR ROOFERS SASU** ("**Air Roofers**", "**we**", "**us**") processes personal data in strict compliance with:
- **Regulation (EU) 2016/679** (General Data Protection Regulation — **GDPR / RGPD**);
- **French Law No. 78-17 of 6 January 1978** as amended (*Loi Informatique et Libertés*) and CNIL guidance;
- Applicable platform privacy rules (including Google Play User Data & Input Method Editor policies where mobile clients apply, and the Nigeria Data Protection Act **NDPA 2023** where Nigerian users interact with multilingual keyboards or civic platforms).

### 1.1 Controller vs. Processor Roles
- **Air Roofers as Data Controller:** For account registration (`identity.airroofers.eu`), entitlement verification (`license.airroofers.eu`), EUR invoicing and tax compliance (`billing.airroofers.eu`), security abuse prevention, and opt-in product waitlists/support inquiries.
- **Air Roofers as Data Processor (or Zero-Access Local Tool Vendor):** Where Professional, Studio, NGO, or Enterprise Customers process their own workspace data using hosted capabilities of **UGONDU**, governed by the companion **Data Processing Agreement (`POL-DPA`)** under GDPR Article 28. Purely local offline computations on the User's own device remain under the User's direct custody.

---

## 2. Product-Specific Privacy Guarantees

- **MULTI-HOST DEPLOYMENT, MIGRATION & REPAIR ASSUMPTION OF RISK:** Ugondu executes automated deployment DAGs, DNS/SSL cutovers, database/filesystem migrations between and within hosts (AWS, Google Cloud, Azure, DirectAdmin, cPanel, VPS, SSH/SFTP), drift detection, and automated repair/restore actions instructed by the Customer. **Infrastructure mutations carry inherent operational risk.** The Customer bears **100% sole responsibility** for: (a) validating all deployment plans in a non-production staging environment first; (b) maintaining verified, independent, immutable off-host backups of all target databases, filesystems, and DNS zones prior to every deployment, migration, or repair run; and (c) verifying post-cutover application health.
- **THIRD-PARTY CLOUD & HOSTING PROVIDER INDEPENDENCE:** Air Roofers SASU is an independent software vendor and is not affiliated with Amazon Web Services (AWS), Google Cloud, Microsoft Azure, WebPros (cPanel), DirectAdmin, Cloudflare, or the Customer's VPS/registrar providers. Air Roofers assumes **zero liability** for upstream cloud outages, hosting provider API changes, quota throttling, registrar propagation delays, SSL CA rate limits, or revoked third-party credentials.
- **CUSTOMER CREDENTIAL & SECRETS SOVEREIGNTY:** SSH keys, cloud IAM tokens, DirectAdmin/cPanel API login keys, and database credentials configured by the Customer remain under the Customer's sole custody and least-privilege responsibility. Customers must scope deployment credentials strictly to authorized target environments.

**Zero Sale of Personal Data:** Air Roofers **never** sells, rents, auctions, or monetizes personal data, typed text, vaulted media, repository trees, storage inventories, or civic reports to advertising networks or data brokers.

---

## 3. Categories of Data Processed, Purpose & Retention Matrix

| Data Category | Scope & Processing Behaviour | Retention Schedule |
|---|---|---|
| **Deployment Manifests, DAG Logs & Drift Reports** | Target host topology metadata, artifact SHA-256 digests, migration step states, and health-check outcomes. | Retained per Customer workspace audit retention policy (default 90 days for operational logs). |
| **Target Host Credentials & Secrets** | Scoped SSH/API tokens held in Customer's local runner vault or encrypted (`AES-256-GCM`) secret store; never logged in plaintext. | Zero plaintext logging; rotatable and revocable immediately by Customer. |
| **Identity, Mandatag & AeroBill Records** | Authenticated operator identity (`identity.airroofers.eu`), Ed25519 Mandatag capability tokens (`license.airroofers.eu`), and EUR invoices (`billing.airroofers.eu`). | Active contract term plus 10-year statutory French accounting retention for invoices. |
| **Console Session Cookies (`ugondu.airroofers.eu`)** | Strictly necessary `Secure`, `HttpOnly`, `SameSite` session and CSRF cookies. | Session duration or up to 30 days. |

---

## 4. Legal Bases for Processing (GDPR Article 6)

1. **Performance of a Contract (Art. 6(1)(b)):** Delivering requested product functionality, authenticating sessions, enforcing licensed Mandatag quotas/editions, and providing technical support.
2. **Explicit Opt-In Consent (Art. 6(1)(a)):** Optional online translation/writing gateways, optional analytics/cookies where applicable, pre-launch waitlist notifications, and any opt-in indexing feature (freely revocable at any time without affecting offline/core usage).
3. **Compliance with Legal Obligations (Art. 6(1)(c)):** Statutory French accounting, VAT invoicing, consumer withdrawal records, and lawful judicial/regulatory compliance.
4. **Legitimate Interests (Art. 6(1)(f)):** Cryptographic integrity verification, DDoS/fraud/abuse prevention, and vulnerability remediation, strictly balanced against user fundamental rights.

---

## 5. Security Measures, Encryption & International Transfers

5.1 **Technical & Organizational Measures (GDPR Art. 32):**
- Transport security via **TLS 1.3** across all `*.airroofers.eu` and product endpoints;
- **AES-256-GCM** authenticated encryption for sensitive persisted records and vaulted secrets;
- **Ed25519** cryptographic signatures on policy manifests, release artifacts, and Mandatag capability tokens;
- Strict tenant isolation, least-privilege access control, zero-plaintext credential logging, and automated anomaly protection.

5.2 **Hosting & Cross-Border Safeguards (GDPR Chapter V):** Primary Air Roofers infrastructure is hosted within the European Economic Area (France / EU). Where any subprocessor or edge CDN node operates outside the EEA, transfers are governed strictly by EU adequacy decisions (Art. 45) or European Commission Standard Contractual Clauses (**SCCs**, Decision (EU) 2021/914) with supplementary encryption safeguards.

---

## 6. Children's Privacy

**UGONDU** commercial accounts and enterprise workspaces are not directed to children under the age of 15 in France (French *Loi Informatique et Libertés* Art. 45) or under the applicable digital-consent age in the User's jurisdiction without verifiable parental or educational-institution authorization.

---

## 7. Your Data Protection Rights & Supervisory Authority

Under GDPR Articles 15–22 (and equivalent national laws), you have the right of **access**, **rectification**, **erasure** (*right to be forgotten*), **restriction**, **data portability**, **objection**, **withdrawal of consent at any time**, and the right under French law to define **post-mortem directives** regarding your personal data.

- **Exercise Your Rights:** Contact `privacy@airroofers.eu` or `dpo@airroofers.eu`. Verified requests receive a substantive response within thirty (30) calendar days.
- **Supervisory Authority:** You have the right to lodge a complaint with the **Commission Nationale de l'Informatique et des Libertés (CNIL)**, `3 Place de Fontenoy, TSA 80715, 75334 Paris Cedex 07, France` (`https://www.cnil.fr`), or the data protection authority of your habitual residence.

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
