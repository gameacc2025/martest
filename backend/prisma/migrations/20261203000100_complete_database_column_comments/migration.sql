-- Complete PostgreSQL catalog comments for scalar columns added after the original comments migration.
-- Documentation-only and safe for already migrated databases; no data/schema shape changes.
COMMENT ON COLUMN "RefreshToken"."userAgent"
  IS 'User-Agent مرورگر یا کلاینتی که نشست refresh token را ایجاد یا استفاده کرده است.';
COMMENT ON COLUMN "RefreshToken"."ipAddress"
  IS 'نشانی IP ثبت‌شده برای ایجاد یا استفاده از refresh token؛ برای ممیزی نشست.';
COMMENT ON COLUMN "RefreshToken"."deviceName"
  IS 'نام نمایشی دستگاه یا کلاینت مرتبط با refresh token.';
COMMENT ON COLUMN "RefreshToken"."lastUsedAt"
  IS 'آخرین زمان استفاده موفق از refresh token؛ مقدار NULL یعنی هنوز استفاده ثبت نشده است.';
COMMENT ON COLUMN "AuditLog"."idempotencyKey"
  IS 'کلید یکتای جلوگیری از ثبت دوباره یک رخداد ممیزی در پردازش‌های قابل تکرار.';
COMMENT ON COLUMN "Notification"."dedupeKey"
  IS 'کلید منع تکرار اعلان برای همان کاربر و نوع اعلان؛ مقدار NULL برای اعلان‌های بدون deduplication.';
