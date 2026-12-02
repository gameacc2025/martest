# Agent Coordination — Active Board

## Active task

**PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19**  
**Lead:** main coordinator  
**Allowed branch:** existing `main` only  
**Latest code SHA:** `a7d05d66796569ad37f503ef5af0c6e974698c23` (contrast tokens + confirmation modal, MegaMenu and mobile dashboard drawer keyboard focus; exact-main gates PASS)  

B2C retail must operate alongside B2B. The approved retail scope and owner decisions are recorded in `.ai/decisions.md` and Workstream H of `.ai/current-task.md`.

## Latest exact-main acceptance

| Gate | Result | Evidence |
|---|---|---|
| CI | **PASS** | [Run 46274484879](https://github.com/gameacc2025/martest/actions/runs/46274484879) — 500 frontend/shared tests across 82 files, 1,946 backend tests, Website/Company/Admin production builds |
| Fresh PostgreSQL migrations | **PASS** | [Run 46274484885](https://github.com/gameacc2025/martest/actions/runs/46274484885) — 19 migrations applied; 101 Prisma models/table parity PASS |
| Docker Runtime + Browser | **PASS** | [Run 46274484939](https://github.com/gameacc2025/martest/actions/runs/46274484939) — migrations, seeds twice/idempotency, B2C retail/order/payment/reservation, concurrency, CRM, role grants, 12/12 Playwright including B2C purchase + sandbox payment alongside B2B Company RFQ, teardown |


## Latest contrast audit note

- Fixed low-contrast light muted text and light/dark input placeholder tokens; the palette regression test now asserts the current tokens rather than stale pre-fix hex values.
- Added keyboard accessibility to shared `TemConfirmModal`: initial focus, focus trap, focus restoration, Escape handling and non-dismissible pending state; added three component regression tests.
- MegaMenu now restores focus to its trigger after Escape; its existing test verifies focus return. Removed the misleading `aria-haspopup="true"` menu declaration while retaining the disclosure's `aria-expanded`/`aria-controls` relationship.
- Shared mobile DashboardSidebar (Admin + Company) now moves focus into the drawer, traps Tab/Shift+Tab, and restores focus to the opener when closed; the shared component test covers this lifecycle.
- Latest code SHA `41f1765`; exact-main CI, fresh PostgreSQL migration and Runtime/Browser all **PASS** (runs above).

## Completed in the latest hardening pass

- Admin dashboard: missing `dashboard.read` now produces an explicit denied state; no self-redirect or dashboard data fetch.
- Company dashboard: validates the backend InquiryStats response contract; malformed payloads produce retryable errors; legitimate omitted zero-count Prisma groupBy statuses remain zero.
- Admin responsive table: mobile rows no longer exceed the container due to 100%-width plus horizontal margins.
- Shared confirmation modal: keyboard focus is contained/restored; Escape closes only when idle; pending confirmation cannot be dismissed accidentally.
- Website theme: replaced 27 invalid `rgba(var(--ds-hex-token), alpha)` declarations with valid `color-mix()` values and added regression coverage.
- Earlier accepted slices include retryable dashboard states, report integrity, FAQ keyboard disclosure, chart summaries/reduced-motion, product nested-resource authorization, CMS/CRM/Support and B2C+B2B runtime acceptance.

Detailed change history and per-slice evidence: `.ai/WORKLOG.md`. Current execution plan and acceptance boundaries: `.ai/current-task.md`.

## 2026-12-02 — Remote source audit (read-only)

- **Base main SHA:** `d990dc81c0a2fd1bca9d76d0ef257b618e81c8c8` (documentation-only commit); latest fully tested application code: `a7d05d66796569ad37f503ef5af0c6e974698c23`.
- **P1 — Banner publication authorization defect (NOT FIXED):** permission seed lacks `banners.publish`; create/update route schemas accept `status: PUBLISHED` under only `banners.create` / `banners.update`; Admin status selection has no separate publish gate. Add dedicated authorization + regression tests before treating banners as secure. Do not assign the permission broadly without review.
- **P1 — Retail lifecycle incomplete / policy-gated:** active retail module files have no `ReturnRequest` or `RetailRefund` service usage and no cancellation/return/refund endpoints. Admin oversight is read-only. H8 policy approval is still required; no commercial values were inferred.
- **P2 — Campaign rendering incomplete:** Website Home consumes banner title/description but not uploaded image, target URL or CTA; issue #85 remains open.
- **P2 — Storefront backlog:** issue #87 remains open; public brand directory, newsletter, reviews/testimonials, catalog request and comparison APIs/pages were not found in the inspected tree. Issue #84's old deferred status is stale: public Magazine list/detail routes and published-only CMS article APIs already exist; verify SEO/UI acceptance before closing it.
- **Verification boundary:** remote source inspection only; tests/builds NOT RUN in this session. Clone/local execution was unavailable (DNS resolution for github.com failed). Existing code SHA `a7d05d6` has passing CI, migration and runtime/browser runs above.

## 2026-12-02 — CMS security and Magazine acceptance follow-up

- **P1 — STORED XSS / NOT FIXED:** article API accepts arbitrary HTML; service persists and returns it; Website Magazine renders it via `v-html`. No sanitizer or malicious-HTML test was found. Block unsafe publication until server-side allowlist sanitization covers create/update, legacy public responses and preview.
- **P1 — Magazine detail/preview broken:** `openArticle()` does not navigate to the slug route; detail rendering depends on `route.params.slug`; preview sets `isPreview` but the template does not use it; slug lookup result is stored separately from the list used by `currentArticle`. Add focused click/deep-link/preview tests.
- **P2 — SEO/content format:** public article API returns SEO metadata, but Magazine does not apply it; content format is not handled before `v-html`.
- **Issue #84:** PARTIAL, not deferred or complete. Public list/detail APIs and Magazine routes exist; security/navigation/preview/SEO acceptance remains open. No dedicated `Magazine.test.js` exists.
- **Verification:** source audit only; application code unchanged. The unchanged application passed CI, migrations and Runtime/Browser on `b0c0cb7` (46906290063, 46906290080, 46906289659).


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
