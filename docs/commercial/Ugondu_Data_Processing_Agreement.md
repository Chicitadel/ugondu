/******************************************************************************
 * Project        : Ugondu — Sovereign Core Platform
 * Module         : Commercial & Legal Policy Documentation
 * File           : Ugondu_Data_Processing_Agreement.md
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

# Data Processing Agreement (GDPR Article 28)

**Product:** Ugondu — Sovereign Core Platform  
**Data Processor:** AIR ROOFERS (*Société par actions simplifiée à associé unique*, RCS Paris 943 432 534)  
**Data Controller:** The Professional, Studio, NGO, Institutional, or Enterprise Customer ("**Customer**")  
**Effective Date:** 2026-12-14 (incorporated automatically into all B2B/Institutional Subscriptions & Pilots)  
**Document Version:** 1.0.0  
**Status:** ACTIVE — GOVERNANCE CERTIFIED

---

## 1. Scope, Applicability, and Roles (GDPR Art. 28)

1.1 **Automatic Incorporation:** This Data Processing Agreement ("**DPA**") forms an integral, legally binding part of the Terms of Service and Enterprise Agreement between **AIR ROOFERS SASU** ("**Processor**") and any Professional, NGO, Studio, Institutional, or Enterprise **Customer** ("**Controller**") whenever Air Roofers processes Personal Data on the Customer's behalf in connection with hosted or gateway services of **Ugondu — Sovereign Core Platform**.

1.2 **Local-Only Boundary Clarification:** For computations executed purely offline or locally on the Customer's own endpoints, CI runners, or mobile devices without transmission to Air Roofers servers, Air Roofers acts solely as a software licensor and does not receive or process Personal Data.

---

## 2. Processing Instructions & Customer Warranties

2.1 **Documented Instructions (Art. 28(3)(a)):** Air Roofers shall process Customer Personal Data solely on the documented instructions of the Controller as expressed through these policies, Customer workspace configurations, and explicit API/UI invocations, unless required otherwise by EU or French statutory law.

2.2 **Zero Unauthorized Model Training:** Air Roofers **never** uses private Customer workspace datasets, vaulted media, deployment credentials, or enterprise records to train public third-party generative models.

2.3 **Controller Lawfulness Warranty & Indemnity:** The Controller warrants that it possesses a valid legal basis under GDPR Article 6 (and Article 9 where special categories could ever appear), has delivered all required transparency notices and recording/scanning consents to data subjects, and does not upload prohibited or unlawful datasets. Controller shall indemnify and hold Processor harmless from any third-party or supervisory claim arising from Controller's unlawful instructions or unredacted inputs.

---

## 3. Annex I — Details of Processing

| Processing Element | Specification for UGONDU |
|---|---|
| **Subject Matter** | Provision of hosted/gateway capabilities, workspace storage, or verification APIs of **Ugondu — Sovereign Core Platform**. |
| **Duration** | Active subscription or pilot term, plus up to thirty (30) days post-termination export/purge window. |
| **Nature & Purpose** | Authenticated transmission, transient computation, encrypted workspace storage, integrity hashing, and support troubleshooting instructed by Controller. |
| **Categories of Data Subjects** | Authorized employees, contractors, creators, end-users, or test subjects designated by the Controller. |

### Product Data Handling Profile
| Data Category | Processing Boundary | Retention / Deletion |
|---|---|---|
| **Deployment Manifests, DAG Logs & Drift Reports** | Target host topology metadata, artifact SHA-256 digests, migration step states, and health-check outcomes. | Retained per Customer workspace audit retention policy (default 90 days for operational logs). |
| **Target Host Credentials & Secrets** | Scoped SSH/API tokens held in Customer's local runner vault or encrypted (`AES-256-GCM`) secret store; never logged in plaintext. | Zero plaintext logging; rotatable and revocable immediately by Customer. |
| **Identity, Mandatag & AeroBill Records** | Authenticated operator identity (`identity.airroofers.eu`), Ed25519 Mandatag capability tokens (`license.airroofers.eu`), and EUR invoices (`billing.airroofers.eu`). | Active contract term plus 10-year statutory French accounting retention for invoices. |
| **Console Session Cookies (`ugondu.airroofers.eu`)** | Strictly necessary `Secure`, `HttpOnly`, `SameSite` session and CSRF cookies. | Session duration or up to 30 days. |

---

## 4. Annex II — Technical and Organizational Security Measures (Art. 32)

1. **Confidentiality & Personnel Binding (Art. 28(3)(b)):** All authorized Air Roofers personnel are bound by strict written confidentiality and least-privilege access policies.
2. **Cryptographic Controls:** TLS 1.3 in transit; AES-256-GCM encryption at rest for sensitive records; Argon2id/modern salted password hashing; Ed25519 manifest and token signing.
3. **Isolation & Resilience:** Logical tenant separation, input validation, rate limiting, CSRF/XSS protections, and verifiable backup/rollback discipline.
4. **Personal Data Breach Notification (Art. 33):** Air Roofers notifies the Controller without undue delay — and within **forty-eight (48) hours** of confirming a Personal Data Breach affecting Customer Personal Data under Air Roofers' custody — providing actionable forensic impact and mitigation details. Notice of a breach does not constitute an admission of fault or liability.

---

## 5. Subprocessors, International Transfers, Audits & Deletion

5.1 **General Authorization of Subprocessors (Art. 28(2)):** Controller grants general written authorization for Air Roofers to engage vetted infrastructure, EU hosting, CDN/WAF, and PCI-DSS Level 1 billing subprocessors bound by equivalent Article 28 data-protection obligations. Material additions to hosted subprocessors are published at least fifteen (15) days prior to onboarding, permitting reasonable data-protection objection.

5.2 **International Transfers:** Any transfer outside the EEA relies strictly on EU Adequacy Decisions or the 2021 EU Standard Contractual Clauses (Module Two: Controller-to-Processor / Module Three: Processor-to-Processor) with supplementary encryption.

5.3 **Compliance Audits (Art. 28(3)(h)):** Air Roofers makes available cryptographic policy manifests, security documentation, and compliance questionnaires. Remote or on-site Customer audits (at most once annually unless triggered by a confirmed breach affecting Controller) require thirty (30) days' written notice, occur during Paris business hours at Controller's sole expense, and must never compromise multi-tenant security or trade secrets.

5.4 **Return and Deletion (Art. 28(3)(g)):** Upon contract termination or written Controller request, Air Roofers deletes or returns hosted Customer Personal Data within thirty (30) days, save solely for immutable statutory tax/billing archives mandated by French law.

5.5 **Liability Alignment:** Liability under this DPA is subject in aggregate to the exclusions and monetary liability caps established in the companion Terms of Service (`POL-TOS`) and EULA (`POL-EULA`).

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
