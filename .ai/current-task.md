# PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19

**Updated:** 2026-12-03  
**Repository:** `gameacc2025/martest`  
**Branch:** existing `main` only  
**Latest verified code SHA:** `483c859dfd81399bfd1fd12ae52bb0a392c32355`  

## Verified acceptance

- **CI PASS:** [47192831119](https://github.com/gameacc2025/martest/actions/runs/47192831119) — 87 frontend/shared test files / 524 tests, 1,986 backend tests, 18 architecture/session tests; all three application builds passed.
- **Migration PASS:** [47192831107](https://github.com/gameacc2025/martest/actions/runs/47192831107) — 21 migrations applied to fresh PostgreSQL; 101 Prisma models / 102 PostgreSQL tables; schema parity and all 101 model-table / 1,009 scalar-column comments passed.
- **Runtime + Browser PASS:** [47192831108](https://github.com/gameacc2025/martest/actions/runs/47192831108) — Compose health, migrations, model parity, seeds twice, retail seed idempotency, catalog/checkout, B2C order/sandbox-payment/reservation, price-tier/inventory concurrency, notification idempotency, CRM transaction/concurrency, role grants, 12/12 Playwright tests and teardown.

## Completed in the latest passes

- Company lifecycle RBAC: `ACTIVE` requires `companies.activate`; `INACTIVE` and `SUSPENDED` require `companies.deactivate`. Opposite-direction permission escalation is denied and covered by route tests.
- User access AuditLog: `setAccessActive` records the previous and next `AccessProfile.isActive` values.
- Support attachments: download/delete storage keys are restricted to one filename under the support attachment root; traversal or corrupted keys fail closed.
- Support attachment deletion: DB metadata commits before physical file removal, preventing data loss when the transaction aborts. Tests cover traversal and simulated rollback.
- Support attachment upload: newly stored files are removed if the metadata/notification transaction fails; simulated DB rollback regression test passes in CI.
- PostgreSQL metadata: forward-only migration and verifier ensure every Prisma model table and scalar column has a non-empty PostgreSQL comment.
- B2B and B2C remain active together; latest runtime/browser acceptance covers B2C order/payment and B2B RFQ.

## Next tasks — priority order

### P0 — Security and tenant isolation
1. Continue route-wide IDOR/tenant audit for Product nested resources and any remaining domains; Address, Company, CRM, Support, Inquiry and core B2C/B2B order scopes were inspected in the latest read-only pass.
2. For every remaining nested resource, verify parent and child ownership in the same query or transaction for read/update/delete/download operations.
3. Review staff overrides: require STAFF access context, not merely a SUPER_ADMIN role string; verify all state transitions use direction-specific permissions.
4. Audit every rich HTML/Markdown consumer and API response. Confirm sanitization before public delivery and add stored-XSS regression cases for each sink.
5. Recheck attachment authorization, visibility, rollback cleanup and storage-path invariants as new upload surfaces are added.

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
