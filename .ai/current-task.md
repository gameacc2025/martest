# PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19

**Updated:** 2026-12-04  
**Repository:** `gameacc2025/martest`  
**Branch:** existing `main` only  
**Latest verified code SHA:** `54dadbf9e37ecd220b22c32318a886155c9f82f0`

## Verified acceptance

- **CI PASS:** [47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) — 87 frontend/shared test files / 524 tests, 18 architecture/session tests, 1,998 backend tests; Website, Company and Admin production builds passed.
- **Migration PASS:** [47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) — all 21 migrations applied to fresh PostgreSQL; 101 Prisma models / 102 PostgreSQL tables; schema parity and all 101 model-table / 1,009 scalar-column comments passed.
- **Runtime + Browser PASS:** [47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) — Compose health, migrations, model parity, seeds twice, retail seed idempotency, catalog/checkout, B2C order/sandbox-payment/reservation, price-tier/inventory concurrency, notification idempotency, CRM transaction/concurrency, role grants, 12/12 Playwright tests and teardown.


## Completed latest slice — AccessProfile enum and company-scope validation

- updateUser now accepts only the persisted AccessProfileType values STAFF and COMPANY; CUSTOMER is rejected before any writes.
- CompanyId-only changes require a recognized access profile and a valid target company for COMPANY users; STAFF users cannot retain a companyId.
- Explicit company unassignment via companyId=null remains supported.
- Role cleanup on access-type transitions remains transactional; SUPER_ADMIN is never carried across transitions.
- Commit: 54dadbf9e37ecd220b22c32318a886155c9f82f0; final exact-SHA CI, migration and runtime/browser acceptance all PASS.

## Completed latest slice — User access-type role-transition protection

- updateUser and moveUserToCompany now share transactional role-scope cleanup; SUPER_ADMIN is always removed during an access-type transition.
- Only COMPANY accounts can be moved between companies. STAFF/CUSTOMER conversion through moveUserToCompany is rejected.
- updateUser validates COMPANY assignment against an existing company, clears companyId on STAFF transitions, and preserves explicit COMPANY unassignment via companyId=null.
- Audit metadata records removed role IDs.
- Regression tests cover both transition directions, stale roles, invalid company assignment and explicit unassignment.
- Commits: 34ee07caa77d7264f8b77b4836c85d6455c168d6 and 54dadbf9e37ecd220b22c32318a886155c9f82f0; final exact-SHA CI, migration and runtime/browser all PASS.

## Completed latest slice — User company-move role-scope protection

- moveUserToCompany now rejects STAFF/CUSTOMER accounts; only an existing COMPANY account can be moved between companies.
- In the same transaction, non-COMPANY roles (including SUPER_ADMIN) are removed before the company move; COMPANY roles are preserved.
- Audit metadata records removed role IDs.
- Regression tests cover conversion rejection and stale role cleanup.
- Commit: 54dadbf9e37ecd220b22c32318a886155c9f82f0, pushed directly to existing main; exact-SHA CI, fresh PostgreSQL migration and Runtime/Playwright all PASS.

## Completed latest slice — Inventory tenant-scoped reads

- Company-scoped balance, available-stock, movement, active-reservation and checkout-key queries now include parent Product companyId and deletedAt filters in the database query.
- STAFF cross-company reads remain supported; COMPANY controller handlers pass the verified company ID.
- Regression tests cover service query filters and controller argument propagation.
- Commits: ecf3d79e0c98f416f32e03637183129d1853d12b and 54dadbf9e37ecd220b22c32318a886155c9f82f0; both pushed directly to main.
- Exact-SHA CI, fresh PostgreSQL migration validation and Runtime/Playwright all PASS.

## Completed latest slice — AuditLog CSV formula-injection protection

- AuditLog CSV export now prefixes an apostrophe when untrusted values begin with spreadsheet formula markers (=, +, -, @), including after leading whitespace/control/BOM characters; CSV quoting remains intact.
- Added regression coverage for HYPERLINK, whitespace, tab, carriage return, plus, minus and at-sign payloads.
- JSON export is unchanged.
- Commit: 54dadbf9e37ecd220b22c32318a886155c9f82f0, pushed directly to existing main; exact-SHA CI, fresh PostgreSQL migration and runtime/browser acceptance all PASS.

## Completed latest slice — Product nested-read tenant filtering

- Company product-history and activity-log queries now reapply parent Product ownership (companyId and deletedAt=null) in the child-row query itself.
- STAFF moderator cross-company read behavior remains unchanged.
- Regression assertions verify both child queries include the company-scoped parent relation.
- Commit: 54dadbf9e37ecd220b22c32318a886155c9f82f0, pushed directly to existing main; exact-SHA CI, fresh PostgreSQL migration and runtime/browser acceptance all PASS.

## Completed latest slice — Inventory read wiring

- Fixed four inventory controller/service signature mismatches by passing the Prisma client to balance, available-stock, movement and active-reservation reads.
- Added a regression test that checks all four handlers forward the expected client and product ID.
- Commit: `54dadbf9e37ecd220b22c32318a886155c9f82f0`, pushed directly to existing `main`.
- Exact-SHA CI, fresh PostgreSQL migration validation and runtime/browser acceptance all PASS.

## Completed latest slice — Product nested-write tenant revalidation

- Product ownership is revalidated inside all 11 write transactions, covering product update/delete, price-tier create/update/delete, image upload/delete/primary/sort and document upload/delete.
- Nested child update/delete filters include the parent `productId`, preventing a child identifier from being applied outside its owning product.
- Regression test simulates a company ownership transfer after preflight authorization and before transaction start; mutation is rejected without creating a price tier or history.
- Commit: `54dadbf9e37ecd220b22c32318a886155c9f82f0`, pushed directly to existing `main`.
- CMS consumer spot-check: Magazine, About Us, Contact Us and Terms/Privacy use the shared browser sanitizer; Admin Article/Page screens use editor inputs, not direct `v-html`. This is not a full repository-wide sink audit.

## Previously completed controls

- Company lifecycle RBAC requires `companies.activate` for ACTIVE and `companies.deactivate` for INACTIVE/SUSPENDED.
- User access AuditLog records previous and next `AccessProfile.isActive`.
- Support attachment download/delete paths fail closed for traversal/corrupted keys; DB metadata deletion is transactional; physical upload files are removed if metadata/notification transaction fails.
- B2B Inquiry/RFQ and B2C Retail/Cart/Orders remain enabled together. Runtime/browser acceptance proves B2C sandbox order/payment and B2B RFQ coexist.
- PostgreSQL metadata comments cover all 101 Prisma model tables and 1,009 scalar columns.

## Next tasks — priority order

### P0 — Security and tenant isolation
1. Continue route-wide IDOR/tenant audit for domains and nested resources not yet fully inspected. Product nested write paths above are covered; do not label the whole repository audited.
2. Inspect every nested-resource read/download path and every write path for parent/child ownership in the same transaction.
3. Review staff overrides and state transitions in remaining modules; require STAFF access context and direction-specific permissions.
4. Complete repository-wide HTML/Markdown sink discovery. For every sink, verify server-side delivery sanitization and client-side sanitization/escaping; add stored-XSS regression tests.
5. Recheck attachment authorization, visibility, storage-path and rollback cleanup invariants across all upload domains.

### P1 — Reporting and product quality
1. F2 reporting: obtain owner-approved date range, timezone, currency aggregation and performance SLO before changing report semantics. Label current all-time reports honestly.
2. F3–F5: finish route-wide loading/empty/error states, RTL, measured light/dark contrast, keyboard/focus, labels, zoom/reflow and browser review.
3. Continue B2B CRM/Inquiry/RFQ and B2C Retail/Cart/Orders in parallel; preserve both flows in regression acceptance.

### P1/P2 — External and commercial gates
- SMTP/Twilio real delivery requires configured providers and approved test recipients.
- Live payment/webhooks, shipping/tax/commission, cancellation/returns/refunds, finance/settlement and production require owner/legal/provider approval.
- AuditLog retention/archive/legal-hold/purge policy requires an owner/legal decision. Do not implement purge without it.
- Owner Windows/Docker/local/shared PostgreSQL and production remain unverified by GitHub-hosted CI.

## Required workflow

1. Inspect current `main`, route/controller/service and relevant tests before editing.
2. Make one bounded change; preserve applied migration history and B2B/B2C behavior.
3. Run relevant tests/builds, then verify exact-SHA CI, fresh PostgreSQL migration/parity and Runtime/Playwright.
4. Commit directly to existing `main`; verify remote HEAD and workflow evidence.
5. Update this file, `.ai/WORKLOG.md` and `.ai/agent-coordination/ACTIVE.md` after each verified slice.

## Non-negotiable constraints

- No new branch, worktree, PR, detached checkout or force-push.
- Never use `prisma db push`, migration reset, destructive cleanup or edits to an applied migration.
- Do not enable live payments, payouts, refunds or retention purge without owner/legal/provider approval.
- B2B and B2C must continue in parallel.
- Graphify hosted service is not authorized; no online Graphify dependency. Local tooling only if available.
- Do not claim owner-local or production verification from GitHub-hosted CI.
