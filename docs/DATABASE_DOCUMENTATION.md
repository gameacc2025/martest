# مستندات پایگاه داده — Telecom Marketplace

## منبع حقیقت و نسخه فعلی

مدل‌ها از `backend/prisma/schema.prisma` و ساختار واقعی از migrationهای `backend/prisma/migrations/` می‌آیند. در صورت اختلاف، Prisma Schema و تاریخچه migration اعمال‌شده مرجع نهایی‌اند. دیتابیس PostgreSQL 18.4 و Prisma ORM/Client 7.10.1 استفاده می‌کند.

- مدل‌های Prisma: **101**
- Enumها: **58**
- تعریف فیلدها: **1349** (شامل روابط)
- ستون‌های فیزیکی: **1009**
- فیلدهای رابطه‌ای: **340** (بدون ستون مستقل)
- Migrationهای ثبت‌شده: **21** پس از افزودن migration تکمیل توضیحات ستون‌ها
- اعتبارسنجی تازه PostgreSQL: 101 مدل و 102 جدول دیتابیس (شامل جدول داخلی `_prisma_migrations`)

## هویت، زمینه دسترسی و مالکیت

`AccessProfile.type` و `companyId` منبع حقیقت زمینه کاربرند؛ نام Role جایگزین زمینه دسترسی نیست. هر عملیات COMPANY باید tenant/company را از نشست معتبر بگیرد و مالکیت resource را در service/query بررسی کند. دریافت ID از client یا مخفی‌کردن دکمه در UI کنترل دسترسی محسوب نمی‌شود. داده‌های مشتری باید به CUSTOMER مالک همان سفارش/آدرس محدود باشند؛ STAFF عملیات حساس را فقط در زمینه STAFF و با permission مناسب انجام می‌دهد.

## دامنه‌های داده

- **Identity/RBAC:** User, AccessProfile, Profile, Role, Permission, UserRole, RolePermission, Address, RefreshToken, HandoffCode, AuthChallenge.
- **Marketplace/B2B:** Company, Category, Subcategory, Product, ProductPriceTier, ProductImage, ProductDocument, Inquiry, InquiryItem, InquiryResponse, InquiryMessage, CompanyLimit, InquirySubscription و تاریخچه‌ها.
- **Notifications/Audit:** Notification, NotificationFolder, NotificationPreference, NotificationDelivery, AuditLog.
- **Support:** SupportQueue, SupportCategory, SupportSlaPolicy, SupportTicket, SupportMessage, SupportAttachment, SupportAssignment, SupportStatusHistory, SupportEvent.
- **CMS:** Faq, Page, Article, ArticleCategory, ArticleTag, ArticleRevision, ArticleMedia و روابط دسته/برچسب.
- **CRM:** CRMAccount, CRMContact, Lead, LeadStatusHistory, CRMFieldAudit, Pipeline, PipelineStage, Opportunity, CRMActivity, CRMTask, CRMNote و منابع/تاریخچه‌ها.
- **B2C/Retail:** InventoryBalance, InventoryMovement, InventoryReservation, RetailOrder, SellerOrder, RetailOrderItem, PaymentAttempt, PaymentTransaction, PaymentWebhookEvent, RetailRefund, Shipment, TrackingEvent, ReturnRequest, ReturnItem.
- **Finance:** LedgerAccount, JournalEntry, JournalLine, CommissionRule, CommissionSnapshot, SellerPayable, Settlement, SettlementApproval, SettlementPayout, ReconciliationRecord, FinanceInvoice, FinanceInvoiceLine.

فرهنگ کامل فیلدها و مقادیر Enum در [DATABASE_DATA_DICTIONARY.md](./DATABASE_DATA_DICTIONARY.md) است.

## Migration و استقرار

تمام 21 migration در `backend/prisma/migrations/` forward-only هستند. ترتیب کامل، هدف و دستورالعمل اجرای ایمن در [DATABASE_MIGRATION_RUNBOOK.md](./DATABASE_MIGRATION_RUNBOOK.md) آمده است.

قواعد غیرقابل‌حذف PostgreSQL که باید در SQL migration باقی بمانند:
- CHECK/foreign-keyهای مالکیت و یکپارچگی چندمستاجری؛
- partial unique index آدرس پیش‌فرض و challenge باز؛
- triggerهای append-only برای AuditLog، تاریخچه‌ها و دفترکل؛
- exclusion constraint بازه‌های ProductPriceTier؛
- کنترل توازن JournalEntry و maker-checker تسویه؛
- قیدهای رزرو/موجودی و idempotency.

در توسعه و استقرار از `prisma migrate deploy` استفاده می‌شود. `prisma db push` جایگزین migration نیست. migration اعمال‌شده را ویرایش یا حذف نکنید؛ اصلاح فقط با migration جدید انجام می‌شود.

## شرح قابل مشاهده در ابزارهای دیتابیس

تمام 101 جدول و 1009 ستون فیزیکی باید PostgreSQL COMMENT داشته باشند. `///` در Prisma برای مستندسازی کد است و به‌تنهایی تضمین نمی‌کند که توضیح در DBeaver/pgAdmin دیده شود؛ برای همین migration توضیحات و اسکریپت `verify-database-comments.js` در CI اجرا می‌شوند.

## داده آزمایشی و راه‌اندازی

- راه‌اندازی عادی فقط migrationهای pending را اعمال می‌کند و دیتابیس را reset نمی‌کند.
- Seed توسعه باید idempotent باشد و در production داده نمایشی نسازد.
- اجرای Seed در CI دو بار بررسی می‌شود؛ موجودی نمونه و حرکت‌های immutable نباید در اجرای مجدد تغییر کنند.
- رمز حساب‌های demo از متغیر محیطی می‌آید؛ credential واقعی را در docs، log یا commit قرار ندهید.
- برای reset فقط دیتابیس disposable توسعه و اسکریپت محدودشده `db:reset:dev` مجاز است. دیتابیس مشترک/عملیاتی را reset نکنید.

## وضعیت عملیاتی B2B و B2C

B2B Inquiry/RFQ و B2C Retail/Cart/Orders باید هم‌زمان فعال بمانند. Cart فعلی local intent است؛ قیمت نهایی و موجودی فقط از PostgreSQL و سرور در Checkout اعتبارسنجی می‌شوند. مسیر سفارش و پرداخت Sandbox برای پذیرش فعال است، اما تراکنش بانکی واقعی، payout، refund/cancellation/returns و settlement تا زمان تصویب سیاست تجاری/حقوقی و پیکربندی provider فعال نمی‌شوند. پنل Admin برای سفارش‌های Retail فعلاً read-only است و وضعیت exception/webhook را بدون payload خام یا عملیات retry نمایش می‌دهد.

Finance schema به‌تنهایی مجوز فعال‌سازی ledger posting، commission یا payout واقعی نیست. مقدار پیش‌فرض تجاری برای ارز، مالیات، shipping، commission یا settlement در migration تحمیل نمی‌شود.

## آخرین اعتبارسنجی اجرایی

- **Latest verified application SHA:** `e38a422926af48b9dababf6ac4b5cc3a423bb27f`.
- **CI:** [47150360353](https://github.com/gameacc2025/martest/actions/runs/47150360353) PASS — 87 فایل تست frontend/shared، 1,985 تست backend، 18 تست معماری/session و build هر سه برنامه.
- **Migration:** [47150360089](https://github.com/gameacc2025/martest/actions/runs/47150360089) PASS — 21 migration، 101 مدل Prisma و 102 جدول دیتابیس؛ schema parity و پوشش 101 توضیح جدول و 1,009 توضیح ستون PASS.
- **Runtime/Browser:** [47150359666](https://github.com/gameacc2025/martest/actions/runs/47150359666) PASS — PostgreSQL lifecycle/concurrency، seed idempotency، B2C sandbox order + B2B RFQ و 12/12 Playwright tests.
- اجرای migration روی دیتابیس محلی Windows/مشترک/production مالک در این نشست انجام نشده است؛ قبل از هر ارتقا از backup قابل‌بازیابی و staging استفاده کنید.
