# Ugondu Edition Reference

**Status:** Canonical public summary  
**Canonical hierarchy:** `COMMUNITY → PROFESSIONAL → BUSINESS → ENTERPRISE → SOVEREIGN`

- `FREE` is a deprecated compatibility alias for `COMMUNITY`.
- `OEM` and `MSP` are commercial distribution overlays, not ranked editions.
- Mandatag exclusively owns license validity, signed entitlement issuance and feature authorization.
- AeroBill exclusively owns pricing, billing, invoicing, currency, discounts and checkout.
- Ugondu's CEG registry defines edition capability eligibility; runtime/provider/product qualification remains an independent release gate.

## Complete capability matrix

The complete, individually enumerated five-edition capability matrix is maintained in:
- [Public crawlable edition comparison](../web/ugondu.airroofers.eu/editions/index.html)
- [Machine-readable edition capability catalogue](../web/ugondu.airroofers.eu/edition-capabilities.json)
- [CEG capability entitlement graph](CEG-CAPABILITY-ENTITLEMENT-GRAPH.md)

The public matrix includes Ugondu foundation, delivery, intelligence, collaboration, governance, UPPIE and sovereign capabilities, plus the Akpati Web Extension and Akpati Media Manager integration profile. Akpati-owned features remain subject to compatible Akpati service availability and independent Akpati qualification.

## Pricing

No prices are stored in Ugondu source, edition documentation or fallback configuration. The public website reads current edition prices, currency, billing intervals and checkout links from the live AeroBill catalogue through the Ugondu server proxy. If the authority or canonical edition mapping is unavailable, the page displays no estimated or cached price.

## Enforcement

The client only presents the capability manifest. Mandatag is the authority for signed entitlement; the CEG registry is the capability eligibility model; actual feature execution must also pass implementation, security and qualification gates. An edition entitlement never upgrades provider qualification or bypasses least-privilege restrictions.
