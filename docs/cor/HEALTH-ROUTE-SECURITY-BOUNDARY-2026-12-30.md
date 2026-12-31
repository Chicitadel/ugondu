# Ugondu Health Route Security Boundary

**Finding:** UG-SEC-HEALTH-001  
**Date:** 2026-12-30  
**Disposition:** Public minimal JSON probes implemented; authenticated human admin dashboard blocked pending approved identity integration.

## Required public contract

- `GET /health` -> `200 {"status":"ok"}` or `503 {"status":"not_ready"}`.
- `GET /health/live` -> `200 {"status":"alive"}`.
- `GET /health/ready` -> `200 {"status":"ready"}` or `503 {"status":"not_ready"}`.
- These routes remain machine-readable JSON regardless of `Accept: text/html`; no HTML or branded dashboard is returned by probe routes.
- Public probe bodies do not expose service identifiers, versions, build SHAs, dependency names, timings, endpoint names or raw dependency exception details.

## Implementation record

- `server/shared/health-contract.ts` was changed to return status-only public liveness, readiness and health payloads.
- Internal dependency evaluation remains available to the process but is not serialized on public probe routes.
- `server/engine-core/src/bootstrap/__tests__/key-cors-health.spec.ts` adds assertions for all three probe paths, content-negotiation attempts, secret-bearing dependency exception messages and 503 failure semantics.

## Human administrator route boundary

The reviewed services expose:
- Engine Core deployment-passport guard (`X-Ugondu-Passport-ID`) for deployment admission. This is not a human administrator session.
- Billing Gateway service-identity token verification scoped to `billing-gateway`. This is a service-to-service credential, not an interactive administrator identity.
- No verified shared human-admin bearer/session middleware was established across Engine Core, Billing Gateway, Plugin Manager, Event Bus and Repository Adapter in this review.

Do not reuse deployment passports or service-to-service tokens as human admin dashboard credentials. Do not invent a local password, query parameter, static secret or header-only administrator bypass.

**Blocked:** `GET /admin/health` remains unavailable until the approved central human identity/role contract is identified and integrated. Once available, the route must verify token signature, expiry, issuer/audience, revocation/session version, administrator/reviewer role and audit access. Health details must be allowlisted and redacted. A separate branded portal may consume this authenticated JSON API, but the portal itself is not the security boundary.

## Validation boundary

GitHub Actions exact-head tests are required before merge. This document and implementation are not proof of deployed runtime behaviour. Production probes and the protected admin route must be verified against each service after deployment.


## CI trigger qualification update — 2026-12-30
- Added `cor/**` to the push and pull-request branch filters in `.github/workflows/ci.yml`; previously the health remediation branch name did not match the listed trigger filters.
- GitHub workflow `Ugondu CI/CD Pipeline` is confirmed `active`.
- The exact branch head after this workflow change is `72f0f64afca4ba7099416fdb74919a33a5e8f154`.
- At the time of this documentation check, GitHub's workflow-run lookup returned no run record for this exact head. Workflow activation and trigger configuration are verified; hosted execution is not yet verified.
