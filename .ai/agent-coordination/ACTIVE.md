## 2026-12-02 — Current execution status (authoritative)

- **Code is committed directly to the existing `main` branch.** Latest implementation SHA before this documentation update: `1b31210e2f6d4fbba1aa66e599c298201e59b0fb`. No branch/worktree was created.
- **P1 CMS security/content:** `sanitize-html@2.18.2` now sanitizes HTML on Article and static Page create/update/revision restore and public delivery. Known Website HTML sinks (Magazine, About Us, Contact Us, Terms/Privacy) use `renderArticleContent`; legacy content is sanitized at delivery. Markdown is rendered with `marked@18.4.0` then sanitized. Preview tokens return a minimal projection, reject archived/inactive articles and send no-store headers. Persian/Arabic tag slugs are preserved and capped at 120 characters.
- **P1 Support:** SLA worker scans active tickets in stable batches, so future at-risk windows generate warnings before breach. Pause/resume now writes transactional central AuditLog events; free-form reasons remain in SupportEvent only.
- **P2 Storefront #87:** public brand aggregation/filter API, category/brand deep links, homepage live brand strip and client-only comparison of up to three already-loaded products are implemented. Unverified testimonial placeholders are hidden. Newsletter, verified reviews, catalogue requests and external provider workflows remain unavailable until their data model/provider/owner decisions exist.
- **Notification scope:** there is no admin announcement route/caller; `ADMIN_ANNOUNCEMENT` remains catalog-only and is not represented as a working feature. Delivery attempts remain in `NotificationDelivery`. B2C ORDER_* events are active for sandbox lifecycle; live charges/refunds/payouts remain gated.
- **Verification: NOT RUN for these new commits.** The last fully verified pre-change SHA `0dc5610d0003ac364e129f6c748ffe49bba11432` passed CI, fresh PostgreSQL migrations and Runtime/Playwright. Those results do not validate the changes listed above. Keep these slices IN PROGRESS until local checks pass.
- **Required checks:** `npm ci --prefix backend`; `npm --prefix backend test`; `pnpm install --frozen-lockfile`; `pnpm test`; `pnpm build`; then Docker/runtime/browser validation.
- **Remaining release gates:** route-wide tenant/IDOR and XSS consumer audit; full F2 reporting semantics/performance SLO; F3–F5 visual, RTL, contrast, keyboard, zoom/reflow/accessibility; AuditLog retention/legal policy; owner-local Windows/Docker/shared DB; SMTP/Twilio/payment providers and production; retail cancellation/returns/refunds/settlement policies. Do not invent owner/legal/provider decisions.

---

# Agent Coordination — Active Board

## Active task

**PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19**  
**Lead:** main coordinator  
**Allowed branch:** existing `main` only  
**Latest implementation SHA:** `1b31210e2f6d4fbba1aa66e599c298201e59b0fb` (before this docs consolidation)  
**Current execution:** CMS stored-XSS/static-page/Markdown hardening; Support SLA warnings and pause/resume AuditLog; Storefront brand API, brand/category deep links, local comparison. All added tests still require execution.

B2C retail remains active alongside B2B. Keep owner/legal/provider-gated commercial flows fail-closed.

## Latest exact-main acceptance

- **Current code SHA:** `1b31210e2f6d4fbba1aa66e599c298201e59b0fb` before this docs update.
- **Status:** verification pending. GitHub connector commits do not execute the local test/build/runtime commands in this session.
- **Last verified baseline:** `0dc5610d0003ac364e129f6c748ffe49bba11432` — CI, fresh PostgreSQL migrations and Runtime/Playwright PASS. This baseline predates all new changes above.
- **Required:** backend tests, frontend/shared tests, all three builds, fresh migrations, Docker runtime and browser flows on the current tree.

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

## 2026-12-02 — Latest implementation slices

- CMS Article and static Page HTML are sanitized server-side on write and public delivery; Markdown is rendered and sanitized. Known Website article/static-page sinks use the shared renderer; preview responses are private/no-store.
- Support SLA warnings now run before deadlines; pause/resume actions are centrally audited.
- Storefront has a public brand directory/filter, homepage brand strip, query-preserving category/brand filters and local comparison (maximum three loaded products). Unverified testimonial placeholders are hidden.
- Tests were added but not run on the latest tree. Do not reuse the older PASS result as evidence for these commits.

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
