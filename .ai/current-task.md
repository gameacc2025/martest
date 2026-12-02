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

## 2026-12-02 — CMS preview hardening

- Preview-token lookup now selects only the article fields needed by the preview page; internal author/publisher user IDs and scheduling/audit metadata are no longer exposed by the bearer-token endpoint.
- Archived or inactive articles cannot be fetched with an outstanding preview token.
- Preview responses, including invalid-token responses, send `Cache-Control: no-store, private, max-age=0` and `Pragma: no-cache`.
- Regression tests cover minimal projection, archived/inactive rejection, sanitization and cache headers.
- Code commit: `aacbe3da7061d18ac2e393c5d109dc79b231401d`. Verification remains pending on the current main SHA.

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

## 2026-12-02 — CMS server-side article HTML sanitization — IN PROGRESS

- **Code commits on existing main:** `6692de066e4b377e28e682f67f5106bfb2caa837` (sanitizer implementation and dependency/lock update), followed by `a2f9050b000df5c6041a70debb807590d86f26c7` (URL and markup regression test corrections).
- **Implemented:** `sanitize-html@2.18.2` is pinned in backend package metadata and lockfile; HTML is sanitized before article create/update and revision restore; public list/detail and preview responses sanitize legacy stored HTML at delivery; allowed editorial tags/attributes are retained while scripts, embedded documents, SVG/MathML, event attributes and unsafe URLs are removed. PLAIN/MARKDOWN payloads are preserved as text for their dedicated renderers.
- **Regression tests added:** formatting preservation, script/event removal, embedded content removal, unsafe/protocol-relative/backslash URL rejection, target=_blank rel protection, non-HTML preservation, legacy public/preview projection sanitization, and create/update/revision-restore persistence.
- **Verification:** pending CI on the exact new code SHA. Do not mark this slice PASS until backend tests, all frontend tests/builds, fresh PostgreSQL migrations and Docker/browser runtime validation complete.
- **Next priority after verification:** implement safe rich Markdown rendering; then continue storefront issue #87 and the remaining route-wide accessibility audit. Owner/legal/provider-gated returns/refunds, AuditLog retention, live delivery/payment and production remain blocked; do not invent policy or credentials.

---

# PROJECT-WIDE-AUDIT-AND-REPAIR-2026-11-19

## 2026-12-02 — Current execution state — CMS, banners and storefront

- **Exact tested code SHA:** `e9762d73d2358e9343ad0c50ae724b2c8ea1e338`; all code changes were committed directly to existing `main`.
- **P1 FIXED — Banner publishing:** `banners.publish` is separate from create/update; Admin role only is granted by seed. Create/update publishing is denied without the extra permission. Admin status controls follow the permission.
- **P1 FIXED — CMS article publishing:** `cms.articles.publish` gates immediate/scheduled publication through create/update/status and revision restore. ADMIN receives it; Moderator does not receive it by default.
- **P1 FIXED — Magazine route acceptance:** article cards navigate to the slug route; direct slug and preview-token routes render the fetched article. Added component regression tests for all three paths.
- **P1 PARTIAL — Stored XSS:** Website Magazine sanitizes its HTML sink with a DOMParser allowlist and safe URL checks; PLAIN/MARKDOWN render as escaped text. The backend still persists and returns raw HTML, so server-side sanitization and every other consumer remain open. Do not close this security item yet.
- **P2 FIXED — Magazine SEO:** applies editorial title/description, robots directives and canonical URL; previews are noindex and unsafe canonical protocols fall back safely.
- **P2 FIXED — Campaign rendering:** Home uses active banner image, target URL and CTA label; external links open safely.
- **P1 / OWNER-BLOCKED — Retail returns/cancellation/refunds:** no commercial policy inferred; wait for owner decision on return window, refund responsibility, cancellation penalty and stock disposition.
- **P2 OPEN — Storefront issue #87:** brand directory, newsletter, testimonials/reviews, catalog requests and comparison.
- **Verification:** CI [46921090231](https://github.com/actions/runs/46921090231) PASS (85 frontend/shared files; 1,956 backend tests; 18 architecture/session tests; all three builds). PostgreSQL [46921090360](https://github.com/actions/runs/46921090360) PASS. Runtime/Browser [46921090196](https://github.com/actions/runs/46921090196) PASS, including migrations/schema parity, seed idempotency, B2C order/payment/reservation, concurrency, CRM, notification and all-panel browser smoke tests.
- **Still open:** server-side sanitizer; rich Markdown rendering (currently escaped text-only); full route-wide accessibility/contrast/keyboard/zoom audit; owner-local environment; live providers/production; AuditLog retention/legal policy; retail financial/cancellation policy.

## 2026-11-29 — WEBSITE-THEME-ALPHA-01 — Repair translucent brand colors

- **Status:** DONE for Website shared-theme alpha declarations.
- **Defect:** 27 declarations used `rgba(var(--ds-...), alpha)` while the design tokens contain hex color values (for example `#22D3EE`), which is invalid CSS syntax. These declarations silently dropped intended translucent borders, glows, backgrounds and shadows.
- **Fix:** Replaced the invalid interpolations with standards-based `color-mix(in srgb, var(--token) N%, transparent)`; normalized percentage values to avoid floating-point artifacts.
- **Regression test:** Added a guard that rejects `rgba(var(--ds-...)` and asserts representative valid alpha declarations.
- **Exact tested code SHA:** `28e07ace0c23b29a0fc3362722a499f84141c042`.
- **CI PASS:** [46254992457](https://github.com/gameacc2025/martest/actions/runs/46254992457).
- **Fresh PostgreSQL migration PASS:** [46254992430](https://github.com/gameacc2025/martest/actions/runs/46254992430).
- **Runtime + browser PASS:** [46254992466](https://github.com/gameacc2025/martest/actions/runs/46254992466).
- **Remaining:** This fixes token alpha syntax, not a complete screenshot-based contrast, visual-regression, responsive or keyboard accessibility audit.

---

## 2026-11-29 — ADMIN-MOBILE-TABLE-OVERFLOW-01 — Responsive dashboard table containment

- **Status:** DONE for the inspected Admin Dashboard mobile table.
- **Defect:** At widths up to 640px, responsive table rows were set to `width: 100%` while also receiving 10px horizontal margins, allowing the row box to extend beyond the table container.
- **Fix:** Mobile table rows now use `box-sizing: border-box`, `max-width: 100%` and vertical-only `margin: 10px 0`.
- **Regression test:** Added a source-level CSS contract test for the responsive row rule. Browser smoke tests across all panels also pass; no claim of a full visual/zoom audit is made.
- **Exact tested code SHA:** `9022767a5a5c3be44361d345f54783f46f60c64c`.
- **CI PASS:** [46254491486](https://github.com/gameacc2025/martest/actions/runs/46254491486) — frontend/shared tests, backend tests and all frontend builds.
- **Fresh PostgreSQL migration PASS:** [46254491484](https://github.com/gameacc2025/martest/actions/runs/46254491484).
- **Runtime + browser PASS:** [46254491481](https://github.com/gameacc2025/martest/actions/runs/46254491481) — Compose, health checks, migrations, schema parity, seeds twice/idempotency, retail lifecycle and concurrency probes, CRM and role checks, browser smoke tests across all panels/API proxies, teardown.
- **Remaining F4/F5 scope:** Full browser-measured 320px/zoom/reflow checks, all light/dark palette contrast, route-wide loading/error/empty states, keyboard-only dialog/dropdown/accordion/focus review remain open.

---

## 2026-11-29 — DASHBOARD-STATS-CONTRACT-03 — Inquiry statistics contract validation

- **Status:** DONE for this dashboard integrity slice.
- **Changes:** Added validation for the full backend InquiryStats response shape before Company Dashboard state accepts it. Invalid/malformed aggregates and malformed recent-item lists produce the retryable error state. Valid Prisma `groupBy` maps may omit zero-count statuses; those omitted statuses are treated as zero only after the containing map is validated.
- **Regression coverage:** Contract acceptance/rejection, zero-count groupBy semantics, malformed successful API response, and invalid count values.
- **Exact tested code SHA:** `a664f81d2018e85ebf3c27248531443d775010c0`.
- **CI PASS:** [46253787346](https://github.com/gameacc2025/martest/actions/runs/46253787346) — 81 frontend/shared test files; 493 tests (all passing); 1,861 backend tests; all frontend builds.
- **Fresh PostgreSQL migration PASS:** [46253787370](https://github.com/gameacc2025/martest/actions/runs/46253787370).
- **Runtime + browser PASS:** [46253787394](https://github.com/gameacc2025/martest/actions/runs/46253787394) — service health, all migrations, Prisma schema parity, seeds twice, retail seed idempotency, catalog/checkout preview, PostgreSQL order/payment/reservation, Price Tier and inventory concurrency, notification idempotency, CRM concurrency/rollback, AD-1/AD-3 grants, browser smoke tests across all panels/API proxies; disposable environment teardown PASS.
- **Note:** An intermediate CI attempt exposed two test expectation errors (omitted groupBy status is zero; shallow-mounted panel text is not rendered). Corrected both tests; final SHA above passed the full suite.
- **Remaining project-wide gates:** F2 time-window/timezone and performance SLO contracts; broader F3–F5 route/design/accessibility audits; owner-local and live-provider checks remain unverified.

---

## 2026-11-29 — DASHBOARD-F3-ACCESS-DATA-02 — Dashboard access and data-integrity hardening

- **Status:** DONE for this bounded slice; project-wide F2/F3–F5 audit remains PARTIAL.
- **Changes:** Admin users without `dashboard.read` now receive an explicit denied state; no self-redirect or dashboard data fetch occurs. Company dashboard inquiry KPI builders reject missing, negative, fractional and nonnumeric aggregates rather than presenting fabricated zeroes.
- **Regression tests:** Added Admin permission-denial and Company incomplete/invalid aggregate coverage.
- **Exact tested code SHA:** `a664f81d2018e85ebf3c27248531443d775010c0` on existing `main`.
- **CI PASS:** [46253787346](https://github.com/gameacc2025/martest/actions/runs/46253787346) — frontend/shared and backend tests plus all frontend builds.
- **Fresh PostgreSQL migration PASS:** [46253787370](https://github.com/gameacc2025/martest/actions/runs/46253787370) — fresh database migration, Prisma client/schema and model/table parity.
- **Runtime + browser PASS:** [46253787394](https://github.com/gameacc2025/martest/actions/runs/46253787394) — Compose services, PostgreSQL migrations, seeds twice/idempotency, retail/order/payment/reservation, inventory and Price Tier concurrency, notifications, CRM conversion/merge/rollback, role grants and browser smoke tests across panels/API proxies; teardown successful.
- **Scope boundary:** CI does not verify owner-local Windows/Docker/shared DB, production provider credentials, real payment settlement or commercial return/refund policy. F2 date/timezone semantics and production performance SLO still need approved contracts; broader F3–F5 route, visual/contrast, keyboard/zoom/accessibility audits remain open.
- **Next:** Continue route-wide F3/F4/F5 audit and F2 contract/performance review; do not mark the full project audit complete from this bounded dashboard slice.

---



**Status:** 2026-11-29 — Latest dashboard hardening, inquiry-stats contract validation, Admin mobile table containment and Website alpha-color CSS repair passed CI, fresh PostgreSQL migration validation and Docker/runtime/browser validation on `main`. Admin permission denial is explicit; Company stats are contract-validated; Admin mobile rows stay within their container; translucent Website brand tokens now use valid `color-mix()` CSS. Workstreams A–D and B2C+B2B bounded acceptance remain verified. Overall project audit is PARTIAL: F2 date/timezone and performance SLO; route-wide F3, design/contrast F4, accessibility F5; owner-local and live-provider gates remain open.
**Repository:** gameacc2025/martest  
**Integration branch:** main only; lead owns serialized writes/commits/pushes.  
**Latest fully tested code SHA:** `28e07ace0c23b29a0fc3362722a499f84141c042`

## 2026-11-26 — PRODUCT-ROUTE-FAQ-A11Y-01 — Nested-resource permission matrix and B2C FAQ accuracy

- **Status:** COMPLETE for this bounded security/accessibility/content slice; broader F3–F5 and F2 date/timezone/performance gates remain open.
- Product route tests now cover the exact denied-permission matrix for all nine nested mutations across Price Tier, Product Image and Product Document resources. Added explicit positive COMPANY and STAFF coverage for setting a primary image. Existing service tests continue to cover ownership, parent-child ID mismatch, direct-service permission enforcement and cleanup.
- Website FAQ collapsed-answer regions now remain in the DOM with native hidden state so every aria-controls reference resolves; changing category resets the active answer. Component tests cover target presence, single-open behavior and category reset; Playwright verifies Enter/Space keyboard activation on the real FAQ page.
- Corrected the stale FAQ answer that claimed the site was B2B-only. It now explains that B2C checkout applies only to retail-enabled products with a valid price and sellable stock; order finalization depends on shipping/tax policy configuration; payment is sandbox-only, not a real bank transaction; other products continue through B2B RFQ.
- Updated the idempotent CMS demo seed and added a production-safe data migration that updates only the exact legacy seed answer. If a CMS editor has changed the answer, the migration preserves that edited content.
- **Exact tested code SHA:** 7e3cf0621771a4a860224f6b4dbb0f10cd9ce0ad on existing main.
- **CI PASS:** [45835434308](https://github.com/gameacc2025/martest/actions/runs/45835434308) — 1,946 backend tests, 81 frontend/shared test files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45835434639](https://github.com/gameacc2025/martest/actions/runs/45835434639) — 20 migrations; 101 Prisma models; schema parity PASS.
- **Runtime + E2E PASS:** [45835434367](https://github.com/gameacc2025/martest/actions/runs/45835434367) — all services healthy; seeds twice; retail catalog/checkout and PostgreSQL order/payment/reservation lifecycle; Price Tier and Inventory concurrency; notification idempotency; CRM concurrency/rollback; AD-1/AD-3; 12/12 Playwright including FAQ keyboard interaction and simultaneous B2C customer order/sandbox payment plus B2B Company RFQ; teardown successful.
- **Governance:** all changes are on the existing main; no branches, worktrees, force-pushes or destructive resets. Owner-local Windows/shared DB and production provider credentials were not available in this GitHub-run validation.

---

## 2026-11-26 — CRM-SUPPORT-ACCEPTANCE-01 — CRM and Support vertical acceptance; B2C+B2B regression PASS

- **Status:** COMPLETE for this bounded acceptance slice; broader CRM/Support and UI audits remain IN_PROGRESS.
- CRM Playwright covers STAFF Lead creation/status/conversion, Account/Contact, Opportunity/Stage, Task, Activity and Note.
- CRM PostgreSQL runtime probe verifies two concurrent conversions converge on exactly one CRMAccount/primary Contact, concurrent merge has one winner and transfers Activity/Task/Note once, and forced AuditLog failure rolls back Lead/Account/history/field-audit writes.
- CRM central AuditLog metadata no longer stores the free-form merge reason; it stores source/target IDs and changed field names only. The detailed reason remains in the STAFF-only CRM history.
- Support inbox now uses server-side page/limit, total count, search by ticket number/subject and OPEN/CLOSED status groups under the same CUSTOMER/COMPANY tenant scope. Debounced query and request sequencing prevent stale responses.
- Support Playwright covers CUSTOMER ticket creation, STAFF internal note visibility, customer exclusion of internal notes, and mutual CUSTOMER/COMPANY ticket isolation.
- **Exact tested code SHA:** 1c6bd48dcec14bef4c3099ec4c2736a542cfd577 on existing main.
- **CI PASS:** [45765344378](https://github.com/gameacc2025/martest/actions/runs/45765344378) — 1,934 backend tests, 468 frontend/shared tests across 80 files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45765344384](https://github.com/gameacc2025/martest/actions/runs/45765344384) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45765344399](https://github.com/gameacc2025/martest/actions/runs/45765344399) — service health, seeds twice, retail order/payment/reservation, Price Tier/inventory concurrency, notification idempotency, CRM PostgreSQL lifecycle probe, AD-1/AD-3 grants, 11/11 Playwright including CRM, B2C+B2B RFQ and Support privacy/tenant isolation; teardown successful.
- **Next:** Continue broader CRM canonical Company-link policy/edge cases, Support storage/provider/SLA calendar review, F2 report contracts/date/timezone/tenant acceptance and F3–F5 accessibility. Do not infer canonical Company matching, SLA holidays, AuditLog retention or commercial policies.

---
## 2026-11-25 — CRM opportunity/source/pipeline AuditLog acceptance; exact-main gates PASS

- Opportunity create, update and stage-transition mutations now emit central AuditLog records inside the same Prisma transaction. The update route passes the authenticated STAFF actor; service-level enforcement rejects non-STAFF callers.
- Lead-source and pipeline/pipeline-stage create/update operations now require an active STAFF actor and emit transaction-bound AuditLog records. Routes pass the actor ID for every mutation.
- Audit payloads contain safe IDs, status/stage/owner and outcome flags, changed field names and affected-opportunity count. They deliberately omit free-form opportunity titles and monetary values.
- Added isolated service tests for all new mutation producers and HTTP route tests for exact permission checks and actor propagation.
- **Exact tested code SHA:** `894b0a3541ef269325789f5314af92e1f3d9d08a` on existing `main`.
- **CI PASS:** [45680507690](https://github.com/gameacc2025/martest/actions/runs/45680507690) — 1,932 backend tests, 450 frontend/shared tests across 77 files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45680508213](https://github.com/gameacc2025/martest/actions/runs/45680508213) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45680507547](https://github.com/gameacc2025/martest/actions/runs/45680507547) — all services healthy; seeds twice; retail stock/movement idempotency; 24-product retail catalog/checkout preview; PostgreSQL B2C order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency, AD-1/AD-3 grants; 9/9 Playwright tests including authenticated B2C purchase/sandbox payment/order history alongside B2B Company RFQ; teardown successful.
- **Scope boundary:** CRM UI E2E, broader CRM/Support end-to-end acceptance and real-PostgreSQL CRM lifecycle concurrency/rollback remain open. Do not mark CRM complete from these service/route acceptance slices. B2C returns/refunds and live provider callbacks remain policy/provider-gated.

---

## 2026-11-25 — CRM account/contact AuditLog coverage; exact-main gates PASS

- Added transaction-bound AuditLog events for CRM account create/update and contact create/update. All four operations now carry the authenticated STAFF actor and entity identity.
- Account snapshots omit free-form notes; contact snapshots omit names, email addresses, phone numbers and notes. Audit metadata records changed field names and safe relationship/status fields only.
- Updated the HTTP routes to pass the authenticated actor to all account/contact mutations and added route propagation tests.
- Added isolated service tests for the four audited mutations, transaction-bound audit calls, actor attribution and PII-minimized metadata.
- **Exact tested code SHA:** `78c63d693bbadcdf842ebd0a0f35bfcd1c0ae3c7` on existing `main`.
- **CI PASS:** [45678018075](https://github.com/gameacc2025/martest/actions/runs/45678018075) — 1,913 backend tests, 77 frontend/shared test files, 18 architecture/session tests, and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45678018040](https://github.com/gameacc2025/martest/actions/runs/45678018040) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45678018154](https://github.com/gameacc2025/martest/actions/runs/45678018154) — seed-twice/idempotency and 90-stock preservation; 24 eligible retail products; PostgreSQL B2C order/payment/reservation lifecycle; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3; 9/9 Playwright B2C purchase/sandbox payment/order history alongside B2B Company RFQ; teardown successful.
- **Scope boundary:** this closes only account/contact create/update audit coverage. Lead merge remains mocked service-level acceptance rather than real-PostgreSQL concurrency/rollback proof. CRM task/activity/note/opportunity/source/pipeline mutation audit coverage, CRM UI E2E, and full CRM/Support acceptance remain open. B2C returns/refunds and live provider callbacks remain policy/provider-gated.

---

## 2026-11-25 — CRM lead merge acceptance slice; exact-main gates PASS

- Added positive merge coverage for transferring CRM activities, tasks and notes from the duplicate source lead to the target; target values win where already populated, missing target fields are filled from source, and the higher lead score is preserved.
- Verified the source lead transitions to `DUPLICATE`, stores the target reference/reason, and writes LeadStatusHistory, changed-field audit records and the central `CRM_LEAD_MERGED` AuditLog event.
- Added negative coverage rejecting self-merge and a blank merge reason before transaction work.
- **Exact tested code SHA:** `8fd47a839f1472caa0b9e70a78da9ed8ffb85998` on existing `main`.
- **CI PASS:** [45677219287](https://github.com/gameacc2025/martest/actions/runs/45677219287) — 1,908 backend tests, 77 frontend/shared test files, 18 architecture/session tests, and Website/Company/Admin production builds.
- **Fresh PostgreSQL migration PASS:** [45677219298](https://github.com/gameacc2025/martest/actions/runs/45677219298) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45677219450](https://github.com/gameacc2025/martest/actions/runs/45677219450) — seeds twice; 90 retail balances preserved; 24 eligible retail products; PostgreSQL B2C order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency, AD-1/AD-3, and 9/9 Playwright tests for B2C customer purchase/sandbox payment/order history alongside B2B Company RFQ; teardown successful.
- **Scope boundary:** CRM merge is currently covered by service-level mocked transaction tests; it is not yet a real-PostgreSQL concurrency/rollback proof or full CRM UI E2E. Continue with account/contact audit coverage, opportunities/tasks/activities/notes, and end-to-end CRM acceptance. B2C returns/refunds and live provider callbacks remain policy/provider-gated.

---

## 2026-11-25 — CRM conversion acceptance slice; exact-main gates PASS

- Added service tests for qualified Lead → CRM Account + primary Contact conversion, conversion metadata/audit, idempotent replay (no second Account), and rejection of unqualified leads.
- Added HTTP route acceptance proving conversion requires the dedicated `crm.leads.convert` permission and passes the authenticated STAFF actor to the service.
- Corrected the CRM test's AuditLog mock to preserve the production metadata contract; the initial mock mismatch caused two unrelated existing assertions to fail, and the corrected suite now passes.
- **Exact tested code SHA:** `322bec1aed3d24730862509e3985dba14e0da500` on existing `main`.
- **CI PASS:** [45676093316](https://github.com/gameacc2025/martest/actions/runs/45676093316) — 1,906 backend tests, 77 frontend/shared test files, 18 architecture/session tests, and Website/Company/Admin production builds.
- **Fresh PostgreSQL migration PASS:** [45676093497](https://github.com/gameacc2025/martest/actions/runs/45676093497) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45676093352](https://github.com/gameacc2025/martest/actions/runs/45676093352) — services healthy; all seeds twice; 90 retail stock balances preserved without duplicate movements; 24 eligible retail products; checkout preview and order/payment/reservation lifecycle; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3 grants; 9/9 Playwright tests including B2C customer order + sandbox payment + order history and B2B Company RFQ in the same run; teardown successful.
- **Scope boundary:** this is one CRM acceptance slice, not completion of CRM. Lead merge, account/contact CRUD audit coverage, opportunity/task/activity/note lifecycle, and full CRM UI acceptance remain to be verified. B2C returns/refunds, live provider callbacks and Company stock adjustment remain gated by the explicit policy/provider prerequisites in Workstream H.

---

## 2026-11-25 — Retail seed output correction and safety regression tests

- Corrected `backend/prisma/seed.js` summary to report created and pre-existing preserved stock balances explicitly; removed the invalid `balancesCreated + balancesUpdated` expression that printed `NaN` even though the seed itself succeeded.
- Added four focused tests in `backend/prisma/seeds/retail.test.js` covering deterministic demo-only receipt creation, preservation of existing operational balances without movements, production skip, and empty demo-catalog skip.
- Runtime seed execution twice now reports `0 created, 90 existing preserved` on the repeat pass; PostgreSQL idempotency probe confirms all 90 balances and immutable receipt movements remain unchanged.
- **Exact tested code SHA:** `d42ddf329c0c4a15067866e11c36070d79d39997` on existing `main`.
- **CI PASS:** [45544191315](https://github.com/gameacc2025/martest/actions/runs/45544191315) — 1,898 backend tests, 449 frontend/shared tests across 77 files, 18 architecture/session tests, all three app builds.
- **Fresh PostgreSQL migration PASS:** [45544191426](https://github.com/gameacc2025/martest/actions/runs/45544191426) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45544191657](https://github.com/gameacc2025/martest/actions/runs/45544191657) — all services healthy; migrations and model/table parity; all seeds twice; retail stock idempotency; 24 eligible catalog products and authoritative preview; PostgreSQL order/payment/reservation lifecycle; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3 grants; 9/9 Playwright including B2C customer purchase/sandbox payment/order history and B2B Company RFQ in the same run; teardown successful.
- **Next:** Continue F2 measurable reporting/performance acceptance and F3–F5 route-wide UI/accessibility checks. Keep customer returns/refunds, live provider callbacks and Company stock adjustments gated by the owner-approved policy/credential prerequisites already recorded in Workstream H.

---
## 2026-11-25 — F2 large-result coverage and B2C mobile responsiveness

- **F2 volume acceptance:** `apps/company/src/pages/company/reports/reportData.test.js` now verifies 10,000 rows across 100 API pages with no missing or duplicate IDs. The test is a deterministic completeness/volume guard; no production latency or memory threshold is claimed.
- **B2C responsive regression:** extended the combined Retail Playwright journey to check Cart and Checkout at 360px, 768px and 1365px. The first run exposed a 128px horizontal overflow from the authenticated public header (customer cart, search, theme, notifications, user/RFQ and mobile menu controls competing for one row).
- **B2C mobile header fix:** compacted the header at widths <=575px, moved search/theme/notifications/sign-in/RFQ actions into the mobile navigation, and kept Cart/avatar/menu in the header. Added customer inquiry navigation and a mobile theme toggle so hidden desktop actions remain accessible.
- **Responsive verification:** all six Cart/Checkout measurements now report 0px horizontal overflow at 360/768/1365px. The same browser run retains the B2C order/sandbox-payment/order-history and B2B Company RFQ journey.
- **Exact tested code SHA:** `b1ba4c2f9afef3ff6cf6dc9040ca79eeeebd4f5c` on existing `main`.
- **CI PASS:** [45545913041](https://github.com/gameacc2025/martest/actions/runs/45545913041) — 1,898 backend tests, 450 frontend/shared tests across 77 files, 18 architecture/session tests, all three app builds.
- **Fresh PostgreSQL migration PASS:** [45545913095](https://github.com/gameacc2025/martest/actions/runs/45545913095) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45545913164](https://github.com/gameacc2025/martest/actions/runs/45545913164) — migrations/model parity; seeds twice; retail stock idempotency; 24 eligible products and checkout preview; PostgreSQL order/payment/reservation lifecycle; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3; 9/9 Playwright including B2C+B2B coexistence and zero-overflow Cart/Checkout at all three widths; teardown successful.
- **Next:** continue F2 latency/memory contract and date/filter/tenant acceptance only with explicit requirements; continue F3–F5 route-wide loading/empty/error, contrast, zoom/reflow and keyboard/dialog audits. Keep returns/refunds, live provider callbacks and Company stock adjustments gated by their owner-approved prerequisites.

---
## 2026-11-25 — CRM-SUPPORT-ACCEPTANCE-01 — Existing module acceptance audit

- **Status:** IN_PROGRESS; base application SHA `b1ba4c2f9afef3ff6cf6dc9040ca79eeeebd4f5c` on existing `main`.
- **Objective:** verify current CRM and Support implementations end-to-end; do not rebuild either module.
- **Scope:** CRM lead/account/contact/opportunity/pipeline/task/activity/note routes, STAFF permissions, conversion/merge/history/audit and Admin UI; Support CUSTOMER/COMPANY/STAFF scoping, messages/internal notes, attachments, queue assignment, SLA pause/resume/worker, notifications and all three UI surfaces.
- **Acceptance:** direct service and HTTP tests for ownership/permission boundaries, lifecycle/idempotency and AuditLog; actual PostgreSQL seed/runtime behavior; browser workflows where current test harness permits.
- **Guardrails:** preserve CRM STAFF-only boundary and Support requester/company scope; do not infer retention, holidays, provider or commercial policies. Only fix demonstrated defects and add regression coverage.
- **Next:** map actual Prisma schema, permission registry, routes, tests and current UI/API calls; then execute the highest-risk missing acceptance slice.

---

## 2026-11-24 — F3/F4 dashboard recovery, chart accessibility and B2B/B2C eligibility regression

- **F3 Company dashboard recovery:** Added a visible, accessible retry action when inquiry stats, product summaries/statuses or upcoming inquiry lists fail. Retry reloads all three data sources; successful empty responses do not show the error banner. Added component tests for partial failure/retry and clean success.
- **F3 readability:** Increased Company dashboard KPI labels and supporting hints to 12px minimum; added a regression assertion.
- **F4 chart accessibility:** Shared TemLineChart now exposes each series name, x-axis period and source value through its SVG accessible name. Empty/loading states remain honest; unnamed series get stable fallback labels. Loading skeleton respects `prefers-reduced-motion`. Added tests for summaries, zero/empty data, loading, fallback names and reduced motion.
- **H1 B2B/B2C independence:** Added a product-service regression proving a published/public B2B product remains publicly readable when `retailEnabled=false`; B2C catalog eligibility remains separately restricted by retail opt-in and active quantity-one price. Existing combined browser flow continues to cover customer retail purchase/payment/order history alongside Company RFQ creation.
- **Final exact-main code SHA:** `7468021fdc9287bf7b0336268c7d8016221ce05a`.
- **Latest F3 Admin slice:** Failed overall KPI and InquiryStats requests now expose retry actions in the dashboard error banners; retry controls disable while requests are active. Added source-contract tests for both paths.
- **Latest CI PASS:** [45475638707](https://github.com/gameacc2025/martest/actions/runs/45475638707) — 1,894 backend tests, 449 frontend/shared tests across 77 files, 18 architecture/session tests and all three production builds.
- **Latest fresh PostgreSQL migration PASS:** [45475638478](https://github.com/gameacc2025/martest/actions/runs/45475638478) — 19 migrations; 101 Prisma models / 102 database tables; schema parity PASS.
- **Latest Runtime PASS:** [45475638458](https://github.com/gameacc2025/martest/actions/runs/45475638458) — all services healthy; seeds twice; retail stock/checkout/order/payment/reservation checks; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3; 9/9 Playwright including B2C purchase/payment/order history + B2B RFQ; teardown successful.
- **CI PASS:** [45473575399](https://github.com/gameacc2025/martest/actions/runs/45473575399) — 1,894 backend tests, 448 frontend/shared tests across 77 files, 18 architecture/session tests and Website/Company/Admin production builds.
- **Fresh PostgreSQL migration PASS:** [45473575493](https://github.com/gameacc2025/martest/actions/runs/45473575493) — 19 migrations; 101 Prisma models mapped to 102 database tables; schema parity PASS.
- **Runtime PASS:** [45473575525](https://github.com/gameacc2025/martest/actions/runs/45473575525) — all services healthy; all seeds twice; retail demo stock preserved; 24 eligible retail products and read-only checkout preview; PostgreSQL order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency and AD-1/AD-3 grants; 9/9 Playwright tests including B2C purchase → sandbox payment → order history and B2B Company RFQ in the same run; teardown successful.
- **Test correction recorded:** An intermediate CI attempt failed because source-fixture tests used `new URL(..., import.meta.url)` under the Vite/happy-dom runner. The tests now resolve tracked source files from the repository root; the final SHA above passes all gates.
- **Still open:** broad keyboard-only dialog/dropdown/accordion review, full light/dark contrast measurement, zoom/reflow and route-wide loading/empty/error audit; F2 date/timezone contract and large-result performance target; owner-local Windows/shared DB validation.

---

## 2026-11-24 — Website B2C cart and server checkout-preview journey

- Added Website Products Store methods for Retail catalog, retail product detail and checkout preview.
- Product Listing now uses the dedicated Retail catalog API for B2C filter mode and exposes Add to Cart only to guests/CUSTOMER contexts for retail-enabled, in-stock products. Product Details fetches the retail stock projection and exposes the same guarded action while preserving the B2B inquiry action.
- Registered Website `/cart`, CUSTOMER-only `/checkout`, and `/wishlist` routes. Header/mobile/account navigation now exposes Cart and Wishlist. Cart/Wishlist storage remains a non-authoritative client convenience and is resilient to unavailable browser storage.
- Replaced the old UI-only checkout form with server-authoritative preview, saved-address selection and gated idempotent order submission. Customer order history/detail and server-confirmed sandbox payment are active. The cart remains a local intent list; fees/order placement stay gated by explicit valid policy settings, and no live charge or fake payment success is shown.
- Added component/store/router tests for retail catalog actions, product detail cart, cart/wishlist storage resilience, public navigation, route guards and checkout preview/error/empty states.
- **Verified code SHA:** `baa58bd34c500aaa27411f8bc7c77fef2a2a8a31`.
- **CI PASS:** [45359353359](https://github.com/gameacc2025/martest/actions/runs/45359353359) — 1,864 backend tests, 74 frontend/shared test files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45359352957](https://github.com/gameacc2025/martest/actions/runs/45359352957) — 19 migrations and 101 Prisma model/table parity.
- **Runtime PASS:** [45359352945](https://github.com/gameacc2025/martest/actions/runs/45359352945) — deterministic 90-product retail seed; 24-product catalog/preview probe; Price Tier and Inventory concurrency; notification idempotency; 8/8 Playwright; teardown.

## 2026-11-24 — Retail catalog and checkout preview API acceptance

- Added the Retail backend module with public `GET /api/v1/retail/catalog` and `GET /api/v1/retail/catalog/:id`, plus CUSTOMER-context-only `POST /api/v1/retail/checkout/preview`.
- Catalog filters to published/public products with `retailEnabled=true`, an active positive minQuantity=1 tier, and returns an in-stock flag without exposing exact supplier stock quantities.
- Checkout preview re-reads current product price tiers and inventory from PostgreSQL, computes Decimal-safe line/seller subtotals, rejects unavailable stock, and returns explicit policy blockers. It does not create orders, reservations, payments or movements; shipping/tax/grand total remain null rather than fabricated.
- Added Products API service filter `retailPurchasable`, Retail service/controller/routes/tests, API client endpoints, app registration, OpenAPI/route inventory and architecture graph updates.
- Added a real PostgreSQL catalog/preview probe. It found 24 eligible products, reconciled current price and stock, confirmed exact stock is not public, and confirmed preview causes no order/payment/reservation/inventory mutation.
- **Verified code SHA:** `ecbaa485fca8ebfd328abc2e658acf49c733ea1e`.
- **CI PASS:** [45357202796](https://github.com/gameacc2025/martest/actions/runs/45357202796) — 1,864 backend tests, 73 frontend/shared test files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45357202714](https://github.com/gameacc2025/martest/actions/runs/45357202714) — 19 migrations and 101 Prisma model/table parity.
- **Runtime PASS:** [45357202762](https://github.com/gameacc2025/martest/actions/runs/45357202762) — 90 retail seed balances/receipts unchanged on repeat; 24-product catalog and checkout preview probe; Price Tier and Inventory concurrency; notification idempotency; 8/8 Playwright; teardown.

## 2026-11-24 — Inventory API registration and Website retail discovery fixes

- Registered the existing, tenant-scoped Inventory API at `/api/v1/inventory` (8 routes). STAFF-only stock writes remain protected; Company/STAFF reads remain service-scoped. Added app-level unauthenticated 401 probes for all routes and updated route count/OpenAPI inventory from 285 to 293.
- Added Inventory entries to the generated architecture dependency graph and updated the generated graph artifact.
- Fixed Website retail sales-mode detection: public Product API returns the `prices` projection and does not synthesize `finalPrice`; retail price is now selected from the current minQuantity=1 tier only when `retailEnabled=true`. Added ProductListing regression coverage.
- Fixed Wishlist localStorage handling for SSR/unavailable storage, malformed JSON and numeric/string IDs; Wishlist now calls the real Cart Store `addItem` API and only adds retail-enabled items with a valid retail tier. Added store tests.
- **Verified code SHA:** `351f218d1f7f41949d4cb6cd52334e50e253e252`.
- **CI PASS:** [45354911089](https://github.com/gameacc2025/martest/actions/runs/45354911089) — 1,855 backend tests, 73 frontend/shared test files, 18 architecture/session tests and all three production builds; architecture graph check PASS.
- **Fresh PostgreSQL migration PASS:** [45354911207](https://github.com/gameacc2025/martest/actions/runs/45354911207) — 19 migrations and 101 Prisma model/table parity.
- **Runtime PASS:** [45354911067](https://github.com/gameacc2025/martest/actions/runs/45354911067) — all services healthy, seeds twice, 90 retail seed balances/immutable receipts unchanged on repeat, Price Tier concurrency/max-Int, Inventory reservation/transition concurrency, notification idempotency, 8/8 Playwright smoke tests and teardown.

## 2026-11-24 — Retail seed activation and idempotency acceptance

- Replaced the random retail seed with deterministic, demo-only stock initialization. Only explicitly retail-enabled `demo-*` products receive synthetic stock; existing balances are skipped and never overwritten; no fake active reservations or random movement history are created.
- The demo marketplace seed now marks a deterministic subset of sample products `retailEnabled=true` so CI exercises the active B2C retail fixture path. Other demo products remain B2B-only.
- Added `backend/scripts/verify-retail-seed-idempotency.js` and wired it into Runtime Validation. It verifies all demo retail products have one balance and one immutable receipt, then reruns the seed and confirms balances and movement history are unchanged.
- **Verified code SHA:** `3b52d79a1008f90d7b47bbb214359392e4715bf0`.
- **CI PASS:** [45352600584](https://github.com/gameacc2025/martest/actions/runs/45352600584) — 1,854 backend tests, 413 frontend/shared tests across 72 files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45352600590](https://github.com/gameacc2025/martest/actions/runs/45352600590) — 19 migrations and 101 Prisma model/table parity.
- **Runtime PASS:** [45352600586](https://github.com/gameacc2025/martest/actions/runs/45352600586) — all services healthy; 19 migrations; all seeds twice; 90 demo retail balances and 90 immutable receipt movements unchanged on a repeated retail seed; Price Tier and Inventory PostgreSQL concurrency probes; notification idempotency; 8/8 Playwright smoke tests; successful teardown.

## 2026-11-24 — Inventory concurrency hardening and real PostgreSQL probe

- Added namespaced PostgreSQL transaction advisory locking for every inventory balance mutation path (adjust, reserve, release, consume, expiry and atomic adjustment).
- Added compare-and-set reservation transitions, exact checkout-key replay validation, stable movement idempotency keys, and the invariant that physical stock cannot fall below active reservations.
- Fixed Prisma advisory-lock query projection to return a scalar (Prisma cannot deserialize PostgreSQL `void`).
- Added a disposable PostgreSQL runtime probe covering concurrent reservations against five units, exact checkout replay, reserved-stock adjustment rejection, and a release-vs-consume race. The probe verifies one winner per race, one reservation ledger entry, a terminal reservation, zero reserved stock and consistent physical stock.
- InventoryMovement is append-only. The runtime probe therefore keeps its immutable test ledger in the disposable CI database, deletes mutable reservation/balance rows and soft-deletes its private draft product; the workflow destroys the entire database at teardown.
- **Verified code SHA:** `52a828076751fc29f14a6685a8cfc70275b1884a`.
- **CI PASS:** [45351848869](https://github.com/gameacc2025/martest/actions/runs/45351848869) — 1,854 backend tests, 413 frontend/shared tests across 72 files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45351848765](https://github.com/gameacc2025/martest/actions/runs/45351848765) — 19 migrations and 101 Prisma model/table parity.
- **Runtime PASS:** [45351848650](https://github.com/gameacc2025/martest/actions/runs/45351848650) — all services healthy, seeds twice, Price Tier concurrency/max-Int, Inventory reservation/transition concurrency, notification idempotency, 8/8 Playwright smoke tests and successful teardown.

## 2026-11-24 — B2C decision and inventory controller first repair

- Owner approved simultaneous B2C retail and B2B Inquiry/RFQ operation; previous AD-4 freeze is superseded and Workstream H is active.
- Fixed missing Prisma Client import in `backend/src/modules/inventory/inventory.controller.js` and added `inventory.controller.test.js` proving the stock-adjustment handler opens a transaction and forwards the authenticated actor.
- **Verified code SHA:** `af1bd11e1bad74f4a3b430b770adbe7b7913f2c7`.
- **CI PASS:** [45349603821](https://github.com/gameacc2025/martest/actions/runs/45349603821) — 1,852 backend tests, 413 frontend/shared tests across 72 files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45349603792](https://github.com/gameacc2025/martest/actions/runs/45349603792) — all 19 migrations and 101 Prisma model/table parity.
- **Runtime PASS:** [45349603776](https://github.com/gameacc2025/martest/actions/runs/45349603776) — all services healthy, 19 migrations, seed command twice, Price Tier concurrency/max-Int and notification idempotency probes, 8/8 Playwright smoke tests and successful teardown.
- **Important coverage gap:** both runtime seed passes log `No retail-enabled published products found; retail fixtures skipped.` Therefore the green generic seed-idempotency gate does not exercise the retail seed's data path. The demo marketplace seed currently does not mark demo products `retailEnabled`.

## Exact-main verification — 2026-11-23

- **CI PASS:** [45121208916](https://github.com/gameacc2025/martest/actions/runs/45121208916) — 1,851 backend tests, 413 frontend/shared tests, 18 architecture/session tests; Website, Company and Admin production builds all succeed.
- **Fresh PostgreSQL migration PASS:** [45121209002](https://github.com/gameacc2025/martest/actions/runs/45121209002) — all 19 migrations, Prisma validation/client generation and model/table parity.
- **Runtime PASS:** [45121208967](https://github.com/gameacc2025/martest/actions/runs/45121208967) — Docker services healthy, 19 migrations, 101 Prisma models/102 database tables with parity PASS, seeds twice, PostgreSQL Price Tier overlap race and max-Int boundary, notification delivery claim/idempotency probes, AD-1/AD-3 grant checks, 8/8 Playwright tests and teardown.
- **Verified code SHA:** `692a64498d276fd91006717845a7d105920d5ed7`.

## Owner decision update — 2026-11-24: parallel B2C + B2B

The owner has explicitly approved B2C retail commerce operating simultaneously with the existing B2B Inquiry/RFQ marketplace. This supersedes the earlier AD-4 freeze that disabled Cart / Checkout / Orders / Wishlist. Do not restart or weaken B2B workflows. Execute the new B2C workstream appended below in parallel with the existing dashboard, CRM and Support acceptance work. The approval does not authorize live charges, payouts, production deployment, or invented tax/shipping/commission/returns policy.

## 2026-11-23 — Dashboard/reporting correctness repairs

Verified application-code SHA: `692a64498d276fd91006717845a7d105920d5ed7`.

- Company product reports no longer request `limit: 500` (the backend silently caps list pages at 100). The report fetcher now walks every page, validates page metadata and total row count, and fails visibly if the dataset changes or the result is incomplete.
- Product pagination now has a unique ID tie-breaker after the selected sort field, avoiding nondeterministic ordering between rows with equal sort values.
- Product report metrics and charts include all seven Product lifecycle states. Inquiry report metrics and CSV exports include all seven InquiryStatus values; the status-group sums must reconcile with sent/received totals or the UI reports an API contract error.
- CSV export quotes cells and prefixes spreadsheet-formula-like values, including values with leading whitespace, to prevent formula injection.
- Company statistics now exclude soft-deleted products from total/published counts and recent-product lists.
- Exact-main CI: [45121208916](https://github.com/gameacc2025/martest/actions/runs/45121208916) — 1,851 backend tests, 413 frontend/shared tests across 72 files, 18 architecture/session tests, all three production builds.
- Fresh PostgreSQL migration: [45121209002](https://github.com/gameacc2025/martest/actions/runs/45121209002) — 19 migrations; 101 Prisma models and 102 database tables; schema parity PASS.
- Docker runtime: [45121208967](https://github.com/gameacc2025/martest/actions/runs/45121208967) — all services healthy, all seeds twice, real PostgreSQL Price Tier overlap/max-Int probes, notification delivery/idempotency probes, AD-1/AD-3 role checks, 8/8 Playwright smoke tests and successful teardown.
- Still open in F1/F2: full KPI contract inventory, explicit date/time boundary policy, tenant-scoped reporting/export authorization matrix, large-dataset performance and broader filter/export reconciliation. F3-F5 visual, contrast, zoom, reduced-motion and keyboard audits remain incomplete.

## First ten scoped audit slices — 2026-11-20

1. Main baseline and evidence separation.
2. FAQ create/update/delete central transactional AuditLog.
3. Static Page create/update/delete central transactional AuditLog.
4. Article Category mutations: actor forwarding, transactional events and snapshots.
5. Article Tag mutations: actor forwarding, transactional events and snapshots.
6. CMS preview-token issue/consume audit; conditional transactional single-use claim; token secret excluded.
7. Settings profile/password audit; password update and refresh-token revocation atomic.
8. Avatar upload/delete audit; file cleanup after DB success.
9. Product status transition audit alongside existing domain history.
10. Product soft-delete audit plus test alignment and final exact-main CI/migration/runtime reconciliation.

Final code source SHA: `db7b170ff308032053c46f6ff891be9fdac0e800`. Broader audit remains open for Product price/image/document subresources, CMS Article revision/relationships, remaining auth/admin sensitive actions, retention/legal direction, public seller visibility and dashboard/accessibility completeness.


## Second ten scoped audit slices — 2026-11-20

11. Product price-tier create/update/delete: central transactional AuditLog with before/after snapshots.
12. Product image upload/delete/primary/reorder: central transactional AuditLog.
13. Product document upload/delete: central transactional AuditLog.
14. Product Service now checks COMPANY operation permissions and ownership, not just route middleware.
15. CMS Article create/update category assignments now map categoryId and sortOrder as declared by route schema.
16. Article revision restore tests verify categories/tags are restored and audit is transaction-bound.
17. Product uploads validate JPEG/PNG/GIF/WebP/PDF file signatures and reject spoofed MIME/extension content.
18. Upload audit failures reject and clean the stored file; failure behavior is covered by tests.
19. Product create/update now write central transactional AuditLog events with minimized snapshots.
20. Update this task/ACTIVE/WORKLOG evidence to exact tested source SHA.

Exact tested code source SHA: `c78e6d950b54695030518c8963053f8fc13be6f5`. CI: [44655876783](https://github.com/gameacc2025/martest/actions/runs/44655876783); migration: [44655876652](https://github.com/gameacc2025/martest/actions/runs/44655876652); runtime: [44655876772](https://github.com/gameacc2025/martest/actions/runs/44655876772).


## Additional hardening — 2026-11-22

- Fixed the Price Tier range migration with int8range and an unbounded NULL upper bound; the max Int inclusive boundary is valid.
- Resolved the Seed P2020 failure; all seed modules execute twice successfully on fresh PostgreSQL.
- Added a Runtime Validation probe using two actual concurrent Prisma inserts. PostgreSQL accepts one overlapping range and rejects the other through the exclusion constraint; the max-Int inclusive boundary also passes.
- Mapped Prisma P2039 wrapping SQLSTATE 23P01 for ProductPriceTier_no_overlapping_ranges to HTTP 409 PRICE_TIER_OVERLAP in both API error paths.
- Address AuditLog snapshots omit recipient name/phone and delivery address details.
- Notification read/unread, bulk read/unread, delete, bulk delete, folder copy and move now record AuditLog in the same transaction; snapshots omit notification title/message content.
- Category/Subcategory and Permission mutations now record AuditLog in the same mutation transaction; permission controllers forward the authenticated actor.
- Admin review/monetization settings, inquiry plan create/update and notification-folder create/update are transaction-bound to AuditLog; controllers forward the actor.
- The normalized self-name Permission update edge case is covered.
- Exact-main verification: CI [45045151898](https://github.com/gameacc2025/martest/actions/runs/45045151898), migration [45045151757](https://github.com/gameacc2025/martest/actions/runs/45045151757), runtime [45045151713](https://github.com/gameacc2025/martest/actions/runs/45045151713).

## Repairs verified in this audit

- Public CMS article search now combines search terms with the publication-time window using AND; regression tests prevent early exposure of future-dated published records.
- Auth challenge verify/consume ownership checks are regression-tested against cross-user access.
- COMPANY login and refresh now reject inactive, suspended or soft-deleted companies while preserving each user's independent AccessProfile.isActive state.
- User lifecycle AuditLog events cover create/update/role changes/delete/panel access/company transfer. Metadata excludes contact values and credentials; company scope is attached.
- User updates now return 409 for duplicate email/phone; company creation validates the target company.
- Company lifecycle/profile/settings mutations now write transactional AuditLog events; controllers pass the authenticated actor.
- CRM lead create/update/assign/status/convert/merge use the central action registry and transactional AuditLog writer.
- Inquiry create/update/status/reveal and Support ticket create/message/status/assignment now write minimal, redaction-safe central AuditLog events in their existing transactions; focused service tests verify transaction binding and metadata.
- The central audit action registry now has automated immutability, uniqueness, and identifier-format checks.
- Frontend component-test setup now registers the Tooltip directive and stubs RouterLink where required; latest CI has zero unresolved tooltip/router-link warnings.
- Audit metadata redaction normalizes snake_case/kebab-case keys and truncates over-depth objects.
- Product service enforces company ownership for management mutations; public listing and detail both require PUBLISHED + PUBLIC products whose seller is ACTIVE and not soft-deleted. Product service tests cover cross-company reads/writes and inactive/deleted seller visibility.
- Notification reads, unread counts, updates and deletes are scoped to authenticated userId; folder IDs are validated against app scope derived from the verified token, and body/query app overrides are ignored. Service/controller tests cover cross-user IDs and folder scope.
- Notification preferences are user-scoped; SMS is OFF by default and requires explicit per-event opt-in plus a configured provider. Dispatch and preference tests cover opt-in, provider absence and quota failure.
- CMS FAQ/Page/Category/Tag routes require exact STAFF access plus resource-specific cms.* permissions; Article routes use the same STAFF boundary.
- AD-3 wording and the duplicated main-only/publishing instructions were clarified; current task handoff no longer contains literal escaped newline text.

## Remaining work

1. Finish exhaustive Product nested-resource IDOR checks for every cross-company Price Tier/Image/Document read, download, upload, delete, primary and reorder operation. Actual Price Tier concurrency and max-Int boundary integrity are now verified, but the complete authorization sign-off remains open.
2. Review CMS category activation/deactivation semantics and remaining Article revision/relationship/public-cache edge cases.
3. Complete the global AuditLog coverage matrix, especially Auth/session and outbound admin notification dispatch/idempotency semantics. Category, Permission, notification mutations, settings and inquiry-plan/folder mutations have received additional transaction/actor hardening.
4. Obtain owner/legal direction for AuditLog retention, archival and deletion policy. Do not invent a retention period.
5. Finish dashboard/reporting correctness and broader visual, keyboard, accessibility and responsive regression.
6. Live SMTP/Twilio/payment-provider delivery, production deployment, backup/restore and rollback remain NOT VERIFIED.
7. Owner's Windows working tree, local Docker daemon and developer PostgreSQL remain NOT VERIFIED by GitHub Actions.
8. Preserve AD-1 through AD-3. B2C retail/cart/checkout/orders are approved under Workstream H; live payment, tax/shipping/returns policy and Finance/commission/settlement remain gated by their required configuration and owner decisions.

## Governance and handoff

- Repository rulesets endpoint returned an empty list; branch-protection read returned 403 to the GitHub integration. Server-side branch protection is NOT VERIFIED. Repository policy documents main-only work; Git refs observed during this audit expose only main.
- Preserve AD-1 through AD-3. B2C retail, cart, checkout, orders and wishlist are approved for parallel implementation under Workstream H. Live provider use and Finance/commission/settlement remain gated.
- **Next action:** finish Product nested-resource IDOR and CMS category/revision/public-cache edge cases, then complete Auth/session and outbound-notification AuditLog review. Dashboard/accessibility and environment gates follow; retention and AD-1..AD-3 remain owner-dependent; AD-4 B2C freeze is superseded, while Finance decisions remain owner-dependent.

---

# Detailed agent execution instructions and remaining-work checklist

## 1. Mandatory instruction to the coordinating agent

Read this entire task document before changing anything. Then execute every actionable work item in the order and dependency model below. Do not stop after producing an audit report: for each confirmed defect, implement the smallest safe fix, add regression tests, run the required checks, and continue to the next item. If a task is blocked by missing owner/legal decisions or unavailable external environments, complete all safe preparatory work, record the exact blocker, and continue with independent tasks.

The human operator should only need to instruct the agent:

> Read `.ai/current-task.md` completely and execute the remaining work fully. Follow the repository's agent instructions and this task document. Continue until every executable task is completed, every blocker is explicitly documented, and the final verification/report is produced.

### 1.1 Source-of-truth and instruction precedence

Before work begins, read and obey the current versions of:

1. `AGENTS.md`
2. `.ai/PROTOCOL.md`
3. `.ai/agent-coordination/ACTIVE.md`
4. `.ai/current-task.md`
5. `.ai/UI_SKILLS.md` when touching UI
6. `docs/AI_AGENT_WORKFLOW.md`
7. Relevant architecture decisions, API contracts, feature documentation, tests and migrations.

If any instruction conflicts, stop the affected operation, identify the conflict, and follow the repository's highest-priority active instruction. Do not silently rewrite project policy.

### 1.2 Non-negotiable Git and collaboration rules

- Work only on the existing `main` branch.
- Never create a branch, worktree, detached checkout, or alternate integration branch.
- Never force-push, hard-reset, clean the working tree, delete stashes, or discard uninspected user changes.
- Never assume the local Windows working tree is clean. Inspect and preserve it if an authorized local environment is available.
- Worker/subagents may inspect, test, and prepare isolated patches, but must not commit or push.
- The main coordinating agent is the sole writer/integrator and the only agent allowed to stage, commit, or push.
- Serialize all writes to shared files. Parallelize independent analysis and isolated patch preparation, not concurrent Git writes.
- Before each write, verify the current `main` SHA. Integrate with a fast-forward/expected-SHA guard. If the remote head changed, stop, fetch and inspect the new head, then reconcile; never overwrite it.
- Commit each small, reviewed, independently testable slice directly to `main`. Do not combine unrelated fixes into a large commit.
- After each commit, verify the remote `main` SHA and inspect relevant CI runs. A commit is not considered verified merely because it was created or pushed.
- Do not claim tests passed unless the exact commit/SHA has successful evidence. Distinguish source-level review, unit tests, CI, migration tests, runtime tests, provider tests and production verification.
- Preserve AD-1 through AD-3. Implement B2C retail/cart/checkout/orders/wishlist under approved Workstream H; do not invent accounting, commission, settlement, tax, shipping or returns policy.
- Do not invent commercial rules, legal obligations, data-retention periods, billing behavior, or provider credentials.
- Do not expose secrets, tokens, passwords, personal data or full content in logs, test output, audit metadata or reports.

### 1.3 Required execution loop for every task

For every task ID:

1. **Inspect:** read the relevant routes, middleware/preHandlers, controllers, services, schemas, Prisma models, migrations, tests, UI consumers and existing domain-history mechanisms.
2. **Map:** document the current behavior and trust boundaries before changing code.
3. **Confirm:** distinguish a proven defect from a hypothesis or missing evidence.
4. **Scope:** define the smallest file/function/test scope. Avoid unrelated cleanup.
5. **Fix:** implement only the confirmed defect, preserving existing contracts and owner decisions.
6. **Test:** add a regression test that fails before the fix and passes after it. Include negative authorization cases and transaction/error cases where relevant.
7. **Verify:** run focused tests first, then relevant package tests/builds, and required CI/migration/runtime workflows for the final integrated source.
8. **Review:** inspect the diff for security, data loss, API compatibility, duplicate events, migration risks and accidental policy changes.
9. **Integrate:** the lead serially commits the reviewed slice to `main).
10. **Record:** update the work log/current task/ACTIVE board with task ID, files, commit SHA, test commands/results, workflow links, remaining risks and status.

Allowed task statuses: `NOT STARTED`, `IN PROGRESS`, `PASS`, `FAIL`, `BLOCKED — OWNER DECISION`, `BLOCKED — ENVIRONMENT`, `NOT APPLICABLE — EVIDENCE`. Never convert a blocker or untested assumption into PASS.

---

## 2. Verified baseline and completed work

The previous 20 scoped audit slices are recorded as completed in the project coordination files. The latest fully tested application-code SHA recorded there is:

`c78e6d950b54695030518c8963053f8fc13be6f5`

Recorded successful evidence for that exact code SHA:

- CI: [44655876783](https://github.com/gameacc2025/martest/actions/runs/44655876783)
  - 69 Frontend/Shared test files and 390 tests
  - 18/18 architecture/session tests
  - 1,775/1,775 backend tests
  - Website, Company and Admin production builds
- Fresh PostgreSQL migration validation: [44655876652](https://github.com/gameacc2025/martest/actions/runs/44655876652)
  - Prisma validation/client generation
  - fresh migrations and Prisma model/table parity
- Runtime validation: [44655876772](https://github.com/gameacc2025/martest/actions/runs/44655876772)
  - Compose/service health, migrations, model parity
  - all development seeds run twice
  - AD-1/AD-3 role-grant checks
  - 8/8 Playwright smoke tests across Website/Company/Admin and API proxies
  - teardown succeeded

The coordination documentation commit after that code baseline is `ae9215d502297fe00aa6fa4b7e909f77951698ad`.

These results are historical baseline evidence, not proof that new work is complete. Re-run the required checks after integrating new code. Do not claim local Windows, local Docker/PostgreSQL, live SMTP/Twilio/payment-provider delivery or Production deployment has been verified; those were explicitly NOT VERIFIED in the baseline.

---

## 3. Priority and dependency overview

| Workstream | Priority | Depends on | Parallelizable with |
|---|---|---|---|
| A. Product nested-resource authorization / IDOR | P0 | Current Product service and route contracts | CMS, AuditLog inventory, Dashboard audit |
| B. Product price-range concurrency | P0 | A's Price Tier ownership/operation map; database behavior inspection | CMS, AuditLog inventory, UI audit |
| C. CMS category and revision edge cases | P1 | Current CMS contracts and category semantics | A/B, D inventory, F |
| D. Remaining central AuditLog coverage | P1 | Existing event registry and domain-history inventory | A/B, C, F |
| E. AuditLog retention/archival policy | BLOCKED for policy implementation | Explicit owner/legal decision | Technical options assessment can run in parallel |
| F. Dashboard/reporting and visual/accessibility regression | P1/P2 | API contracts and permission behavior for data correctness | A/B, C, D |
| G. Real environment, external provider and Production validation | Release gate | Environment access, credentials, owner-approved deployment window | Preparation/checklist can run in parallel |

### 3.1 Critical path

1. A — complete Product nested-resource authorization review and fixes.
2. B — close the Product price-range concurrency/integrity risk.
3. C — close CMS category/revision correctness gaps.
4. D — complete the sensitive-operation AuditLog inventory and required producers.
5. F — finish dashboard/reporting and broad UI/accessibility regression.
6. Run integrated exact-main CI, migration and runtime acceptance.
7. G — perform owner-environment, real-provider and Production verification when authorized and available.

E is a policy-dependent stream. Do not block unrelated work while waiting for owner/legal direction.

### 3.2 Safe parallel work

The following can be investigated in parallel if agents have isolated scopes and the lead serializes integration:

- A: Product nested-resource IDOR and route/service permission matrix.
- C: CMS category activation/deactivation and revision edge cases.
- D: inventory of missing AuditLog producers in roles/settings/Auth/session.
- F: dashboard/reporting contract inventory and accessibility/UI audit.
- E: technical options and cost/risk assessment only; no retention/deletion policy implementation.
- G: deployment/provider readiness checklist and configuration inventory; no live external actions without authorization.

Do not let two workers edit the same service, shared registry, Prisma schema/migration, shared test fixture, or coordination document concurrently. Parallel analysis is encouraged; shared-file writes are serialized by the lead.

---

## 4. Workstream A — Product nested-resource authorization and IDOR

**Priority:** P0 / security  
**Goal:** Prove that every Product nested-resource operation enforces both the correct actor permission and the correct tenant/resource ownership boundary at the route and service layers.

### A1. Build a complete operation inventory

Inspect Product routes, preHandlers, controllers, services and tests. Enumerate every operation for:

- Product read/detail/list and management.
- Price Tier read/create/update/delete and any history/snapshot endpoints.
- Image list/read/upload/delete/set-primary/reorder.
- Document list/read/download/upload/delete.
- Product status transitions and soft deletion/restore if supported.
- Any nested resource endpoint that accepts a product ID, price-tier ID, image ID or document ID.

For each operation, record:

| Field | Required evidence |
|---|---|
| HTTP route and method | Exact route declaration |
| Actor/app context | STAFF, COMPANY, CUSTOMER or other supported context |
| Required permission | Exact permission key and role grant |
| Resource ownership | How product/company/resource relationship is established |
| Route guard | Exact preHandler or middleware |
| Service guard | Exact service-level check |
| Query scope | Whether lookup is scoped before returning or mutating data |
| Negative test | Cross-company or insufficient-permission regression test |
| Result | PASS, defect, or evidence gap |

Do not assume a route guard is sufficient. Direct service calls, background jobs and internal callers must not bypass tenant authorization where the service is an authorization boundary.

### A2. Price Tier cross-tenant authorization

Test all Price Tier operations using at least two distinct companies and products:

- Company A can operate on its own eligible product with the exact required permission.
- Company A cannot read, create, update or delete a Price Tier belonging to Company B.
- Replacing only a nested resource ID with a foreign ID must not expose or mutate that resource.
- A Price Tier ID must be verified against its parent Product; do not trust a caller-supplied product ID independently.
- STAFF behavior must follow the existing exact STAFF permission and app-context contract; do not broaden STAFF or COMPANY access.
- Insufficient COMPANY permissions must be denied even when the product belongs to that company.
- Verify not-found/forbidden behavior does not leak foreign resource details beyond the established API contract.

Add service-level and route/controller tests where each layer owns a distinct guarantee.

### A3. Image cross-tenant authorization

Cover image listing, upload, deletion, primary-image changes and reordering:

- A foreign image ID cannot be deleted, promoted, reordered or otherwise mutated by another company.
- A supplied product ID and image ID must refer to the same product.
- Upload authorization must be checked before persistent side effects.
- Failed authorization must not leave files on disk or create database rows/audit events.
- Verify cleanup behavior when database writes or AuditLog writes fail.
- Verify the image's tenant ownership through the parent Product, not only through a client-provided identifier.

### A4. Document cross-tenant authorization

Cover document listing, metadata reads, downloads, upload and deletion:

- Foreign document IDs cannot be read, downloaded, replaced or deleted by another company.
- Document ID and parent Product ID must match.
- File paths/storage keys must be derived from trusted database records or server-generated values, never arbitrary client paths.
- Failed authorization must not disclose file existence, storage paths or metadata beyond the established API contract.
- Failed writes/audit operations must not leave orphaned files or database records.

### A5. Route/service permission parity

For every operation, compare exact route permission with the service permission. Test:
- authorized COMPANY actor;
- same-company actor missing the exact permission;
- foreign-company actor with the permission;
- STAFF actor with and without the relevant STAFF permission;
- CUSTOMER/unsupported actor where applicable;
- direct service invocation without route middleware.

Do not add wildcard permission shortcuts or weaken role checks to make tests pass.

### A6. Product IDOR completion criteria

A is complete only when:
- The inventory covers every nested resource operation found in source.
- Every operation has an explicit route guard, service authorization decision and ownership check (or a documented justified exception).
- Cross-company tests cover read and mutation paths for Price Tier, Image and Document.
- Parent-child ID mismatch cases are covered.
- Failed operations have no unintended database, file-system or AuditLog side effects.
- Focused tests and the relevant backend suite pass.
- The lead records exact file paths, test evidence and unresolved exceptions.

Do not describe the entire Product domain as IDOR-safe based only on a few representative tests.

---

## 5. Workstream B — Product Price Tier concurrency and range integrity

**Priority:** P0 / data integrity  
**Dependency:** Complete A's Price Tier operation/ownership map first. This work may be analyzed in parallel but final design must use A's confirmed resource model.

### B1. Confirm the current invariant

Inspect the Price Tier schema, service validation, date/range semantics, uniqueness constraints, indexes and all create/update/delete paths. Determine:
- Whether range endpoints are inclusive or exclusive.
- How open-ended/null endpoints are interpreted.
- Whether ranges are scoped by product, currency, customer/quantity tier, or another dimension.
- Whether disabled/deleted tiers participate in overlap checks.
- Whether update excludes the current record correctly.
- Whether time zones/date precision affect comparison.
- Whether any other writer bypasses the service check.

Do not invent or change business semantics. Derive them from existing contracts and tests; if ambiguous, document the ambiguity and request owner clarification before changing semantics.

### B2. Prove or disprove the concurrency race

The recorded concern is that overlap validation may run before the transaction. Verify the exact current implementation and reproduce the scenario conceptually or with an integration test:

- Two concurrent requests create overlapping ranges for the same conflict scope.
- Two concurrent requests update different tiers into overlapping ranges.
- Create and update race against each other.
- Boundary-touching ranges follow the existing inclusive/exclusive contract.
- Null/open-ended boundaries are covered.

A race is confirmed only with a test or a database-level proof. Do not label it a confirmed defect solely from the previous note.

### B3. Select the database-safe solution

Evaluate options against the actual Prisma/PostgreSQL version and project migration conventions, including:
- Transaction isolation/serialization with retry handling.
- Row/advisory locking scoped to the exact conflict domain.
- PostgreSQL exclusion constraints where the range model and deployment compatibility support them.
- A safe combination of database constraint and service validation.

Choose the smallest robust approach. Avoid global locks if a narrower lock is possible. Handle serialization/constraint errors with the established API error contract. Ensure retries are bounded and do not duplicate AuditLog events or side effects.

### B4. Migration and operational safety

If a database migration is required:
- Check existing production-like data for overlaps before adding the constraint.
- Provide a safe preflight/report or migration guard; do not silently delete or rewrite existing business data.
- Use the repository's migration naming and rollback/forward-fix conventions.
- Verify fresh database migration and migration from the current schema.
- Do not change unrelated Prisma models.

### B5. Completion criteria

- The overlap invariant is documented from the actual business contract.
- Concurrent create/create, update/update and create/update tests demonstrate that conflicting writes cannot both commit.
- Boundary and null endpoint tests pass.
- Existing valid ranges remain accepted.
- Error mapping is deterministic and does not leak database internals.
- AuditLog and price-history writes remain transactionally correct.
- Fresh PostgreSQL migration validation and backend tests pass.

---

## 6. Workstream C — CMS category activation and Article revision/relationship edge cases

**Priority:** P1 / content correctness

### C1. Establish category lifecycle semantics

Inspect Article Category schema, service, routes, public queries, admin UI and existing documentation. Determine the intended meaning of active/inactive, deletion, slug changes and category assignment. Do not invent behavior where the product contract is silent.

Test and document:
- Activating an inactive category.
- Deactivating a category currently assigned to published articles.
- Creating/updating an article assigned to an inactive category.
- Public listing/detail/search for articles whose category becomes inactive.
- Category deletion/archive behavior if supported.
- Re-activating a category and the resulting visibility/assignment behavior.
- STAFF permission requirements for each mutation.

If semantics are ambiguous or require a product decision, preserve existing safe behavior and mark the exact question as owner-blocked; continue other CMS tasks.

### C2. Article relationship integrity

Review Article create/update and category/tag assignment code:
- Category assignments use the declared `{ categoryId, sortOrder }` contract.
- Duplicate category/tag assignments are rejected or normalized according to existing API contract.
- Invalid, deleted or inactive related records are handled consistently.
- Relationship replacement does not unintentionally drop unrelated assignments.
- Ordering is preserved across create, update and restore.
- Cross-tenant or unauthorized category/tag IDs cannot be attached if the data model is scoped.

Add tests for each confirmed edge case.

### C3. Revision lifecycle

Inspect revision creation, list/read, restore, ownership, authorization and transactional behavior:
- Revision belongs to the expected Article.
- A revision ID from another Article cannot be restored into the current Article.
- Restore handles deleted/inactive category and tag relations safely.
- Restore preserves category IDs, tag IDs and sort order where valid.
- Restore does not unintentionally overwrite fields outside the revision contract.
- Concurrent restore/update behavior is deterministic.
- AuditLog event is committed atomically with the restore.
- Failed restore leaves the Article and relationships unchanged.

### C4. Public visibility and cache behavior

Verify public Article routes/search only expose content allowed by publication status/time and category lifecycle rules. Ensure category activation changes do not create stale public visibility through caches or search queries. Keep the existing publication-window/search AND behavior intact.

### C5. Completion criteria

- Category lifecycle semantics are evidenced by current contracts or explicitly owner-blocked.
- Article/category/tag relationship edge cases have regression tests.
- Revision ownership and restore integrity are covered.
- Public visibility is correct for active/inactive and publication states.
- CMS permission and AuditLog behavior remain correct.
- CMS focused tests and relevant backend/frontend builds pass.

---

## 7. Workstream D — Remaining central AuditLog coverage

**Priority:** P1 / security and accountability

### D1. Inventory before implementation

Search all mutation routes/services for sensitive operations in:
- Roles and permission grants/revocations.
- User access profiles and panel access.
- Company settings and administrative settings.
- Authentication, MFA/challenge/session lifecycle and refresh-token revocation.
- Security configuration and credential rotation metadata (never secret values).
- Remaining administrative mutations identified by source inspection.

For each mutation, record:
- Existing central AuditLog event, if any.
- Existing domain-specific history/activity record.
- Actor identity and app context.
- Company/resource scope.
- Transaction boundary.
- Sensitive fields that must be excluded.
- Whether a new central event is necessary.

Do not add duplicate central events where an existing central event already fully covers the operation. Do not delete existing domain history.

### D2. Roles and permissions

Check role creation/update/assignment, permission grant/revoke, role activation/deactivation and any built-in role restrictions:
- The authenticated actor is passed from the controller.
- The affected subject and scope are recorded safely.
- Before/after metadata contains only minimized identifiers and safe changed-field names.
- No credential, token, secret or unnecessary personal data is recorded.
- Audit write is transaction-bound to the mutation where supported.
- Unauthorized attempts do not create success events; failed-attempt security logging must follow an explicit existing convention.

### D3. Settings and administrative configuration

Inventory user, company and global settings separately. Add events only for sensitive mutations not already covered. Ensure settings values are classified before inclusion; never dump entire settings objects into metadata. Exclude secrets and private values. Record changed keys and safe non-sensitive state only.

### D4. Auth/session

Review security-sensitive state changes such as challenge issue/consume/revoke, session revocation, password/security setting changes, role/panel access changes and recovery flows. Preserve existing atomicity and ownership checks. Never store passwords, password hashes, OTP values, access/refresh tokens, session secrets or raw challenge secrets in AuditLog.

### D5. Registry, redaction and transaction integrity

- Verify every emitted action exists in the central action registry.
- Verify action names are unique and follow the existing format.
- Verify key normalization/redaction cannot be bypassed with snake_case, kebab-case or nested objects.
- Verify metadata depth/size limits.
- Verify actor and company scope are attached correctly.
- Verify the audit write uses the same transaction client as the primary mutation where atomicity is required.
- Verify an AuditLog failure rolls back the primary mutation where the operation promises atomic audit.
- Avoid duplicate events from nested service calls or retries.

### D6. Completion criteria

- A source-backed inventory exists for all sensitive mutations inspected.
- Each operation is marked covered, newly instrumented, intentionally excluded with reason, or owner-blocked.
- Required producers have focused service tests for actor/scope, safe metadata, transaction binding and failure behavior.
- Existing domain-specific histories remain intact.
- Relevant backend tests and exact-main CI pass.

---

## 8. Workstream E — AuditLog retention, archival and deletion policy

**Priority:** BLOCKED for policy decisions; technical assessment may proceed.

### E1. Prepare decision brief only

Prepare a short owner/legal decision document covering:
- Data categories stored in AuditLog.
- Operational, security, legal and business use cases.
- Potential retention periods as options, not recommendations presented as legal facts.
- Storage growth and archival cost implications.
- Access controls and access logging for archived records.
- Backup and restore implications.
- Legal hold and deletion exceptions, if applicable.
- Privacy/data minimization and applicable jurisdiction questions.
- Whether immutable/tamper-evident storage is required.

### E2. Do not implement unapproved policy

Until explicit owner/legal approval:
- Do not set a retention duration.
- Do not schedule automatic deletion.
- Do not archive or purge existing AuditLog records.
- Do not add a destructive cleanup job.
- Do not infer legal requirements.
- Do not change existing audit availability.

### E3. After approval

Record the exact approved policy and approval reference. Then design and implement retention/archival in a separate reviewed task with dry-run reporting, observability, backup/recovery plan, tests and a non-destructive rollout. Require explicit approval before any production deletion or purge.

---

## 9. Workstream F — Dashboard, reporting, visual and accessibility regression

**Priority:** P1 for data correctness; P2 for broader polish

### F1. Dashboard/API contract audit

Inspect Admin and Company dashboard components, API clients, backend endpoints, response schemas and tests. For every KPI/chart/table:
- Identify the exact API field and aggregation.
- Confirm date/time boundaries and timezone assumptions.
- Confirm filters and pagination.
- Confirm loading, empty, partial and error states.
- Confirm values are not fabricated from fallback totals or unrelated counters.
- Confirm Company users only receive their own tenant data.
- Confirm Admin-only metrics require correct permissions.
- Confirm currency, quantity and percentage formatting.
- Confirm chart labels and totals reconcile with API data.

Do not change business definitions of KPIs without owner approval. If a metric's definition is missing, document the question and avoid presenting a misleading number.

**Audit result — 2026-11-24 (F1 contract inventory complete):**

| Surface | API / authorization | Exact current aggregation and boundary |
|---|---|---|
| Admin dashboard totals | `GET /api/v1/admin/stats`; exact STAFF context + `users.read` | Platform-wide counts: all users, ACTIVE users, non-deleted companies, non-deleted products, non-deleted PENDING_REVIEW products, all inquiries, RetailOrder count, roles and permissions. Recent users: latest 5; pending products: latest 20. No date-range parameter. |
| Admin active-inquiry KPI | `GET /api/v1/inquiries/stats`; STAFF requires `leads.read` or `inquiries.read` | Platform-wide `received.byStatus.OPEN`; `received.new` is the same OPEN count alias. It is not total inquiries. |
| Company inquiry dashboard/report | Same inquiry-stats API; service derives scope from authenticated context | Sent inquiries are scoped by caller companyId; received inquiries are those whose items reference products owned by that company, excluding DRAFT and future-published records; response aggregates are scoped by companyId. Success rate = SELECTED / (SELECTED + REJECTED); pending responses are excluded. |
| Company product dashboard/report | `GET /api/v1/products/my-products`; service derives companyId from COMPANY context | Soft-deleted products excluded; all seven lifecycle statuses are queried separately and reconciled with the overall paginated total. Reports fetch every page (API cap 100) and fail visibly if pagination metadata or total row count changes. |
| Company report exports | Same company-scoped product API; inquiry aggregate API | Product CSV exports all fetched rows; inquiry CSV exports the seven status aggregates. CSV cells are formula-injection-safe. Inquiry group totals must reconcile with sent/received totals. |
| Date/time and currency | Current dashboard/report APIs expose all-time counts; no date-range controls or currency-valued KPI in these surfaces | No date-range boundary or timezone conversion is currently claimed. Recent timestamps are display-formatted in the browser locale. Adding date windows requires an explicit API/UI contract; do not infer one. Currency/quantity formatting is not applicable to these count-only KPIs. |

**Existing verification:** Admin service tests cover the global stats shape; inquiry service tests cover COMPANY scoping, STAFF platform scope, CUSTOMER ownership and exclusion of drafts/future-published received inquiries; product service tests cover company ownership and soft-delete exclusion; Company report tests cover all-page pagination, empty datasets, metadata drift, seven-status reconciliation and CSV safety. The Admin dashboard now clears all KPI values and recent users when a stats request fails instead of retaining stale values.

### F2. Reporting correctness

Test:
- Date range boundaries, including same-day and month/year transitions.
- Empty datasets and zero values.
- Pagination/export consistency.
- Filter composition.
- Timezone conversion.
- Aggregation totals against source records.
- Unauthorized cross-company access.
- Large result handling and performance where measurable.

**Current evidence and remaining boundary:** empty/zero datasets, pagination metadata drift, incomplete exports, seven-status aggregation reconciliation, CSV formula injection, Company tenant scoping and STAFF-only Admin metrics are covered by existing unit/service/route tests. Added a deterministic large-result volume test that loads 10,000 rows over 100 API pages and asserts exact row count, stable first/last IDs and 10,000 unique IDs. This is a completeness/volume regression, not a network-latency or production-memory benchmark. The current reports remain all-time and expose no date-range or filter controls; same-day/month/year and timezone conversion are therefore not applicable to the present API/UI. Do not invent a timezone or date-window contract. F2 remains partial until an explicit date-window contract, approved latency/memory thresholds and broader date/filter/tenant authorization coverage are defined and verified.

**F2 hardening slice — 2026-11-26:** `fetchAllPages` now rejects missing/duplicate record IDs across pages even when page totals and row count remain unchanged; product report KPI aggregation rejects unknown statuses and refuses to display totals that do not reconcile; overlapping refreshes cannot let stale responses overwrite newer report state, and latest failures clear stale data. Admin's active-inquiry KPI now reads only the documented `received.new` / `received.byStatus.OPEN` integer contract and ignores unrelated/legacy counters. Regression tests cover duplicate/missing IDs, unknown statuses, stale refreshes and ambiguous/invalid KPI values. Exact tested SHA `e24a72c608261d0ace3c73a0b83da427e80a0fca`; CI [45774039126](https://github.com/gameacc2025/martest/actions/runs/45774039126), PostgreSQL migrations [45774041065](https://github.com/gameacc2025/martest/actions/runs/45774041065), Runtime/E2E [45774042039](https://github.com/gameacc2025/martest/actions/runs/45774042039) all PASS. F2 remains partial: no date-window/timezone contract or approved production latency/memory SLO exists; do not invent either.

**F3 executed slices — 2026-11-24:** Admin dashboard renders retryable error states for failed company/product lists and the pending-product approval queue; the “all clear” state only appears after a successful empty response. Failed platform KPI and inquiry-stat requests now also show retry actions that disable during reload; regression tests cover both. Company dashboard now exposes a retry action for failed inquiry stats, product/status summaries and upcoming inquiry lists, with component tests for partial failure/retry and success. Company KPI labels and hints are at least 12px. The broader loading/empty/error audit across all panels remains open.

### F3. Visual consistency

Use the approved palette and existing design tokens. Do not invent a new design system.

Approved palette:
- Primary `#22D3EE`
- Hover `#06B6D4`
- Active `#0891B2`
- Subtle `#CFFAFE`
- Secondary `#6366F1`
- Accent `#8B5CF6`
- Light page `#F0F7FA`; light surfaces `#FFFFFF`; light card hover `#F0FDFF`
- Dark page `#0A1625`; dark sidebar/header `#0D1B2A`; dark card `#122438`; dark card hover `#193149`

Verify Website, Admin and Company experiences follow the established product design. Avoid broad restyling unrelated to confirmed defects.

### F4. Accessibility and responsive regression

Review:
- Semantic headings and landmarks.
- Accessible names/labels for inputs and icon-only controls.
- Keyboard navigation and visible focus.
- Dialog, dropdown and accordion keyboard behavior.
- Color contrast in light and dark themes.
- Form errors and status announcements.
- Table semantics and chart alternatives.
- Responsive layout at mobile, tablet and desktop breakpoints.
- Zoom/reflow and overflow.
- Reduced-motion behavior where animations exist.

Fix concrete defects and add component tests where practical. Use browser tests for critical user journeys. **Executed slice — 2026-11-24:** TemLineChart now announces series names, periods and values to assistive technology, uses stable fallback series labels, and disables its loading-skeleton animation under `prefers-reduced-motion`; component tests cover chart summaries, empty/loading states and reduced motion. The broad keyboard-only dialog/dropdown/accordion, contrast, zoom and route-wide accessibility audit remains open.

### F5. Completion criteria

- KPI/report contract matrix is complete for inspected dashboards.
- Tenant/role access is verified at API level, not merely hidden in UI.
- Critical loading/empty/error states work.
- Visual palette is consistent with approved tokens.
- Keyboard/focus/labels/contrast and responsive checks are recorded.
- Relevant frontend tests and all three production builds pass.

---

## 10. Workstream G — Environment, provider and Production readiness

**Priority:** Release gate; some work is environment-blocked.

### G1. Local Windows / Docker / PostgreSQL

When authorized access to the owner's environment is available:
- Inspect Git branch, current SHA, uncommitted changes and stashes without altering them.
- Verify the owner is on the intended `main) branch and identify divergence before any sync.
- Inspect Docker daemon and Compose configuration.
- Start only the intended development stack using documented commands.
- Verify PostgreSQL health, backend health and Website/Company/Admin panels.
- Run migrations and seeds according to the runbook; verify seed idempotency.
- Run focused tests and browser smoke tests.
- Do not delete volumes, databases, files, containers or stashes as a cleanup shortcut.
- If local access is unavailable, record `BLOCKED — ENVIRONMENT`; do not claim local validation.

### G2. SMTP

- Inspect provider configuration and environment-variable names without printing secret values.
- Verify sender/domain configuration and TLS requirements.
- Use a provider sandbox/test mode if available.
- Perform a real delivery test only with explicit authorization and a designated test recipient.
- Record message/provider IDs safely; never record credentials or message contents containing personal data.
- Distinguish configuration validation from successful external delivery.

### G3. Twilio/SMS

- Confirm SMS remains explicit opt-in and provider-gated.
- Inspect quota, subscription, consent and failure behavior.
- Use a test number/sandbox where supported.
- Send a real SMS only with explicit authorization and an approved test recipient.
- Verify provider response, delivery status callback if configured, quota behavior and fail-closed behavior.
- Do not use real customer numbers for testing.

### G4. Payment provider

- B2C checkout, cart and retail operation are approved under Workstream H. Live billing/provider calls, tax/shipping/returns policy and Finance/commission/settlement remain gated until approved and configured.
- If payment integration is already present but dormant, inspect configuration and code without initiating a charge.
- Use sandbox-only tests when authorized.
- Never run a live charge/refund/payout without explicit owner approval and a controlled test plan.

### G5. Production deployment

Before any deployment:
- Obtain explicit deployment authorization and target environment.
- Verify release SHA, CI, migrations, backup, secrets, health checks, observability and rollback plan.
- Confirm migrations are backward-compatible or have an approved maintenance plan.
- Perform a pre-deployment backup and verify restore procedure.
- Deploy only through the repository's approved process.
- Verify health and critical journeys after deployment.
- Do not claim Production readiness solely from GitHub Actions or local Docker tests.
- Do not deploy automatically as part of this audit without explicit authorization.

### G6. Completion criteria

G is complete only for the environments actually tested, with evidence and exact SHA. Separate statuses must be reported for:
- Owner Windows workspace.
- Local Docker/Compose.
- Developer PostgreSQL.
- SMTP delivery.
- Twilio delivery.
- Payment sandbox/live status.
- Production deployment and post-deployment smoke tests.

---

## 11. Integrated final acceptance

After A, B, C, D and F code changes are integrated, the lead must run or verify the repository's required acceptance workflows on the exact final `main` SHA.

Minimum acceptance:
1. Focused tests for each changed domain.
2. Full backend test suite.
3. Frontend/shared tests.
4. Architecture/session tests.
5. Website, Company and Admin production builds.
6. Prisma schema validation and client generation.
7. Fresh PostgreSQL migration deployment and model/table parity.
8. Runtime Compose health and seed idempotency checks.
9. AD-1/AD-3 role-grant checks where covered by the existing workflow.
10. Playwright smoke tests across Website, Company, Admin and API proxies.
11. Review of workflow logs for warnings/errors; classify non-blocking deprecations separately.
12. Verify all commits are on `main` and the final remote SHA matches the tested SHA.

If any workflow fails:
- Inspect the failing job logs.
- Determine whether the failure is a code defect, test-fixture issue, environment issue or infrastructure issue.
- Fix only the smallest relevant slice.
- Add/adjust tests without weakening assertions or authorization.
- Commit the fix on `main`, then rerun the affected and required acceptance workflows.
- Do not report the failed gate as PASS.

---

## 12. Documentation and reporting requirements

Keep these documents accurate and concise:
- `.ai/agent-coordination/ACTIVE.md`
- `.ai/current-task.md`
- `.ai/WORKLOG.md
- Relevant feature/API/architecture documentation.
- This plan: update task statuses and evidence without deleting unresolved risks.

For each completed task, record:
- Task ID and concise title.
- Status.
- Exact files changed.
- Defect confirmed and evidence.
- Fix summary.
- Tests actually executed and results.
- CI/migration/runtime workflow URLs and exact tested SHA.
- Commit SHA on `main`.
- Remaining risks and explicit non-verifications.

Final report must be in Persian and include:
1. Completed tasks grouped by workstream.
2. Blocked tasks and the exact reason/required decision.
3. Parallel workstreams completed and any integration conflicts.
4. Changed files and commit links.
5. Test commands and actual results.
6. Exact final `main` SHA and matching CI/migration/runtime evidence.
7. Explicit list of environments/providers/Production items not verified.
8. Remaining risks; never hide failures or partial coverage.

---

## 13. Execution checklist

The lead must maintain this checklist and update it as work progresses.

### P0 — Product security and data integrity
- [x] A1 — Inventory all Product nested-resource operations.
- [x] A2 — Price Tier cross-company read/write authorization.
- [x] A3 — Image cross-company read/upload/delete/primary/reorder authorization.
- [x] A4 — Document cross-company read/download/upload/delete authorization.
- [x] A5 — Route/service permission parity and direct-service tests.
- [x] A6 — Parent-child ID mismatch and side-effect cleanup tests.
- [x] A7 — Product authorization acceptance evidence.
- [x] B1 — Confirm Price Tier range semantics.
- [x] B2 — Reproduce or disprove concurrent overlap race.
- [x] B3 — Implement database-safe concurrency protection if defect is confirmed.
- [ ] B4 — Migration/data preflight and compatibility checks if needed.
- [x] B5 — Concurrent and boundary regression tests.
- [x] B6 — Price integrity acceptance evidence.

### P1 — CMS and AuditLog
- [x] C1 — Category activation/deactivation semantics.
- [x] C2 — Category/tag relationship integrity.
- [x] C3 — Article revision ownership and restore edge cases.
- [x] C4 — Public visibility and search/cache behavior.
- [x] C5 — CMS permission and AuditLog acceptance.
- [x] D1 — Inventory sensitive mutation coverage.
- [x] D2 — Role/permission AuditLog coverage.
- [x] D3 — Settings/admin AuditLog coverage.
- [x] D4 — Auth/session AuditLog coverage.
- [x] D5 — Registry/redaction/transaction integrity.
- [x] D6 — AuditLog coverage matrix and tests.

### Policy-dependent
- [x] E1 — Prepare retention/archival decision brief.
- [ ] E2 — Obtain explicit owner/legal decision.
- [ ] E3 — Implement only the approved policy in a separately reviewed change.

### P1/P2 — Dashboard and UI
- [x] F1 — Admin/Company dashboard API contract matrix.
- [ ] F2 — KPI/reporting correctness and tenant authorization.
- [ ] F3 — Loading/empty/error states.
- [ ] F4 — Palette and design consistency.
- [ ] F5 — Accessibility and keyboard/focus checks.
- [x] F6 — Responsive and browser regression.
- [x] F7 — Frontend test/build acceptance.

### Release/environment gates
- [ ] G1 — Owner Windows workspace verification.
- [ ] G2 — Local Docker/Compose verification.
- [ ] G3 — Developer PostgreSQL verification.
- [ ] G4 — SMTP test delivery.
- [ ] G5 — Twilio test delivery.
- [ ] G6 — Payment sandbox validation, only if approved and applicable.
- [ ] G7 — Production backup/deployment/rollback authorization and verification.
- [ ] G8 — Post-deployment smoke tests, only if deployment is explicitly authorized.

### Final closeout
- [x] All completed slices committed to existing `main` by the lead only.
- [x] No branches, worktrees, detached checkouts, force-pushes or destructive cleanup.
- [x] Exact final SHA matches the successful required workflows (re-run after the final documentation synchronization).
- [x] ACTIVE/current-task/WORKLOG reflect the actual final state.
- [ ] Final Persian report lists all completed, blocked and unverified items.

**Definition of done:** all executable work is completed and verified on the exact final `main` SHA; all remaining blockers have a named reason and required next action; no unresolved failure is presented as success; and the final Persian report is delivered.


## 14. Latest verified state and owner-dependent decisions

- Product nested-resource permissions now include exact direct-service checks for COMPANY and STAFF image/document operations; cross-company and parent-child mismatch tests remain part of A acceptance. Product documents are public static catalog assets under `/uploads`; no private document download endpoint exists, so confidential document use requires a separate protected-storage design.
- Price Tier range migration is additive: the earlier int4 exclusion constraint is replaced by a follow-up int8range migration with a genuinely unbounded NULL upper range. Fresh PostgreSQL and live concurrency/boundary probes pass. Existing production/shared DB application state remains unverified.
- Notification delivery workers use a conditional five-minute lease stored in `nextAttemptAt`. Concurrent email and SMS unit tests plus a real PostgreSQL CAS claim probe pass. This prevents simultaneous workers from sending the same pending row; it does not guarantee exactly-once delivery if a process crashes after provider acceptance but before recording SENT.
- Notification preference changes, including SMS consent, are transaction-bound to AuditLog. Role permission additions/removals are individually audited. Contact-form AuditLog snapshots no longer contain names, email addresses, phone numbers or message content; public contact events are sourced as WEBSITE. PKCE handoff events now carry the actual user access context.
- CMS-generated Persian slugs preserve Unicode letters and are bounded to the public route length.
- Company Dashboard shows explicit API failure states for inquiry statistics, product summaries and deadline lists. Admin dashboard now also clears stale KPI values and recent users after a failed stats request. F1 API/KPI contract inventory is complete; F2 remains partial because no date-range/timezone contract or large-dataset performance target exists. F3–F5 broad visual/accessibility audits remain open. E2/E3 and AD-1–AD-3 require owner/legal decisions; B2C activation is approved under Workstream H, while Finance policy remains owner-dependent. G1–G8 require access to the relevant local/provider/payment/production environments and explicit authorization.

---

## 16. Workstream H — Activate real B2C retail commerce alongside B2B (OWNER APPROVED 2026-11-24)

**Priority:** P0 — execute as an independent vertical lane in parallel with B2B acceptance. Do not disable, replace or regress B2B Inquiry/RFQ and supplier-response flows.

**Owner decision:** B2C must operate at the same time as B2B in the same marketplace. This explicitly supersedes the 2026-10-27 decision and prior AD-4 freeze that kept Cart / Checkout / Orders / Wishlist dormant. See the dated overriding decision in `.ai/decisions.md`.

### H0. Verified current-state findings (from main source inspection)

- Prisma already contains Product.retailEnabled (default false), InventoryBalance, InventoryMovement, InventoryReservation, RetailOrder, SellerOrder, RetailOrderItem, PaymentAttempt, PaymentTransaction, PaymentWebhookEvent, Shipment, ReturnRequest and ReturnItem models.
- Website B2C routes are now active: `/cart`, CUSTOMER-only `/checkout`, `/orders`, `/orders/:id`, CUSTOMER-only `/sandbox-payment/:authority` and `/wishlist`. The customer header/mobile menu exposes cart, order history and wishlist; B2B product and inquiry routes remain registered.
- The cart is a localStorage-backed intent list only. Cached price/quantity are display hints; server catalog/checkout/order APIs re-read eligible product, active price and stock before any order is persisted.
- Website order history and details use buyer-scoped Retail APIs; Company `RetailOrders.vue` uses the real seller-scoped API and supports permission-gated fulfillment/tracking. The old mock order data is no longer the source of truth.
- `/api/v1/retail` now registers public retail catalog/detail, CUSTOMER-only checkout preview, idempotent order placement, buyer order list/detail, and CUSTOMER-owned sandbox payment detail/confirmation. Inventory management remains separately guarded; customers never receive direct inventory-management endpoints.
- Retail order placement creates a RetailOrder, grouped SellerOrders, immutable item/seller/address snapshots, CommissionSnapshot, inventory reservations, PaymentAttempt and audit events in one serializable transaction. It fails closed until the explicit placement flag, sandbox provider and valid shipping/tax/commission policy settings are configured.
- Inventory mutations use namespaced PostgreSQL advisory transaction locks and bounded retry for serializable order transactions. The 2026-11-24 disposable PostgreSQL probes pass competing reservations, release/consume races, order reservation, paid stock consumption and expired-payment stock release.
- The retail seed is deterministic and demo-only. It does not overwrite existing operational balances; repeated seed execution leaves the 90 seeded demo balances and receipt movements unchanged.
- Sandbox payment confirmation is server-side and buyer-scoped. It persists PaymentTransaction, updates order/payment state, consumes reservations and is idempotent. The server expiry worker expires unpaid sandbox attempts and releases reserved stock. No live provider, charge, refund or payout is connected.
- Company seller order inbox/fulfillment and read-only tenant-scoped inventory workspaces are live and PostgreSQL-verified. Company stock adjustment remains disabled pending explicit inventory-ownership policy. Admin read-only oversight and exception/webhook status visibility are implemented.

### H1. Product eligibility and B2B/B2C coexistence

- Define one explicit server-side eligibility predicate for B2C: published, public, active/non-deleted seller, non-deleted product, retailEnabled=true, valid active price and sellable inventory.
- Preserve B2B inquiry eligibility and permissions independently; a product may support both B2B Inquiry and B2C retail when explicitly configured.
- Confirm ProductPriceTier currency, minQuantity, validity windows and price-selection rules. Do not use a client-supplied price or cached localStorage price as authoritative.
- Ensure all B2B and B2C allocations share the same inventory ledger/balance and cannot oversell or double-allocate stock.
- Add tests for products that are B2B-only, B2C-only, both, unpublished, private, inactive seller, soft-deleted and out-of-stock.

**Regression evidence — 2026-11-24:** public product detail remains available for a published/public B2B product with `retailEnabled=false`; B2C catalog listing separately requires explicit retail opt-in and a current quantity-one price tier. Public visibility still requires an active, non-deleted seller. Combined 9/9 Playwright Runtime acceptance verifies B2C purchase/payment/order history and B2B RFQ creation in the same run. Continue the full eligibility matrix for private/unpublished/inactive/deleted/out-of-stock combinations at the API/service boundary.

### H2. Inventory correctness and operational ownership

- Review every InventoryBalance/InventoryMovement/InventoryReservation operation and prove the locking/isolation strategy under concurrent requests.
- Add bounded retry handling for PostgreSQL serialization/deadlock conflicts where appropriate; never silently retry non-idempotent external side effects.
- Enforce onHand >= 0, reserved >= 0 and available = onHand - reserved >= 0 at service and database levels where practical.
- Enforce reservation ownership, checkoutKey uniqueness, expiry, release, consume and cancellation semantics; prevent replay after terminal reservation states.
- Add company-scoped inventory read and stock-management operations for the owning seller with exact permissions; STAFF operations remain explicitly permission-gated. CUSTOMER cannot read other buyers' or sellers' operational inventory details.
- Inventory controller Prisma import and direct handler regression test are complete. Inventory routes are registered and app-level auth probes pass; Company/STAFF reads remain scoped and stock mutation is STAFF-only. Keep CUSTOMER direct inventory-management access denied; checkout uses the internal service.
- Implement safe inventory adjustment history and audit actor context. Seller adjustments must be scoped to the authenticated COMPANY AccessProfile, never a supplied companyId.

### H3. Retail order domain and API

**Status: Core order API implemented and PostgreSQL-verified.**

- Dedicated retail order service/controller and CUSTOMER-only routes are registered under `/api/v1/retail`.
- CUSTOMER checkout preview re-reads public eligibility, active quantity tier, currency and available stock from PostgreSQL.
- Idempotent order placement uses `Idempotency-Key`, server-generated order numbers, address/product/seller snapshots and one serializable transaction for RetailOrder + SellerOrder splits + item rows + commission snapshots + stock reservations + audit records + sandbox PaymentAttempt.
- Multi-seller split and fixed platform-currency invariant are implemented; the platform currently uses the configured `RETAIL_CURRENCY` (default IRR).
- Stale/ineligible products, invalid quantities, missing price tiers and insufficient stock fail with stable API errors. Inventory reservation rechecks availability under the shared product advisory lock.
- CUSTOMER order list/detail are buyer-scoped; a PostgreSQL runtime probe confirms cross-buyer ID lookup returns not found.
- Bounded retries cover Prisma serialization/deadlock conflicts. Payment-expiry transitions release stock. Order cancellation, seller state transitions, returns and shipment race handling remain open.

### H4. Payment integration — sandbox first

**Status: Sandbox lifecycle implemented and PostgreSQL-verified.**

- Sandbox provider path creates PaymentAttempt with a server-generated authority and redirect URL; no browser redirect parameter is trusted as proof of payment.
- CUSTOMER-owned sandbox detail/confirm routes are registered. Confirmation persists a successful PaymentTransaction, transitions order/payment state and consumes reservations transactionally and idempotently.
- Server worker expires unpaid sandbox attempts, marks the order PAYMENT_EXPIRED and releases its reservations. PostgreSQL runtime probe verifies both paid consumption and expired release.
- A live payment provider adapter, signed external callbacks/webhooks, duplicate/out-of-order provider event reconciliation and real provider sandbox credentials remain open.
- Live charge/refund/payout is not connected or authorized. Keep provider set to sandbox until provider selection, credentials and owner approval are supplied.

### H5. Customer Website journey

**Status: Core customer journey and API wiring implemented.**

- Active routes: `/cart`, CUSTOMER-only `/checkout`, `/orders`, `/orders/:id`, CUSTOMER-only `/sandbox-payment/:authority`, and `/wishlist`. Public browsing and B2B inquiry routes remain active.
- Cart is only a local intent list. Checkout refreshes price/stock from the server, loads the customer's saved addresses and posts order creation with a stable idempotency key.
- Checkout displays server seller splits and configured totals; order placement stays disabled unless owner-approved shipping/tax/commission settings and sandbox activation are valid. No fake fee or payment success is displayed.
- Customer order history/details use buyer-scoped Retail APIs; sandbox payment confirmation is server-side.
- Buyer order responses now include seller-scoped shipment summaries and tracking events (carrier, tracking number, status, shipped/delivered timestamps, event description/location/time); Website Order Details renders the tracking timeline without exposing raw provider payloads. Backend projection and Website rendering tests are covered.
- Order details offer a payment-continuation link only for non-empty sandbox redirects in retryable `CREATED`, `PENDING` or `REDIRECTED` states; failed, expired, cancelled and succeeded attempts do not expose a stale continuation action. Regression coverage is in `OrderDetails.test.js`.
- Order detail route changes are request-sequenced: a slower response for a previously viewed order cannot overwrite the newer order or clear its loading state. A deferred-response regression test covers this race.
- Wishlist is a customer preference only and storage failures do not block its in-memory use.
- Seller fulfillment/tracking, customer cancellation/return requests, refunds, and complete order-state UX remain open. Continue RTL, responsive and accessibility acceptance on every page.

### H6. Company seller workflow

**Status: Seller inbox/fulfillment and read-only inventory are implemented; stock adjustment and rejection remain gated.**

- Company RetailOrders workspace uses real paid SellerOrder data and exposes explicit ACCEPT → PROCESSING → READY_TO_SHIP → SHIPPED → DELIVERED transitions with carrier/tracking events.
- Company RetailInventory workspace reads only company-owned products, balances and movements. Inventory controller enforces product ownership for balance, available-stock, movements, reservations and checkout-key lookup; cross-company product IDs return 404.
- Dedicated `retail.orders.read`, `retail.orders.manage` and `retail.inventory.read` permissions are seeded. Company users are read-only; Company Managers can advance seller fulfillment.
- Seller API derives companyId from authenticated context, never request payload. Seller order list/detail only includes paid orders for that company; delivery address is returned only within that seller-order scope.
- Seller transitions and shipment/tracking writes are transactional and audited. Parent RetailOrder aggregate status advances through PROCESSING, PARTIALLY_FULFILLED/FULFILLED and COMPLETED.
- PostgreSQL Runtime verifies company inbox visibility, cross-company seller-order IDOR rejection, all five fulfillment transitions, shipment/tracking events and parent order completion.
- **Still gated:** stock adjustment/receipt/transfer by Company, rejection/cancellation and return/refund actions. Do not enable until inventory ownership and refund/return policy are explicitly approved.
### H7. Admin operational workflow

- **DONE — read-only oversight MVP:** STAFF-permission-gated Admin retail order search/list/detail is registered in the router and navigation and uses the real Admin API. It displays parent orders, seller splits, fulfillment/tracking, payment attempts/transactions and inventory reservation state. Buyer phone and reservation buyerUserId are omitted from the response when the UI does not need them.
- **DONE — read-only exception visibility:** the exception filter includes expired/cancelled orders, failed/refunded payment states, and stored webhook events marked FAILED/REJECTED or with invalid signatures. Order detail shows provider/event ID, signature validity, status and timestamps, plus a boolean error indicator; raw webhook payload and raw provider error text are deliberately omitted. No retry or mutation action is exposed.
- **REMAINING / GATED:** live provider callback ingestion/signature verification and reconciliation need a selected provider, credentials and owner approval; return/refund queue and any approval/mutation workflow need the explicit return/refund policy. Do not enable inventory adjustments, refunds or payouts without their separate owner-approved policies.
- Require explicit granular permissions for each operation; no wildcard or role-only bypass of STAFF AccessProfile context.
- Do not implement commission, seller settlement or accounting postings as part of this workstream. Those remain governed by separate Finance decisions.

### H8. Shipping, tax, cancellation and returns policy boundaries

- Inventory current schema and existing address data before adding migrations.
- Do not invent shipping rates, tax jurisdiction/rates, delivery promises, return windows, refund responsibility or cancellation penalties.
- Build explicit configuration/policy interfaces and fail closed for unavailable required policy. Record owner questions and continue independent work.
- Separate order cancellation, return authorization, receipt/inspection, refund and stock disposition; returned stock is not sellable until disposition explicitly marks it resalable.

### H9. Seed and test requirements

- Rewrite backend/prisma/seeds/retail.js to deterministic, idempotent fixtures with stable keys and no Math.random().
- Never overwrite an existing non-demo InventoryBalance, live reservation, movement ledger or order. Mark demo fixtures explicitly and isolate them from production/reporting totals.
- Use dedicated synthetic CUSTOMER/COMPANY fixtures; CUSTOMER uses the default Website context, has `CUSTOMER_USER` and a personal `Profile`, and intentionally has no `AccessProfile`; do not attach reservations to arbitrary active users.
- Test repeat seed execution twice, referential integrity, production skip, no stock reset, and no duplicate movements/reservations.
- Add service/route tests for concurrency, insufficient stock, cross-tenant IDOR, order idempotency, multi-seller split, price/currency snapshots, reservation expiry, cancellation races, payment webhook verification/replay and audit/outbox atomicity.
- Add Website/Company/Admin component and Playwright journeys: B2C browse → cart → checkout preview → sandbox payment → order history; seller accepts/fulfills; B2B inquiry/RFQ remains operational in the same run.

### H10. Activation and Definition of Done

- B2C routes and real API flows may be enabled in development/test once H1-H5 security and inventory invariants pass.
- Production payment activation requires an approved provider, configured secrets, verified sandbox, shipping/tax/returns policy and explicit live-operation approval.
- Company seller and Admin operations require their own permission/tenant tests before route/navigation exposure.
- Full acceptance requires backend + Website + Company + Admin builds/tests, fresh PostgreSQL migrations/model parity, runtime Docker/seed idempotency, Playwright B2C and B2B journeys, and exact-main SHA evidence.
- The B2B Inquiry/RFQ journey must pass regression tests alongside every B2C release gate.
- **Verified 2026-11-24 on exact-main application SHA `111a3cafaf1088d395f94519e0ea2543c69316f1`:** CI PASS — 1,893 backend tests, 437 frontend/shared tests across 75 files, 18 architecture/session tests and all three production builds; fresh PostgreSQL migration PASS — 19 migrations and 101 Prisma models/table parity; Runtime PASS — seed-twice/idempotency, retail seed preservation, catalog/checkout preview, order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency, AD-1/AD-3 grants, and 9/9 Playwright tests including combined authenticated B2C purchase → sandbox payment → order history plus B2B Company RFQ creation. This SHA includes Admin dashboard stale-KPI clearing and explicit retryable error states for failed company/product/approval-queue lists. Owner-local Windows/Docker/PostgreSQL remains a separate unverified environment gate.

### H11. Immediate first slices — status 2026-11-24

1. **DONE:** Verify historical AD-4 freeze references are superseded by the current owner decision; keep all remaining commercial policy values gated until explicitly configured.
2. **DONE:** Map retail schema, APIs, routes, client endpoints and Website consumers.
3. **DONE:** Fix inventory controller Prisma dependency and verify handler behavior with tests.
4. **DONE:** Verify advisory-lock inventory reservation semantics, release/consume races and max-Int/price-tier constraints on PostgreSQL.
5. **DONE:** Deterministic demo-only retail seed; repeated seed runs do not reset stock or append duplicate movements.
6. **DONE:** CUSTOMER checkout preview, idempotent multi-seller order API, buyer-scoped order list/detail, snapshots, reservations and audit.
7. **DONE:** Sandbox PaymentAttempt, customer-owned server confirmation, PaymentTransaction persistence, reservation consume/expiry and buyer IDOR checks on PostgreSQL.
8. **DONE:** Website cart/checkout/address selection/order history/order detail/sandbox payment/wishlist routes and UI; B2B inquiry routes remain registered.
9. **DONE:** Company seller inbox, read-only tenant-scoped inventory/movement view, permission-gated order transitions and shipment/tracking lifecycle; PostgreSQL runtime verifies company isolation and parent-order completion.
10. **DONE — MVP:** Admin read-only retail order oversight list/detail, seller split, fulfillment/tracking, payment and reservation visibility; STAFF permission, navigation and API are wired. **DONE — read-only exception slice:** exception filtering includes failed/rejected/invalid-signature webhook records and order details expose minimized webhook status metadata. **STILL OPEN:** real provider webhook ingestion/reconciliation after provider approval, return/refund queue after policy approval.
11. **NEXT:** Add customer cancellation/return/refund state machine and real payment-provider adapter/webhook verification after provider and commercial decisions. Keep Company stock adjustments disabled until inventory ownership is approved.
12. **DONE:** Authenticated Playwright B2C add-to-cart → address → checkout → order → sandbox payment → order history and B2B Company RFQ creation pass together in the same 9/9 browser run. **STILL OPEN:** owner-local Windows/Docker/PostgreSQL preflight and wider mobile/browser accessibility coverage.

---


## 2026-11-29 — A11Y-CONTRAST-TOKENS-01 — Correct low-contrast muted and placeholder text

- **Status:** PASS — contrast-token, confirmation-modal, MegaMenu and Admin/Company mobile drawer keyboard-focus changes verified on exact-main SHA `a7d05d66796569ad37f503ef5af0c6e974698c23`.
- **Audit finding:** The light-theme muted text token `#627D98` measured approximately 3.95:1 against the page surface `#F0F7FA`, below WCAG AA 4.5:1 for normal text. Light placeholder `#94A3B8` measured approximately 2.56:1 against white. Dark placeholder `#71869B` measured approximately 4.18:1 against `#122438`.
- **Fix:** Updated shared light muted text to `#536B83`, light form placeholder to `#64748B`, and dark form placeholder to `#8FA6BC`. Updated the legacy secondary-text compatibility token to match the improved light muted color.
- **Regression coverage:** Added WCAG contrast-ratio calculations and assertions for the light muted text, light placeholder and dark placeholder pairs in `apps/website/src/assets/marketplace-theme.test.js`.
- **Commits:** Theme `88d5a09b36aa6add36f80926823ff129b1edbfdb`; test `83244a5ca7112511062532067cadf5d95717a5c0`.
- **Validation:** CI PASS [46274484879](https://github.com/gameacc2025/martest/actions/runs/46274484879); PostgreSQL migration PASS [46274484885](https://github.com/gameacc2025/martest/actions/runs/46274484885); Runtime/Browser PASS [46274484939](https://github.com/gameacc2025/martest/actions/runs/46274484939). Token-level checks are not a full rendered-component contrast audit.


## 2026-11-29 — F4/F5 shared modal accessibility slice — VERIFIED

- Shared `TemConfirmModal` now manages initial focus, Tab/Shift+Tab containment, focus restoration, Escape and pending-operation dismissal.
- Three shared-ui regression tests pass on exact-main SHA `41f17657339bb01023c141f4fb4d2a6633315a01`.
- The stale Website palette test expectations were corrected after the light/dark placeholder token change; no production palette regression was introduced.
- Exact-main CI: PASS — 499 frontend/shared tests across 82 files, 1,946 backend tests and all three app builds ([46273165423](https://github.com/gameacc2025/martest/actions/runs/46273165423)).
- Fresh PostgreSQL migrations: PASS — 19 migrations and 101 Prisma model/table parity ([46273164905](https://github.com/gameacc2025/martest/actions/runs/46273164905)).
- Runtime/browser: PASS — B2C + B2B integrated flow, 12/12 Playwright, seed idempotency, retail lifecycle, concurrency, CRM, grants and teardown ([46273164904](https://github.com/gameacc2025/martest/actions/runs/46273164904)).
- Still open: full rendered contrast audit, all-route keyboard/dropdown/accordion coverage, zoom/reflow and owner-local environment checks.


## 2026-11-29 — F4/F5 dropdown keyboard focus slice — VERIFIED

- MegaMenu Escape close now returns focus to its trigger, and its ARIA disclosure contract no longer claims an unsupported ARIA menu popup.
- Regression test passes on exact-main SHA `cb0fb99aeb9a5187f6f828ab3e79e72c22a16ce9`.
- CI PASS: 499 frontend/shared tests across 82 files, 1,946 backend tests and all three app builds ([46273799372](https://github.com/gameacc2025/martest/actions/runs/46273799372)).
- Fresh PostgreSQL migration PASS: 19 migrations and 101 Prisma models/table parity ([46273799364](https://github.com/gameacc2025/martest/actions/runs/46273799364)).
- Runtime/browser PASS: 12/12 Playwright including B2C purchase + sandbox payment alongside B2B Company RFQ, with seed idempotency, retail lifecycle, concurrency, CRM and teardown ([46273799388](https://github.com/gameacc2025/martest/actions/runs/46273799388)).
- Still open: other dropdowns/accordions, full rendered contrast, zoom/reflow and route-wide keyboard acceptance.


## 2026-11-29 — F4/F5 Admin + Company mobile drawer focus — VERIFIED

- Shared DashboardSidebar now captures/restores opener focus and contains Tab/Shift+Tab while its mobile dialog drawer is open. The same component serves Admin and Company.
- Closed nested submenus are excluded from the focusable sequence.
- Regression test passes on exact-main code SHA `a7d05d66796569ad37f503ef5af0c6e974698c23`.
- CI PASS: 500 frontend/shared tests across 82 files, 1,946 backend tests and all three app builds ([46274484879](https://github.com/gameacc2025/martest/actions/runs/46274484879)).
- Fresh PostgreSQL migration PASS: 19 migrations and 101 Prisma models/table parity ([46274484885](https://github.com/gameacc2025/martest/actions/runs/46274484885)).
- Runtime/browser PASS: 12/12 Playwright including B2C purchase + sandbox payment alongside B2B Company RFQ, seed idempotency, retail lifecycle, concurrency, CRM, role grants and teardown ([46274484939](https://github.com/gameacc2025/martest/actions/runs/46274484939)).
- Still open: full rendered contrast audit, other dropdowns/accordions, route-wide keyboard coverage, zoom/reflow and owner-local environment checks.
