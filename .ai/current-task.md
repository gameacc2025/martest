# PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19

**Updated:** 2026-12-03  
**Repository:** `gameacc2025/martest`  
**Branch:** existing `main` only  
**Latest verified code SHA:** `580169fd91d7812cab65bb40f11eb3cb53045ab9`

## Verified acceptance

- **CI PASS:** [47146723811](https://github.com/gameacc2025/martest/actions/runs/47146723811) — 87 frontend/shared test files, 1,980 backend tests, 18 architecture/session tests; all three frontend builds passed.
- **Migration PASS:** [47146723777](https://github.com/gameacc2025/martest/actions/runs/47146723777) — 20 migrations applied to fresh PostgreSQL; 101 Prisma models / 102 tables; schema parity passed.
- **Runtime + Browser PASS:** [47146723882](https://github.com/gameacc2025/martest/actions/runs/47146723882) — service health, seeds twice, retail seed idempotency, catalog/checkout, order/sandbox payment/reservation lifecycle, price-tier and inventory concurrency, notification idempotency, CRM transaction/concurrency, role grants, 12/12 Playwright tests, teardown.

## Completed in the latest pass

- Corrected public retail eligibility: `ProductPriceTier.validFrom` is required, so the Prisma filter now uses `validFrom <= now` and `validTo IS NULL OR validTo >= now`. The previous null predicate caused catalog/checkout Prisma validation failures.
- Retail filter values now have explicit `INVALID_RETAIL_FILTER` validation.
- Website price sorting now sorts the already-loaded page locally; unsupported server-side price ordering is not requested.
- Fixed product-service test isolation by restoring Prisma mock methods before each test.
- Corrected route inventory/controller filter expectations and Storefront/CMS regression tests.
- Legal Terms/Privacy section headings are visible and semantically labelled.
- Confirmed B2C purchase/sandbox payment and B2B RFQ in the same browser acceptance run.
- Admin retail oversight exposes a read-only exception filter and safe webhook status. No payment mutation/retry is exposed.

## Next tasks — priority order

### P0 — Security and tenant isolation
- Complete the route-wide IDOR/tenant audit for modules not already covered.
- Verify each nested resource read/update/delete scopes the parent and child to the authenticated tenant; STAFF overrides must remain STAFF-context-only.
- Audit all HTML/Markdown consumers, not only CMS write paths; sanitize before public delivery and test stored-XSS payloads.
- Add regression tests for cross-company access and unauthorized state transitions.

### P1 — Reporting and quality
- F2: obtain owner-approved date range, timezone, currency aggregation and performance SLO before changing reports. Current all-time reports must be labelled honestly.
- F3–F5: finish route-wide visual states, RTL, light/dark contrast, keyboard/focus, labels, zoom/reflow and browser review.
- Continue B2B CRM/Inquiry/RFQ and B2C Retail/Cart/Orders in parallel.

### P1/P2 — External and commercial gates
- SMTP/Twilio real delivery requires configured providers and approved test recipients.
- Live payment/webhooks, shipping/tax/commission, cancellation/returns/refunds, finance/settlement and production deployment require owner/legal/provider approval.
- AuditLog retention/archive/legal-hold/purge policy requires an owner/legal decision. Do not implement purge without it.
- Owner Windows/Docker/local/shared PostgreSQL migration and runtime remain unverified.

## Required workflow

1. Inspect current `main` and relevant domain tests before editing.
2. Make one bounded change; preserve applied migration history and existing B2B/B2C behavior.
3. Run relevant tests/builds, then CI, fresh PostgreSQL migration/parity and Runtime/Playwright.
4. Commit directly to `main`; record exact SHA and workflow evidence in `.ai/WORKLOG.md`.
5. Do not mark owner-local, provider or production gates complete without direct evidence.

## Hard constraints

- No branch, worktree, PR, detached checkout, force-push or history rewrite.
- No `prisma db push`, database reset or destructive seed/cleanup.
- No fabricated dates/timezones, SLOs, legal rules, payment/refund policy or provider credentials.
- No hosted Graphify dependency or online account requirement.
- GitHub Actions success does not imply the owner's local Windows/Docker/shared DB is current.
