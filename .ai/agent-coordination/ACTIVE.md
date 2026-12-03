# Agent Coordination — Active Board

## Current task

**PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19**  
**Coordinator:** main session  
**Branch policy:** existing `main` only; no branch, worktree, PR, detached checkout or force-push.

## Latest verified source

Code SHA: `580169fd91d7812cab65bb40f11eb3cb53045ab9`

- CI: [47146723811](https://github.com/gameacc2025/martest/actions/runs/47146723811) — PASS (87 frontend/shared files, 1,980 backend tests, 18 architecture/session tests, three application builds).
- Fresh PostgreSQL migrations: [47146723777](https://github.com/gameacc2025/martest/actions/runs/47146723777) — PASS (20 migrations, 101 Prisma models, 102 tables, schema parity).
- Runtime/browser: [47146723882](https://github.com/gameacc2025/martest/actions/runs/47146723882) — PASS (PostgreSQL lifecycle/concurrency, seed idempotency and 12/12 browser tests).

## Completed latest slices

- CMS HTML and Markdown sanitization on write and delivery; static-page consumers and private/no-store previews.
- Support SLA warnings and transactional AuditLog events for pause/resume.
- Storefront public brand directory/filter, URL-backed category/brand filters, homepage brand strip, and local comparison of up to three products.
- Corrected public retail catalog/checkout price eligibility for required `validFrom`.
- Page-local lowest-price sorting and stable regression tests.
- Admin read-only retail exception queue and safe webhook state display.
- B2C customer order/sandbox payment and B2B company RFQ accepted together in Playwright.

## Remaining work — priority order

1. **Security:** finish route-wide tenant/IDOR review for remaining domains and every nested read/write route; inspect all rich-HTML consumers. Add cross-tenant and malicious-content tests. Do not assume Product/CMS coverage proves other modules.
2. **F2 reporting:** reports are currently all-time. Obtain approved date-window, timezone, currency and performance-SLO semantics before changing aggregate behavior.
3. **F3–F5 UI/accessibility:** route-wide loading/empty/error states, measured light/dark contrast, keyboard-only dialogs/dropdowns/accordions, focus order, labels, zoom/reflow and RTL browser review.
4. **Providers and owner environment:** SMTP/Twilio delivery and Windows/Docker/shared-DB checks require real configured environments and approved test recipients.
5. **Commercial/legal gates:** live payments/webhooks, cancellation, returns/refunds, tax/shipping/commission, finance/settlement, AuditLog retention and production deployment require explicit owner/legal/provider decisions. Keep these fail-closed.

## Execution rules

- B2B and B2C continue in parallel; preserve Inquiry/RFQ while improving Retail/Cart/Orders.
- Only the coordinator commits directly to `main`; verify the exact main SHA and GitHub Actions after each bounded slice.
- Never use `prisma db push`, migration reset, destructive data cleanup or edits to an already-applied migration.
- Graphify hosted service is not available/authorized; do not add online Graphify dependencies. Use local tooling only if present.
- Do not claim owner-local or production verification from GitHub-hosted CI.
