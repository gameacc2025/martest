# PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19

**Updated:** 2026-12-03  
**Repository:** `gameacc2025/martest`  
**Branch:** existing `main` only  
**Latest verified code SHA:** `1507c796661812727ad46cb81112e932391a26e8`  
**Latest documentation-only commit:** `66d1ad524b74588145f743da54f23c2f6808a15e`

## Verified acceptance

- **CI PASS:** [47148882883](https://github.com/gameacc2025/martest/actions/runs/47148882883) — 87 frontend/shared test files, 1,983 backend tests, 18 architecture/session tests; all three application builds passed.
- **Migration PASS:** [47148883183](https://github.com/gameacc2025/martest/actions/runs/47148883183) — 21 migrations applied to fresh PostgreSQL; 101 Prisma models / 102 PostgreSQL tables; schema parity and all 101 model-table / 1,009 scalar-column comments passed.
- **Runtime + Browser PASS:** [47148882851](https://github.com/gameacc2025/martest/actions/runs/47148882851) — Compose health, migrations, model parity, seeds twice, retail seed idempotency, catalog/checkout, B2C order/sandbox-payment/reservation, price-tier/inventory concurrency, notification idempotency, CRM transaction/concurrency, role grants, 12/12 Playwright tests and teardown.

## Completed in the latest pass

- Company lifecycle RBAC: `ACTIVE` requires `companies.activate`; `INACTIVE` and `SUSPENDED` require `companies.deactivate`. Opposite-direction permission escalation is denied and covered by route tests.
- User access AuditLog: `setAccessActive` now selects the previous `AccessProfile.isActive`; audit metadata records exact before/after values and has regression coverage.
- PostgreSQL metadata: the latest forward-only migration and verifier ensure every Prisma model table and scalar column has a non-empty PostgreSQL comment.
- Existing B2B and B2C flows remain active in parallel; the latest runtime/browser acceptance passes both B2B RFQ and B2C sandbox order flows.

## Next tasks — priority order

### P0 — Security and tenant isolation
1. Continue route-wide IDOR/tenant audit for Support, CRM, Address, Company and remaining domains; do not infer complete coverage from Product/CMS/Support spot checks.
2. For every nested resource, verify parent and child ownership in the same query or transaction for read/update/delete/download operations.
3. Review staff overrides: require STAFF access context, not merely a SUPER_ADMIN role string; verify all status transitions use direction-specific permissions.
4. Audit every rich HTML/Markdown consumer and API response. Confirm sanitization occurs before public delivery, then add stored-XSS regression cases for each sink.
5. Review attachment storage path containment, authorization, visibility and deletion consistency.

### P1 — Reporting and product quality
1. F2 reporting: obtain owner-approved date range, timezone, currency aggregation and performance SLO before changing report semantics. Current all-time reports must be labelled honestly.
2. F3–F5: finish route-wide loading/empty/error states, RTL, measured light/dark contrast, keyboard/focus, labels, zoom/reflow and browser review.
3. Continue B2B CRM/Inquiry/RFQ and B2C Retail/Cart/Orders in parallel; preserve both flows in regression acceptance.

### P1/P2 — External and commercial gates
- SMTP/Twilio real delivery requires configured providers and approved test recipients.
- Live payment/webhooks, shipping/tax/commission, cancellation/returns/refunds, finance/settlement and production deployment require owner/legal/provider approval.
- AuditLog retention/archive/legal-hold/purge policy requires an owner/legal decision. Do not implement purge without it.
- Owner Windows/Docker/local/shared PostgreSQL migration and runtime remain unverified.

## Required workflow

1. Inspect current `main`, route/controller/service and relevant domain tests before editing.
2. Make one bounded change; preserve applied migration history and existing B2B/B2C behavior.
3. Run relevant tests/builds, then verify exact-main CI, fresh PostgreSQL migration/parity and Runtime/Playwright.
4. Commit directly to `main`; record exact SHA and workflow evidence in `.ai/WORKLOG.md`.
5. Re-read main after every commit because another session may publish concurrently.

## Hard constraints

- No branch, worktree, PR, detached checkout, force-push or history rewrite.
- No `prisma db push`, database reset or destructive seed/cleanup.
- Never edit an applied migration; use a forward-only additive migration.
- No fabricated dates/timezones, SLOs, legal rules, payment/refund policy or provider credentials.
- No hosted Graphify dependency or online account requirement.
- GitHub Actions success does not imply the owner's local Windows/Docker/shared DB is current.
