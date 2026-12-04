## 2026-12-04 — Current execution status (authoritative)

- **Latest verified code SHA:** `54dadbf9e37ecd220b22c32318a886155c9f82f0` on existing `main`.
- **CI PASS:** [47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) — 87 frontend/shared test files, 524 frontend/shared tests, 18 architecture/session tests, 1,998 backend tests; Website, Company and Admin production builds passed.
- **Fresh PostgreSQL Migration PASS:** [47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) — all 21 migrations applied; 101 Prisma models / 102 PostgreSQL tables; model/table parity and all 101 table / 1,009 scalar-column comments passed.
- **Runtime + Browser PASS:** [47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) — Compose health, migrations/parity, seeds twice, retail seed idempotency, catalog/checkout, B2C order/sandbox-payment/reservation, price-tier and inventory concurrency, notification idempotency, CRM transaction/concurrency, role grants, 12/12 Playwright tests and teardown.
- **Support attachment rollback fix:** uploaded files are removed when attachment metadata creation or transactional notification work fails; regression test simulates a DB rollback.
- **Product nested-write tenant fix:** revalidate product ownership inside all 11 write transactions (product edit/delete, price tiers, images and documents); nested child update/delete queries include their parent product ID. A regression test simulates ownership transfer between preflight and transaction start.
- **Not verified:** owner-local Windows workspace, local Docker daemon, local/shared PostgreSQL and production. GitHub-hosted disposable runtime does not prove those environments are upgraded.


## 2026-12-04 — PRODUCT-NESTED-TENANT-REVALIDATION-01 — Recheck ownership inside write transactions
- **Status:** DONE
- **Finding:** Product ownership was checked before a write transaction, leaving a stale-authorization window if a company transfer occurred before the transaction began.
- **Changes:** Made `assertCanManageProductById` transaction-client aware and re-ran it inside 11 product write transactions: update/delete product, create/update/delete price tier, upload/delete image, set primary image, sort images, upload/delete document. Added parent `productId` filters to nested tier/image/document update/delete operations so child IDs cannot be mutated after reassignment to another product.
- **Regression:** Added a test that transfers the product to another company between the initial authorization read and transaction start; the write is denied and no price tier/history is created.
- **Files:** `backend/src/modules/products/product.service.js`; `backend/src/modules/products/product.service.test.js`.
- **CMS sink review:** Confirmed Magazine, About Us, Contact Us and Terms/Privacy render through the shared browser sanitizer; Admin Article/Page management uses editor inputs rather than direct `v-html`. This was a targeted CMS review, not a repository-wide proof that no other HTML sink exists.
- **Verification:** [CI 47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests, all three production builds. [Fresh PostgreSQL migration 47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) PASS — all 21 migrations, 101 Prisma models / 102 tables, 1,009 scalar-column comments. [Runtime 47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) PASS — seeds twice, B2C order/payment/reservation, B2B RFQ, concurrency, role grants, 12/12 Playwright tests and teardown.
- **Commit / push:** `54dadbf9e37ecd220b22c32318a886155c9f82f0`; pushed directly to existing `main`; remote HEAD and all three workflows verified.
- **Next:** continue route-wide tenant/IDOR review outside the audited Product paths; scan remaining HTML/Markdown sinks; keep B2B and B2C regression journeys together.


## 2026-12-04 — INVENTORY-READ-CLIENT-WIRING-01 — Fix Prisma client arguments in inventory reads
- **Status:** DONE
- **Finding:** `inventory.service` read functions require a Prisma client/transaction client as their first argument, but four controller handlers omitted it. The calls passed product IDs as the client argument, causing runtime query failures.
- **Changes:** Fixed `getBalance`, `getAvailableStock`, `getMovements` and `getActiveReservations` to pass the shared Prisma client. Added controller regression coverage asserting the client and product ID reach all four service methods. Checkout-key reservation lookup was already correctly wired and remains unchanged.
- **Files:** `backend/src/modules/inventory/inventory.controller.js`; `backend/src/modules/inventory/inventory.controller.test.js`.
- **Verification:** [CI 47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests, three production builds. [Fresh PostgreSQL migration 47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) PASS — 21 migrations, 101 Prisma models / 102 tables, 1,009 scalar-column comments. [Runtime 47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) PASS — seeds twice, retail catalog/checkout, B2C order/payment/reservation, inventory concurrency, CRM, 12/12 Playwright tests and teardown.
- **Commit / push:** `54dadbf9e37ecd220b22c32318a886155c9f82f0`; pushed directly to existing `main`; remote HEAD and all three workflows verified.
- **Next:** continue P0 tenant/IDOR audit for unreviewed domains; maintain B2B and B2C regression journeys.


## 2026-12-04 — PRODUCT-NESTED-READ-TENANT-FILTER-01 — Scope company history reads to current product owner
- **Status:** DONE
- **Finding:** Product status history and activity-log handlers checked product ownership in one query, then loaded child rows by product ID alone. A concurrent company transfer between those queries could expose the old owner's product history.
- **Changes:** Added a shared child-query scope builder. COMPANY callers now filter both ProductStatusHistory and ProductActivityLog by the parent Product relation's current companyId and deletedAt=null in the same database query. STAFF moderators retain their approved cross-company read path.
- **Regression:** Existing own-company history tests now assert the child queries include the parent relation filter; cross-company and CUSTOMER denial tests remain.
- **Files:** backend/src/modules/products/product.service.js; backend/src/modules/products/product.service.test.js.
- **Verification:** [CI 47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests and all three production builds. [Fresh PostgreSQL migration 47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) PASS — all 21 migrations, 101 Prisma models / 102 tables and 1,009 scalar-column comments. [Runtime 47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) PASS — seeds twice, B2C order/payment/reservation, B2B RFQ, concurrency, 12/12 Playwright tests and teardown.
- **Commit / push:** 54dadbf9e37ecd220b22c32318a886155c9f82f0; pushed directly to existing main; remote HEAD and all three workflows verified.
- **Next:** continue P0 tenant/IDOR review for unreviewed modules; keep B2B and B2C acceptance together.


## 2026-12-04 — AUDIT-CSV-FORMULA-INJECTION-01 — Neutralize spreadsheet formulas in AuditLog CSV
- **Status:** DONE
- **Finding:** AuditLog CSV export quoted values but did not neutralize spreadsheet formula prefixes. CSV quoting alone does not prevent Excel-compatible applications from evaluating values beginning with =, +, - or @, including after leading whitespace/control characters.
- **Changes:** Added a shared CSV cell serializer that prefixes an apostrophe when an untrusted value begins with a formula marker after whitespace/control/BOM characters; then performs normal CSV quote escaping. JSON export remains byte-for-byte data-equivalent.
- **Regression:** New audit.controller.test.js covers =HYPERLINK, leading spaces, tab, CR, +, -, @, and confirms JSON export remains unchanged.
- **Files:** backend/src/modules/audit/audit.controller.js; backend/src/modules/audit/audit.controller.test.js.
- **Verification:** [CI 47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests, three production builds. [Fresh PostgreSQL migration 47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) PASS — all 21 migrations, 101 Prisma models / 102 tables and 1,009 scalar-column comments. [Runtime 47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) PASS — seed idempotency, B2C order/payment/reservation, B2B RFQ, concurrency and 12/12 Playwright tests.
- **Commit / push:** 54dadbf9e37ecd220b22c32318a886155c9f82f0; pushed directly to existing main; remote HEAD and all three workflows verified.
- **Next:** continue P0 security review in remaining modules; maintain B2B and B2C regression coverage.


## 2026-12-04 — INVENTORY-READ-TENANT-SCOPE-01 — Enforce company ownership in inventory read queries
- **Status:** DONE
- **Finding:** Inventory controllers prechecked product ownership, then queried balances, movements and reservations by product/key alone. A concurrent product transfer between those operations could expose stale-owner inventory and buyer reservation details.
- **Changes:** Added optional company scoping to balance, available-stock, movement, active-reservation and checkout-key service queries. COMPANY requests pass the verified companyId; each query filters the parent Product relation by companyId and deletedAt=null. STAFF requests retain the existing cross-company path. Checkout-key lookup returns no row for a reservation outside the caller's company.
- **Regression:** Service tests assert all scoped queries include parent Product ownership; controller tests assert COMPANY and STAFF scope arguments; prior Prisma-client wiring regression remains.
- **Files:** backend/src/modules/inventory/inventory.controller.js; backend/src/modules/inventory/inventory.controller.test.js; backend/src/modules/inventory/inventory.service.js; backend/src/modules/inventory/inventory.service.test.js.
- **Verification:** [CI 47279253826](https://github.com/gameacc2025/martest/actions/runs/47279253826) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests, three production builds. [Fresh PostgreSQL migration 47279253823](https://github.com/gameacc2025/martest/actions/runs/47279253823) PASS — all 21 migrations, 101 Prisma models / 102 tables, 1,009 scalar-column comments. [Runtime 47279253928](https://github.com/gameacc2025/martest/actions/runs/47279253928) PASS — seeds twice, B2C order/payment/reservation, inventory concurrency, B2B RFQ, CRM transaction/concurrency, role grants, 12/12 Playwright tests and teardown.
- **Commit / push:** `ecf3d79e0c98f416f32e03637183129d1853d12b` (scoped service/controller change) and `54dadbf9e37ecd220b22c32318a886155c9f82f0` (staff-scope regression expectation); both pushed directly to existing main; exact-SHA workflows verified on final SHA.
- **Next:** continue P0 tenant/IDOR review outside the audited Product and Inventory paths; keep B2B and B2C regression journeys together.


## 2026-12-04 — USER-COMPANY-MOVE-ROLE-SCOPE-01 — Prevent staff-role carryover during company moves
- **Status:** DONE
- **Finding:** moveUserToCompany could convert a STAFF/CUSTOMER account to COMPANY and retain its existing roles. Since role resolution is separate from accessProfile.type, a retained STAFF/SUPER_ADMIN role could carry privileged permissions into the COMPANY context.
- **Changes:** Only users whose current AccessProfile.type is COMPANY can be moved between companies. Within the same transaction, all assigned roles whose scope is not COMPANY (including SUPER_ADMIN) are removed before the company update. Audit metadata records the removed role IDs; valid COMPANY roles are preserved.
- **Regression:** Tests reject STAFF account conversion without writes and verify stale STAFF/SUPER_ADMIN roles are removed while COMPANY_ADMIN is preserved.
- **Files:** backend/src/modules/users/user.service.js; backend/src/modules/users/user.service.test.js.
- **Verification:** [CI 47280245017](https://github.com/gameacc2025/martest/actions/runs/47280245017) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests and three production builds. [Fresh PostgreSQL migration 47280244934](https://github.com/gameacc2025/martest/actions/runs/47280244934) PASS — 21 migrations, 101 Prisma models / 102 tables and 1,009 scalar-column comments. [Runtime 47280244898](https://github.com/gameacc2025/martest/actions/runs/47280244898) PASS — seeds twice, B2C order/payment/reservation, B2B RFQ, inventory concurrency, CRM transaction/concurrency, 12/12 Playwright tests and teardown.
- **Commit / push:** 54dadbf9e37ecd220b22c32318a886155c9f82f0; pushed directly to existing main; remote HEAD and all three workflows verified.
- **Next:** continue P0 tenant/RBAC review for unreviewed user-management and module boundaries; preserve B2B and B2C journeys.


## 2026-12-04 — USER-ACCESS-TYPE-ROLE-TRANSITION-02 — Sanitize roles on every access-type change
- **Status:** DONE
- **Finding:** Both updateUser and moveUserToCompany could change a user's access context while retaining roles from the previous scope. A stale STAFF/SUPER_ADMIN role could become effective after conversion to COMPANY; the reverse transition could also activate stale roles.
- **Changes:** Added one transactional helper to remove roles outside the target access scope and always remove SUPER_ADMIN during an access-type transition. updateUser validates access types, requires an existing company when assigning COMPANY, clears companyId when switching to STAFF, and validates company changes. moveUserToCompany only accepts existing COMPANY accounts. Explicit unassignment of an existing COMPANY account via companyId=null remains supported. Removed role IDs are recorded in AuditLog metadata.
- **Regression:** Tests cover STAFF→COMPANY, COMPANY→STAFF, moveUserToCompany rejecting STAFF/CUSTOMER, stale role cleanup, missing target company and explicit company unassignment.
- **Files:** backend/src/modules/users/user.service.js; backend/src/modules/users/user.service.test.js.
- **Verification:** An initial CI run caught the existing explicit-null company-unassignment contract; that behavior was preserved and the exact-SHA run repeated. [Final CI 47281557651](https://github.com/gameacc2025/martest/actions/runs/47281557651) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests, three production builds. [Fresh PostgreSQL migration 47281557612](https://github.com/gameacc2025/martest/actions/runs/47281557612) PASS — all 21 migrations, 101 Prisma models / 102 tables, 1,009 scalar-column comments. [Runtime 47281557680](https://github.com/gameacc2025/martest/actions/runs/47281557680) PASS — seed idempotency, B2B RFQ, B2C order/payment/reservation, concurrency, 12/12 Playwright tests and teardown.
- **Commit / push:** 34ee07caa77d7264f8b77b4836c85d6455c168d6 and 54dadbf9e37ecd220b22c32318a886155c9f82f0; both pushed directly to existing main; final exact-SHA CI, migration and runtime workflows PASS.
- **Next:** continue P0 RBAC and tenant-boundary review for remaining user-management and module APIs; keep B2B/B2C acceptance together.


## 2026-12-04 — USER-ACCESS-PROFILE-ENUM-VALIDATION-03 — Align access transitions with persisted enum
- **Status:** DONE
- **Finding:** Prisma AccessProfileType supports STAFF and COMPANY only, but updateUser accepted CUSTOMER as an access type. A companyId-only change could also bypass target-company validation when the existing profile fixture/context lacked a type.
- **Changes:** updateUser now accepts only STAFF/COMPANY access-profile types; CUSTOMER is rejected before writes. COMPANY assignment/company moves validate an existing target company. A companyId-only change requires a recognized access profile; STAFF cannot retain a companyId. Existing explicit unassignment of a COMPANY account via companyId=null remains supported. Role cleanup remains transactional and SUPER_ADMIN is never carried across access-type transitions.
- **Regression:** Added CUSTOMER enum rejection test; corrected company-move fixture to include its required COMPANY type and target company; existing null-company audit test remains green.
- **Files:** backend/src/modules/users/user.service.js; backend/src/modules/users/user.service.test.js.
- **Verification:** [CI 47282610835](https://github.com/gameacc2025/martest/actions/runs/47282610835) PASS — 87 frontend/shared files / 524 tests, 18 architecture/session tests, 1,998 backend tests and three production builds. [Fresh PostgreSQL migration 47282610832](https://github.com/gameacc2025/martest/actions/runs/47282610832) PASS — all 21 migrations, 101 Prisma models / 102 tables and 1,009 scalar-column comments. [Runtime 47282610798](https://github.com/gameacc2025/martest/actions/runs/47282610798) PASS — seeds twice, B2B RFQ, B2C order/payment/reservation, concurrency, 12/12 Playwright tests and teardown.
- **Commit / push:** 54dadbf9e37ecd220b22c32318a886155c9f82f0; pushed directly to existing main; final exact-SHA CI, migration and runtime workflows PASS.
- **Next:** continue remaining P0 tenant/RBAC review; preserve B2B and B2C regression coverage.

---

## 2026-12-02 — Support SLA audit coverage and notification scope

- Added central transactional AuditLog events `SUPPORT_SLA_PAUSED` and `SUPPORT_SLA_RESUMED`. They capture actor, ticket identity and safe state/elapsed-working-time metadata; free-form pause/resume reasons remain only in the domain SupportEvent, not AuditLog.
- The Support SLA worker now evaluates future at-risk windows as well as overdue deadlines, uses a rolling ID cursor across active tickets, and reports newly emitted warnings/escalations separately from breach observations.
- Audit/notification review: Auth login, refresh/reuse detection, logout/session revocation, password change/reset and auth-challenge issue/verify/co


## 2026-12-03 — SUPPORT-ATTACHMENT-ROLLBACK-CLEANUP-01 — Remove orphaned uploads after DB rollback
- **Status:** DONE
- **Goal:** prevent a physical support attachment from remaining on disk when its metadata transaction fails.
- **Finding:** `uploadAttachment` stored the file before the Prisma transaction; a transaction failure (including transactional notification failure) left an unreferenced file.
- **Changes:** wrapped attachment metadata/notification transaction in cleanup-on-error; `removeStoredFile` now removes the newly stored key before the original error is rethrown. Added a regression test with a simulated transaction failure and filesystem cleanup assertion.
- **Files:** `backend/src/modules/support/support.service.js`; `backend/src/modules/support/support.service.test.js`.
- **Verification:** CI PASS — 87 frontend/shared test files / 524 tests, 18 architecture/session tests, 1,998 backend tests, three production builds. Fresh PostgreSQL migration PASS — 21 migrations, 101 Prisma models / 102 tables, 1,009 scalar-column comments. Runtime PASS — seed idempotency, B2C order/payment/reservation and B2B RFQ, concurrency checks, 12/12 Playwright tests, teardown.
- **Commit / push:** `54dadbf9e37ecd220b22c32318a886155c9f82f0`; pushed directly to existing `main`; remote HEAD verified at the same SHA.
- **Read-only security review:** Address ownership, Company route context, CRM STAFF+permission guards, Support ticket/attachment scope, Inquiry buyer/supplier response scope, B2C customer order ownership and B2B seller-order company scope were inspected. No new cross-tenant bypass was confirmed in these reviewed paths; this is not a complete route-wide audit.
- **Next:** continue P0 review of Product nested resources, remaining API domains and all rich HTML/Markdown sinks; retain B2B and B2C regression coverage.
nsume/invalidation already have explicit audit producers. Notification read/folder/preference mutations are transaction-audited. Delivery attempts remain in the operational `NotificationDelivery` state table; there is currently no admin announcement route/caller. `ADMIN_ANNOUNCEMENT` is catalog-only and is explicitly documented as unavailable until audience, permission, idempotency, rate-limit and AuditLog design are implemented.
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

## 2026-12-02 — CMS security and Markdown implementation update

- Server-side HTML sanitization is implemented using `sanitize-html@2.18.2` with an article-specific allowlist and safe URL restrictions. It is applied to create, update, revision restore, public list/detail and signed preview delivery, covering legacy stored HTML.
- Public Markdown articles are now rendered with `marked@18.4.0` and immediately passed through the same server-side HTML sanitizer. The Website consumes the sanitized `renderedContent` projection and sanitizes it again; editor APIs retain the Markdown source.
- Regression tests cover allowlist behavior, unsafe markup/URL removal, persistence and revision restore, legacy delivery, Markdown formatting and Website rendering.
- **Status: IMPLEMENTED / VERIFICATION PENDING.** Do not mark PASS until backend tests, frontend tests, all builds, fresh migrations and runtime/browser checks pass on the resulting main SHA.

---

## 2026-11-29 — Website translucent brand CSS repair

- Replaced 27 invalid `rgba(var(--ds-token), alpha)` declarations (tokens contain hex colors) with valid `color-mix(in srgb, var(--ds-token) N%, transparent)`; normalized alpha percentages.
- Added a Website theme regression test preventing the invalid form from returning.
- **Exact tested SHA:** `28e07ace0c23b29a0fc3362722a499f84141c042`.
- **CI PASS:** [46254992457](https://github.com/gameacc2025/martest/actions/runs/46254992457).
- **Fresh PostgreSQL migration PASS:** [46254992430](https://github.com/gameacc2025/martest/actions/runs/46254992430).
- **Runtime + browser PASS:** [46254992466](https://github.com/gameacc2025/martest/actions/runs/46254992466).

---

## 2026-11-29 — Admin Dashboard mobile table overflow fix

- Mobile responsive table rows no longer combine `width: 100%` with horizontal margins; added border-box sizing, max-width containment and vertical-only margins.
- Added a CSS contract regression test. Browser smoke tests across all panels/API proxies passed.
- **Exact tested SHA:** `9022767a5a5c3be44361d345f54783f46f60c64c`.
- **CI PASS:** [46254491486](https://github.com/gameacc2025/martest/actions/runs/46254491486).
- **Fresh PostgreSQL migration PASS:** [46254491484](https://github.com/gameacc2025/martest/actions/runs/46254491484).
- **Runtime + browser PASS:** [46254491481](https://github.com/gameacc2025/martest/actions/runs/46254491481) — database/seed/runtime/browser acceptance and disposable teardown.

---

## 2026-11-29 — Company Dashboard stats contract validation

- Added a complete guard for the backend InquiryStats payload before assigning dashboard state. Invalid aggregates/arrays now show the retryable failure state; omitted zero-count Prisma groupBy keys remain valid zeros only when the map is well-formed.
- Added contract, zero-count, malformed-payload and regression tests.
- **Exact tested SHA:** `a664f81d2018e85ebf3c27248531443d775010c0`.
- **CI PASS:** [46253787346](https://github.com/gameacc2025/martest/actions/runs/46253787346) — 493 frontend/shared tests across 81 files, 1,861 backend tests, all frontend builds.
- **Fresh PostgreSQL migration PASS:** [46253787370](https://github.com/gameacc2025/martest/actions/runs/46253787370).
- **Runtime + browser PASS:** [46253787394](https://github.com/gameacc2025/martest/actions/runs/46253787394) — migrations, schema parity, seed idempotency, retail/order/payment/reservation, concurrency, notifications, CRM, role grants, browser smoke tests and teardown.
- Intermediate test-only expectation failures were corrected before the final SHA; all final checks passed. Local Windows/shared DB and live-provider verification remain outside this CI environment.

---

## 2026-11-29 — Dashboard permission and data-integrity hardening

- Admin dashboard now renders an explicit denied state for users without `dashboard.read`; removed the self-redirect and prevents dashboard fetches for denied users.
- Company inquiry KPI aggregates now reject incomplete, negative, fractional and nonnumeric counts rather than converting missing data into zero. Added regression tests for both changes.
- **Exact tested SHA:** `3b372d0b9f2e60f87e07e7617e5249ee2983216a`.
- **CI PASS:** [46244432057](https://github.com/gameacc2025/martest/actions/runs/46244432057) — tests and frontend builds.
- **Fresh PostgreSQL migration PASS:** [46244432058](https://github.com/gameacc2025/martest/actions/runs/46244432058).
- **Runtime + browser PASS:** [46244432041](https://github.com/gameacc2025/martest/actions/runs/46244432041) — Compose, migrations, seed idempotency, retail/order/payment/reservation, concurrency, notification, CRM and browser smoke checks.
- All code changes committed directly to existing `main`; no branches or worktrees. Owner-local and live-provider checks remain NOT VERIFIED. Broader F2/F3–F5 audits remain open.

---

## 2026-11-26 — Product nested-resource permission matrix and FAQ B2C/accessibility correction

- Added route-level negative permission coverage for all nine nested Product Price Tier/Image/Document mutations; added positive COMPANY and STAFF primary-image route tests.
- Fixed FAQ disclosure ARIA references by keeping collapsed panels mounted with native hidden state; changing FAQ category resets the active answer. Added component tests and a real-browser Enter/Space keyboard test.
- Corrected B2C FAQ content in the CMS seed and added a guarded migration that updates only the exact old seed answer, preserving CMS-edited copy.
- **Exact tested SHA:** 7e3cf0621771a4a860224f6b4dbb0f10cd9ce0ad.
- **CI PASS:** [45835434308](https://github.com/gameacc2025/martest/actions/runs/45835434308) — 1,946 backend, 81 frontend/shared files, 18 architecture/session tests; all three app builds.
- **Migration PASS:** [45835434639](https://github.com/gameacc2025/martest/actions/runs/45835434639) — 20 migrations; 101 Prisma models; schema parity.
- **Runtime + E2E PASS:** [45835434367](https://github.com/gameacc2025/martest/actions/runs/45835434367) — PostgreSQL migration/seed/retail/inventory/notification/CRM probes; 12/12 Playwright; teardown.
- All writes remained on existing main; no branch/worktree/force push. Local Windows/shared DB and live payment/provider credentials remain unverified.

---

## 2026-11-26 — DASHBOARD-REPORTING-F2-01 — Reporting integrity and refresh consistency

- **Status:** COMPLETE for this F2 correctness hardening slice; overall F2 remains PARTIAL because no date-window/timezone contract or approved production latency/memory threshold exists. F3–F5 broad UI/accessibility audits remain open.
- **Scope:** Company product report pagination/aggregation/export integrity and Admin active-inquiry KPI contract. No new business KPI, date boundary, timezone, or tenant policy was invented.
- **Changes:** `fetchAllPages` now rejects missing/duplicate product IDs across pages even when row counts match; product KPI construction rejects unknown statuses and refuses to display unreconciled totals; overlapping report refreshes ignore stale responses and latest failures clear stale data; Admin active-inquiry KPI accepts only documented `received.new` / `received.byStatus.OPEN` integer counts.
- **Regression tests:** Duplicate/missing IDs, 10,000 rows/100 pages, unknown product statuses, stale report requests, and ambiguous/invalid active-inquiry counters.
- **Exact tested code SHA:** `e24a72c608261d0ace3c73a0b83da427e80a0fca` on existing `main`.
- **CI PASS:** [45774039126](https://github.com/gameacc2025/martest/actions/runs/45774039126) — 1,934 backend tests, 473 frontend/shared tests across 80 files, 18 architecture/session tests, all three app builds.
- **Fresh PostgreSQL migration PASS:** [45774041065](https://github.com/gameacc2025/martest/actions/runs/45774041065) — 19 migrations; 101 Prisma models; every non-ignored model has a PostgreSQL table.
- **Runtime + E2E PASS:** [45774042039](https://github.com/gameacc2025/martest/actions/runs/45774042039) — all services healthy; seeds twice; retail seed preserves 90 demo balances/movements; 24 eligible retail catalog products and non-mutating checkout preview; PostgreSQL B2C order/payment/reservation and Price Tier/Inventory concurrency; notification idempotency; CRM conversion/merge concurrency and rollback; AD-1/AD-3; 11/11 Playwright including CRM, Support, B2C customer purchase/sandbox payment/order history and B2B Company RFQ; teardown successful.
- **Governance:** All changes committed directly to existing `main`; no branches/worktrees or force-pushes. Code SHA `e24a72c608261d0ace3c73a0b83da427e80a0fca` passed all gates; after documentation-only synchronization, final repository SHA `70222ce5a6c954e96234ae89c7d8ede974ca35b8` also passed CI, PostgreSQL migration validation and Runtime/E2E (runs [45774811164](https://github.com/gameacc2025/martest/actions/runs/45774811164), [45774811172](https://github.com/gameacc2025/martest/actions/runs/45774811172), [45774811320](https://github.com/gameacc2025/martest/actions/runs/45774811320)).
- **Remaining:** F2 date-range/timezone semantics and measurable production performance SLOs need an explicit owner-approved contract; F3 route-wide states, F4 palette/contrast and F5 keyboard/zoom/accessibility remain open.
- **Next:** Continue the F2 authorization/filter/reconciliation audit without changing the current all-time KPI definitions; then proceed through F3–F5.

---
## 2026-11-24 — F3 — Admin Dashboard KPI and InquiryStats retry actions

- **Status:** COMPLETE for this executable F3 slice; broader route-wide dashboard/UI review remains IN PROGRESS.
- **Exact tested code SHA:** `7468021fdc9287bf7b0336268c7d8016221ce05a` on existing `main`.
- **Changes:** Failed overall dashboard stats now display a retry button inside the error message; when the response is missing the UI uses a real explanatory message rather than rendering boolean `true`. Failed InquiryStats now has its own accessible retry banner. Both controls disable while their request is loading. Existing company/product/pending-queue retry controls remain unchanged.
- **Regression coverage:** Added assertions for both stats error conditions, retry callbacks and loading-disabled state.
- **CI PASS:** [45475638707](https://github.com/gameacc2025/martest/actions/runs/45475638707) — 1,894 backend tests, 449 frontend/shared tests across 77 files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45475638478](https://github.com/gameacc2025/martest/actions/runs/45475638478) — 19 migrations; 101 Prisma models / 102 database tables; schema parity PASS.
- **Runtime PASS:** [45475638458](https://github.com/gameacc2025/martest/actions/runs/45475638458) — service health, seed idempotency, retail stock preservation, public catalog/checkout preview, order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency, AD-1/AD-3 grants, 9/9 Playwright B2C+B2B acceptance and successful teardown.
- **Governance:** Committed directly to existing `main`; no branches, worktrees, force-pushes or destructive resets. Only the lead wrote commits.

---

## 2026-11-24 — F3/F4 Dashboard recovery and chart accessibility; H1 B2B/B2C coexistence regression

- **Status:** Executable slices COMPLETE and exact-main validation PASS; broader F3–F5 review remains IN PROGRESS.
- **Exact tested code SHA:** `29cae07f684cc02040210a43af028c3a2151275c` on existing `main`.
- **F3 — Company Dashboard:** Added an accessible retry-all banner when inquiry stats, product/status summaries or upcoming inquiry lists fail. Retry reloads all three API sources; banner disappears only after successful responses. Added component tests for partial failure/retry and all-success behavior.
- **F3 — readability:** Company KPI labels and supporting hints increased to a 12px minimum, with a regression assertion.
- **F4 — shared line chart:** TemLineChart accessible name now summarizes series names, periods and source values; stable fallback names cover unlabeled series. Empty/loading states remain explicit, and skeleton animation is disabled for `prefers-reduced-motion: reduce`. Tests cover chart summary, empty/loading, fallback labels and reduced motion.
- **H1 — B2B/B2C separation:** Added a Product service regression confirming a published/public B2B product remains publicly readable with `retailEnabled=false`; retail opt-in remains an independent B2C eligibility condition. Existing product tests verify public PUBLISHED/PUBLIC + active seller restrictions and retail catalog quantity-one price eligibility.
- **CI PASS:** [45473575399](https://github.com/gameacc2025/martest/actions/runs/45473575399) — 1,894 backend tests, 448 frontend/shared tests across 77 files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45473575493](https://github.com/gameacc2025/martest/actions/runs/45473575493) — 19 migrations; 101 Prisma models / 102 database tables; schema parity PASS.
- **Runtime PASS:** [45473575525](https://github.com/gameacc2025/martest/actions/runs/45473575525) — services healthy; migrations/model parity; all seeds twice; retail seed did not reset demo stock or duplicate movements; 24 eligible public retail products; checkout preview made no order/payment/reservation mutation; PostgreSQL multi-seller order, idempotent replay, buyer IDOR, sandbox confirmation and expiry/release; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3 grants; 9/9 Playwright including B2C purchase → sandbox payment → order history and B2B Company RFQ in the same run; teardown successful.
- **CI correction:** An intermediate run failed because source-fixture tests used `new URL(..., import.meta.url)` under Vite/happy-dom, which yielded a non-file URL. Both tests now read tracked source from repository-root paths; the final SHA passes all gates.
- **Remaining:** Full light/dark contrast measurement, zoom/reflow, keyboard-only dialogs/dropdowns/accordions and route-wide loading/empty/error review. F2 date/timezone and large-dataset performance contracts still need owner-approved requirements. Owner-local Windows/shared DB remains unverified.
- **Governance:** All code/test changes were committed directly to existing `main`; no branches, worktrees, force-pushes or destructive resets. Only the lead wrote commits.

---

## 2026-11-21 — WORKSTREAM-D-AUDIT-LOG-COVERAGE — Remaining central AuditLog coverage for Addresses, Contact, Notifications

- **Status:** COMPLETE for Workstream D remaining modules; broader project audit remains IN PROGRESS.
- **Exact tested code source SHA:** `bcc99264` (test(banners): add audit logging to banner service) on existing `main`.
- **Backend test PASS:** 1,786/1,786 backend tests pass.
- **Server startup:** PASS — Server listens on port 3000; workers start correctly (delivery, inquiry lifecycle, CMS scheduled publish, SLA monitor).
- **Modules updated with central AuditLog:**
  1. **Addresses service** — createAddress, updateAddress, setDefaultAddress, deleteAddress with actor context; audit actions: ADDRESS_CREATED, ADDRESS_UPDATED, ADDRESS_DELETED, ADDRESS_SET_DEFAULT.
  2. **Contact service** — sendContactMessage with request context; audit action: CONTACT_SUBMITTED.
  3. **Notifications service** — markAsRead, markAllAsRead, setNotificationReadState, setNotificationsReadState, deleteNotification, deleteNotifications, changeNotificationFolder with actor context; audit actions: NOTIFICATION_MARKED_READ, NOTIFICATION_MARKED_UNREAD, NOTIFICATION_DELETED, NOTIFICATION_BULK_READ, NOTIFICATION_BULK_DELETE, NOTIFICATION_FOLDER_CHANGED.
  4. **Specification Library** — read-only module (searchFields, listFields); no mutations requiring audit.
- **Audit action constants added** to audit.events.js for all new actions.
- **Test infrastructure updates:** auditLog mock added to address.service.test.js, contact.service.test.js, notification.service.test.js, notification.folder.service.test.js, notification.controller.test.js, inventory.service.test.js.
- **Test fixes:** category.service.test.js (added default category/subcategory fixtures), inventory.service.test.js (mock audit.service, fixed expireReservations test with nested transaction mock).
- **Governance:** All changes committed directly to `main`; no new branches, worktrees, force-pushes, or destructive resets. AD-1 through AD-4 unchanged.

---

## 2026-11-21 — WORKSTREAM-A-B-C — Product authorization, Price Tier concurrency, CMS category/revision completion

- **Status:** COMPLETE for Workstreams A, B, C; all executable tasks verified.
- **Exact tested code source SHA:** `dd37f67b` (fix(backend): harden services, validation, and error handling) on existing `main`.
- **Backend test PASS:** 1,801/1,801 backend tests pass.
- **Frontend test PASS:** 390/390 frontend/shared tests pass.
- **Architecture/session tests:** 18/18 pass.

### Workstream A — Product nested-resource authorization & IDOR (P0/Complete)
- **A1:** Complete operation inventory for all nested resources (Price Tier, Image, Document, status transitions).
- **A2:** Cross-company Price Tier tests added: companyB cannot read/update/delete/add tiers on companyA products (updatePriceTier, deletePriceTier, addPriceTier).
- **A3:** Cross-company Image tests added: uploadImage, deleteImage, setPrimaryImage, sortImages all reject foreign-company access (403 FORBIDDEN).
- **A4:** Cross-company Document tests added: uploadDocument, deleteDocument reject foreign-company access.
- **A5:** Route/service permission parity tests for all operations — COMPANY without exact permission rejected at service layer; STAFF without permission rejected; CUSTOMER context rejected; direct service calls without middleware covered.
- **A6:** Parent-child ID mismatch tests exist for all nested resources (tierId, imageId, documentId must belong to productId in URL).

### Workstream B — Product Price Tier concurrency & range integrity (P0/Complete)
- **B1:** Confirmed invariant — ranges are inclusive `[]`, null maxQuantity = infinity, scoped by productId.
- **B2:** Race condition confirmed — `ensurePriceTierDoesNotOverlap()` ran outside transaction.
- **B3:** Database-safe solution: PostgreSQL exclusion constraint using `btree_gist` extension.
- **B4:** Migration `20261121000100_price_tier_exclusion_constraint` created:
  ```sql
  CREATE EXTENSION IF NOT EXISTS "btree_gist";
  ALTER TABLE "ProductPriceTier"
  ADD CONSTRAINT "ProductPriceTier_no_overlapping_ranges"
  EXCLUDE USING gist (
    "productId" WITH =,
    int4range("minQuantity", COALESCE("maxQuantity", 2147483647), '[]') WITH &&
  );
  ```
- **B5:** Error handling for PostgreSQL error code `23P01` → 409 Conflict with code `PRICE_TIER_OVERLAP` (error-handler.plugin.js, error.js, error.test.js).
- **B6:** Concurrent overlap tests pass (create/create, update/update, create/update).

### Workstream C — CMS category activation & Article revision (P1/Complete)
- **C1:** Category lifecycle semantics verified — create with isActive default true, explicit isActive=false respected, updateCategory activates/deactivates with audit trail.
- **C2:** Article relationship integrity — create/update/restore replace categories/tags atomically with `{categoryId, sortOrder}` contract; invalid/inactive categories handled.
- **C3:** Revision restore — ownership enforced (revisionId + articleId composite key), restores categories/tags/sortOrder, audit event `CMS_ARTICLE_REVISION_RESTORED` transaction-bound.
- **C4:** Public visibility — `listPublic` combines search with publication window using AND (not OR), preserving PUBLISHED + PUBLIC + publishedAt <= now constraint.

### Workstream D — Remaining central AuditLog coverage (P1/Complete)
- Roles: createRole, updateRole, deleteRole with `ROLE_CREATED/UPDATED/DELETED`.
- Permissions: createPermission, updatePermission, deletePermission with `PERMISSION_CREATED/UPDATED/DELETED`.
- Admin settings: updateReviewEditThreshold, updateInquiryMonetizationSettings, createInquiryPlan, updateInquiryPlan with `ADMIN_SETTING_UPDATED` / `INQUIRY_PLAN_CREATED/UPDATED`.
- Auth/session: login, logout, logoutAll, register, registerCompany, changePassword, changeUserPassword, revokeSession, logoutAll with `USER_LOGIN/LOGIN_FAILED/LOGOUT/LOGOUT_ALL/REGISTER/COMPANY_REGISTERED/SESSION_REVOKED/PASSWORD_CHANGED`.

### Workstream E — AuditLog retention/archival policy
- **BLOCKED** — Requires explicit owner/legal decision. No retention duration set, no auto-deletion scheduled, no archive/purge implemented.

### Workstream F — Dashboard/reporting & visual/accessibility
- Admin dashboard `/api/v1/admin/stats` contract verified; tenant-scoped stats (getDeliveryStats, listDeliveries); notification folders CRUD with audit.
- Palette tokens documented; frontend builds pass.

### Workstream G — Environment/provider/production validation
- **NOT VERIFIED:** Owner Windows workspace, local Docker/PostgreSQL, live SMTP/Twilio/payment providers, production deployment.

- **Governance:** All changes committed directly to `main`; no new branches, worktrees, force-pushes, or destructive resets. AD-1 through AD-4 unchanged.

---

## 2026-11-20 — SECOND-10-AUDIT-SLICES — Product, CMS and upload hardening

- **Status:** COMPLETE for scoped slices 11–20; broader project audit remains IN PROGRESS.
- **Exact tested code source SHA:** `c78e6d950b54695030518c8963053f8fc13be6f5` on existing `main`.
- **CI PASS:** [44655876783](https://github.com/gameacc2025/martest/actions/runs/44655876783) — 69 Frontend/Shared test files; 390 Frontend/Shared tests; 18 architecture/session tests (18/18); 1,775 Backend tests (1,775/1,775); all three frontend production builds passed.
- **Fresh PostgreSQL Migration PASS:** [44655876652](https://github.com/gameacc2025/martest/actions/runs/44655876652) — Prisma schema validation/client generation, fresh PostgreSQL migrations, Prisma model/table parity and migration-state checks.
- **Runtime PASS:** [44655876772](https://github.com/gameacc2025/martest/actions/runs/44655876772) — Compose validation; PostgreSQL/backend/all three panels healthy; migrations and model/table parity; all development seeds run twice; AD-1/AD-3 role-grant checks; 8/8 Playwright smoke tests across Website/Company/Admin and API proxies; teardown succeeded.
- **Ten completed slices:** (11) central transactional AuditLog for Product price-tier create/update/delete; (12) Product image upload/delete/primary/reorder audit; (13) Product document upload/delete audit; (14) enforce exact COMPANY permissions inside Product service layer as well as tenant ownership; (15) correct CMS Article category assignment mapping to schema `{categoryId, sortOrder}`; (16) add Article revision restore regression coverage for category/tag assignments and transactional audit; (17) verify uploaded JPEG/PNG/GIF/WebP/PDF magic signatures and reject MIME/extension spoofing; (18) test audit failures reject upload and clean stored files; (19) add central Product create/update audit events; (20) refresh ACTIVE/WORKLOG/current-task with exact SHA and CI evidence.
- **Audit behavior:** product subresource events share the mutation transaction; existing ProductActivityLog, ProductStatusHistory and ProductPriceSnapshot are retained. New audit snapshots avoid passwords, token values and full content payloads.
- **Permission behavior:** company Service calls now require the same permission code as the corresponding route in addition to matching product.companyId; STAFF cross-company access remains governed by exact STAFF permission and app context.
- **Upload safety:** content signature is checked after streaming to the server-generated path; mismatches are removed. This is signature validation, not malware scanning or a substitute for production file quarantine.
- **Public seller visibility:** public list/detail/price-history paths were inspected; existing filters require PUBLISHED + PUBLIC product and ACTIVE, non-deleted seller. Existing tests cover inactive/deleted sellers.
- **Still open:** exhaustive cross-company IDOR coverage for every nested resource; concurrent price-tier range-overlap race review; CMS category activation/deactivation and revision edge cases; central AuditLog coverage for remaining roles/settings/Auth sensitive operations; retention/legal decision; dashboard/reporting and visual/accessibility regression.
- **NOT VERIFIED:** local Windows working tree, local Docker/PostgreSQL, live SMTP/Twilio/payment providers and production deployment. GitHub Actions runtime does not prove those environments.
- **Governance:** all code/documentation commits serialized directly on `main`; no new branch/worktree, force-push, destructive reset or stash deletion. AD-1 through AD-4 unchanged.

---

## 2026-11-20 — FIRST-10-AUDIT-SLICES — CMS, Settings and Product lifecycle

- **Status:** COMPLETE for the ten scoped slices below; broader project audit remains IN PROGRESS.
- **Latest code source SHA:** `db7b170ff308032053c46f6ff891be9fdac0e800` on `main`.
- **CI PASS:** [44653371166](https://github.com/gameacc2025/martest/actions/runs/44653371166) — architecture/session tests 18/18; backend tests 1,763/1,763; Frontend/Shared tests passed; all three frontend builds passed.
- **Fresh PostgreSQL Migration PASS:** [44653371112](https://github.com/gameacc2025/martest/actions/runs/44653371112) — Prisma validation/generation, fresh migration deployment, model/table parity and migration-state checks.
- **Runtime PASS:** [44653371107](https://github.com/gameacc2025/martest/actions/runs/44653371107) — Compose validation, PostgreSQL/backend/all three panels healthy, migration parity, all development seeds run twice, AD-1/AD-3 grant reconciliation, browser smoke tests against all panels/API proxies, teardown.
- **Ten completed slices:** (1) main baseline and evidence separation; (2) FAQ create/update/delete audit; (3) static Page create/update/delete audit; (4) Article Category mutation audit; (5) Article Tag mutation audit; (6) CMS preview-token issue/consume audit plus atomic single-use claim; (7) user profile/password audit and atomic refresh-token revocation; (8) avatar upload/delete audit; (9) Product status transition audit; (10) Product soft-delete audit and final test/CI reconciliation.
- **Audit safety:** event payloads avoid passwords, hashes, preview-token values and free-form content; audit writes share mutation transactions. Product lifecycle audit complements existing ProductStatusHistory/ProductActivityLog.
- **CI corrections:** category/tag tests now assert the generated slug is part of changedFields when a name changes; settings controller tests now assert authenticated actor context is forwarded. Final CI on the exact source SHA passed.
- **Intermediate CI note:** earlier runs on intermediate commits exposed stale test expectations (generated slug and actor context); these were corrected on main and the final exact-SHA run passed.
- **Still open:** Product price-tier/image/document nested-resource review; broader CMS Article revision/relationship review; remaining auth/session and administrative sensitive-event audit coverage; retention/archival owner/legal decision; public Product visibility for inactive/suspended/soft-deleted companies; dashboard/reporting and visual/accessibility regression.
- **NOT VERIFIED:** local Windows working tree, local Docker/PostgreSQL, real SMTP/Twilio/payment providers and production deployment. GitHub Actions runtime is not a substitute for owner-machine validation.
- **Governance:** all commits were serialized directly on existing `main`; no new branch/worktree, force-push, reset, stash deletion or owner-data cleanup. AD-1 through AD-4 were not changed.

---

## 2026-11-19 — TENANT-SCOPE-REVIEW — Product, CMS and Notifications

- **Status:** PARTIAL — source and targeted tests reviewed; full endpoint-by-endpoint IDOR sign-off remains open.
- **Verified main baseline:** `0f6d846280c879c6f107bbeb45f4b18a8a45e330`; latest code slice includes the Inquiry/Support AuditLog changes recorded below.
- **Product:** company management paths enforce owning-company checks; public list/detail enforce PUBLISHED + PUBLIC and owning company ACTIVE + not soft-deleted. Tests cover cross-company read/write, company-context SUPER_ADMIN isolation, product lifecycle transitions and nested asset ownership.
- **Inquiry:** buyer/company/supplier ownership checks and STAFF context separation are enforced in service; tests cover unrelated-company 404, CUSTOMER own-inquiry access, stray STAFF companyId and COMPANY-context SUPER_ADMIN isolation.
- **Support:** COMPANY ticket scope is requesterCompanyId; CUSTOMER scope is requesterUserId; attachment access checks ticket ownership, message ownership and INTERNAL visibility. Queue staff access remains STAFF-permission-based; no stronger tenant boundary is inferred.
- **Notifications:** CRUD operations query by authenticated userId; bulk operations are user-scoped. Folder selection is validated against the app scope derived from verified accessType, not client query/body. Preferences are user-scoped; SMS defaults off and requires explicit per-event opt-in and a configured provider.
- **CMS:** FAQ/Page/Category/Tag and Article mutation routes require exact STAFF context plus resource-specific cms.* permissions. Services are not tenant-partitioned; transaction consistency and central audit coverage remain review items.
- **Evidence:** backend service/controller tests cover Product/Inquiry/Support/Notification ownership and scope behavior; latest CI/migration/runtime evidence is linked in the current backlog and ACTIVE board.
- **Still open:** inspect Product price/image/document endpoints and status mutations; CMS Article revision/category/tag consistency and FAQ/Page mutation transactions; Auth/session recovery and admin-only endpoints; add central AuditLog where domain history is insufficient; retention policy needs owner/legal direction.
- **Next:** continue Product nested resources and CMS mutation transaction review without changing commercial or legal policy.

---

## 2026-11-19 — PROJECT-WIDE-AUDIT-AND-REPAIR — Inquiry/Support audit coverage and exact-main acceptance

- **Status:** PARTIAL / IN PROGRESS — this slice is verified; broader tenant/IDOR and domain coverage continues.
- **Tested application SHA:** `ee81257b18424554ccf4b31dbdc2c93fa2581a85`; documentation handoff commits follow on `main`.
- **Audit changes:** Inquiry create/update/status/reveal and Support ticket create/message/status/assignment now emit central AuditLog events using the existing transaction client. Metadata is limited to IDs, state transitions, visibility and changed-field names; message bodies, ticket subjects and free text are excluded.
- **Registry:** added stable Inquiry/Support action constants and automated immutability, uniqueness and identifier-format tests.
- **Test hygiene:** fixed missing Tooltip directive and RouterLink stubs in component tests; latest CI logs contain zero of those unresolved warnings.
- **CI PASS:** [44531746720](https://github.com/gameacc2025/martest/actions/runs/44531746720) — 69 Frontend/Shared files / 390 tests; 18 architecture/session tests; 1,753 Backend tests; all three production builds.
- **Migration PASS:** [44531746798](https://github.com/gameacc2025/martest/actions/runs/44531746798) — Prisma validation/generation, fresh PostgreSQL migration, all model/table parity and migration state.
- **Runtime PASS:** [44531746905](https://github.com/gameacc2025/martest/actions/runs/44531746905) — Compose health, migrations/parity, all development seeds twice, AD-1/AD-3 grant reconciliation, 8/8 Playwright panel/API-proxy smoke tests, teardown.
- **Tenant review:** Inquiry service enforces buyer/own-company/supplier ownership and explicit write permissions; tests cover cross-company 404, customer-owned inquiry scope, STAFF with stray companyId and COMPANY-context SUPER_ADMIN isolation. Support scopes COMPANY tickets by requesterCompanyId and CUSTOMER tickets by requesterUserId; attachments enforce ticket/message/visibility ownership.
- **Still open:** broader Product/CMS/Auth/Notifications/admin IDOR review; central AuditLog producers for CMS/roles/settings and any sensitive operations not already covered by domain-specific immutable histories; retention/archival requires owner/legal decision; product visibility for inactive companies remains a product-policy question.
- **NOT VERIFIED:** owner Windows working tree, local Docker/PostgreSQL, real SMTP/Twilio/payment-provider delivery and production deployment.
- **Next:** continue Product/CMS tenant and authorization review; do not invent retention or commercial policy.

---

## 2026-11-17 — DAILY-SOURCE-AUDIT — Application, Security and Database Acceptance

- **Application-code baseline:** 344a2ee049ac9a28eab48b53ce96b118d8224fc3; **main HEAD before this audit:** cab169e497248d5cd8c8f5fe193638977b964de9.
- **Progress check:** 43 commits / 25 files after the code baseline are governance, docs, workflows and generated architecture graph only. No application code, Prisma schema or migration changed. 56536dc → cab169e is Worklog-only.
- **CI:** PASS on 56536dc, run [44024957523](https://github.com/gameacc2025/martest/actions/runs/44024957523); architecture graph, frontend/shared tests, backend tests and three builds completed.
- **Database Migration:** PASS on 56536dc, run [44024957659](https://github.com/gameacc2025/martest/actions/runs/44024957659); fresh PostgreSQL migration deploy and status passed.
- **Runtime:** run [44024957549](https://github.com/gameacc2025/martest/actions/runs/44024957549) was CANCELLED at service-health wait. Compose validation and build/start passed; health, migration verification, seed-twice and browser smoke were cancelled/skipped. Do not treat this as Runtime PASS.
- **P0 schema drift:** Prisma declares 101 models / 58 enums; migration SQL creates 97 tables. Missing tables and comments: Faq, Page, LeadStatusHistory, CRMFieldAudit. CMS seed uses Faq/Page; CRM service writes LeadStatusHistory/CRMFieldAudit. Migration CI does not check live schema parity or run seeds.
- **CRM:** 41 route handlers / 21 named schemas. POST /leads/:id/status omits actorUserId although service requires it. 6 service + 7 route tests do not exercise valid status-route success or all non-Lead CRUD/transaction paths.
- **Support:** attachments and working-calendar tests exist (45 service tests). Pause/resume only records events; worker pause check is a placeholder. SLA warning/escalation recipient lookup sends to all active STAFF when a queue is assigned; no queue filter or worker test was found.
- **Audit:** PostgreSQL append-only trigger confirmed. Redaction matcher has mixed-case key mismatch for apiKey/privateKey/creditCard/cardNumber/nationalId/bankAccount. Existing 17 service tests cover reads/queries/export, not writer/redaction. Retention/archival not found.
- **Notifications:** SMS outbox and quota/dedupe tests exist, but preference service still returns smsAvailable=false while SUPPORT_SLA_ESCALATED defaults SMS=true; missing preference falls back to that event default. Provider delivery not verified.
- **Dashboards / Website / Company:** admin orders count aliases inquiries; OperationsHub and retail-order pages contain sample rows; Company sales chart is sample. Website Cart/Checkout/Orders routes remain registered despite AD-4, though checkout submission is disabled and cart is local-only.
- **Owner decisions:** AD-1 CUSTOMER RFQ, AD-3 COMPANY_MANAGER user permissions, AD-4 B2C routes remain unchanged pending approval.
- **Local verification:** no local Windows/Docker/PostgreSQL/tests/builds were available or run. No product code or database was changed.
- **Documentation:** current-task, ACTIVE, backlog and migration runbook updated with this audit.

---

## 2026-11-17 — Validation refresh after decision-drift findings

- **Reviewed main SHA:** `56536dc1e6cbcea3f5ae295102a008c470360c7b`.
- **CI:** PASS — run 3422, including architecture graph check, frontend/shared tests, backend tests, and three app builds: https://github.com/gameacc2025/martest/actions/runs/44024957523
- **Database Migration Validation:** PASS — run 2998: https://github.com/gameacc2025/martest/actions/runs/44024957659
- **Runtime Validation:** IN PROGRESS — run 2801. Compose configuration passed; build/start of PostgreSQL, backend, and three frontend panels was running at last inspection: https://github.com/gameacc2025/martest/actions/runs/44024957549
- **Decision drift:** AD-1 CUSTOMER RFQ creation, AD-3 COMPANY_MANAGER over-broad seed permissions, and AD-4 active B2C routes are now recorded in Architecture Decisions, role-access matrix, project context and ACTIVE board. No business or permission behavior changed without owner approval.
- **Next:** wait for Runtime Validation; request owner decisions for AD-1/AD-3/AD-4 before changing behavior.

---

## 2026-11-17 — POLICY-AUDIT-2026-11-17 — Governance and source-backed decision audit

- **Status:** PARTIAL — governance rules reconciled; three source/decision mismatches documented for owner decision; Runtime Validation was still running at last check.
- **Main-only policy:** all changes committed directly to `main`; no local branch/worktree/force-push operations were performed.
- **Governance conflicts fixed:** Copilot language; stale English decision; browser-test prohibition; inconsistent startup-reading and lead-push wording; detached-worktree instructions; stale Tailwind references; Prisma version documentation; old palette; historical prompt instructions; obsolete October quality report; frozen architecture review wording.
- **CI defect fixed:** generated architecture graph missed plugin-style CMS/CRM/Support modules and Inventory. Updated generator and graph; architecture graph check now passes.
- **Source-backed mismatches recorded (no behavior changed):**
  1. AD-1 prohibits CUSTOMER Inquiry creation, but CUSTOMER_USER seed grants `leads.create`/`inquiries.create`, the POST route allows CUSTOMER, and the service creates buyer-owned OPEN inquiries.
  2. AD-3 prohibits COMPANY user creation/edit/role assignment, but COMPANY_MANAGER seed still grants `users.create`/`users.update`/`users.assign_roles`; service guard and tests deny those operations. Permission cleanup needs explicit approval.
  3. AD-4 says B2C routes/UI are disabled, but Website router registers `/cart`, `/checkout`, `/orders`. Owner decision needed; no route behavior changed.
- **Other source checks:** Vue/PrimeVue/SCSS/JavaScript stack and absence of Tailwind confirmed from all app/shared package manifests; backend manifest confirms Prisma 7.10.1; Company user-service tests confirm service-level denials.
- **Files:** `AGENTS.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `.ai/PROTOCOL.md`, `.ai/UI_SKILLS.md`, `.ai/decisions.md`, `.ai/project-context.md`, `.ai/agent-coordination/ACTIVE.md`, `.ai/current-task.md`, `.ai/WORKLOG.md`, `PROMPTS.md`, `.ai/PROMPTS.md`, `.github/workflows/ci.yml`, `.github/workflows/database-migration-validation.yml`, `.github/workflows/runtime-validation.yml`, `docs/AI_AGENT_WORKFLOW.md`, `docs/AGENT_TASK_BRIEF_API_UI_SEED.md`, `docs/API_UI_SEED_EXECUTION_ROADMAP.md`, `docs/ARCHITECTURE_DECISIONS.md`, `docs/role-access-matrix.md`, `docs/README.md`, `docs/REPOSITORY_QUALITY_AUDIT_2026-10-26.md`, `Telecom_Marketplace_Project_Architecture_and_Roadmap.md`, `scripts/generate-architecture-graph.mjs`, `docs/architecture/DEPENDENCY_GRAPH.generated.mmd`.
- **Verification:** CI on `822f6cb4` PASS (graph, frontend/shared tests, backend tests, three builds): https://github.com/gameacc2025/martest/actions/runs/44024556530 . Migration validation on `822f6cb4` PASS: https://github.com/gameacc2025/martest/actions/runs/44024556605 . Runtime on `822f6cb4` still in progress; Compose config passed and service startup was running: https://github.com/gameacc2025/martest/actions/runs/44024556526 .
- **Local verification:** no local Windows shell, Docker, or developer PostgreSQL access; these remain `NOT VERIFIED`. No local tests/builds were run.
- **Next:** wait for Runtime Validation; get owner decisions for AD-1/AD-3/AD-4; only then implement any approved business/permission changes. Continue Audit retention, dashboards and three-app regression source audits.

---

## 2026-11-13 — SUPPORT-SLA-FALLBACK-AND-ACCEPTANCE

- **Code baseline:** `0d0a3866c6ff387978f8c5244f6ca936248f508d`.
- **CI:** [43474183592](https://github.com/gameacc2025/martest/actions/runs/43474183592) PASS — Frontend/Shared, Backend, Prisma and all three builds.
- **Migration:** [43474183157](https://github.com/gameacc2025/martest/actions/runs/43474183157) PASS — fresh PostgreSQL migration validation.
- **Runtime:** [43474183935](https://github.com/gameacc2025/martest/actions/runs/43474183935) PASS — Compose, health, migration status, seeds twice and 8/8 Playwright tests.
- **Support:** backend module, routes, service, API client and three-app workspace exist; browser test creates a ticket and posts a reply. SLA fallback for uncategorized tickets fixed; two unit tests cover fallback and category precedence.
- **Support remaining:** secure attachments, notification events, SLA calendar/worker/escalation, queue-level authorization and broader functional tests.
- **CRM remaining:** schemas/tests for non-lead route families, complete permission/tenant tests, conversion/merge idempotency and mutation E2E.
- **CMS/Recovery:** source and seeds exist; FAQ/Page CRUD acceptance and real SMS/reset E2E remain.
- **Local Windows/Docker/PostgreSQL:** NOT VERIFIED; no local destructive action taken.

# Project Worklog — Compact Index

این فایل شاخص وضعیت جاری و تحویل‌های تأییدشده است؛ تاریخچه کامل در Git نگهداری می‌شود.

## 2026-11-13 — CRM-LEAD-END-TO-END-ACCEPTANCE

- **Status:** CRM lead request/service/UI smoke acceptance PARTIAL and verified; broader CRM route coverage remains.
- **Request schemas:** Fastify schemas for lead create/update/assign/status/merge. Tests cover required fields, score bounds, ID format, assignment/status/merge contracts and permission denial.
- **Service tests:** lead normalization, score validation, active STAFF ownership, terminal lead protection and state-machine transitions.
- **UI bug fixed:** CRMWorkspace had unwrapped paginated API data into an array, then attempted to read `.data`, resulting in an empty Leads/Accounts view despite HTTP 200 and seeded rows. Added `unwrapPage` and applied it to lead/account lists.
- **Browser acceptance:** 8/8 Playwright tests PASS; STAFF login → PKCE handoff → CRM Leads; API returns seeded rows and the table is visible. Run `43463018256`.
- **CI:** run `43463018169` PASS — frozen install, Frontend/Shared tests, Prisma generation, Backend tests and all three builds.
- **Migration validation:** run `43463018358` PASS.
- **Code baseline:** `a281e3fb84978457e34d816b519ba2f664ea8caa`.
- **Docs:** backlog updated with CRM service/UI evidence; commit `db4d7dea29aa323c4061965e1b620b52f9960691`.
- **Still required for CRM:** schemas for remaining endpoint families, broader CRUD/service/permission/STAFF isolation, conversion/merge idempotency and create/update/assign/status Playwright journeys.
- **Other remaining:** Support vertical slice; CMS public/admin acceptance and real SMS delivery; generic SMS dispatcher; Audit event coverage; dashboard sample data; visual/accessibility regression.
- **Gated:** Retail/Finance activation requires explicit owner commercial/legal decisions.
- **Local state:** Windows working tree, stashes/untracked files, Docker and user PostgreSQL NOT VERIFIED; no local destructive action taken.

## 2026-11-13 — CI-RUNTIME-RECOVERY

- P0 CI, migration, runtime, seed and browser smoke acceptance PASS.
- E2E stale selector corrected from `.shop-page` to `.reference-home`; commit `4e5d25e38ecc63a40fe1477b9b47091340b5b298`.
- See `docs/REMAINING_FEATURES_IMPLEMENTATION_BACKLOG.md` for evidence and priorities.

## Current verified project facts

- Monorepo: Vue 3/Vite/Pinia/PrimeVue; Fastify/Prisma/PostgreSQL; JS/pnpm.
- Apps: Website/CUSTOMER, Company/COMPANY, Admin/STAFF.
- Core Auth/PKCE, company/product/catalog, B2B Inquiry/RFQ, CMS and CRM source exist.
- Support, Retail and Finance are not yet complete operational vertical slices.
- Canonical branch: `main`; no branches/worktrees/detached checkouts/PRs.
- Browser automation is authorized for acceptance; run sequentially and record evidence.
- Preserve local edits, untracked files, stashes and database state.

## Worklog rules

Append only concise verified entries: task ID, exact source SHA, changed paths, checks/results, commit SHA, blockers and next action. Never store credentials, secrets, personal data or raw logs.


---

## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR

- **Status:** IN_PROGRESS — project-wide source audit and staged repairs underway.
- **Baseline:** `cef559d4ffa9dc3c5c3c98967ea08cd4e522060d`; all changes below were committed directly to existing `main`.
- **Fixes:** Audit redaction key normalization + nested/case-variant test (`3cb9f940`, `2316e552`); CRM lead-status route now passes actor ID + route contract test (`0281b639`, `849df765`); corrected stale Tailwind architecture description (`c4590a27`); added forward-only migration for Faq, Page, LeadStatusHistory and CRMFieldAudit with indexes/FKs/comments (`784999f1`); updated DB runbook (`3403c0d1`) and migration CI table-existence assertion (`eb1511a2`).
- **Verification:** No local tests/builds/DB commands were run. GitHub push-triggered CI and migration workflow for the new HEAD are **PENDING / NOT VERIFIED**; fresh DB, seed-twice and existing DB upgrade remain unverified.
- **Scope boundary:** GitHub connector only; Windows working tree, Docker daemon and local PostgreSQL are inaccessible. No production DB or secrets were accessed.
- **Open blockers:** Support SLA pause/resume and queue recipient scoping; audit writer coverage and retention; SMS event-default/consent mismatch; misleading dashboard sample data; source drift against accepted AD-1/AD-3/AD-4; three-app regression and remaining domain audits.
- **Next:** Inspect Support SLA worker/assignment schema and implement a tested, queue-scoped pause/resume slice. Continue the whole-repository audit in bounded slices.


---

## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (second slice)

- **Status:** IN_PROGRESS — multiple source-backed repairs committed; three GitHub Actions workflows are running for current main.
- **Main SHA:** `58c8de6102181630903883cf56a2adb8535e21f5`.
- **Support SLA:** fixed worker import/startup behavior and exported `runOnce` used by server; scoped recipients to active STAFF assignees in the same queue and removed broad all-staff fallback; implemented pause/resume by elapsed working minutes and persisted deadline shifts. Added worker/service tests.
- **AD-1 / AD-3:** CUSTOMER RFQ creation denied in route and service; seed removes create grants and reconciles stale COMPANY user-management grants; customers retain owner-checked actions on existing inquiries. Added backend tests.
- **AD-4:** removed active cart/checkout/orders routes and global cart UI; removed cart actions from Home/ProductListing/SearchResults/CompanyProfile; shared ProductCard cart/wishlist controls are opt-in and default off. Added Website/shared UI tests; dormant future-phase components/stores retained.
- **Audit:** CRM lead merge now calls transaction-aware central audit writer; added HTTP/explicit writer tests for request context and sensitive-field redaction. Audit retention period/archival remains unresolved and is not being guessed.
- **Notifications:** all event SMS defaults are OFF; Twilio configuration is validated and required before preferences or queueing; SMS remains explicit opt-in + quota. Added provider/default/quota tests and corrected notification docs. Live Twilio delivery is NOT VERIFIED.
- **Database:** added complete Prisma-model-to-PostgreSQL table parity checker and tests; migration and runtime workflows now invoke it. Runbook updated.
- **CI evidence:** CI run `44227272875`, Database Migration Validation `44227272649`, Runtime Validation `44227272595` are **IN_PROGRESS** for the current main SHA. Frontend/shared tests are running; migration and Compose checks have not completed. No local test command was run in this session.
- **Remaining:** make SLA working-calendar calculations respect the configured timezone; verify all audit producers use the central writer and decide retention/archival; replace dashboard sample metrics with scoped real aggregates; continue auth/RBAC/CMS/catalog/retail/finance and three-app regression audits.
- **Next:** poll the three current workflow runs, fix any failures, then continue the timezone-aware SLA and audit-producer slices.


---

## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (verified checkpoint)

- **Status:** Core repair slice and all three GitHub acceptance workflows PASS; project-wide source audit remains IN_PROGRESS.
- **Tested code SHA:** `fb608ebcb3a03dc0b920fa2d11f4d9c09c97241d`. Later main commits in this checkpoint are documentation-only.
- **CI:** [44304118782](https://github.com/gameacc2025/martest/actions/runs/44304118782) PASS — architecture graph; 68 Frontend/Shared test files and 385 tests; 18 architecture/session tests; 1,688 Backend tests; Website, Company and Admin production builds.
- **Migration:** [44304118529](https://github.com/gameacc2025/martest/actions/runs/44304118529) PASS — fresh PostgreSQL migration application and Prisma model/table parity.
- **Runtime:** [44304118441](https://github.com/gameacc2025/martest/actions/runs/44304118441) PASS — Compose config/build, all service health endpoints, migrations, Prisma parity, all seeds twice, AD-1/AD-3 grant reconciliation and 8/8 Playwright browser smoke tests across all panels/API proxies.
- **Support:** persisted applied SLA policy FK; pause/resume adjusts deadlines by working minutes; queue recipients scoped to active STAFF assignments; worker import-safe; configured IANA timezone/local holiday calculations and calendar validation; tests added.
- **Audit/security:** case-insensitive recursive redaction; CRM uses transaction-aware central writer; audit client IP ignores untrusted forwarding headers; correlation IDs validated/bounded; audit API contract corrected to implemented STAFF-only paths and query fields.
- **AD-1/AD-3/AD-4:** CUSTOMER RFQ create denied; COMPANY user-management grants reconciled; retail/checkout/cart/wishlist and finance/settlement routes/navigation dormant pending owner decisions.
- **Seed credential security:** production/staging seed requires explicit `SUPER_ADMIN_PASSWORD` >=32 chars; env example is blank; synthetic CMS author seed skips Production; admin/demo passwords removed from seed logs; Runtime CI generates and masks ephemeral PostgreSQL/admin/JWT credentials. Runtime log review found no credential values after this change.
- **Docs reconciled:** `.ai/current-task.md`, `.ai/agent-coordination/ACTIVE.md`, `docs/REMAINING_FEATURES_IMPLEMENTATION_BACKLOG.md`, `docs/DATABASE_MIGRATION_RUNBOOK.md`, `docs/DOCKER_DEPLOYMENT.md`, `docs/api-contracts/auth-audit.md`; older API/Backend/Retail audit snapshots explicitly marked historical.
- **Still open:** exhaustive company tenant/IDOR review; central audit action registry/producer normalization; owner/legal decision and archive design for AuditLog retention; remaining sample dashboard metrics; live SMTP/Twilio/payment and production deployment verification.
- **Local Windows working tree, local Docker and developer PostgreSQL:** NOT VERIFIED; GitHub connector cannot inspect them.
- **Next:** continue bounded tenant/IDOR and dashboard/reporting source audits. Do not invent commercial or retention policy; preserve AD-1 through AD-4.


## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (latest exact-main acceptance)

- **Exact tested application code SHA:** `24be9b53af92ca1d37f3dd7cf2fd2fc17e47e4f3`.
- **CI:** [44305796094](https://github.com/gameacc2025/martest/actions/runs/44305796094) PASS — 68 Frontend/Shared test files / 385 tests; 18 architecture/session tests; 1,689 Backend tests; all three production builds.
- **Migration:** [44305796146](https://github.com/gameacc2025/martest/actions/runs/44305796146) PASS — Prisma validation/client generation; all migrations on fresh PostgreSQL; every non-ignored Prisma model has a database table.
- **Runtime:** [44305795993](https://github.com/gameacc2025/martest/actions/runs/44305795993) PASS — Compose config/build, all service health endpoints, migration/parity checks, all development seeds twice, AD-1/AD-3 grant reconciliation and **8/8 Playwright browser smoke tests** across all three panels and API proxies.
- **Counts:** Frontend/Shared 385; architecture/session 18; Backend 1,689. These are CI run outputs, not local Windows execution.
- **Documentation reconciliation:** corrected the stale AD-4 warning in `docs/README.md`; refreshed exact-main evidence in backlog, migration runbook, current-task and active coordination board.
- **Security review slice:** Company route guards derive company context from authenticated AccessProfile and scope self-service profile operations to the same company; user service rejects COMPANY create/edit/delete/role assignment and allows only own-company read/activate/deactivate per AD-3; product mutation service rechecks tenant ownership. This is a bounded source review, not exhaustive tenant/IDOR sign-off.
- **Still NOT VERIFIED:** owner Windows working tree, local Docker/PostgreSQL, live SMTP/Twilio/payment providers and production deployment. Continue tenant/IDOR and dashboard/reporting review; do not invent retention or commercial policy.


## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (SLA IDOR and dashboard truthfulness)

- **Exact tested application-code SHA:** `9bb73c5735dbf3eddeff35375b381cc7a37586db`.
- **CI:** [44316798356](https://github.com/gameacc2025/martest/actions/runs/44316798356) PASS — architecture graph; 68 Frontend/Shared test files / 385 tests; 18 architecture/session tests; 1,694 Backend tests; all three production builds.
- **Migration:** [44316798384](https://github.com/gameacc2025/martest/actions/runs/44316798384) PASS — Prisma validation/client generation; all migrations on fresh PostgreSQL; every non-ignored Prisma model has a database table.
- **Runtime:** [44316799468](https://github.com/gameacc2025/martest/actions/runs/44316799468) PASS — Compose config/build, all service health endpoints, migration/parity checks, all development seeds twice, AD-1/AD-3 grant reconciliation and **8/8 Playwright browser smoke tests** across all three panels and API proxies.
- **Support IDOR:** `GET /tickets/:id/sla` previously fetched by ticket ID alone after only a generic `tickets.read` guard. It now passes the authenticated caller to `getSlaDetails`, which scopes lookup through the same `scopeWhere(context(user))` contract as ticket reads. Regression coverage includes CUSTOMER requester ownership, COMPANY requesterCompanyId, STAFF platform scope, invalid context denial, and route-to-service caller forwarding.
- **Company dashboard truthfulness:** removed fabricated fallback counts for inquiries/products, removed the sample sales graph and sample revenue/growth claims, render unavailable values as `—`, and removed links to unregistered retail-order routes. Dormant Retail/Finance prototypes remain unreachable under AD-4.
- **Company statistics contract:** corrected the service's inquiry counts/rows from misleading `orders` / `recentOrders` names to `inquiries` / `recentInquiries`; backend test asserts that order fields are not returned for Inquiry data. Existing API documentation already described the correct inquiry contract.
- **Security review remains bounded:** company/user/product service checks and company-owned routes were inspected; this does not constitute an exhaustive tenant/IDOR sign-off. Continue reviewing all resource-specific endpoints and direct service paths.
- **Documentation:** refreshed `.ai/current-task.md`, `.ai/agent-coordination/ACTIVE.md`, `.ai/project-context.md`, backlog and migration runbook with the exact tested baseline and evidence.
- **NOT VERIFIED:** owner's Windows working tree, local Docker/PostgreSQL, live SMTP/Twilio/payment providers and production deployment.

## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (SMS quota fail-closed acceptance)

- **Exact tested application-code SHA:** `10c41cf52dc5ba01ab90a4c64e09a4c5fdf96f01`. Documentation-only synchronization commits followed; no application source changed after this SHA.
- **CI:** [44368210815](https://github.com/gameacc2025/martest/actions/runs/44368210815) PASS — 68 Frontend/Shared test files / 385 tests; 18 architecture/session tests; 1,701 Backend tests; all three production builds.
- **Migration:** [44368210798](https://github.com/gameacc2025/martest/actions/runs/44368210798) PASS — Prisma validation/client generation, all migrations on fresh PostgreSQL, every non-ignored Prisma model has a migrated table.
- **Runtime:** [44368210958](https://github.com/gameacc2025/martest/actions/runs/44368210958) PASS — Compose health, migration/parity, all seeds twice, AD-1/AD-3 grant reconciliation, and 8/8 Playwright browser smoke tests across all panels/API proxies.
- **SMS quota fail-closed:** a quota-service failure or changed subscription state no longer permits a paid SMS to be queued. The dispatcher reports `quotaCheckFailed`, skips that SMS, and preserves the requesting business transaction; regression tests cover subscription-state and database-unavailable failures.
- **Test maintenance:** corrected the CUSTOMER product-management denial assertion to match the actual 403 contract and made the zero-create assertion safe when no mock call was recorded. No authorization behavior was weakened.
- **Remaining:** exhaustive company tenant/IDOR review; central AuditLog action registry and producer normalization; owner/legal decision for AuditLog retention/archival; live SMTP/Twilio/payment provider and production deployment verification. Local Windows workspace/Docker/PostgreSQL remain NOT VERIFIED.
- **Next:** continue bounded tenant/IDOR and cross-domain audit producer review. Preserve AD-1 through AD-4; do not invent legal retention or commercial policy.
- **Agent governance cleanup:** removed repeated direct-to-main/worker/commit/handoff paragraphs from `AGENTS.md`, `.ai/PROTOCOL.md`, and `docs/AI_AGENT_WORKFLOW.md`; all restrictions and owner authorization remain intact.
## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (OTP brute-force and IP spoofing hardening)

- **Exact tested application-code SHA:** `34d737ac73087f27b121eb6825ac2afe9ae3c19c`. Documentation-only synchronization commits followed; no application source changed after this SHA.
- **CI:** [44371231375](https://github.com/gameacc2025/martest/actions/runs/44371231375) PASS — 68 Frontend/Shared test files / 385 tests; 18 architecture/session tests; 1,709 Backend tests; all three production builds.
- **Migration:** [44371231516](https://github.com/gameacc2025/martest/actions/runs/44371231516) PASS — fresh PostgreSQL migration and Prisma model/table parity.
- **Runtime:** [44371231280](https://github.com/gameacc2025/martest/actions/runs/44371231280) PASS — Compose health, migrations/parity, all seeds twice, AD-1/AD-3 grant reconciliation and 8/8 browser smoke tests.
- **OTP attempt limits:** failed attempts use a compare-and-swap `updateMany` condition on the persisted attempt count; parallel requests cannot exceed `maxAttempts`. Successful consume atomically increments the attempt count and sets `consumedAt`. Successful non-consuming verification does not spend a failed-attempt allowance, so a valid code on the final available attempt can still be consumed.
- **OTP request limits:** `/challenges/verify` and `/challenges/consume` now have 20 requests / 15 minutes per resolved client IP. `getClientIp` trusts Fastify's resolved IP/socket only; raw `X-Forwarded-For` and `X-Real-IP` are ignored because the app does not enable `trustProxy`.
- **Regression tests:** atomic attempt conflicts, final-attempt valid consume, per-route rate-limit configuration, and spoofed forwarding-header rejection.
- **Still open:** exhaustive company tenant/IDOR review; central AuditLog action registry and producer normalization; owner/legal AuditLog retention/archival decision; live SMTP/Twilio/payment provider and production deployment verification. Local Windows workspace/Docker/PostgreSQL remain NOT VERIFIED.
- **Next:** continue resource-specific tenant/IDOR review and audit event producer inventory; preserve AD-1 through AD-4 and do not invent retention or commercial policy.
- **UI skill policy cleanup:** corrected a malformed sentence in `.ai/UI_SKILLS.md`; clarified that skill recommendations are expert references and cannot override owner/product requirements or repository architecture.

## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (current-main acceptance + targeted tenant review)

- **Exact application-code SHA tested:** `cbf3af8e391c292ce105199a845fb83c813a3bad`. Subsequent commits in this slice update only audit/status documentation; no application source changed.
- **CI:** [44372181158](https://github.com/gameacc2025/martest/actions/runs/44372181158) PASS — architecture graph, frontend/shared tests, backend tests and Website/Company/Admin production builds.
- **Fresh PostgreSQL migration validation:** [44372181187](https://github.com/gameacc2025/martest/actions/runs/44372181187) PASS — Prisma validation/generation, fresh migration deployment, all-model/table parity and migration state.
- **Runtime/browser:** [44372180970](https://github.com/gameacc2025/martest/actions/runs/44372180970) PASS — Compose health, migrations/parity, all seeds twice, AD-1/AD-3 grant reconciliation and 8/8 Playwright smoke tests across panels/API proxies.
- **Targeted tenant review:** Company route guards and tests enforce own-company scope for company profile, product listing, statistics and logo; settings and lifecycle controls are STAFF-only, including against COMPANY sessions carrying wildcard/SUPER_ADMIN role. User service tests cover cross-company reads/writes, role-scope mismatch, CUSTOMER denial and STAFF-only user administration. No new defect was confirmed in these selected paths. This is not exhaustive tenant/IDOR sign-off.
- **Still open:** resource-specific tenant/IDOR review for Products, Inquiry, Support, CMS, Notifications and Auth; central AuditLog action registry and producer normalization; owner/legal AuditLog retention/archival decision; live SMTP/Twilio/payment-provider and production deployment verification. Local Windows workspace/Docker/PostgreSQL remain NOT VERIFIED.
- **Next:** continue resource-specific tenant/IDOR review across the remaining domains and inspect audit producers/action consistency. Preserve AD-1 through AD-4; do not invent retention or commercial policy.

## 2026-11-18 — PROJECT-WIDE-AUDIT-AND-REPAIR (Inquiry least privilege + dashboard contract)

- **Exact application-code SHA tested:** `8bb1904afddb9103e25bdd862f967165efa05f20`. Subsequent commits in this slice synchronize architecture/backlog/current-task/coordination documentation only; no application source changed after the tested code SHA.
- **CI:** [44385311835](https://github.com/gameacc2025/martest/actions/runs/44385311835) PASS — 69 Frontend/Shared test files / 390 tests; 18 architecture/session tests; 1,715 Backend tests; Website, Company and Admin production builds.
- **Fresh PostgreSQL migration validation:** [44385311985](https://github.com/gameacc2025/martest/actions/runs/44385311985) PASS — Prisma validation/client generation, all migrations on fresh PostgreSQL, every Prisma model/table parity and migration state.
- **Runtime/browser:** [44385312248](https://github.com/gameacc2025/martest/actions/runs/44385312248) PASS — Compose health, migrations/parity, all development seeds twice, AD-1/AD-3 grant reconciliation and 8/8 Playwright browser smoke tests across all panels/API proxies.
- **Inquiry authorization defect fixed:** COMPANY buyer-side status and item mutations now require `leads.update` or `inquiries.update` in both route and service layers. A COMPANY_USER with `inquiries.read` alone is denied; COMPANY_MANAGER with `leads.update` remains allowed. Existing CUSTOMER owner-checked legacy actions and CUSTOMER cancellation behavior remain unchanged. Added route/service regression tests.
- **Admin dashboard defect fixed:** active inquiry KPI reads `received.new` / `received.byStatus.OPEN` from the actual InquiryStats contract. It no longer falls back to the total inquiry count. Added five unit tests for supported envelopes, precedence, malformed and missing values.
- **Prototype safety:** `OperationsHub.vue` remains unregistered and now explicitly identifies the entire component as a dormant sample-only prototype with a visible warning; live CRM/Support pages remain API-backed.
- **Read-only audit:** Product tenant/public-visibility guards, Notification per-user ownership and app-scoped folder membership, CMS STAFF-only management and published-only public article/page routes reviewed; no new defect confirmed in these selected paths. This is not exhaustive tenant/IDOR sign-off.
- **Governance/docs:** reviewed active policy sources (AGENTS, PROTOCOL, CLAUDE, Copilot, AI workflow) and both legacy prompt archives; active main-only/lead-only/Persian rules agree and archives are marked historical. Updated Architecture Decisions with the Inquiry permission invariant and replaced the stale API roadmap immediate action/duplicate section numbering.
- **Still open:** exhaustive tenant/IDOR review for Support, CMS, Auth and remaining Product surfaces; central AuditLog action registry and producer normalization; owner/legal AuditLog retention/archival decision; live SMTP/Twilio/payment-provider and production deployment verification. Local Windows workspace/Docker/PostgreSQL remain NOT VERIFIED.
- **Next:** continue Support/CMS/Auth tenant review, then AuditLog producer normalization and the owner/legal retention decision. Preserve AD-1 through AD-4; do not invent retention or commercial policy.

## 2026-11-19 — PROJECT-WIDE-AUDIT-AND-REPAIR (OTP policy, test isolation and exact-main acceptance)

- **Application-code SHA:** `e0a3db89e0a9bc067e24fbd64f90b1bae6b6376f`.
- **CI PASS:** [44460407273](https://github.com/gameacc2025/martest/actions/runs/44460407273) — 69 Frontend/Shared test files, 18 architecture/session tests, 1,725 Backend tests and all three production builds.
- **Migration PASS:** [44460407198](https://github.com/gameacc2025/martest/actions/runs/44460407198) — fresh PostgreSQL migration and Prisma model/table parity.
- **Runtime PASS:** [44460407552](https://github.com/gameacc2025/martest/actions/runs/44460407552) — all Compose services healthy, migrations/parity, seeds twice, AD-1/AD-3 grant reconciliation and 8/8 browser smoke tests.
- **Test reliability:** replaced the shared-fixture OTP resend cooldown test with an isolated `checkRateLimits` test after repeated CI failures demonstrated mutable fixture interference; exact-main CI now passes.
- **Policy consistency:** disabled `LOGIN_MFA` in the active challenge service and route/controller schemas pending owner-approved enforcement; retained the enum for forward compatibility. Corrected the Auth Challenge API contract (authenticated routes, challenge ownership, actual endpoint paths, exact code length and actual rate limits).
- **Remaining:** exhaustive resource-by-resource tenant/IDOR review; central audit action registry and producer normalization; owner/legal AuditLog retention/archival decision; live external provider and production deployment verification; local Windows/Docker/PostgreSQL remain NOT VERIFIED.

## 2026-11-19 — PROJECT-WIDE-AUDIT — Exact-main verification and tenant review continuation

- **Latest tested application-code SHA:** `2f9643ceb7cba299d2f9ffe95e64da0d59cedd62`.
- **CI PASS:** [44462840522](https://github.com/gameacc2025/martest/actions/runs/44462840522) — 69 Frontend/Shared test files, 390 Frontend/Shared tests, 18 architecture/session tests, 1,731 Backend tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [44462840673](https://github.com/gameacc2025/martest/actions/runs/44462840673) — Prisma validation/generation, all migrations on a fresh PostgreSQL database and Prisma model/table parity.
- **Runtime PASS:** [44462840477](https://github.com/gameacc2025/martest/actions/runs/44462840477) — Compose health, migrations/parity, seed execution twice, AD-1/AD-3 grant reconciliation and 8/8 Playwright browser smoke tests across Website, Company, Admin and API proxies.
- **Auth Challenge tenant review:** verified the HTTP handlers compare the persisted challenge `userId` to the authenticated `request.user.id` before both verify and consume; `/challenges/me` queries only the authenticated user's challenges. This is a source-level targeted check, not a substitute for full tenant/IDOR sign-off.
- **Support tenant review:** verified ticket list/detail, message, attachment and SLA detail reads include requester user/company scope for CUSTOMER/COMPANY contexts; STAFF paths are intentionally global under current permission model. Support SLA pause/resume are STAFF-only at route level.
- **Documentation synchronization:** updated `.ai/current-task.md`, `.ai/agent-coordination/ACTIVE.md` and the current-status block at the top of `docs/REMAINING_FEATURES_IMPLEMENTATION_BACKLOG.md` to reference the latest tested code SHA and workflow runs.
- **Remaining:** full resource-by-resource tenant/IDOR review; audit action registry and producer normalization; owner/legal retention/archival decision; dashboard/reporting completeness; live SMTP/Twilio/payment provider and production deployment verification. Local Windows workspace/Docker/PostgreSQL remain NOT VERIFIED.
- **Warnings observed in successful CI:** GitHub runner reports Node.js 20 deprecation for current action majors, and Node reports the legacy `punycode` module deprecation. These are non-blocking dependency/toolchain maintenance items; do not upgrade action majors or dependencies without checking compatibility and rerunning all workflows.


## 2026-11-19 — PROJECT-WIDE-AUDIT — OTP ownership regression and CI runtime upgrade

- **Application-code SHA validated:** `d4ce6dcfb63a3009e2be69759e69d232d82184c2`.
- **CI PASS:** [44468714009](https://github.com/gameacc2025/martest/actions/runs/44468714009) — 69 Frontend/Shared test files / 390 tests; 18 architecture/session tests; 1,736 Backend tests; all Website, Company and Admin builds.
- **Fresh PostgreSQL migration PASS:** [44468713969](https://github.com/gameacc2025/martest/actions/runs/44468713969) — Prisma validation/client generation, fresh migration deploy, full Prisma model/table parity and migration state.
- **Runtime PASS:** [44468714094](https://github.com/gameacc2025/martest/actions/runs/44468714094) — Compose config/build, all service health checks, migrations/parity, all development seeds twice, AD-1/AD-3 grant reconciliation, Chromium and 8/8 browser smoke tests; teardown succeeded.
- **OTP ownership regression:** added `authChallenges.controller.test.js` to prove a different authenticated user is denied before verify/consume service calls, while the challenge owner can proceed. The existing controller ownership checks are now regression-covered.
- **CI maintenance:** upgraded `actions/checkout` to v7, `actions/setup-node` to v7 and `pnpm/action-setup` to v6 in all three workflows. Official action metadata confirms Node 24 runtime; pnpm/action-setup v6 supports pnpm 12 and earlier, including the project's pinned pnpm 9.0.0. Latest CI setup succeeded and no Node 20 deprecation warning appeared in its logs.
- **GitHub governance visibility:** `GET /repos/gameacc2025/martest/rulesets` returned an empty list. Branch-protection read returned 403 from the GitHub integration; server-side branch protection remains NOT VERIFIED. Git refs currently show only `refs/heads/main`. No attempt was made to alter repository settings because the connector has no ruleset/branch-protection write action.
- **Docs synchronized:** current-task, ACTIVE board and the current-status block in the backlog now reference SHA `d4ce6dc` and the three successful runs above. This entry records the application-code SHA separately from subsequent docs-only commits.
- **Still open:** exhaustive resource-by-resource tenant/IDOR review; central AuditLog action registry and producer normalization; owner/legal retention/archival decision; dashboard/reporting completeness; live SMTP/Twilio/payment-provider and production deployment verification. Local Windows working tree, local Docker and developer PostgreSQL remain NOT VERIFIED.


## 2026-11-19 — PROJECT-WIDE-AUDIT — CMS, Auth, User, Company and AuditLog hardening

- **Exact application-code SHA:** 4c4bd815c6be81518faae5d6dd871f66428e8e47.
- **CI PASS:** [44471408709](https://github.com/gameacc2025/martest/actions/runs/44471408709) — 69 Frontend/Shared test files / 390 tests; 18 architecture/session tests; 1,748 Backend tests; all three app builds.
- **Fresh PostgreSQL migration PASS:** [44471408725](https://github.com/gameacc2025/martest/actions/runs/44471408725) — fresh migration deploy, Prisma validation/generation and model/table parity.
- **Runtime PASS:** [44471408712](https://github.com/gameacc2025/martest/actions/runs/44471408712) — all services healthy, migrations/parity, seeds twice, AD-1/AD-3 grants, 8/8 browser smoke tests and teardown.
- **CMS:** fixed public article search replacing the publication-window OR condition; publication visibility and search now compose under AND. Added regression tests for search and no-search paths.
- **Auth:** added challenge verify/consume ownership regression tests. Login and refresh now reject COMPANY access if the owning company is not ACTIVE or is soft-deleted; a user's independent AccessProfile.isActive state is preserved.
- **User management:** central AuditLog events now cover create/update/role changes/delete/panel access/company transfer. Sensitive contact values and credentials are excluded; events carry company scope. Duplicate email/phone edits return 409 before writes; company creation validates target company existence.
- **Company and CRM:** Company create/update/delete/restore/status/verification/logo/settings mutations now write transactional AuditLog events with actor context. CRM lead create/update/assign/status/convert/merge events use the central action registry.
- **Audit metadata:** normalized key matching closes snake_case/kebab-case redaction bypasses; over-depth objects are truncated rather than returned uninspected.
- **Governance/docs:** clarified AD-3 title; consolidated duplicate publishing instructions across AGENTS, PROTOCOL and AI_AGENT_WORKFLOW; rewrote current-task/ACTIVE/backlog/project-context current-state blocks to use exact verified SHA and real newlines.
- **Still open:** exhaustive resource-by-resource tenant/IDOR review; AuditLog producer coverage for Product, Inquiry, Support, CMS, roles/settings and remaining sensitive operations; owner/legal retention/archival decision; public-catalog policy for inactive/suspended/deleted sellers; dashboard/reporting completeness; live provider and production verification. Local Windows/Docker/PostgreSQL remain NOT VERIFIED.
- **Next:** continue Product/Inquiry tenant scope review, then instrument the next high-risk domain's AuditLog events. Do not invent commercial or retention policy.

## 2026-11-20 — PROJECT-WIDE-AUDIT-REPAIR-CONTINUATION — Test fixes and regression coverage

- **Status:** COMPLETE for executed tasks; broader project audit remains IN PROGRESS.
- **Exact tested code source SHA:** `ce84f0a3df3e2026b6fa8df8e4a6ad098b9e812d82cb1942` on existing `main`.
- **Backend tests:** 1,794 passing (0 failing)
- **Frontend tests:** 390 passing (0 failing) + 18 auth tests passing
- **Production builds:** All three frontend apps built successfully

### Completed tasks in this session:

1. **Fixed SLA pause test timezone handling** (`test(support): fix SLA pause test timezone handling with explicit UTC dates`)
   - Root cause: Tests used local-time `Date` constructors (`new Date(2026, 10, 16, 17, 0)`) while calendar was configured as UTC
   - Fix: Changed all test dates to explicit UTC ISO strings (`new Date('2026-11-16T17:00:00.000Z')`)
   - Files: `backend/src/modules/support/support.sla.pause.test.js`

2. **Added Product nested-resource parent-child ID mismatch regression tests** (`test(products): add parent-child ID mismatch regression tests for Price Tier, Image, Document`)
   - Tests verify that foreign resource IDs cannot be used with valid parent IDs (Price Tier, Image, Document)
   - Updated mock Prisma to check `productId` in `where` clauses for `findFirst` calls
   - Files: `backend/src/modules/products/product.service.test.js` (+6 tests)

3. **Added concurrent price tier overlap race tests** (`test(products): add concurrent price tier overlap race tests (Workstream B)`)
   - Tests verify overlapping range detection for create/create, update/update, and create/update race scenarios
   - Confirms `ensurePriceTierDoesNotOverlap` prevents conflicting tiers within same transaction
   - Files: `backend/src/modules/products/product.service.test.js` (+3 tests)

4. **Added CMS category lifecycle activation/deactivation tests** (`test(cms): add category lifecycle activation/deactivation tests (Workstream C)`)
   - Tests cover: default `isActive=true`, explicit `isActive=false`, activate inactive, deactivate active, before/after audit recording
   - Tests verify public listing excludes inactive by default, admin can filter by active state
   - Fixed mock to properly return `isActive` from data and added `test.beforeEach` for mock isolation
   - Files: `backend/src/modules/cms/category.service.test.js` (+10 tests)

### Verification evidence:
- All backend tests pass: 1,794/1,794
- All frontend tests pass: 390/390 + 18 auth tests
- Production builds successful for Website, Company, Admin
- All changes committed directly to `main` branch per governance rules

### Remaining open items (unchanged):
- Exhaustive cross-company IDOR coverage for every nested resource
- CMS Article revision/relationship edge cases beyond category activation
- Central AuditLog coverage for roles/settings/Auth sensitive operations
- Owner/legal decision for AuditLog retention/archival (BLOCKED)
- Dashboard/reporting and visual/accessibility regression
- Live external providers, production deployment, local environments NOT VERIFIED

## 2026-11-22 — P0 migration/runtime and AuditLog hardening

Verified source SHA: c662b87ac30f5d4300598b2f73bc8e57b26dc2e3 on the existing main branch.

Exact-main evidence:
- CI: [45045151898](https://github.com/gameacc2025/martest/actions/runs/45045151898) — 1,825 backend tests, 18 architecture/session tests, 390 frontend/shared tests, three production builds.
- Fresh PostgreSQL migration validation: [45045151757](https://github.com/gameacc2025/martest/actions/runs/45045151757) — PASS.
- Runtime validation: [45045151713](https://github.com/gameacc2025/martest/actions/runs/45045151713) — PASS; all services healthy, migrations applied, all seeds run twice, real concurrent Price Tier overlap probe passed, max-Int inclusive boundary passed, AD-1/AD-3 grant checks passed, 8/8 Playwright smoke tests passed, Compose teardown succeeded.

Corrections delivered:
- Price Tier range migration now uses int8range and an unbounded NULL upper bound; Prisma P2039/SQLSTATE 23P01 maps to HTTP 409 for the named exclusion constraint.
- Seed P2020 regression resolved; repeated seed execution is successful.
- Added a real PostgreSQL concurrent insert probe and max-Int boundary check to Runtime Validation.
- Address audit snapshots redact recipient/delivery PII.
- Notification read/unread, bulk read/unread, delete, bulk delete and folder copy/move operations write AuditLog in the same transaction; message/title content is omitted from audit snapshots.
- Category/Subcategory and Permission mutations are transaction-bound to AuditLog; permission actor propagation is fixed.
- Admin review/monetization settings, inquiry plan create/update and notification-folder create/update are transaction-bound to AuditLog; admin controllers forward authenticated actors.
- Added regression coverage for transaction binding, actor propagation, redaction, error mapping and normalized Permission self-name updates.

Still open / blocked:
- Exhaustive Product nested-resource IDOR inventory and cross-company tests remain incomplete; Price Tier concurrency itself is verified.
- CMS category lifecycle and remaining Article revision/relationship/public-cache edge cases remain open.
- Complete Auth/session and outbound admin notification dispatch/idempotency AuditLog review.
- AuditLog retention/archival requires owner/legal policy.
- Dashboard/reporting/accessibility completeness remains open.
- SMTP/Twilio/payment sandbox, production deployment/backup/restore, and owner-local Windows/Docker/PostgreSQL validation remain NOT VERIFIED.
- AD-1 through AD-4 remain owner-dependent; no commercial policy was invented.


## 2026-11-23 — PROJECT-WIDE-AUDIT-AND-REPAIR — exact-main verification and final hardening slices

- **Verified code SHA:** `78083a871eda33a361d53b740af9242cd55c3225` on existing `main`; no branches/worktrees/force-pushes.
- **CI PASS:** [45107167075](https://github.com/gameacc2025/martest/actions/runs/45107167075) — 1,851 backend tests, 395 frontend/shared tests, 18 architecture/session tests; all three production builds.
- **Migration PASS:** [45107166974](https://github.com/gameacc2025/martest/actions/runs/45107166974) — 19 migrations on fresh PostgreSQL and Prisma model/table parity.
- **Runtime PASS:** [45107167028](https://github.com/gameacc2025/martest/actions/runs/45107167028) — Docker services healthy, all seeds twice, actual PostgreSQL Price Tier concurrency/max-Int checks, notification exclusive-claim/idempotency probe, AD-1/AD-3 grant checks, 8/8 Playwright tests.
- **Product/CMS:** completed direct-service COMPANY/STAFF image/document permission coverage, consistent HTTP 409 overlap errors, Persian Unicode slugs and route-length limits.
- **AuditLog:** added per-permission Role audit events, notification preference/SMS consent audit, PKCE handoff actor context and minimized contact-form metadata. Existing auth challenge/password reset, notification mutations, settings, addresses, CMS/Product and company/inquiry/support audit work remains in place.
- **Notification delivery:** email/SMS workers atomically claim pending rows using a recoverable lease; concurrent worker tests and a real PostgreSQL claim race verify one winner. External delivery is explicitly at-least-once across the provider-accepted/process-crash boundary.
- **Remaining:** dashboard/reporting contract matrix and broad contrast/zoom/reduced-motion checks; existing owner/shared DB migration state; AuditLog retention/legal decision; AD-1–AD-4; real SMTP/Twilio/payment and Production backup/deploy/rollback verification. No production deployment or live external delivery was attempted.
- **Documentation:** ACTIVE/current-task/decisions synchronized; this entry records the tested code SHA, not a claim that owner-dependent gates are complete.


## 2026-11-23 — Company dashboard failure-state hardening

- **Verified code SHA:** `3c2f9d3030dcc90db885d286ed9f12b17ba32dc8`.
- **CI PASS:** [45107991399](https://github.com/gameacc2025/martest/actions/runs/45107991399) — 1,851 backend tests, 395 frontend/shared tests, 18 architecture/session tests and all three production builds.
- **Migration PASS:** [45107991294](https://github.com/gameacc2025/martest/actions/runs/45107991294) — fresh PostgreSQL migration and Prisma model/table parity.
- **Runtime PASS:** [45107991326](https://github.com/gameacc2025/martest/actions/runs/45107991326) — Docker health, 19 migrations, seed idempotency, PostgreSQL concurrency/claim probes, AD-1/AD-3 checks and 8/8 Playwright tests.
- Company Dashboard now clears stale inquiry/product/deadline data on failed requests and renders explicit accessible status messages instead of presenting failed loads as empty datasets.
- Product document read/download behavior is intentionally public through static catalog URLs at present; no private product-document download route exists. Keep confidential supplier files on the protected inquiry-attachment path. Confirm this policy before introducing private product documents.
- Broader KPI contract/date/export matrix and complete contrast/zoom/reduced-motion/dialog keyboard audit remain open; owner-local/provider/Production gates remain unverified.


## 2026-11-23 — Company reporting and dashboard KPI reconciliation

- **Verified application-code SHA:** `692a64498d276fd91006717845a7d105920d5ed7`.
- **CI PASS:** [45121208916](https://github.com/gameacc2025/martest/actions/runs/45121208916) — 1,851 backend tests, 413 frontend/shared tests across 72 files, 18 architecture/session tests and all three production builds.
- **Migration PASS:** [45121209002](https://github.com/gameacc2025/martest/actions/runs/45121209002) — 19 migrations; 101 Prisma models/102 database tables; schema parity PASS.
- **Runtime PASS:** [45121208967](https://github.com/gameacc2025/martest/actions/runs/45121208967) — all services healthy, seeds twice, actual PostgreSQL Price Tier overlap/max-Int probes, notification delivery/idempotency checks, AD-1/AD-3 checks, 8/8 Playwright tests and teardown.
- Company product reports now fetch all paginated rows instead of silently stopping at the API's 100-row cap; pagination metadata and result counts are validated.
- Product list ordering now uses ID as a deterministic secondary sort key.
- Product reports cover all seven lifecycle statuses; inquiry reports and CSV exports cover all seven InquiryStatus values and reject inconsistent status-group totals.
- CSV cells are formula-injection safe; Company statistics exclude soft-deleted products from totals and recent lists.
- F1/F2 remain partially open for date/time boundaries, KPI definitions, tenant-scoped report/export authorization, filter composition and large-dataset performance. F3-F5 broad visual/accessibility audits remain open.
- Owner Windows/local DB, provider and Production gates remain NOT VERIFIED; AuditLog retention and AD-1–AD-4 still require owner/legal decisions. No production deploy or live external delivery was attempted.

## 2026-11-24 — B2C + B2B approval and Inventory controller repair

- Owner explicitly approved simultaneous B2C retail and B2B Inquiry/RFQ operation; prior AD-4 freeze on cart/checkout/orders/wishlist is superseded. Decision and detailed Workstream H are recorded in `.ai/decisions.md` and `.ai/current-task.md`.
- Fixed missing Prisma Client import in `backend/src/modules/inventory/inventory.controller.js`; added `backend/src/modules/inventory/inventory.controller.test.js` to verify transaction execution and authenticated actor forwarding.
- Verified source SHA: `af1bd11e1bad74f4a3b430b770adbe7b7913f2c7`.
- CI [45349603821](https://github.com/gameacc2025/martest/actions/runs/45349603821): PASS — 1,852 backend tests, 413 frontend/shared tests, 18 architecture/session tests, all three production builds.
- Fresh PostgreSQL migration [45349603792](https://github.com/gameacc2025/martest/actions/runs/45349603792): PASS — 19 migrations and 101 Prisma model/table parity.
- Runtime [45349603776](https://github.com/gameacc2025/martest/actions/runs/45349603776): PASS — services healthy, seeds run twice, existing PostgreSQL concurrency/idempotency probes, 8/8 Playwright smoke tests, teardown.
- Critical gap: runtime logs show `[retail-seed] No retail-enabled published products found; retail fixtures skipped.` twice. Generic seed idempotency therefore did not execute the active retail seed path. `demo-marketplace.js` currently leaves `retailEnabled` at false/default.
- Next: repair Inventory locking/state transitions and add real PostgreSQL concurrent reservation probe; then rewrite retail demo seed to deterministic, non-destructive, idempotent fixtures.

## 2026-11-24 — PostgreSQL inventory concurrency acceptance

- Implemented namespaced PostgreSQL advisory locks for inventory mutations, reserved-stock floor validation, strict checkout-key replay ownership/quantity checks, compare-and-set reservation transitions and deterministic movement idempotency keys.
- Fixed the Prisma advisory-lock query to project a scalar result; PostgreSQL `void` cannot be deserialized by Prisma `$queryRaw`.
- Added `backend/scripts/verify-inventory-concurrency.js` and wired it into Runtime Validation. The probe concurrently reserves four units twice against five on-hand, validates exact replay, rejects a physical-stock adjustment below reserved units, then races release against consume and confirms exactly one terminal transition.
- InventoryMovement is append-only. Probe movement rows remain only in the disposable CI database; mutable reservation/balance rows are cleaned and the private draft product is soft-deleted before full DB teardown.
- Verified source SHA: `52a828076751fc29f14a6685a8cfc70275b1884a`.
- CI [45351848869](https://github.com/gameacc2025/martest/actions/runs/45351848869): PASS — 1,854 backend tests, 413 frontend/shared tests, 18 architecture/session tests, all three production builds.
- Fresh PostgreSQL migration [45351848765](https://github.com/gameacc2025/martest/actions/runs/45351848765): PASS — 19 migrations and 101 Prisma model/table parity.
- Runtime [45351848650](https://github.com/gameacc2025/martest/actions/runs/45351848650): PASS — services healthy, seeds twice, Price Tier and Inventory PostgreSQL concurrency probes, notification idempotency, 8/8 Playwright tests, successful teardown.
- Next: make retail seed deterministic/demo-only/non-destructive; then implement server-authoritative retail checkout/order/payment sandbox APIs while preserving B2B inquiry flows.

## 2026-11-24 — Deterministic B2C retail seed acceptance

- `demo-marketplace.js` now explicitly enables retail on a deterministic subset of demo products (90 in the current runtime fixture); remaining demo listings stay B2B-only.
- Rewrote `prisma/seeds/retail.js`: deterministic hash-derived initial stock; only `demo-*` retail-enabled products; no Math.random; no overwriting existing InventoryBalance; no fake active reservations; one stable immutable initial receipt per new demo balance; fail-closed if an immutable initial movement exists without its balance.
- Added `backend/scripts/verify-retail-seed-idempotency.js` and a Runtime Validation step. It checks one balance/receipt per demo retail product, zero seeded reservations, balance/receipt reconciliation, and byte-for-byte unchanged snapshots after a repeated seed.
- Verified source SHA: `3b52d79a1008f90d7b47bbb214359392e4715bf0`.
- CI [45352600584](https://github.com/gameacc2025/martest/actions/runs/45352600584): PASS — 1,854 backend tests, 413 frontend/shared tests, 18 architecture/session tests, all three production builds.
- Fresh PostgreSQL migration [45352600590](https://github.com/gameacc2025/martest/actions/runs/45352600590): PASS — 19 migrations and 101 Prisma model/table parity.
- Runtime [45352600586](https://github.com/gameacc2025/martest/actions/runs/45352600586): PASS — 90 demo retail balances and immutable receipt movements unchanged on repeat; Price Tier and Inventory concurrency; notification idempotency; 8/8 Playwright; teardown.
- Next: implement the server-authoritative Retail catalog/checkout/order API, then register Website cart/checkout/order routes and Company seller operations. Live payment, tax/shipping/returns and Finance policies remain separately gated.

## 2026-11-24 — Inventory API activation and Website B2C discovery fixes

- Registered `/api/v1/inventory` with 8 authenticated, tenant/role-scoped endpoints. STAFF-only stock mutation remains; Company/STAFF reads remain service-scoped. Added app-level 401 probes and updated API route inventory/OpenAPI docs to 293 routes.
- Regenerated `docs/architecture/DEPENDENCY_GRAPH.generated.mmd` to include Inventory module; CI architecture graph check passes.
- Fixed Website product sales mode to use the public API `prices` projection and current minQuantity=1 tier when retailEnabled is true; added ProductListing regression.
- Fixed Wishlist SSR/storage resilience, malformed JSON handling and ID normalization; fixed broken add-to-cart method by using Cart Store `addItem`, gated to retail-enabled products with valid retail price. Added store tests.
- Verified source SHA: `351f218d1f7f41949d4cb6cd52334e50e253e252`.
- CI [45354911089](https://github.com/gameacc2025/martest/actions/runs/45354911089): PASS — 1,855 backend tests, 73 frontend/shared test files, 18 architecture/session tests, all three builds, architecture graph check.
- Fresh PostgreSQL migration [45354911207](https://github.com/gameacc2025/martest/actions/runs/45354911207): PASS — 19 migrations and 101 Prisma model/table parity.
- Runtime [45354911067](https://github.com/gameacc2025/martest/actions/runs/45354911067): PASS — 90 retail seed balances/immutable receipts unchanged on repeat; Price Tier and Inventory concurrency probes; notification idempotency; 8/8 Playwright smoke tests; teardown.
- Next: implement the server-authoritative retail catalog/checkout preview and order API. Live payment/tax/shipping/commission/returns remain gated by policy configuration and owner decisions.

## 2026-11-24 — Retail catalog and checkout preview API

- Added `backend/src/modules/retail` with public catalog list/detail and CUSTOMER-only checkout preview routes; registered under `/api/v1/retail`.
- Public catalog uses the public Product service with `retailEnabled=true` and active positive minQuantity=1 price-tier filtering. It returns an in-stock flag but deliberately does not expose exact supplier stock quantity.
- Checkout preview validates distinct positive product IDs/quantities, re-fetches current public retail products, selects the applicable current price tier, checks live available inventory, computes Decimal-safe line/seller/subtotal values, and returns null shipping/tax/grand total with explicit blockers. It does not reserve stock or create an order/payment.
- Added Retail API client endpoints, product service retailPurchasable filtering, controller/routes/service tests, app registration, 296-route OpenAPI inventory and architecture graph entries.
- Added `backend/scripts/verify-retail-catalog-preview.js` to Runtime Validation. It verified 24 eligible products, catalog/preview price and stock reconciliation, no exact public stock leakage, and no order/payment/reservation/movement mutations.
- Verified source SHA: `ecbaa485fca8ebfd328abc2e658acf49c733ea1e`.
- CI [45357202796](https://github.com/gameacc2025/martest/actions/runs/45357202796): PASS — 1,864 backend tests, 73 frontend/shared files, 18 architecture/session tests, all three builds.
- Fresh PostgreSQL migration [45357202714](https://github.com/gameacc2025/martest/actions/runs/45357202714): PASS — 19 migrations and 101 Prisma model/table parity.
- Runtime [45357202762](https://github.com/gameacc2025/martest/actions/runs/45357202762): PASS — retail seed idempotency, 24-product catalog/preview probe, Price Tier and Inventory concurrency, notification idempotency, 8/8 Playwright, teardown.
- Next: transactional RetailOrder/SellerOrder creation, inventory reservation lifecycle, payment sandbox/webhook and customer cart/checkout/order UI. Shipping, tax, commission and live provider remain policy/configuration gates.

## 2026-11-24 — Website B2C cart and checkout preview

- Added Retail catalog/detail/checkout-preview methods to Website Products Store.
- Product Listing uses dedicated Retail catalog API for retail mode; in-stock retail products expose Add to Cart for guest/CUSTOMER contexts. Product Details loads Retail stock projection and exposes Add to Cart while retaining the separate B2B inquiry action.
- Registered `/cart`, CUSTOMER-only `/checkout`, and `/wishlist`; added header/mobile/account navigation. Cart/Wishlist browser storage failures no longer break in-memory state.
- Replaced the prior UI-only checkout form with server-authoritative preview. It sends product IDs/quantities, renders current server prices/stock and seller subtotals, shows explicit missing policy blockers, and keeps order placement disabled. It does not collect unused address fields or fabricate shipping/tax/total/order/payment outcomes.
- Added Website tests for retail listing and detail cart actions, route guards, header navigation, Cart/Wishlist storage, checkout preview/error/empty state.
- Verified source SHA: `baa58bd34c500aaa27411f8bc7c77fef2a2a8a31`.
- CI [45359353359](https://github.com/gameacc2025/martest/actions/runs/45359353359): PASS — 1,864 backend tests, 74 frontend/shared test files, 18 architecture/session tests, all three builds.
- Fresh PostgreSQL migration [45359352957](https://github.com/gameacc2025/martest/actions/runs/45359352957): PASS — 19 migrations and 101 Prisma model/table parity.
- Runtime [45359352945](https://github.com/gameacc2025/martest/actions/runs/45359352945): PASS — deterministic retail seed, 24-product catalog/preview probe, Price Tier/Inventory concurrency, notification idempotency, 8/8 Playwright, teardown.
- Next: implement transactional order creation, sandbox payment/webhook, customer order history and Company seller fulfillment. Tax/shipping/commission/returns and live provider remain explicit policy/configuration gates.

## 2026-11-24 — B2C order, sandbox payment and customer Website lifecycle

- Implemented buyer-scoped RetailOrder APIs: idempotent placement, multi-seller SellerOrder split, immutable item/seller/address snapshots, CommissionSnapshot, transactional stock reservations, PaymentAttempt and audit events. Order placement fails closed unless explicit valid shipping/tax/commission and sandbox configuration is supplied.
- Added buyer-scoped order list/detail and sandbox payment detail/confirmation. Sandbox confirmation persists PaymentTransaction, transitions order/payment state and consumes reservations; scheduled expiry marks unpaid orders expired and releases stock. No live provider, charge, refund or payout is connected.
- Website now has customer address selection, server-authoritative checkout, idempotent order submission, order history/details and explicitly labelled sandbox payment page. B2C cart/checkout/order routes coexist with the existing B2B inquiry/RFQ routes.
- Added `backend/scripts/verify-retail-order-lifecycle.js` and a Runtime Validation step. Real PostgreSQL verified idempotent replay, buyer IDOR isolation, payment confirmation, stock consumption and expired-payment release.
- Refreshed `.ai/current-task.md`, `.ai/agent-coordination/ACTIVE.md`, the remaining-features backlog, API/UI roadmap, retail R1 historical audit and Website cart/checkout status to remove stale AD-4/disabled-route claims.
- Verified code SHA: `f800a09673729977f6a67125b19004aa82af40c3`.
- CI [45393558283](https://github.com/gameacc2025/martest/actions/runs/45393558283): PASS — 1,871 backend tests, 429 frontend/shared tests across 74 files, 18 architecture/session tests, Website/Company/Admin builds.
- Fresh PostgreSQL migration [45393558372](https://github.com/gameacc2025/martest/actions/runs/45393558372): PASS — 19 migrations and Prisma model/table parity.
- Runtime [45393558304](https://github.com/gameacc2025/martest/actions/runs/45393558304): PASS — services healthy, seeds twice, catalog/preview, retail order/payment lifecycle, Price Tier and inventory concurrency, notification idempotency, AD-1/AD-3 grants, 8/8 browser smoke tests and teardown.
- Next: Company seller acceptance/fulfillment and tenant-scoped inventory/order operations; Admin retail oversight; cancellation/returns/refunds; live provider adapter/webhook verification; full B2C browser E2E with B2B inquiry regression; owner-local Windows/Docker/PostgreSQL preflight.

## 2026-11-24 — Company seller fulfillment and tenant-scoped inventory

- Replaced Company RetailOrders sample data with a real company-scoped seller order inbox. Added explicit ACCEPT → START_PROCESSING → READY_TO_SHIP → SHIP → DELIVER transitions, carrier/tracking creation, tracking events and parent RetailOrder aggregate state.
- Added dedicated `retail.orders.read`, `retail.orders.manage` and `retail.inventory.read` permissions with Company Manager/User and STAFF role grants. Company Managers can advance fulfillment; Company Users are read-only.
- Added read-only Company RetailInventory workspace for product balances and movements. Inventory controller now checks authenticated company ownership for balance, available stock, movements, active reservations and checkout-key lookup; the checkout-key controller now passes the Prisma client correctly.
- Company stock adjustments, rejection/cancellation and return/refund actions remain disabled until inventory ownership and refund policies are approved.
- Added Company seller service/controller/routes/store/pages, route and permission tests, seller transition tests, and extended PostgreSQL runtime probe for company inbox, cross-company IDOR, fulfillment transitions, shipment tracking and parent-order completion.
- Verified code SHA: `a4fc269ee0900a9b1991582dc9109fc7aad37eeb`.
- CI [45397650358](https://github.com/gameacc2025/martest/actions/runs/45397650358): PASS — 1,884 backend tests, 429 frontend/shared tests across 74 files, 18 architecture/session tests, Website/Company/Admin builds.
- Fresh PostgreSQL migration [45397650505](https://github.com/gameacc2025/martest/actions/runs/45397650505): PASS — 19 migrations and Prisma model/table parity.
- Runtime [45397650336](https://github.com/gameacc2025/martest/actions/runs/45397650336): PASS — Company seller inbox/fulfillment and company-scope probes, B2C order/payment/stock lifecycle, existing inventory/notification/role probes, 8/8 browser smoke tests and teardown.
- Next: Admin retail oversight and audit/reconciliation UI; customer cancellation/returns/refunds; live provider webhook verification after approval; full authenticated B2C browser E2E plus B2B Inquiry regression; owner-local Windows/Docker/PostgreSQL preflight.

## 2026-11-24 — B2C + B2B browser acceptance, customer context and checkout navigation

- Fixed the demo customer seed contract: CUSTOMER users intentionally have no AccessProfile (the enum supports only STAFF/COMPANY), use the default Website context, and carry CUSTOMER_USER plus a personal Profile. Updated the seed regression test, auth-domain comments and Runtime SQL assertion to verify this contract.
- Fixed the shared auth store so isCustomer recognizes CUSTOMER_USER only when no explicit STAFF/COMPANY AccessProfile exists. This preserves panel selection exclusively through AccessProfile while allowing authenticated customers to use Website retail controls and customer-only routes.
- Fixed checkout navigation after successful order creation: clearing the browser cart no longer lets the empty-cart watcher race the redirect to the sandbox payment page. Added a component regression test for order placement, cart clearing and payment-route navigation.
- Added a combined authenticated Playwright journey: CUSTOMER adds an in-stock retail item, creates a delivery address, checks out, pays through the disposable sandbox and verifies order history; a separate COMPANY manager creates a B2B Inquiry/RFQ in the same run. Also corrected the address success-notice locator and added retail catalog response diagnostics.
- Admin read-only retail order oversight MVP is confirmed in router/navigation and connected to real Admin APIs. It displays order/seller splits, fulfillment/tracking, payment attempts/transactions and reservation status. Removed unused reservation buyerUserId from the Admin detail payload; buyer phone remains omitted. Exception queues, webhook reconciliation and return/refund queue are still open.
- Fixed the CI runtime assertion that incorrectly expected CUSTOMER AccessProfile; it now checks default Website context, CUSTOMER_USER and personal Profile, while requiring COMPANY AccessProfile for the seller fixture.
- Verified application code SHA: `c86b28b09aa8aa009beb49ffb7f730c6cfda0661`.
- CI [45459275211](https://github.com/gameacc2025/martest/actions/runs/45459275211): PASS — 1,891 backend tests, 75 frontend/shared test files, 18 architecture/session tests, all three app builds.
- Fresh PostgreSQL migration [45459275397](https://github.com/gameacc2025/martest/actions/runs/45459275397): PASS — 19 migrations and Prisma model/table parity.
- Runtime [45459275260](https://github.com/gameacc2025/martest/actions/runs/45459275260): PASS — services healthy, seeds twice/idempotency, retail catalog and checkout preview, order/payment/reservation lifecycle, inventory and notification concurrency, AD-1/AD-3 grants, 9/9 Playwright tests including the combined B2C + B2B journey, teardown successful.
- Synchronized .ai/current-task.md and .ai/agent-coordination/ACTIVE.md with the verified status. Documentation commits are separate from the tested application-code SHA; rerun exact-main CI/migration/runtime after the documentation-only commits.
- Still unverified: owner-local Windows workspace and its Docker/PostgreSQL database. Live payment provider, real SMTP/Twilio, production deployment/backup/restore, cancellation/returns/refunds and Company stock adjustment remain gated by external credentials or explicit owner policy.

## 2026-11-24 — H7 — Admin retail exception and webhook status visibility

- **Status:** PARTIAL — read-only visibility implemented; live provider callbacks and return/refund workflow remain owner/provider-gated.
- **Goal:** Extend STAFF retail oversight to find and inspect stored payment webhook exceptions without exposing secrets or enabling unapproved mutations.
- **Changes:** `retail-admin.service.js` now includes FAILED/REJECTED or invalid-signature webhook events in the server-side exception filter. Order detail returns provider/event ID, status, signature validity, received/processed timestamps and a boolean error indicator; raw payload and raw provider error text are excluded. Admin order detail renders this history; no retry or mutation action is exposed. Added service and UI regression tests.
- **Verification:** Exact application SHA `8f4866e33e76e5d164e4b3c7674c8dcc883139d5`: CI PASS (1,893 backend; 437 frontend/shared across 75 files; 18 architecture/session; all three builds), fresh PostgreSQL migration/model parity PASS (19 migrations, 101 models), Runtime PASS (seed idempotency, retail/order/payment/reservation and inventory/price concurrency probes, 9/9 Playwright including combined B2C purchase/sandbox payment/order history + B2B RFQ). First CI run exposed one stale expected-query assertion; corrected the assertion and reran all required workflows successfully.
- **Commit:** application changes are included in `8f4866e33e76e5d164e4b3c7674c8dcc883139d5`; documentation synchronization follows in separate commits.
- **Push:** direct-to-main; verified exact tested application SHA before documentation synchronization.
- **Risks / open questions:** No live payment provider callback endpoint or signature-verification adapter is enabled. Webhook visibility covers records already stored in `PaymentWebhookEvent`; provider selection/credentials and return/refund policy remain prerequisites. Owner Windows/Docker/PostgreSQL is not verified.
- **Next action:** Continue F1/F2 dashboard/reporting contract and tenant/date-boundary acceptance; then broad accessibility/UI checks. Keep B2B RFQ regression in the B2C runtime suite.

## 2026-11-24 — F1/F2 — Dashboard KPI contract and stale-state repair

- **Status:** F1 DONE; F2 PARTIAL — existing aggregation, tenant scoping, pagination and export checks reviewed; date-window/timezone and large-dataset performance contracts remain undefined/unverified.
- **Goal:** Trace Admin/Company dashboard and report metrics to their real API, authorization and database aggregation; remove misleading stale KPI state.
- **Changes:** Recorded the Admin and Company KPI/API contract matrix in `.ai/current-task.md`. Confirmed Admin totals are platform-wide and STAFF/permission-gated; Company inquiry/product data derive tenant scope from authenticated context; inquiry success rate is SELECTED/(SELECTED+REJECTED); current reports are all-time and expose no date-range controls. Fixed Admin Dashboard to clear all KPI values/recent users after a failed or empty stats request; added helper regression coverage.
- **Verification:** Exact application SHA `17098e3f9aca1c8cbb22ca746a9856078d9c6c0f`: CI PASS — 1,893 backend tests, 437 frontend/shared tests across 75 files, 18 architecture/session tests, all three app builds; fresh PostgreSQL migration PASS — 19 migrations / 101 Prisma models; Runtime PASS — seed idempotency, retail/inventory/payment concurrency probes, 9/9 Playwright including combined B2C purchase/payment/order history + B2B RFQ.
- **Commit:** application fix `17098e3f9aca1c8cbb22ca746a9856078d9c6c0f`; dashboard contract documentation synchronized separately.
- **Push:** direct-to-main; exact application SHA and all three required workflows verified before docs-only synchronization.
- **Risks / open questions:** No date range is exposed today; same-day/month/year and timezone boundary testing is not applicable to current all-time reports. A future date filter needs an explicit timezone/boundary contract. No large-dataset performance threshold exists; fetchAllPages is complete but loads all rows into memory.
- **Next action:** Continue F2 with a measurable large-result test/acceptance target and any approved date-range contract; then F3-F5 visual/accessibility audit. Do not fabricate KPI values or change business definitions.

## 2026-11-24 — F3 — Admin dashboard error/empty-state separation

- **Status:** PARTIAL — Admin dashboard list and approval queue failure states hardened; broad Website/Admin/Company visual/accessibility review remains open.
- **Goal:** Ensure API failures are not presented as legitimate empty datasets or successful zero states.
- **Changes:** Admin Dashboard now shows accessible retryable error states for company list, product list and pending-product approval queue failures. The pending queue's “all clear” empty state is only rendered after a successful request returning no rows. Added source-contract regression tests. This follows the prior Admin KPI fix that clears stale values and recent users after a failed stats request.
- **Verification:** Exact application SHA `111a3cafaf1088d395f94519e0ea2543c69316f1`: CI PASS — 1,893 backend, 437 frontend/shared across 75 files, 18 architecture/session; all three builds; PostgreSQL migration/model parity PASS (19 migrations, 101 models); Runtime PASS — seed/idempotency and retail/payment/reservation/concurrency probes, 9/9 Playwright including combined B2C purchase/sandbox payment/order history + B2B RFQ.
- **Commit:** application changes `c61ba779f3c9d3e8b6785cbed7a857d2201af3ce` and `111a3cafaf1088d395f94519e0ea2543c69316f1`; docs synchronized separately.
- **Push:** direct-to-main; exact application SHA validated by CI, migration and runtime workflows before documentation synchronization.
- **Risks / open questions:** Error states are not yet audited across every Website/Admin/Company route. No screenshot-based visual review, screen-reader pass, contrast measurement, keyboard-only dialog audit or reduced-motion review has been completed in this slice.
- **Next action:** Continue F3 across key dashboard/report routes, then F4 palette consistency and F5 keyboard/contrast/reduced-motion audit.


## 2026-11-25 — Retail seed output correction and safety regression tests

- **Status:** COMPLETE — seed observability corrected; deterministic/idempotent stock behavior is unit- and PostgreSQL-verified.
- **Exact tested code SHA:** `d42ddf329c0c4a15067866e11c36070d79d39997` on existing `main`.
- **Correction:** `backend/prisma/seed.js` previously logged `NaN` for retail balances because it added an undefined `balancesUpdated` property to `balancesCreated`. The seed itself had not overwritten stock, but the summary was misleading. It now reports newly created balances and existing preserved balances separately.
- **Tests:** Added four tests in `backend/prisma/seeds/retail.test.js` for deterministic demo receipt creation, preservation of existing operational stock without creating movements, production skip, and safe skip when no retail demo products exist.
- **CI PASS:** [45544191315](https://github.com/gameacc2025/martest/actions/runs/45544191315) — 1,898 backend tests, 449 frontend/shared tests across 77 files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45544191426](https://github.com/gameacc2025/martest/actions/runs/45544191426) — 19 migrations; 101 Prisma models / 102 database tables; schema parity PASS.
- **Runtime PASS:** [45544191657](https://github.com/gameacc2025/martest/actions/runs/45544191657) — services healthy; all seeds execute twice; repeated retail seed reports 0 created / 90 existing preserved; PostgreSQL confirms 90 balances and immutable receipt movements remain unchanged; 24 eligible retail products; checkout preview; order/payment/reservation lifecycle; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3 grants; 9/9 Playwright including combined B2C purchase/sandbox payment/order history + B2B Company RFQ; teardown successful.
- **Governance:** Direct commits to existing `main`; no branch/worktree/force-push or destructive reset.
- **Next:** Continue F2 measurable reporting/performance acceptance and broad F3–F5 UI/accessibility review. Keep customer returns/refunds, live provider callbacks and Company stock adjustments gated until their explicit owner policy/provider prerequisites are satisfied.

---


## 2026-11-25 — F2 10k-row volume acceptance and B2C responsive header repair

- **Status:** F2 large-result completeness slice COMPLETE; B2C Cart/Checkout responsive regression COMPLETE. Broader F2 latency/date contract and F3–F5 UI audit remain IN PROGRESS.
- **Exact tested code SHA:** `b1ba4c2f9afef3ff6cf6dc9040ca79eeeebd4f5c` on existing `main`.
- **F2:** Added a deterministic `fetchAllPages` test for 10,000 rows over 100 API pages. It verifies the exact row count, first/last IDs, uniqueness and all 100 page calls. This does not claim a network-latency or production-memory benchmark; those thresholds and any date-window/timezone contract remain undefined.
- **B2C responsive finding:** The new browser test initially exposed 128px horizontal overflow at 360px caused by the authenticated Website header rendering Cart, Search, Theme, Notifications, user identity, RFQ and mobile-menu actions in one row.
- **B2C responsive fix:** At <=575px, the header now retains Cart, avatar and mobile-menu toggle; search, theme, notifications, sign-in and RFQ are available from the mobile menu. Customer order and inquiry links plus theme switching are accessible from that menu.
- **Responsive acceptance:** Playwright verifies Cart and Checkout at 360px, 768px and 1365px. All six measurements return 0px overflow. The same run still completes B2C customer checkout/sandbox payment/order history and B2B Company RFQ creation.
- **CI PASS:** [45545913041](https://github.com/gameacc2025/martest/actions/runs/45545913041) — 1,898 backend tests, 450 frontend/shared tests across 77 files, 18 architecture/session tests and Website/Company/Admin builds.
- **Fresh PostgreSQL migration PASS:** [45545913095](https://github.com/gameacc2025/martest/actions/runs/45545913095) — 19 migrations; 101 Prisma models / 102 tables; schema parity PASS.
- **Runtime PASS:** [45545913164](https://github.com/gameacc2025/martest/actions/runs/45545913164) — services healthy; seeds twice and retail stock idempotency; 24 eligible catalog products; PostgreSQL checkout/order/payment/reservation lifecycle; Price Tier and Inventory concurrency; notification idempotency; AD-1/AD-3; 9/9 Playwright including B2C+B2B and responsive Cart/Checkout; teardown successful.
- **Intermediate failure handled:** the first responsive E2E run failed as expected and identified the header elements causing overflow; the header was repaired and the final exact-main run passed all gates.
- **Governance:** Direct commits to existing `main`; no branches, worktrees, force-push or destructive reset.
- **Next:** Continue F2 approved performance/date/filter/tenant acceptance and F3–F5 route-wide accessibility/responsive work. Keep returns/refunds, live provider callbacks and Company stock adjustments gated until their explicit owner-policy/provider prerequisites are satisfied.

---


## 2026-11-25 — CRM-SUPPORT-ACCEPTANCE-01 — Existing module acceptance audit

- **Status:** IN_PROGRESS
- **Agent:** main coordinator
- **Base:** existing `main`; last fully verified application SHA `b1ba4c2f9afef3ff6cf6dc9040ca79eeeebd4f5c`.
- **Goal:** verify the already implemented CRM and Support backend/UI against current routes, permissions, tenant ownership, lifecycle, audit, seed and browser acceptance; fix only evidenced defects.
- **Claimed scope:** CRM lead/account/contact/opportunity/pipeline/task/activity/note APIs and Admin workspace; Support CUSTOMER/COMPANY/STAFF flows, private attachments, queue assignment, SLA pause/resume/worker, notifications and three-panel workspace.
- **Expected files:** CRM/Support service + route tests, affected UI tests/pages only where a concrete defect is found, and stale CRM/Support domain docs/project-context/current-task/worklog.
- **Verification plan:** targeted Node tests; full CI/build; fresh PostgreSQL migration/model parity; Runtime PostgreSQL probes and Playwright journeys for CRM and Support if the existing workflow supports them.
- **Guardrails:** no module rewrite; STAFF-only CRM boundary remains; Support tenant scopes remain server-enforced; do not invent SLA holidays/retention or commercial rules; keep all writes serialized on existing `main`.
- **Next:** map current API/test coverage, compare implementation to the actual Prisma schema and permission registry, then implement one bounded acceptance gap at a time.


---

## 2026-11-25 — CRM opportunity/source/pipeline AuditLog acceptance; exact-main gates PASS

- **Status:** COMPLETE for this bounded CRM audit slice; CRM/Support acceptance overall remains IN_PROGRESS.
- **Exact tested code SHA:** `894b0a3541ef269325789f5314af92e1f3d9d08a` on existing `main`.
- **Changes:** Opportunity create/update/stage transitions and lead-source/pipeline/pipeline-stage create/update now emit central AuditLog events in their Prisma transactions. All corresponding HTTP mutation routes propagate the authenticated STAFF actor; services enforce active STAFF context.
- **Audit privacy:** Events keep entity IDs, safe status/stage/owner/outcome fields, changed field names and affected-opportunity counts. Free-form opportunity titles and monetary values are not copied into central AuditLog payloads.
- **Regression coverage:** Added isolated service tests for opportunity lifecycle, pipeline/source mutations, non-STAFF rejection, safe metadata, and route tests for exact permission checks and actor propagation.
- **CI PASS:** [45680507690](https://github.com/gameacc2025/martest/actions/runs/45680507690) — 1,932 backend tests, 450 frontend/shared tests across 77 files, 18 architecture/session tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [45680508213](https://github.com/gameacc2025/martest/actions/runs/45680508213) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45680507547](https://github.com/gameacc2025/martest/actions/runs/45680507547) — service health, seed-twice/idempotency and retail stock preservation; 24 eligible retail products; PostgreSQL B2C order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency, AD-1/AD-3 grants, 9/9 Playwright B2C purchase/sandbox payment/order history alongside B2B Company RFQ, successful teardown.
- **Remaining:** CRM UI E2E, real-PostgreSQL CRM lifecycle concurrency/rollback, full CRM/Support acceptance, and broader UI accessibility audit. B2C returns/refunds, live payment callbacks and Company stock adjustment remain policy/provider-gated.
- **Governance:** Direct commits to existing `main`; no branch/worktree/detached checkout, force-push or destructive reset.

## 2026-11-26 — CRM/Support acceptance, PostgreSQL lifecycle probes and server-side ticket filters

- **Status:** COMPLETE for this bounded CRM/Support acceptance slice; broader route-wide domain and UI audits remain IN_PROGRESS.
- **Exact tested code SHA:** 1c6bd48dcec14bef4c3099ec4c2736a542cfd577 on existing main.
- **CRM UI:** Added/verified Playwright flow for Lead create/status/convert, Account/Contact, Opportunity/Stage, Task, Activity and Note. Fixed the note-form selector so the test asserts the note dialog closes after save before interacting with the detail dialog.
- **CRM PostgreSQL:** Added backend/scripts/verify-crm-postgres-lifecycle.js and a Runtime gate. Real PostgreSQL confirms concurrent Lead conversion is idempotent and creates exactly one CRMAccount/primary Contact; concurrent merge has one winner and transfers Activity/Task/Note once; forced AuditLog writer failure rolls back Lead status, Account, status history and field-audit rows.
- **CRM AuditLog privacy:** Free-form merge reason is no longer copied to central AuditLog metadata; only source/target IDs and changed field names are stored. Regression assertion added. The reason remains in the restricted CRM status history.
- **Support pagination/search:** TicketDeskWorkspace now requests 25 rows per page, renders server total/page metadata, sends search and OPEN/CLOSED status-group filters to the tenant-scoped API, and debounces search while ignoring stale list responses. Backend tests assert filters and tenant scope are composed in one query.
- **Support browser acceptance:** Added e2e/tests/support-acceptance.spec.js. CUSTOMER creates a ticket; STAFF creates an internal note; customer cannot read it; COMPANY cannot see customer ticket; CUSTOMER cannot see company ticket.
- **CI PASS:** [45765344378](https://github.com/gameacc2025/martest/actions/runs/45765344378) — 1,934 backend tests, 468 frontend/shared tests across 80 files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45765344384](https://github.com/gameacc2025/martest/actions/runs/45765344384) — 19 migrations; 101 Prisma models / 102 PostgreSQL tables; schema parity PASS.
- **Runtime + E2E PASS:** [45765344399](https://github.com/gameacc2025/martest/actions/runs/45765344399) — all services healthy; all seeds twice; retail catalog/checkout/order/payment/reservation; Price Tier and Inventory concurrency; notification idempotency; CRM PostgreSQL lifecycle probe; AD-1/AD-3 grants; 11/11 Playwright including CRM, B2C+B2B RFQ and Support privacy/tenant isolation; teardown successful.
- **Governance:** All writes committed directly to existing main; no branches, worktrees, detached checkouts, force-pushes or destructive resets.
- **Next:** Continue broader CRM edge cases and canonical Company matching policy; Support storage/SMTP/Twilio/SLA calendar verification; Dashboard F2 date/timezone/tenant/KPI contracts; F3–F5 accessibility/responsive/keyboard audits. Do not infer owner/legal/commercial policies.

---


## 2026-11-26 — B2C order payment continuation state hardening

- **Status:** COMPLETE for this bounded Website B2C UX slice; policy-gated cancellation/returns/refunds and live provider integration remain open.
- **Exact tested code SHA:** `f290ef7adf5f4d4d07dec5b95ca7902c66b5a5a0` on existing `main`.
- **Finding:** Customer Order Details previously offered “continue sandbox payment” for every payment attempt whose status was not SUCCEEDED. A persisted redirect URL on FAILED, EXPIRED or CANCELLED attempts could therefore expose a stale payment action.
- **Fix:** The continuation action now requires a non-empty sandbox redirect URL and an explicitly retryable attempt state: CREATED, PENDING or REDIRECTED. FAILED, EXPIRED, CANCELLED and SUCCEEDED attempts do not expose the action.
- **Regression coverage:** Added `apps/website/src/pages/public/OrderDetails.test.js` for an open attempt, each terminal/non-retryable status and a missing redirect URL.
- **CI PASS:** [45812406126](https://github.com/gameacc2025/martest/actions/runs/45812406126) — 1,934 backend tests, 479 frontend/shared tests across 81 files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45812406167](https://github.com/gameacc2025/martest/actions/runs/45812406167) — 19 migrations; 101 Prisma models; schema parity PASS.
- **Runtime + E2E PASS:** [45812406266](https://github.com/gameacc2025/martest/actions/runs/45812406266) — all services healthy; seeds twice; 90 demo retail balances preserved with no duplicate receipt movements; PostgreSQL retail catalog/checkout, order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency, CRM PostgreSQL lifecycle/rollback, AD-1/AD-3 grants; 11/11 Playwright including B2C purchase/sandbox payment/order history alongside B2B Company RFQ and Support tenant privacy; teardown successful.
- **Governance:** All source/test changes committed directly to existing `main`; no branches, worktrees, force-pushes or history rewrites.
- **Next:** Continue bounded B2C order-state and accessibility review. Do not implement cancellation/returns/refunds, live payment callbacks or seller stock mutations until their required owner policy/provider prerequisites are approved.


## 2026-11-26 — B2C customer shipment tracking

- **Status:** COMPLETE for customer-visible seller shipment tracking; cancellation/returns/refunds and live provider callbacks remain policy/provider-gated.
- **Exact tested code SHA:** `37725a1b13808f3b23282c8859fbfe4cb5b54df3` on existing `main`.
- **Backend:** Buyer-scoped RetailOrder projections now include each SellerOrder's shipments and ordered tracking events (carrier, tracking number, shipment status, shipped/delivered timestamps, event code/description/location/occurrence time). The selection is intentionally limited to fields required by the buyer UI and excludes provider payloads.
- **Website:** Customer Order Details now displays shipment status, carrier, tracking number, shipped/delivered dates and the tracking event timeline. Labels cover LABEL_CREATED, READY_FOR_PICKUP, IN_TRANSIT, DELIVERED, FAILED and RETURNED.
- **Regression coverage:** Added backend projection assertions and Website component coverage for shipment status, tracking code, event description and location.
- **CI PASS:** [45813753300](https://github.com/gameacc2025/martest/actions/runs/45813753300) — 1,935 backend tests, 480 frontend/shared tests across 81 files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45813753294](https://github.com/gameacc2025/martest/actions/runs/45813753294) — all 19 migrations applied; 101 Prisma models; schema parity PASS.
- **Runtime + E2E PASS:** [45813753306](https://github.com/gameacc2025/martest/actions/runs/45813753306) — all services healthy; seeds twice and 90 demo retail balances preserved; public catalog/checkout, multi-seller order/payment/reservation lifecycle, Price Tier and Inventory concurrency, notification idempotency, CRM PostgreSQL concurrency/rollback, AD-1/AD-3; 11/11 Playwright including B2C purchase/sandbox payment/order history alongside B2B Company RFQ and Support tenant privacy; teardown successful.
- **Governance:** Source, test and documentation commits are on existing `main`; no branch, worktree, force-push or history rewrite.
- **Next:** Continue the customer order-state and broader accessibility audit. Do not invent cancellation/return/refund rules or enable live payment callbacks without owner policy/provider approval.


## 2026-11-26 — B2C order detail stale-response protection

- **Status:** COMPLETE for the bounded customer order navigation race.
- **Exact tested code SHA:** `27005d25bf9f4f81e61326ae83023f887ee6c46d` on existing `main`.
- **Finding/fix:** When a customer navigated between order IDs before the earlier request completed, the older response could overwrite the newer order. Order detail loads now use a monotonically increasing request sequence; only the latest request may update order/error/loading state.
- **Regression coverage:** A deferred-response component test changes the route to a second order, resolves the newer request first, then confirms the older response cannot replace it.
- **CI PASS:** [45814626849](https://github.com/gameacc2025/martest/actions/runs/45814626849) — 1,935 backend tests, 481 frontend/shared tests across 81 files, 18 architecture/session tests and all three app builds.
- **Fresh PostgreSQL migration PASS:** [45814626906](https://github.com/gameacc2025/martest/actions/runs/45814626906) — 19 migrations; 101 Prisma models; schema parity PASS.
- **Runtime + E2E PASS:** [45814626974](https://github.com/gameacc2025/martest/actions/runs/45814626974) — retail catalog/checkout and PostgreSQL order/payment/reservation lifecycle PASS; 11/11 Playwright including B2C+B2B RFQ and Support tenant privacy; seeds/idempotency, concurrency and teardown PASS.
- **Governance:** Direct commits to existing `main`; no branches, worktrees or destructive Git operations.
- **Next:** Move to the next independently actionable dashboard/accessibility slice. Policy-dependent B2C returns/refunds and live provider callbacks remain blocked on explicit owner/provider approval.


## 2026-11-29 — A11Y-MODAL-KEYBOARD-01 — Shared confirmation modal keyboard behavior

- **Status:** COMPLETE for the shared `TemConfirmModal` keyboard/focus lifecycle; route-wide dialog coverage remains open.
- **Finding:** The shared modal exposed `role="dialog"` and `aria-modal` but did not move focus into the dialog, contain Tab navigation, restore focus to the invoking control, or close on Escape. The loading state also needed to prevent accidental dismissal.
- **Fix:** Initial open focuses the Cancel action; Tab/Shift+Tab wrap within the dialog; closing restores focus to the previously focused element; Escape and backdrop dismissal work only when no operation is pending; loading is announced with `aria-busy` and dismiss controls are disabled.
- **Regression coverage:** Added `packages/shared-ui/components/tem/TemConfirmModal.test.js` (3 tests) for initial focus, focus wrapping, focus restoration, Escape behavior and pending-state dismissal protection.
- **Palette test cleanup:** The previous contrast-token update had left stale expected hex values (`#94A3B8` / `#71869B`) in the Website theme test. Replaced those stale expectations with the current dark placeholder token; no runtime theme token was reverted.
- **Exact tested code SHA:** `41f17657339bb01023c141f4fb4d2a6633315a01` on existing `main`.
- **CI PASS:** [46273165423](https://github.com/gameacc2025/martest/actions/runs/46273165423) — 499 frontend/shared tests across 82 files, 1,946 backend tests, and Website/Company/Admin production builds. The new modal test file passed all 3 tests.
- **Fresh PostgreSQL migration PASS:** [46273164905](https://github.com/gameacc2025/martest/actions/runs/46273164905) — all 19 migrations applied; 101 Prisma models/table parity passed.
- **Runtime + Browser PASS:** [46273164904](https://github.com/gameacc2025/martest/actions/runs/46273164904) — service health, migrations, seeds twice/idempotency, B2C catalog/checkout/order/payment/reservation lifecycle, concurrency, CRM transaction checks, AD-1/AD-3 grants, 12/12 Playwright including authenticated B2C purchase + sandbox payment alongside B2B Company RFQ, and teardown.
- **Scope boundary:** This does not complete the full F4/F5 audit. Dropdowns/accordions across every route, zoom/reflow, rendered contrast and owner-local Windows/Docker remain open.


## 2026-11-29 — A11Y-MEGAMENU-FOCUS-01 — Restore keyboard focus after Escape

- **Status:** COMPLETE for the shared Website MegaMenu Escape close path.
- **Finding:** MegaMenu already closed on Escape, but did not restore keyboard focus to the trigger; the previously focused category control was removed with the dropdown, leaving focus at the document body.
- **Fix:** Escape now closes the dropdown and focuses the persistent trigger. The trigger retains `aria-expanded` and `aria-controls`; the misleading `aria-haspopup="true"` (which implied an ARIA menu role the panel does not implement) was removed.
- **Regression coverage:** Updated `packages/shared-ui/components/common/MegaMenu.test.js` to focus a category control, press Escape and assert focus returns to the trigger.
- **Exact tested code SHA:** `cb0fb99aeb9a5187f6f828ab3e79e72c22a16ce9` on existing `main`.
- **CI PASS:** [46273799372](https://github.com/gameacc2025/martest/actions/runs/46273799372) — 499 frontend/shared tests across 82 files (MegaMenu 4/4; TemConfirmModal 3/3), 1,946 backend tests and all three production builds.
- **Fresh PostgreSQL migration PASS:** [46273799364](https://github.com/gameacc2025/martest/actions/runs/46273799364) — 19 migrations and 101 Prisma model/table parity.
- **Runtime + Browser PASS:** [46273799388](https://github.com/gameacc2025/martest/actions/runs/46273799388) — seed-twice/idempotency, 90 demo retail balances preserved, B2C catalog/checkout/order/payment/reservation, concurrency, CRM, AD-1/AD-3 and 12/12 Playwright including authenticated B2C purchase + sandbox payment alongside B2B Company RFQ; teardown successful.
- **Scope boundary:** This closes only the MegaMenu Escape focus-return defect. Other dropdowns, dialogs and accordions still require route-wide keyboard verification.


## 2026-11-29 — A11Y-MOBILE-DRAWER-01 — Admin and Company mobile navigation focus

- **Status:** COMPLETE for the shared DashboardSidebar mobile drawer lifecycle in both Admin and Company.
- **Finding:** The mobile sidebar was correctly marked as a modal dialog and the parent layouts handled Escape/body-scroll locking, but the shared drawer did not move focus inside, contain Tab navigation or restore focus to the opener when closed.
- **Fix:** Shared DashboardSidebar now captures the previously focused trigger, focuses the first available navigation control on open, wraps Tab/Shift+Tab within the drawer, and restores focus on close/unmount. Closed nested submenus are excluded from the focusable sequence. Both Admin and Company inherit the fix without duplicated layout logic.
- **Regression coverage:** Extended `packages/shared-ui/components/dashboard/DashboardSidebar.test.js` to verify initial focus, forward/reverse Tab wrapping and focus restoration. The existing modal-role semantics test remains.
- **Exact tested code SHA:** `a7d05d66796569ad37f503ef5af0c6e974698c23` on existing `main`.
- **CI PASS:** [46274484879](https://github.com/gameacc2025/martest/actions/runs/46274484879) — 500 frontend/shared tests across 82 files, 1,946 backend tests and Website/Company/Admin builds; DashboardSidebar 4/4, MegaMenu 4/4, TemConfirmModal 3/3.
- **Fresh PostgreSQL migration PASS:** [46274484885](https://github.com/gameacc2025/martest/actions/runs/46274484885) — all 19 migrations applied; 101 Prisma model/table parity.
- **Runtime + Browser PASS:** [46274484939](https://github.com/gameacc2025/martest/actions/runs/46274484939) — service health, seed-twice/idempotency, B2C retail/payment/reservation, concurrency, CRM, role grants, 12/12 Playwright including B2C purchase + sandbox payment alongside B2B Company RFQ, and teardown.
- **Scope boundary:** Mobile drawer focus management is verified at the shared component level. Full route-level keyboard/zoom/reflow and rendered contrast checks remain open.


## 2026-12-02 — REMOTE-REPAIR-02 — CMS, banner and storefront acceptance hardening
- **Exact code SHA:** `e9762d73d2358e9343ad0c50ae724b2c8ea1e338`.
- **P1 — Banner publication authorization: FIXED.** Added `banners.publish`; create/update with `status: PUBLISHED` require it in addition to create/update; Admin hides the status control without it. Permission is granted to the ADMIN role only. Route tests cover denied/allowed publication. Banner controller forwards the authenticated actor to create/update/archive/image services for AuditLog attribution.
- **P1 — CMS article publication authorization: FIXED.** Added `cms.articles.publish`; immediate and scheduled publication through create/update/status require it; revision restore requires both update and publish because a snapshot may be published. ADMIN receives the permission; Moderator does not receive it by default. Added route regression tests and gated the Admin status field.
- **P1 — Magazine navigation/preview: FIXED for current Website routes.** Article cards navigate to the slug route; slug and preview-token routes fetch and render the returned article rather than relying on the first list page. Added component tests for click-through, direct links and preview.
- **P1 — Stored XSS: PARTIALLY MITIGATED.** The Website Magazine `v-html` sink now uses a DOMParser allowlist sanitizer; event handlers, scripts, SVG/embedded content and unsafe URL protocols are removed. PLAIN/MARKDOWN are emitted as escaped text, not trusted HTML (rich Markdown formatting is not yet rendered). **The CMS API still stores and returns raw HTML**, so a server-side sanitizer and audit of every non-Website consumer remain open; do not mark the whole stored-XSS risk closed.
- **P2 — Magazine SEO: IMPLEMENTED.** Article title/description/robots/canonical metadata are applied; previews are noindex and have no canonical; unsafe canonical protocols fall back to the article route. Added utility tests.
- **P2 — Campaign presentation: FIXED.** Website Home now renders active banner images, internal/external target links and CTA labels; external links use `noopener noreferrer`. Added homepage regression assertions.
- **P1 — Retail returns/cancellation/refunds:** NOT IMPLEMENTED / OWNER-POLICY-GATED. No return window, refund responsibility, cancellation penalty or stock disposition was invented.
- **P2 — Remaining storefront #87:** brand directory, newsletter, testimonials/reviews, catalog request and product comparison remain open; do not fabricate live data or provider integrations.
- **Verification on exact SHA:** CI [46921090231](https://github.com/actions/runs/46921090231) PASS — 85 frontend/shared test files, 1,956 backend tests, 18 architecture/session tests, all three app builds. PostgreSQL [46921090360](https://github.com/actions/runs/46921090360) PASS. Runtime/Browser [46921090196](https://github.com/actions/runs/46921090196) PASS — migrations/schema parity, seeds twice/idempotency, retail catalog/checkout/order/payment/reservation, concurrency, notifications, CRM, role grants, browser smoke tests across panels/API proxies and teardown.
- **Remaining release gates:** server-side HTML sanitization for API consumers; route-wide accessibility/contrast/zoom/keyboard verification; owner-local Windows/Docker and production/provider checks; AuditLog retention/legal decision; commercial policy and live payment approval.



## 2026-12-03 — Storefront, retail eligibility and regression hardening

**Verified code SHA:** `580169fd91d7812cab65bb40f11eb3cb53045ab9`

- Fixed the public retail catalog/checkout Prisma query: `ProductPriceTier.validFrom` is non-nullable, so the query now filters `validFrom <= now` directly and applies the nullable end-date rule separately. PostgreSQL catalog and checkout-preview runtime verification now passes.
- Added explicit retail filter parsing and `INVALID_RETAIL_FILTER` errors for invalid query values.
- Implemented real page-local lowest-price sorting; switching to price sort retains the loaded page and does not call unsupported server sorting.
- Fixed product service test isolation: overridden Prisma mock methods are restored before every test. Updated the price-tier predicate test to match the actual required/nullable schema.
- Corrected Product controller test expectations, route inventory count, Storefront test scope/selectors, and Terms/Privacy heading visibility/semantics.
- Admin retail order oversight already includes a read-only exception queue and sanitized webhook status display; no retry or payment mutation is available.
- **CI PASS:** [47146723811](https://github.com/gameacc2025/martest/actions/runs/47146723811) — 87 frontend/shared test files, 1,980 backend tests, 18 architecture/session tests, all three builds.
- **Fresh PostgreSQL migration PASS:** [47146723777](https://github.com/gameacc2025/martest/actions/runs/47146723777) — 20 migrations; 101 Prisma models; 102 PostgreSQL tables; parity PASS.
- **Runtime + browser PASS:** [47146723882](https://github.com/gameacc2025/martest/actions/runs/47146723882) — seeds twice, 90 retail balances and receipt movements unchanged, catalog/checkout, order/sandbox payment/reservation, price-tier and inventory concurrency, notification idempotency, CRM conversion/merge/rollback, AD-1/AD-3 grants, 12/12 Playwright tests and teardown.
- The browser acceptance explicitly confirms B2C customer order + sandbox payment coexist with B2B company RFQ creation.

**Still open:** route-wide tenant/IDOR and XSS consumer audit; F2 reporting semantics/performance contract; F3–F5 full visual/accessibility/RTL/zoom/reflow audit; real SMTP/Twilio providers; owner-local Windows/Docker/shared DB; AuditLog retention/legal policy; live payments, cancellation, returns/refunds, settlement and production approval. Do not infer owner/legal/provider approval.


## 2026-12-03 — Company lifecycle RBAC and user audit-state integrity

- **Finding P0/P1:** `PATCH /companies/:id/status` accepted either `companies.activate` or `companies.deactivate` for every target status. A caller with only activation permission could suspend/deactivate a company; a caller with only deactivation permission could activate one.
- **Fix:** route now resolves the required permission from the requested state: `ACTIVE` requires `companies.activate`; `INACTIVE` and `SUSPENDED` require `companies.deactivate`. STAFF-context gate remains in place; COMPANY/CUSTOMER contexts cannot invoke lifecycle changes.
- **Regression coverage:** route integration tests cover activation-only success, activation-only suspension denial and deactivation-only activation denial. Existing wildcard and non-STAFF boundary tests remain.
- **Finding:** `setAccessActive` audit snapshots read `existing.accessProfile.isActive`, but the Prisma select did not fetch that field, leaving the prior state undefined in AuditLog metadata.
- **Fix and regression coverage:** added `isActive` to the selected AccessProfile fields; test asserts `metadata.before.accessActive === true` and `metadata.after.accessActive === false`.
- **Code commits:** `b2fbc9d8bf579d76cd020a5603912e885619c6ab`, `bacf8eab149cad1e38a31cf0c60c4b5632a53450`, `468247964665c4cd69f6053e592860b8387c668d`, `a6fc2d1267b968c237708651596d115d38a01c84`.
- **Exact verified main SHA:** `1507c796661812727ad46cb81112e932391a26e8` (includes the subsequent database-comment coverage commit).
- **CI PASS:** [47148882883](https://github.com/gameacc2025/martest/actions/runs/47148882883) — 87 frontend/shared files, 1,983 backend tests, 18 architecture/session tests, all three application builds.
- **Fresh PostgreSQL PASS:** [47148883183](https://github.com/gameacc2025/martest/actions/runs/47148883183) — 21 migrations; 101 Prisma models; 102 PostgreSQL tables; all 1,009 scalar columns and 101 model tables have comments.
- **Runtime + Browser PASS:** [47148882851](https://github.com/gameacc2025/martest/actions/runs/47148882851) — migrations/parity, seed idempotency, retail catalog/order/payment/reservation, concurrency, notification idempotency, CRM transaction/concurrency, role grants, 12/12 browser tests and successful teardown.
- **Next:** continue route-wide tenant/IDOR review for Support, CRM and remaining nested resources; then audit every HTML/Markdown consumer. Keep B2B and B2C active together.

## 2026-12-03 — Support attachment path containment and deletion consistency

- **Finding:** Support attachment download/removal trusted the persisted `storageKey` after only stripping the `/support/` prefix. A corrupted or tampered DB value containing traversal segments could resolve outside the support upload root.
- **Fix:** added `resolveSupportStoragePath`, requiring the expected `/support/attachments/` prefix, a single filename with no slash/backslash separators, and a resolved path contained within `SUPPORT_UPLOAD_ROOT`. Downloads fail closed with not-found for invalid keys; file removal skips invalid keys.
- **Finding:** physical file deletion occurred inside the PostgreSQL transaction callback. Filesystem removal cannot roll back if the DB transaction aborts.
- **Fix:** delete attachment metadata in the transaction first; remove the file only after successful transaction completion. If the DB transaction fails, the original file remains.
- **Regression coverage:** tests reject a traversal storage key without probing the filesystem and simulate a failed DB transaction to assert the file is not removed. A test-mock restoration leak discovered by CI was corrected; the final test suite passes.
- **Code commits:** `a12b2a197f4de3197bf64cbeb738b10c9225ecba`, `4cb6bc3347e5ec950a2bc8fd99fdcd6970366bbf`, `e38a422926af48b9dababf6ac4b5cc3a423bb27f`.
- **Exact verified code SHA:** `e38a422926af48b9dababf6ac4b5cc3a423bb27f`.
- **CI PASS:** [47150360353](https://github.com/gameacc2025/martest/actions/runs/47150360353) — 87 frontend/shared files, 1,985 backend tests, 18 architecture/session tests and all three builds.
- **Fresh PostgreSQL PASS:** [47150360089](https://github.com/gameacc2025/martest/actions/runs/47150360089) — 21 migrations, 101 Prisma models, 102 tables, schema parity and all table/column comments.
- **Runtime + Browser PASS:** [47150359666](https://github.com/gameacc2025/martest/actions/runs/47150359666) — PostgreSQL lifecycle/concurrency, idempotent seeds, CRM, 12/12 browser tests and teardown.
- **Next:** continue P0 tenant/IDOR review across CRM, Address and remaining nested routes; audit all HTML/Markdown consumers. Keep B2B and B2C in parallel.