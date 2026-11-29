# Agent Coordination — Active Board

## Active task

**PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19**  
**Lead:** main coordinator  
**Allowed branch:** existing `main` only  
**Latest verified code SHA:** `28e07ace0c23b29a0fc3362722a499f84141c042`  
**Latest remote main SHA (documentation-only commits after code verification):** `7d3b4b2ea037fe11cf417324ba8a1e0c553afe7b`

B2C retail must operate alongside B2B. The approved retail scope and owner decisions are recorded in `.ai/decisions.md` and Workstream H of `.ai/current-task.md`.

## Latest exact-main acceptance

| Gate | Result | Evidence |
|---|---|---|
| CI | **PASS** | [Run 46255356479](https://github.com/gameacc2025/martest/actions/runs/46255356479) — frontend/shared tests, backend tests and Website/Company/Admin builds |
| Fresh PostgreSQL migrations | **PASS** | [Run 46255356513](https://github.com/gameacc2025/martest/actions/runs/46255356513) — fresh DB migration and Prisma model/table parity |
| Docker Runtime + Browser | **PASS** | [Run 46255356518](https://github.com/gameacc2025/martest/actions/runs/46255356518) — all panels/API proxies, migrations, seeds twice/idempotency, B2C retail/order/payment/reservation, concurrency, CRM, role grants, browser smoke and teardown |

## Completed in the latest hardening pass

- Admin dashboard: missing `dashboard.read` now produces an explicit denied state; no self-redirect or dashboard data fetch.
- Company dashboard: validates the backend InquiryStats response contract; malformed payloads produce retryable errors; legitimate omitted zero-count Prisma groupBy statuses remain zero.
- Admin responsive table: mobile rows no longer exceed the container due to 100%-width plus horizontal margins.
- Website theme: replaced 27 invalid `rgba(var(--ds-hex-token), alpha)` declarations with valid `color-mix()` values and added regression coverage.
- Earlier accepted slices include retryable dashboard states, report integrity, FAQ keyboard disclosure, chart summaries/reduced-motion, product nested-resource authorization, CMS/CRM/Support and B2C+B2B runtime acceptance.

Detailed change history and per-slice evidence: `.ai/WORKLOG.md`. Current execution plan and acceptance boundaries: `.ai/current-task.md`.

## Remaining work / release gates

1. **F2 reporting — PARTIAL:** current reports are all-time. Do not invent a date-window/timezone contract or production latency/memory SLO; obtain approved semantics and thresholds before implementation.
2. **F3 visual consistency — PARTIAL:** inspected dashboards and shared Website theme slices fixed. Remaining: route-wide loading/empty/error review and visual verification across all panels.
3. **F4/F5 accessibility and responsive — PARTIAL:** chart summary/reduced-motion and Admin mobile-table slices tested. Remaining: full light/dark contrast measurement, keyboard-only dialogs/dropdowns/accordions, focus order, labels, zoom/reflow and route-wide browser checks.
4. **G1 owner environment — BLOCKED:** GitHub-hosted disposable Docker/PostgreSQL passes; owner's Windows workspace, local Docker daemon and any shared/deployed DB have not been accessed.
5. **G2/G3 providers — NOT VERIFIED:** SMTP and Twilio real delivery require provider configuration and approved test recipient/number.
6. **G4/G5 production/payment — BLOCKED BY OWNER APPROVAL:** live provider charges/refunds, tax/shipping/returns policy, finance/settlement, deployment and production backup/restore require explicit policy, credentials and release authorization.
7. **AuditLog retention — OWNER/LEGAL DECISION REQUIRED:** retention period, archive, legal hold and purge policy are not approved; no purge is authorized.

## Git governance

- Existing `main` only. No branches, worktrees, detached checkouts, force-pushes or history rewrites.
- Only the lead stages, commits and pushes.
- No destructive cleanup or discarding user changes.
- Every completed code slice must pass relevant tests; final evidence must identify exact code SHA and CI/migration/runtime runs.
