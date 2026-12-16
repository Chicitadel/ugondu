/******************************************************************************
 * Project        : Ugondu — Sovereign Core Platform
 * Module         : Commercial & Legal Policy Documentation
 * File           : Terms_of_Service.md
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

# Terms of Service

**Product:** Ugondu — Sovereign Core Platform  
**Service Provider:** AIR ROOFERS (*Société par actions simplifiée à associé unique*, RCS Paris 943 432 534)  
**Product Release Baseline:** 1.0.0 — Production Commercial Release v1.0.0 (`https://ugondu.airroofers.eu` — Universal Multi-Platform Deployment, Migration & Recovery Orchestrator).  
**Effective Date:** 2026-12-14  
**Document Version:** 1.0.0  
**Status:** ACTIVE — GOVERNANCE CERTIFIED

---

## 1. Introduction, Contracting Entity, and Precedence

These Terms of Service ("**Terms**") govern access to and use of **Ugondu — Sovereign Core Platform**, including its web portals, APIs, cloud gateways, documentation resources, and federated commercial services ("**Services**"), operated by **AIR ROOFERS**, a simplified joint-stock company (*Société par actions simplifiée à associé unique*) incorporated in France with share capital of 500.00 €, registered under **943 432 534 R.C.S. Paris**, with registered office at **229 rue Saint-Honoré, 75001 Paris, France**, VAT **FR89943432534** ("**Air Roofers**", "**we**", "**us**").

### 1.1 Document Precedence Hierarchy
In the event of any conflict across the **UGONDU** legal suite at `https://policies.airroofers.eu/?product=ugondu`, priority follows this subject-matter order:
1. Non-waivable mandatory statutory provisions (French *Code de la consommation*, GDPR, French CPI);
2. Executed Enterprise Order Form or Master Services Agreement (if any);
3. Data Processing Agreement (`POL-DPA`) — authoritative on GDPR Article 28 personal-data processing;
4. End User License Agreement (`POL-EULA`) — authoritative on downloadable/installed client software;
5. These Terms of Service (`POL-TOS`) — authoritative on web portals, APIs, cloud gateways, and user conduct;
6. Payment, Cancellation, Refund & Withdrawal Policy (`POL-PAY`) — authoritative on EUR billing and statutory withdrawal;
7. Support & SLA Schedule (`POL-SLA`) and Security & Responsible Disclosure Policy (`POL-SECR`).

---

## 2. Service Scope and Mandatory Domain Safeguards

2.1 **Functional Overview:** **Ugondu** (`Ugondu — Sovereign Core Platform` / Universal Deployment Intelligence Platform) is a deterministic multi-platform deployment orchestration, host-to-host and cross-cloud migration, configuration drift detection, and automated repair/restore platform supporting Git workflows as well as AWS, Google Cloud, Microsoft Azure, DirectAdmin, cPanel, bare-metal VPS, and containerized environments.

2.2 **Release & Availability Posture:** Production Commercial Release v1.0.0 (`https://ugondu.airroofers.eu` — Universal Multi-Platform Deployment, Migration & Recovery Orchestrator). Air Roofers continuously evolves its platform and reserves the right to enhance, rate-limit, update, or retire non-contracted free/preview endpoints to protect security, legal compliance, and platform stability.

2.3 **Critical Domain Disclaimers & User Verification Duties:**
- **MULTI-HOST DEPLOYMENT, MIGRATION & REPAIR ASSUMPTION OF RISK:** Ugondu executes automated deployment DAGs, DNS/SSL cutovers, database/filesystem migrations between and within hosts (AWS, Google Cloud, Azure, DirectAdmin, cPanel, VPS, SSH/SFTP), drift detection, and automated repair/restore actions instructed by the Customer. **Infrastructure mutations carry inherent operational risk.** The Customer bears **100% sole responsibility** for: (a) validating all deployment plans in a non-production staging environment first; (b) maintaining verified, independent, immutable off-host backups of all target databases, filesystems, and DNS zones prior to every deployment, migration, or repair run; and (c) verifying post-cutover application health.
- **THIRD-PARTY CLOUD & HOSTING PROVIDER INDEPENDENCE:** Air Roofers SASU is an independent software vendor and is not affiliated with Amazon Web Services (AWS), Google Cloud, Microsoft Azure, WebPros (cPanel), DirectAdmin, Cloudflare, or the Customer's VPS/registrar providers. Air Roofers assumes **zero liability** for upstream cloud outages, hosting provider API changes, quota throttling, registrar propagation delays, SSL CA rate limits, or revoked third-party credentials.
- **CUSTOMER CREDENTIAL & SECRETS SOVEREIGNTY:** SSH keys, cloud IAM tokens, DirectAdmin/cPanel API login keys, and database credentials configured by the Customer remain under the Customer's sole custody and least-privilege responsibility. Customers must scope deployment credentials strictly to authorized target environments.

---

## 3. Accounts, Federated Identity, and Entitlement Governance

3.1 **Federated Architecture:** Across the Air Roofers ecosystem:
- **Identity (`identity.airroofers.eu`)** manages authenticated operator and customer accounts where login is required;
- **Mandatag (`license.airroofers.eu`)** serves as the sole cryptographic entitlement, capability-token, and quota authority (`SKU-UGONDU-ENT`);
- **AeroBill (`billing.airroofers.eu`)** serves as the sole EUR commercial billing, VAT invoicing, and refund authority (supplemented by official mobile app-store billing rails where purchases are completed directly inside Google Play or Apple App Store).

3.2 **Credential Custody:** Customers are solely responsible for safeguarding account passwords, API keys, OAuth sessions, and device access, and must report suspected compromise immediately to `security@airroofers.eu`.

---

## 4. Acceptable Use Policy & Prohibited Activities

Access to **UGONDU** is strictly conditioned on lawful, ethical, and proportionate use. Customers and Users must **never**:

- Using Ugondu connectors to access, probe, migrate, or modify any server, cloud account, cPanel/DirectAdmin tenant, or domain without explicit legal authorization from the infrastructure owner;
- Deploying malware, ransomware, illicit crypto-miners, phishing infrastructure, or unlawful content;
- Attempting to forge, replay, or bypass Ed25519-signed Mandatag deployment entitlements or plugin manifests.
- Probe, fuzz, flood, DDoS, or bypass authentication, rate limits, or tenant isolation boundaries across any `*.airroofers.eu` or product domain;
- Transmit malware, exploit payloads, or unlawful personal data lacking a valid legal basis under GDPR or applicable national data-protection law;
- Impersonate Air Roofers SASU, any electoral or governmental body, or any third-party individual or organization.

Air Roofers reserves the absolute right to immediately suspend or revoke tokens, remove unlawful hosted artifacts, and preserve forensic audit logs upon reasonable suspicion of abuse, security threat, or legal violation.

---

## 5. Customer Data, Third-Party Services, and Force Majeure

5.1 **Customer Responsibility for Content & Backups:** You represent and warrant that you hold all necessary rights, consents, and legal bases for any text, media, URL, configuration, or dataset processed via the Services, and that you maintain independent backups of all critical business, personal, and infrastructure data outside the Services.

5.2 **Third-Party Dependencies & Force Majeure (French Civil Code Art. 1218):** Air Roofers is not responsible for delays, interruptions, or failures caused by events beyond its reasonable control, including upstream cloud/datacenter failures, telecommunications or submarine-cable disruptions, DNS/CA outages, cyber-attacks, acts of government, natural disasters, or changes in third-party app-store, OS, or hosting APIs.

---

## 6. Limitation of Liability, Disclaimers & Indemnification

### Comprehensive Risk Allocation, Warranty Disclaimer & Developer Protection Shield

1. **"AS IS" and "AS AVAILABLE" Technical Provision:** Except solely for non-waivable statutory conformity guarantees owed to qualified Consumers (*Consommateurs*) under the French *Code de la consommation* (Articles L. 224-25-12 et seq.), **Ugondu — Sovereign Core Platform** and all associated outputs, diagnostics, translations, suggestions, validations, plans, and documentation are supplied strictly **"AS IS"** (*en l'état*) and **"AS AVAILABLE"** (*selon disponibilité*), under an obligation of means (*obligation de moyens*) and never an obligation of result (*obligation de résultat*). Air Roofers SASU expressly disclaims all implied warranties of merchantability, fitness for a particular purpose, uninterrupted operation, error-free output, or regulatory/judicial accreditation.
2. **Personal Immunity of Originating Author & Engineering Personnel (*Stipulation pour autrui*):** All contractual and legal relationships arise exclusively between the Customer/User and **AIR ROOFERS SASU** (`943 432 534 R.C.S. Paris`), a distinct corporate legal entity with limited liability. Pursuant to Article 1205 of the French *Code civil* (*stipulation pour autrui*), the Originating Author and System Architect (**Ignatus Chika Ujomor**), together with Air Roofers' software engineers, contributors, officers, employees, and contractors, are express third-party beneficiaries of all liability exclusions, caps, and indemnities herein. To the maximum extent permitted by applicable law, the Customer/User irrevocably waives any direct or personal claim, action, or recourse against any individual developer, architect, or officer in connection with the design, coding, operation, or documentation of the Product.
3. **Exclusion of Indirect, Consequential & Third-Party Damages:** Under no circumstances and under no legal theory (whether in contract, tort, negligence, strict liability, or otherwise) shall Air Roofers SASU or its developers be liable for any indirect, incidental, consequential, special, exemplary, or punitive damages, including without limitation: loss of profits, loss of revenue, loss of anticipated savings, business interruption, loss or corruption of data or storage volumes, cost of procurement of substitute goods or services, reputational harm, third-party platform/app-store/cloud/network outages, political or electoral disputes, or reliance on automated technical outputs without independent human verification.
4. **Strict Aggregate Monetary Liability Cap:** Subject solely to mandatory exceptions that cannot be excluded under French public-order law (specifically bodily injury, death, or proven willful misconduct / *dol*), the total cumulative and aggregate liability of **AIR ROOFERS SASU** across all claims, causes of action, and incidents combined shall in no event exceed:
   - **For Paid Subscriptions / Commercial Licenses:** The lesser of proven direct damages or the net license/subscription fees actually paid by the Customer to Air Roofers SASU via AeroBill (`billing.airroofers.eu`) specifically for **UGONDU** during the **twelve (12) months** immediately preceding the initial event giving rise to liability; and
   - **For Free, Community, Pre-Launch, Evaluation, or Open-Access Tiers:** **Zero Euros (EUR 0.00)**, reflecting the gratuitous nature of free-tier access. Where an applicable mandatory jurisdiction prohibits a zero-euro cap, aggregate liability for free-tier access shall be capped at the strict statutory minimum or **EUR 10.00**, whichever is lower.
5. **Comprehensive Defense, Indemnification & Hold-Harmless Covenant:** You agree to defend, indemnify, and hold completely harmless **AIR ROOFERS SASU**, **Ignatus Chika Ujomor**, and their officers, engineers, contractors, and affiliates from and against any and all third-party claims, demands, suits, regulatory investigations, administrative fines, damages, settlements, liabilities, and reasonable legal fees (*frais d'avocat*) arising out of or relating to: (a) your User/Customer Data, messages, media, target URLs, deployments, or civic submissions; (b) your breach of this Policy or any Product safeguard; (c) your failure to verify outputs, maintain backups, or obtain third-party consents; or (d) your violation of any applicable law or third-party intellectual property, privacy, electoral, consumer, or personality right.
6. **Contractual Limitation Period for Professional Claims (French Civil Code Art. 2254):** For all Professional, Enterprise, Partner, and Institutional Users, any claim or cause of action arising out of or related to the Product must be formally commenced within **twelve (12) months** after the claimant knew or reasonably should have known the facts enabling exercise of the right, failing which such claim is permanently extinguished and time-barred (*forclos*).

---

## 7. Modification of Terms, Suspension, and Termination

7.1 **Policy Evolution:** Air Roofers may update these Terms to reflect new product capabilities, security controls, or legislative updates. Every published version is assigned an immutable SHA-256 content digest and Ed25519 manifest signature on `https://policies.airroofers.eu/`. Material adverse changes to active paid subscriptions are notified at least thirty (30) days in advance.

7.2 **Termination:** Customers may discontinue free services at any time or cancel paid renewals via AeroBill / the applicable app store. Air Roofers may suspend or terminate access immediately for material breach, non-payment after grace notice, fraud, or statutory obligation.

---

## 8. Product References

- Ugondu Portal: `https://ugondu.airroofers.eu/`
- Documentation Portal: `https://support.airroofers.eu/docs/`
- Canonical Policy Suite: `https://policies.airroofers.eu/?product=ugondu`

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
