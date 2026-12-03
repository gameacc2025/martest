# Agent Coordination — Active Board

## Current task

**PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19**  
**Coordinator:** main session  
**Branch policy:** existing `main` only; no branch, worktree, PR, detached checkout or force-push.

## Latest verified source

Code SHA: `483c859dfd81399bfd1fd12ae52bb0a392c32355`

- CI: [47192831119](https://github.com/gameacc2025/martest/actions/runs/47192831119) — PASS (87 frontend/shared test files, 1,985 backend tests, 18 architecture/session tests, three builds).
- Fresh PostgreSQL migrations: [47192831107](https://github.com/gameacc2025/martest/actions/runs/47192831107) — PASS (21 migrations, 101 Prisma models, 102 tables, 1,009 scalar columns and all model-table comments).
- Runtime/browser: [47192831108](https://github.com/gameacc2025/martest/actions/runs/47192831108) — PASS (seed idempotency, retail/order/payment/reservation lifecycle, concurrency, CRM, role grants, 12/12 browser tests and teardown).

## Completed latest slices

- Company status RBAC requires `companies.activate` for ACTIVE and `companies.deactivate` for INACTIVE/SUSPENDED; opposite-direction transitions are denied.
- User access AuditLog captures previous and next `AccessProfile.isActive` values.
- Support attachment storage keys are constrained to one generated filename inside the attachment root; traversal keys fail closed.
- Attachment DB metadata is deleted transactionally before physical file removal; rollback leaves the original file intact.
- Upload files are removed if attachment metadata/notification transaction fails; simulated rollback regression test passes.
- PostgreSQL comments are checked for all 101 Prisma model tables and 1,009 scalar columns.
- CMS sanitization, Support SLA warning/audit, Storefront, retail lifecycle and read-only Admin oversight remain in place.
- B2C customer sandbox order/payment and B2B company RFQ both pass the same runtime/browser acceptance.

## Remaining work — priority order

1. **P0 Security:** continue Product nested-resource and remaining route IDOR review; Address, Company, CRM, Support, Inquiry and B2C/B2B order scopes were inspected in the latest pass. Audit remaining rich-HTML/Markdown sinks.
2. **P1 Reporting:** obtain approved date-window, timezone, currency and performance-SLO semantics before changing all-time reports.
3. **P1 UI/accessibility:** route-wide loading/empty/error, RTL, light/dark contrast, keyboard/focus, labels, zoom/reflow and browser verification.
4. **P1/P2 providers and owner environment:** SMTP/Twilio and owner Windows/Docker/shared DB require real configured environments and approved test recipients.
5. **P2/P3 commercial/legal:** live payment/webhooks, cancellation, returns/refunds, tax/shipping/commission, finance/settlement, AuditLog retention and production require explicit owner/legal/provider decisions. Keep these fail-closed.

## Execution rules

- B2B and B2C continue in parallel; preserve Inquiry/RFQ while improving Retail/Cart/Orders.
- Only the coordinator commits directly to `main`; verify exact SHA and GitHub Actions after each bounded slice.
- Never use `prisma db push`, migration reset, destructive cleanup or edits to an applied migration.
- Graphify hosted service is not available/authorized; do not add online Graphify dependencies. Use local tooling only if present.
- Do not claim owner-local or production verification from GitHub-hosted CI.
