# Agent Coordination — Active Board

## Current task

**PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19**  
**Coordinator:** main session  
**Branch policy:** existing `main` only; no branch, worktree, PR, detached checkout or force-push.

## Latest verified source

Code SHA: `1507c796661812727ad46cb81112e932391a26e8`

- CI: [47148882883](https://github.com/gameacc2025/martest/actions/runs/47148882883) — PASS (87 frontend/shared test files, 1,983 backend tests, 18 architecture/session tests, three builds).
- Fresh PostgreSQL migrations: [47148883183](https://github.com/gameacc2025/martest/actions/runs/47148883183) — PASS (21 migrations, 101 Prisma models, 102 tables, 1,009 scalar columns and all model table comments).
- Runtime/browser: [47148882851](https://github.com/gameacc2025/martest/actions/runs/47148882851) — PASS (seed idempotency, retail/order/payment/reservation lifecycle, concurrency, CRM, role grants, 12/12 browser tests and teardown).

Documentation-only commits after this code SHA update the Worklog/current task; they do not change the verified application source.

## Completed latest slices

- Company status RBAC now requires `companies.activate` for ACTIVE and `companies.deactivate` for INACTIVE/SUSPENDED; regression tests cover denied cross-direction transitions.
- User access AuditLog now captures the previous `AccessProfile.isActive` value; before/after assertions added.
- PostgreSQL comments are checked for every Prisma model table and scalar column by a forward-only migration plus schema/catalog verifier.
- CMS HTML/Markdown sanitization, Support SLA warning/audit, Storefront brand/category filters, retail eligibility/sorting and read-only Admin retail oversight remain in place.
- B2C customer sandbox order/payment and B2B company RFQ both pass the same runtime/browser acceptance.

## Remaining work — priority order

1. **P0 Security:** finish route-wide tenant/IDOR review across Support, CRM, Address, Company and nested resource routes; verify parent-child ownership on reads/writes/downloads; audit STAFF-context overrides and status permissions; inspect all HTML/Markdown sinks; verify attachment path containment and deletion consistency.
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
