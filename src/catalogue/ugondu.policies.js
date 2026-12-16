/******************************************************************************
 * Project        : Ugondu — Sovereign Core Platform
 * Module         : Platform Policy Authority Catalogue Descriptor
 * File           : src/catalogue/ugondu.policies.js
 * Version        : 1.0.0
 * Author         : Ignatus Chika Ujomor | Founder & System Architect
 * Organization   : AIR ROOFERS (Société par actions simplifiée, RCS Paris 943 432 534)
 * Created Date   : 2026-10-01
 * Last Modified  : 2026-12-14
 * Classification : ENTERPRISE | PRODUCT POLICY CATALOGUE DESCRIPTOR
 *
 * Governance:
 * - Corporate Policy Baseline — Approved & Operational
 * - Security Reviewed
 * - Architecture Controlled
 * - Protocol Frozen
 *
 * Copyright (c) 2025-2026 AIR ROOFERS SASU. All Rights Reserved.
 * Moral rights reserved by Ignatus Chika Ujomor under French CPI Art. L. 121-1.
 ******************************************************************************/

'use strict';

module.exports = {
  product:     "ugondu",
  displayName: "UGONDU",
  fullName:    "Ugondu \u2014 Sovereign Core Platform",
  version:     "1.0.0",
  publisher:   'AIR ROOFERS',
  docsRoot:    "products/ugondu/docs/commercial",
  policies: [
    {
      id:        'POL-EULA',
      name:      'End User License Agreement',
      class:     'CLASS_B',
      version:   '1.0.0',
      status:    'ACTIVE',
      slug:      'eula',
      file:      'EULA.md',
      languages: ['en']
    },
    {
      id:        'POL-TOS',
      name:      'Terms of Service',
      class:     'CLASS_B',
      version:   '1.0.0',
      status:    'ACTIVE',
      slug:      'terms',
      file:      'Terms_of_Service.md',
      languages: ['en']
    },
    {
      id:        'POL-PRIV',
      name:      'Privacy Policy',
      class:     'CLASS_B',
      version:   '1.0.0',
      status:    'ACTIVE',
      slug:      'privacy',
      file:      'Privacy_Policy.md',
      languages: ['en']
    },
    {
      id:        'POL-COOK',
      name:      'Cookie & Local Browser Storage Policy',
      class:     'CLASS_B',
      version:   '1.0.0',
      status:    'ACTIVE',
      slug:      'cookies',
      file:      'Cookie_Policy.md',
      languages: ['en']
    },
    {
      id:        'POL-DPA',
      name:      'Data Processing Agreement',
      class:     'CLASS_B',
      version:   '1.0.0',
      status:    'ACTIVE',
      slug:      'dpa',
      file:      'Ugondu_Data_Processing_Agreement.md',
      languages: ['en']
    },
    {
      id:        'POL-PAY',
      name:      'Payment, Cancellation, Refund & Withdrawal Policy',
      class:     'CLASS_B',
      version:   '1.1.0',
      status:    'ACTIVE',
      slug:      'payment',
      file:      'Payment_Cancellation_Refund_Withdrawal_Policy.md',
      languages: ['en']
    },
    {
      id:        'POL-SLA',
      name:      'Support & Service Level Agreement Schedule',
      class:     'CLASS_A',
      version:   '1.0.0',
      status:    'ACTIVE',
      slug:      'sla',
      file:      'Support_SLA_Schedule.md',
      languages: ['en']
    },
    {
      id:        'POL-SECR',
      name:      'Security & Responsible Disclosure Policy',
      class:     'CLASS_A',
      version:   '1.2.0',
      status:    'ACTIVE',
      slug:      'security',
      file:      'Security_Responsible_Disclosure_Policy.md',
      languages: ['en']
    }
  ]
};
