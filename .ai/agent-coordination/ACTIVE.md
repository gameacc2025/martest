## 2026-12-02 — Support SLA audit coverage and notification scope

- Added central transactional AuditLog events `SUPPORT_SLA_PAUSED` and `SUPPORT_SLA_RESUMED`. They capture actor, ticket identity and safe state/elapsed-working-time metadata; free-form pause/resume reasons remain only in the domain SupportEvent, not AuditLog.
- The Support SLA worker now evaluates future at-risk windows as well as overdue deadlines, uses a rolling ID cursor across active tickets, and reports newly emitted warnings/escalations separately from breach observations.
- Audit/notification review: Auth login, refresh/reuse detection, logout/session revocation, password change/reset and auth-challenge issue/verify/consume/invalidation already have explicit audit producers. Notification read/folder/preference mutations are transaction-audited. Delivery attempts remain in the operational `NotificationDelivery` state table; there is currently no admin announcement route/caller. `ADMIN_ANNOUNCEMENT` is catalog-only and is explicitly documented as unavailable until audience, permission, idempotency, rate-limit and AuditLog design are implemented.
- Notification event comments were corrected: ORDER_* events are part of the active B2C sandbox lifecycle; live payments/refunds/payouts remain gated.
- Code commits: `fd80a73f8cc8d0af52fa23b2465f8a7b2fb68396` and `312568e1442dce57c5b6c016a5bff910af36a262`. Tests added; verification remains pending on the current main SHA.

---

## 2026-12-02 — Support SLA warning worker correction

- The worker previously selected only tickets whose SLA deadlines were already overdue. That made the existing `isAtRisk` warning branches unreachable for future deadlines.
- It now scans active ticket statuses in stable ID-ordered batches with a rolling cursor, allowing `getSlaDetails` to evaluate both upcoming and breached deadlines without repeatedly starving later tickets.
- Warning/escalation counters now count newly created warning/escalation events; breach observations remain separately reported. Queue recipients remain limited to the current active assignee and active STAFF assignment members of that queue.
- Existing SLA pause/resume working-calendar deadline extension remains in place. Added tests for future at-risk warning delivery, paused tickets, queue scope and distinct breach/escalation counts.
- Code commits: `ec5bed5914a69804465d529800ed62056b3071f8` and `6e44bb70ba0e9a403c0ee18b8f67763620584a09`.
- Verification remains pending on the current main SHA; do not mark PASS until backend tests and the runtime worker probe run.

---

## 2026-12-02 — CMS tag slug correction

- Fixed `ArticleTag` slug generation to preserve Persian/Arabic letters using Unicode letter/number categories, normalize NFKC and whitespace, provide a safe fallback, and enforce the database's 120-character slug limit including collision suffixes.
- Added service regression tests for Persian, mixed-script, emoji-only and maximum-length tag slugs.
- Code commit: `8453cbdbc1e4bac2bf3b42fd1f8db030438fc001`.
- Verification remains pending with the CMS sanitizer/Markdown changes; do not mark PASS until the backend and full repository checks run on the current main SHA.

---

## 2026-12-02 — CMS stored-XSS and Markdown delivery hardening

- **Implementation commits on existing main:** `6692de066e4b377e28e682f67f5106bfb2caa837`, `a2f9050b000df5c6041a70debb807590d86f26c7`, and `b89521ccb0006a1e5a9ed66d01f2e84f49e330f4`.
- **Implemented:** backend HTML allowlist sanitizer; URL restrictions; sanitization on create/update/revision restore and legacy public/preview delivery; safe Markdown rendering via Marked 18.4.0 followed by the same sanitizer; Website renders only the sanitized `renderedContent` projection and sanitizes it again. Admin/editor APIs retain original Markdown source.
- **Tests added:** HTML allowlist and dangerous element/attribute removal, URL/backslash bypass rejection, safe new-tab links, create/update/revision restore, legacy public/preview projection, Markdown heading/emphasis and embedded HTML, and Website rendered-content sanitization.
- **Verification:** NOT RUN for these commits. The previous pre-change SHA `0dc5610d0003ac364e129f6c748ffe49bba11432` passed CI, fresh migrations and Runtime/Playwright; those results do not validate these new commits. The GitHub connection cannot execute tests or dispatch workflows. Keep this slice IN PROGRESS until local checks pass.
- **Required checks:** `npm ci --prefix backend`; `npm --prefix backend test`; `pnpm install --frozen-lockfile`; `pnpm test`; `pnpm build`; Docker/runtime/browser validation.
- **Next priority:** CMS category/public-cache edge cases and remaining tenant/IDOR review; AuditLog; Support/Notification; Storefront issue #87; F3–F5 accessibility. Keep legal/owner/provider-dependent policies gated.

---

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

## 2026-12-02 — Remote repair and verification

- **Exact tested code SHA:** `e9762d73d2358e9343ad0c50ae724b2c8ea1e338`.
- **P1 FIXED — Banner publish permission:** separate `banners.publish`; Admin role only; API create/update guards; Admin UI gate; route tests.
- **P1 FIXED — CMS article publish permission:** separate `cms.articles.publish`; create/update/status guards for PUBLISHED/SCHEDULED; revision restore requires publish; ADMIN role only, not Moderator by default.
- **P1 FIXED — Magazine navigation/preview:** click-through, slug direct links and preview-token route now render fetched content; component regression tests added.
- **P1 PARTIAL — Stored XSS:** Magazine HTML sink uses DOMParser allowlist sanitizer and safe URL checks; PLAIN/MARKDOWN are escaped text (rich Markdown rendering remains open). Backend still stores/returns raw HTML; server-side sanitization and all other consumers remain open.
- **P2 FIXED — Magazine SEO:** metadata, canonical URL and noindex preview behavior added with tests.
- **P2 FIXED — Campaign rendering:** Home displays active banner image, target URL and CTA; safe external links.
- **Audit attribution:** banner controller now passes authenticated actor to service mutations.
- **P1 OWNER-BLOCKED:** retail cancellation/returns/refunds remain pending commercial policy approval.
- **P2 OPEN:** storefront issue #87 (brand directory, newsletter, testimonials/reviews, catalog request, product comparison); route-wide accessibility and contrast/keyboard/zoom audits remain partial.
- **Verification:** CI [46921090231](https://github.com/actions/runs/46921090231) PASS — 85 frontend/shared files, 1,956 backend tests, 18 architecture/session tests, all three builds. PostgreSQL [46921090360](https://github.com/actions/runs/46921090360) PASS. Runtime/Browser [46921090196](https://github.com/actions/runs/46921090196) PASS — migrations/schema parity, seed idempotency, retail/B2C lifecycle, concurrency, CRM, notifications, browser smoke tests and teardown.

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
