# Agent Coordination — Active Board

## Current task

**PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19**  
**Coordinator:** main session  
**Branch policy:** existing `main` only; no branch, worktree, PR, detached checkout or force-push.

## Latest verified source

Code SHA: `098941daf1c36e3234ae869b15f618c0c1ff851d`

- CI: [47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) — PASS (87 frontend/shared files / 524 tests, 1,997 backend tests, 18 architecture/session tests, three builds).
- Fresh PostgreSQL migrations: [47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) — PASS (21 migrations, 101 Prisma models, 102 tables, 1,009 scalar columns and complete comments).
- Runtime/browser: [47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) — PASS (seed idempotency, B2C order/payment/reservation, B2B RFQ, concurrency, role grants, 12/12 browser tests and teardown).

## Completed latest slice

- updateUser and moveUserToCompany now remove out-of-scope roles transactionally on access-type changes; SUPER_ADMIN is never carried across a transition. Explicit company unassignment remains supported.
- Inventory COMPANY reads now filter balance, movements and reservations by the current parent Product company in each database query; STAFF cross-company path remains.
- AuditLog CSV export neutralizes spreadsheet formula prefixes; new tests cover formula payloads and unchanged JSON.
- Product status-history and activity-log child queries now reapply company ownership through the parent Product relation.
- Inventory reads now pass the Prisma client correctly to all four transaction-aware service queries; controller regression test verifies each argument.
- Product ownership is revalidated inside 11 write transactions: product update/delete, price-tier create/update/delete, image upload/delete/primary/sort and document upload/delete.
- Child update/delete queries include the parent product ID.
- Regression test simulates ownership transfer after preflight authorization and confirms the nested write fails closed.
- Targeted CMS spot-check confirms Magazine, About Us, Contact Us and Terms/Privacy use the shared browser sanitizer; Admin Article/Page management uses editor inputs rather than direct HTML rendering.
- Support attachment rollback cleanup, storage-path validation, transactional metadata deletion and PostgreSQL comments are covered by prior verified slices.
- B2C customer sandbox order/payment and B2B company RFQ pass the same runtime/browser acceptance.

## Remaining work — priority order

1. **P0 Security:** continue route-wide tenant/IDOR audit for unreviewed domains and nested-resource reads/downloads; complete repository-wide HTML/Markdown sink discovery.
2. **P1 Reporting:** obtain approved date-window, timezone, currency and performance-SLO semantics before changing all-time reports.
3. **P1 UI/accessibility:** route-wide loading/empty/error, RTL, light/dark contrast, keyboard/focus, labels, zoom/reflow and browser verification.
4. **P1/P2 providers and owner environment:** SMTP/Twilio and owner Windows/Docker/shared DB require configured environments and approved test recipients.
5. **P2/P3 commercial/legal:** live payment/webhooks, cancellation, returns/refunds, tax/shipping/commission, finance/settlement, AuditLog retention and production require explicit owner/legal/provider decisions. Keep these fail-closed.

## Execution rules

- B2B and B2C continue in parallel; preserve Inquiry/RFQ while improving Retail/Cart/Orders.
- Only the coordinator commits directly to `main`; verify exact SHA and GitHub Actions after each bounded slice.
- Never use `prisma db push`, migration reset, destructive cleanup or edits to an applied migration.
- Graphify hosted service is not available/authorized; do not add online Graphify dependencies. Use local tooling only if present.
- Do not claim owner-local or production verification from GitHub-hosted CI.
