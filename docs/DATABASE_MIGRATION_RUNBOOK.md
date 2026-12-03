# Database Migration Runbook — Current PostgreSQL/Prisma State

**Updated:** 2026-12-03  
**Baseline:** `20261106000000_init`  
**Prisma:** 7.10.1  
**PostgreSQL:** 18.4  
**Policy:** forward-only migrations; never edit an applied migration or use `prisma db push` as a substitute.

## Latest verified state

- **Application SHA:** `e38a422926af48b9dababf6ac4b5cc3a423bb27f`.
- **CI** [47150360353](https://github.com/gameacc2025/martest/actions/runs/47150360353): PASS — 87 frontend/shared test files, 1,985 backend tests, 18 architecture/session tests and all three builds.
- **Fresh PostgreSQL migration validation** [47150360089](https://github.com/gameacc2025/martest/actions/runs/47150360089): PASS — all 21 migrations; 101 Prisma models; 102 database tables; schema parity; all 101 table comments and 1,009 scalar-column comments.
- **Runtime Validation** [47150359666](https://github.com/gameacc2025/martest/actions/runs/47150359666): PASS — seed twice, 90 retail balances and immutable receipt movements unchanged, catalog/checkout, order/sandbox-payment/reservation lifecycle, price-tier/inventory concurrency, notification idempotency, CRM transaction/concurrency, AD-1/AD-3 grants and 12/12 browser tests.
- These checks use disposable GitHub-hosted PostgreSQL/Docker. They do not prove that an owner-local Windows/Docker/shared/production database has been upgraded.

## 1. Complete migration inventory

All entries are ordered by directory timestamp. The new final migration only adds PostgreSQL descriptions; it does not alter data or table/column structure.

| # | Migration | Purpose |
|---:|---|---|
| 0 | `20261106000000_init` | Existing marketplace baseline |
| 1 | `20261108000100_auth_audit` | Auth challenge and AuditLog |
| 2 | `20261108000200_support` | Support queues, tickets, messages, attachments, assignments and SLA |
| 3 | `20261108000300_cms` | Articles, categories, tags, revisions and media |
| 4 | `20261108000400_crm` | CRM accounts, contacts, leads, pipelines, opportunities and activities |
| 5 | `20261108000500_retail` | Inventory, retail orders, payments, shipping and returns schema |
| 6 | `20261108000600_finance` | Ledger, commissions, seller payables, settlement and invoices |
| 7 | `20261108000700_database_comments` | PostgreSQL comments for the original 97 tables/962 columns |
| 8 | `20261109000100_add_device_metadata_to_refresh_token` | Refresh-token device metadata and last-used timestamp |
| 9 | `20261113000100_restore_cms_faq_pages` | FAQ and static Page restoration |
| 10 | `20261113000200_audit_severity` | AuditLog severity |
| 11 | `20261113000300_add_login_mfa_challenge_purpose` | LOGIN_MFA enum value |
| 12 | `20261118000100_complete_cms_crm_tables` | Forward repair for Faq, Page, LeadStatusHistory and CRMFieldAudit; indexes, FKs and comments |
| 13 | `20261118000200_support_ticket_sla_policy_relation` | Applied SLA policy reference on SupportTicket |
| 14 | `20261118000300_audit_log_prevent_truncate` | Prevent AuditLog TRUNCATE |
| 15 | `20261119000100_user_contact_verification_timestamps` | Phone/email verification timestamps |
| 16 | `20261121000100_price_tier_exclusion_constraint` | Prevent overlapping price-tier quantity ranges |
| 17 | `20261122000100_fix_price_tier_unbounded_range` | Safe unbounded range handling at maximum Prisma Int |
| 18 | `20261122000200_notification_dispatch_idempotency` | AuditLog and Notification idempotency keys |
| 19 | `20261126000100_update_retail_faq_copy` | Align FAQ copy with owner-approved parallel B2B+B2C scope |
| 20 | `20261203000100_complete_database_column_comments` | Add comments to six scalar columns introduced after the original comments migration |

The 2026-11-18 repair is intentionally additive: historical schema claimed 101 Prisma models while only 97 model tables were present. It restores Faq, Page, LeadStatusHistory and CRMFieldAudit. Never rewrite the historical migration to hide that repair.

## 2. Current schema and PostgreSQL catalog coverage

- 101 non-ignored Prisma models; 58 enums.
- 1,349 Prisma field definitions: 1,009 physical scalar columns and 340 relation fields.
- PostgreSQL has 102 tables in the fresh validation database: the 101 model tables plus `_prisma_migrations`.
- All model tables and scalar columns must have PostgreSQL COMMENT metadata. `backend/scripts/verify-database-comments.js` compares the Prisma schema with `obj_description` and `col_description`; the migration-validation workflow runs it after deploy.
- All 21 migrations must be applied; `prisma migrate status` must report no pending migrations.

## 3. Before applying to a shared or production database

1. Confirm the deployed application revision contains the exact migrations listed above.
2. Confirm `DATABASE_URL` points to the intended database. Never paste credentials into logs or chat.
3. Take a tested, restorable PostgreSQL backup/snapshot and verify free disk space.
4. Run the full migration chain on a disposable PostgreSQL database and a staging database with representative data.
5. Run `prisma migrate status`, `node scripts/verify-schema-parity.js`, `node scripts/verify-database-comments.js`, backend tests and application smoke tests.
6. If the database does not recognize `20261106000000_init`, stop. Do not run `migrate resolve`, `db push`, or reset as a shortcut. Reconcile the actual database history first.
7. Apply the migration during an approved deployment window with an application version compatible with the resulting schema.

## 4. Local development — Docker Compose

From the repository root in PowerShell:

```powershell
docker compose -f docker-compose.dev.yml ps
docker compose -f docker-compose.dev.yml exec backend npx prisma migrate status
docker compose -f docker-compose.dev.yml exec backend npx prisma migrate deploy
docker compose -f docker-compose.dev.yml exec backend npx prisma generate
docker compose -f docker-compose.dev.yml exec backend node scripts/verify-schema-parity.js
docker compose -f docker-compose.dev.yml exec backend node scripts/verify-database-comments.js
docker compose -f docker-compose.dev.yml exec backend npx prisma migrate status
```

The development backend entrypoint already applies pending migrations before starting the API. Starting the backend after pulling the branch may therefore apply the new migration automatically. Check startup logs and migration status. Do not run `db:reset:dev` for this task; it deletes the local development database.

## 5. Fresh disposable database

On an empty disposable database only:

```bash
npx prisma validate
npx prisma generate
npx prisma migrate deploy
npx prisma migrate status
node scripts/verify-schema-parity.js
node scripts/verify-database-comments.js
npm test
```

Do not use `prisma db push` to create these tables; the migrations contain PostgreSQL CHECK constraints, partial indexes, exclusion constraints and triggers that Prisma Schema Language does not fully represent.

## 6. Production/staging command sequence

After backup and compatibility checks, run from the backend application directory:

```bash
npx prisma migrate status
npx prisma migrate deploy
npx prisma generate
npx prisma migrate status
node scripts/verify-schema-parity.js
node scripts/verify-database-comments.js
```

Never use `prisma migrate dev`, `prisma migrate reset`, `prisma db push` or a destructive reset against staging/production. Do not edit an already-applied migration; correct mistakes with a new forward migration.

## 7. Required post-migration checks

- [ ] `prisma migrate status` reports no pending migrations.
- [ ] Every non-ignored Prisma model has a physical PostgreSQL table.
- [ ] Every model table and scalar column has a non-empty PostgreSQL COMMENT.
- [ ] AuditLog UPDATE/DELETE/TRUNCATE protection exists.
- [ ] AuthChallenge uniqueness/expiry constraints exist.
- [ ] Support message/history immutability, no physical ticket deletion and one active assignment per ticket remain enforced.
- [ ] Inventory nonnegative/reservation checks and immutable movements exist.
- [ ] ProductPriceTier exclusion constraint prevents overlapping quantity ranges, including unbounded upper ranges.
- [ ] RetailOrder/SellerOrder ownership FKs, payment idempotency and reservation transactions remain valid.
- [ ] Posted journal entries remain balanced and settlement maker-checker remains enforced.
- [ ] Backend tests, all three frontend builds and runtime/browser checks pass.

## 8. Feature activation and data policy

Migrations define storage constraints; they do not authorize commercial actions.

- B2B Inquiry/RFQ remains active while B2C Retail/Cart/Orders operates in parallel.
- B2C order and payment acceptance is Sandbox-only. No live bank charge, seller payout or settlement is enabled.
- Admin retail order oversight is read-only; exception/webhook state is visible, but retry or payment mutation is not exposed.
- Live payment provider, shipping/tax/commission, cancellation, returns/refunds, finance/settlement and production activation require explicit owner/legal/provider approval.
- No default currency, SLA, pipeline, chart of accounts, tax, commission or payout rule is invented in migrations.
- Development seeds must be idempotent and must not run demo data in production.

## 9. Recovery and history rules

- If a migration fails before being marked applied, preserve the database and logs; identify the exact failing statement before retrying.
- Never delete rows from `_prisma_migrations` or mark a migration applied without proving every statement's effect.
- Do not edit an applied migration. Create a new forward migration.
- If data integrity is uncertain, stop writes and restore a verified backup according to the deployment recovery plan.
- The migration chain is not a substitute for API transaction logic, provider signature verification, tenant authorization or business approval.
