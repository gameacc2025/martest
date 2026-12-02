// =============================================================
// Database Seed — Phase 1 (Auth + RBAC) — Refactored
//
// Clean-rebuild seed aligned with the new domain model:
//   - User            = authentication identity only
//   - AccessProfile   = optional panel context (STAFF | COMPANY)
//                       CUSTOMER is the default website context with no AccessProfile
//   - Profile         = personal profile info (1:1 with User)
//                       present for customers and optional for staff/company users.
//   - UserRole        = roles assigned directly to the user
//
// What gets created:
//   - 7 system roles:
//       STAFF:    SUPER_ADMIN, ADMIN, MODERATOR
//       COMPANY:  COMPANY_MANAGER, COMPANY_USER
//       CUSTOMER: CUSTOMER_USER
//   - Permission catalogue grouped by module
//   - Role → permission assignments
//   - Main platform company + default telecom companies
//   - Categories, specification library & templates
//   - One initial Super Admin (STAFF — no profile):
//       User        (email from SUPER_ADMIN_EMAIL)
//       AccessProfile { type: STAFF }
//       UserRole    → SUPER_ADMIN
//
// All data is idempotent (upsert), so re-running is safe.
//
// Run:  node prisma/seed.js
// =============================================================

const { PrismaClient } = require('@prisma/client');
const { PrismaPg } = require('@prisma/adapter-pg');
const { hashPassword } = require('../src/utils/password');
const { resolveSuperAdminPassword } = require('./seed-config');
const { countTaxonomy, seedMarketplaceCategories } = require('./seeds/categories');
const { DEFAULT_COMPANIES, seedCompanies, seedMainCompany } = require('./seeds/companies');
const { LIBRARY_FIELDS, seedSpecificationLibrary } = require('./seeds/specification-library');
const { seedSpecificationTemplates } = require('./seeds/specification-templates');
const { seedDemoMarketplace } = require('./seeds/demo-marketplace');
const { seedCms } = require('./seeds/cms');
const { seedAuthAuditDemo } = require('./seeds/auth-audit');
const seedCrm = require('./seeds/crm');
const { seedSupport } = require('./seeds/support');
const seedRetail = require('./seeds/retail');

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5, connectionTimeoutMillis: 5000, idleTimeoutMillis: 30000 }) });

// Initial Super Admin — phone is the authentication identity (required),
// email is optional.
const SUPER_ADMIN_USER = {
  email: process.env.SUPER_ADMIN_EMAIL || 'admin@telecommarketplace.local',
  phone: process.env.SUPER_ADMIN_PHONE || '09120000000',
  status: 'ACTIVE',
};

// ────────────────────────────────────────────────────────────
// SYSTEM ROLES (label + description used as UI helper)
//
// STAFF/COMPANY panel context is defined by AccessProfile.type.
// CUSTOMER_USER is a website role; CUSTOMER is the default context and has no AccessProfile.
// ────────────────────────────────────────────────────────────
const ROLES = [
  // ── STAFF domain ──────────────────────────────────────────
  {
    name: 'SUPER_ADMIN',
    label: 'Super Admin',
    description: 'دسترسی کامل به کل سامانه (bypass تمام مجوزها).',
    isSystem: true,
    scope: 'STAFF',
  },
  {
    name: 'ADMIN',
    label: 'مدیر سامانه',
    description:
      'مدیر سامانه با دسترسی گسترده برای مدیریت کاربران، شرکت‌ها، محصولات، دسته‌بندی‌ها، گزارش‌ها و عملیات روزمره سیستم. این نقش معمولاً به تنظیمات بسیار حساس و مدیریت نقش‌ها دسترسی ندارد.',
    isSystem: true,
    scope: 'STAFF',
  },
  {
    name: 'MODERATOR',
    label: 'مسئول محتوا',
    description:
      'مسئول بررسی و کنترل محتوا. این نقش می‌تواند محصولات را تأیید، رد یا از انتشار خارج کند و بر کیفیت محتوای ثبت‌شده نظارت داشته باشد.',
    isSystem: true,
    scope: 'STAFF',
  },

  // ── COMPANY domain ────────────────────────────────────────
  {
    name: 'COMPANY_MANAGER',
    label: 'مدیر شرکت',
    description:
      'مدیر شرکت عضو پلتفرم. مدیریت کامل اطلاعات شرکت، کاربران شرکت، محصولات و پاسخ به استعلام‌ها را بر عهده دارد و به اطلاعات سایر شرکت‌ها دسترسی ندارد.',
    isSystem: true,
    scope: 'COMPANY',
  },
  {
    name: 'COMPANY_USER',
    label: 'کاربر شرکت',
    description:
      'کاربر عضو شرکت با دسترسی عملیاتی محدود به محصولات و استعلام‌های شرکت خود. امکان مدیریت تنظیمات شرکت یا کاربران را ندارد.',
    isSystem: true,
    scope: 'COMPANY',
  },

  // ── CUSTOMER domain ───────────────────────────────────────
  {
    name: 'CUSTOMER_USER',
    label: 'مشتری',
    description:
      'کاربر خریدار که می‌تواند کاتالوگ محصولات را مشاهده کند و استعلام قیمت (RFQ) ثبت کند.',
    isSystem: true,
    scope: 'CUSTOMER',
  },
];

// ────────────────────────────────────────────────────────────
// PERMISSION CATALOGUE  (group → [permission])
// label + description in Persian — surfaced as UI helper text.
// (Naming convention preserved from the previous catalogue.)
// ────────────────────────────────────────────────────────────
const PERMISSIONS = [
  // Dashboard
  { name: 'dashboard.read', label: 'مشاهده داشبورد', group: 'داشبورد', description: 'مشاهده داشبورد، آمار، نمودارها و اطلاعات کلی سامانه.' },

  // Users
  { name: 'users.create',          label: 'ایجاد کاربر',           group: 'کاربران', description: 'ایجاد کاربر جدید در سیستم.' },
  { name: 'users.read',            label: 'مشاهده کاربران',        group: 'کاربران', description: 'مشاهده لیست کاربران، اطلاعات و جزئیات حساب آن‌ها.' },
  { name: 'users.update',          label: 'ویرایش کاربر',          group: 'کاربران', description: 'ویرایش اطلاعات کاربران شامل نام، ایمیل، وضعیت و سایر مشخصات.' },
  { name: 'users.delete',          label: 'حذف کاربر',             group: 'کاربران', description: 'حذف کاربر از سیستم.' },
  { name: 'users.activate',        label: 'فعال‌سازی کاربر',       group: 'کاربران', description: 'فعال‌سازی حساب کاربری غیرفعال.' },
  { name: 'users.deactivate',      label: 'غیرفعال‌سازی کاربر',    group: 'کاربران', description: 'غیرفعال‌سازی حساب کاربری بدون حذف اطلاعات.' },
  { name: 'users.assign_roles',    label: 'تخصیص نقش',             group: 'کاربران', description: 'تخصیص یا تغییر نقش کاربران.' },
  { name: 'users.reset_password',  label: 'بازنشانی رمز عبور',     group: 'کاربران', description: 'تغییر یا بازنشانی رمز عبور کاربران.' },
  { name: 'users.impersonate',     label: 'ورود به حساب کاربر',     group: 'کاربران', description: 'ورود به حساب کاربر برای پشتیبانی و عیب‌یابی بدون نیاز به دریافت رمز عبور.' },

  // Roles & Permissions
  { name: 'roles.create',         label: 'ایجاد نقش',              group: 'نقش‌ها', description: 'ایجاد نقش جدید.' },
  { name: 'roles.read',           label: 'مشاهده نقش‌ها',          group: 'نقش‌ها', description: 'مشاهده لیست نقش‌ها و جزئیات آن‌ها.' },
  { name: 'roles.update',         label: 'ویرایش نقش',             group: 'نقش‌ها', description: 'ویرایش نام، توضیحات و تنظیمات نقش.' },
  { name: 'roles.delete',         label: 'حذف نقش',                group: 'نقش‌ها', description: 'حذف نقش از سیستم.' },
  { name: 'permissions.read',     label: 'مشاهده دسترسی‌ها',        group: 'دسترسی‌ها', description: 'مشاهده لیست دسترسی‌ها و توضیحات آن‌ها.' },
  { name: 'permissions.assign',   label: 'تخصیص دسترسی',           group: 'دسترسی‌ها', description: 'تخصیص دسترسی به نقش‌ها.' },

  // Companies
  { name: 'companies.create',           label: 'ایجاد شرکت',          group: 'شرکت‌ها', description: 'ایجاد شرکت جدید در پلتفرم.' },
  { name: 'companies.read',             label: 'مشاهده شرکت‌ها',      group: 'شرکت‌ها', description: 'مشاهده اطلاعات شرکت‌ها.' },
  { name: 'companies.update',           label: 'ویرایش شرکت',         group: 'شرکت‌ها', description: 'ویرایش اطلاعات شرکت‌ها.' },
  { name: 'companies.delete',           label: 'حذف شرکت',            group: 'شرکت‌ها', description: 'حذف شرکت از سیستم.' },
  { name: 'companies.activate',         label: 'فعال‌سازی شرکت',      group: 'شرکت‌ها', description: 'فعال‌سازی شرکت.' },
  { name: 'companies.deactivate',       label: 'غیرفعال‌سازی شرکت',   group: 'شرکت‌ها', description: 'غیرفعال‌سازی شرکت بدون حذف اطلاعات.' },
  { name: 'companies.manage_settings',  label: 'مدیریت تنظیمات شرکت', group: 'شرکت‌ها', description: 'مدیریت تنظیمات شرکت مانند سقف محصولات، دسته‌بندی‌های مجاز، وضعیت عضویت و سایر محدودیت‌ها.' },
  { name: 'companies.view_statistics',  label: 'مشاهده آمار شرکت',    group: 'شرکت‌ها', description: 'مشاهده آمار و گزارش‌های عملکرد شرکت.' },
  { name: 'companies.change_owner',     label: 'تغییر مالک شرکت',     group: 'شرکت‌ها', description: 'تغییر کاربر اصلی یا مالک شرکت.' },
  { name: 'companies.restore',          label: 'بازیابی شرکت',        group: 'شرکت‌ها', description: 'بازیابی شرکت حذف‌شده.' },

  // Company Profile (self)
  { name: 'company_profile.read',   label: 'مشاهده پروفایل شرکت',  group: 'پروفایل شرکت', description: 'مشاهده اطلاعات پروفایل شرکت خود.' },
  { name: 'company_profile.update', label: 'ویرایش پروفایل شرکت',  group: 'پروفایل شرکت', description: 'ویرایش اطلاعات پروفایل شرکت خود.' },

  // Categories
  { name: 'categories.create', label: 'ایجاد دسته‌بندی',  group: 'دسته‌بندی‌ها', description: 'ایجاد دسته‌بندی جدید.' },
  { name: 'categories.read',   label: 'مشاهده دسته‌بندی‌ها', group: 'دسته‌بندی‌ها', description: 'مشاهده دسته‌بندی‌ها.' },
  { name: 'categories.update', label: 'ویرایش دسته‌بندی', group: 'دسته‌بندی‌ها', description: 'ویرایش دسته‌بندی‌ها.' },
  { name: 'categories.delete', label: 'حذف دسته‌بندی',   group: 'دسته‌بندی‌ها', description: 'حذف دسته‌بندی‌ها.' },

  // Products
  { name: 'products.create',        label: 'ایجاد محصول',        group: 'محصولات', description: 'ایجاد محصول جدید.' },
  { name: 'products.read',          label: 'مشاهده محصولات',     group: 'محصولات', description: 'مشاهده محصولات.' },
  { name: 'products.update',        label: 'ویرایش محصول',       group: 'محصولات', description: 'ویرایش اطلاعات محصولات.' },
  { name: 'products.delete',        label: 'حذف محصول',          group: 'محصولات', description: 'حذف محصولات.' },
  { name: 'products.submit_review', label: 'ارسال برای بررسی',   group: 'محصولات', description: 'ارسال محصول شرکت برای بررسی مدیر.' },
  { name: 'products.review',        label: 'بررسی محصول',        group: 'محصولات', description: 'مشاهده و مدیریت فرآیند بررسی محصول.' },
  { name: 'products.publish',       label: 'انتشار محصول',       group: 'محصولات', description: 'انتشار محصول و نمایش آن در سایت.' },
  { name: 'products.hide',          label: 'مخفی کردن محصول',    group: 'محصولات', description: 'مخفی کردن محصول منتشرشده از کاتالوگ عمومی.' },
  { name: 'products.archive',       label: 'آرشیو محصول',        group: 'محصولات', description: 'آرشیو کردن محصول و خروج آن از چرخه انتشار.' },
  { name: 'products.unpublish',     label: 'لغو انتشار محصول',   group: 'محصولات', description: 'خارج کردن محصول از انتشار.' },
  { name: 'products.approve',       label: 'تأیید محصول',        group: 'محصولات', description: 'تأیید محصول جهت انتشار.' },
  { name: 'products.reject',        label: 'رد محصول',           group: 'محصولات', description: 'رد محصول و جلوگیری از انتشار آن.' },
  { name: 'products.feature',       label: 'محصول ویژه',         group: 'محصولات', description: 'قرار دادن محصول در بخش محصولات ویژه.' },
  { name: 'products.restore',       label: 'بازیابی محصول',      group: 'محصولات', description: 'بازیابی محصول حذف‌شده.' },
  { name: 'products.import',        label: 'ورودی گروهی',        group: 'محصولات', description: 'ایجاد یا به‌روزرسانی محصولات به‌صورت گروهی از فایل Excel یا CSV.' },
  { name: 'products.export',        label: 'خروجی محصولات',      group: 'محصولات', description: 'دریافت خروجی محصولات در قالب Excel یا CSV.' },
  { name: 'products.change_status', label: 'تغییر وضعیت محصول',  group: 'محصولات', description: 'تغییر وضعیت محصول بین Draft، Pending، Approved و Archived.' },

  // System settings (admin-managed platform configuration, e.g. the count of
  // post-approval product edits that triggers re-review).
  { name: 'system_settings.manage', label: 'مدیریت تنظیمات سیستم', group: 'تنظیمات سیستم', description: 'مشاهده و تغییر تنظیمات سراسری سیستم (مانند سقف ویرایش‌های پس از تأیید محصول).' },

  // Product Images
  { name: 'product_images.read',   label: 'مشاهده تصاویر محصول', group: 'تصاویر محصول', description: 'مشاهده تصاویر محصولات.' },
  { name: 'product_images.create', label: 'افزودن تصویر محصول', group: 'تصاویر محصول', description: 'افزودن تصویر به محصول.' },
  { name: 'product_images.update', label: 'ویرایش تصاویر محصول', group: 'تصاویر محصول', description: 'ویرایش تصاویر محصول.' },
  { name: 'product_images.delete', label: 'حذف تصاویر محصول',   group: 'تصاویر محصول', description: 'حذف تصاویر محصول.' },

  // Product Documents
  { name: 'product_documents.create', label: 'افزودن فایل محصول', group: 'فایل‌های محصول', description: 'افزودن فایل، کاتالوگ یا بروشور به محصول.' },
  { name: 'product_documents.update', label: 'ویرایش فایل‌های محصول', group: 'فایل‌های محصول', description: 'ویرایش فایل‌های پیوست محصول.' },
  { name: 'product_documents.delete', label: 'حذف فایل‌های محصول', group: 'فایل‌های محصول', description: 'حذف فایل‌های پیوست محصول.' },

  // Product Reviews
  { name: 'product_reviews.read',   label: 'مشاهده نظرات',   group: 'نظرات محصولات', description: 'مشاهده نظرات و امتیازهای ثبت‌شده برای محصولات.' },
  { name: 'product_reviews.approve', label: 'تأیید نظر',     group: 'نظرات محصولات', description: 'تأیید نظرات جهت نمایش عمومی.' },
  { name: 'product_reviews.reject',  label: 'رد نظر',        group: 'نظرات محصولات', description: 'رد نظرات نامناسب یا اسپم.' },
  { name: 'product_reviews.delete',  label: 'حذف نظر',       group: 'نظرات محصولات', description: 'حذف نظرات ثبت‌شده.' },

  // Leads / RFQ
  { name: 'leads.create',        label: 'ایجاد لید',         group: 'لیدها و RFQ', description: 'ایجاد درخواست قیمت یا سرنخ فروش جدید.' },
  { name: 'leads.read',          label: 'مشاهده لیدها',      group: 'لیدها و RFQ', description: 'مشاهده لیدها و جزئیات آن‌ها.' },
  { name: 'leads.update',        label: 'ویرایش لید',        group: 'لیدها و RFQ', description: 'ویرایش اطلاعات لید.' },
  { name: 'leads.delete',        label: 'حذف لید',           group: 'لیدها و RFQ', description: 'حذف لید.' },
  { name: 'leads.assign',        label: 'تخصیص لید',         group: 'لیدها و RFQ', description: 'تخصیص لید به شرکت یا کاربر مسئول.' },
  { name: 'leads.change_status', label: 'تغییر وضعیت لید',   group: 'لیدها و RFQ', description: 'تغییر وضعیت لید بین New، Contacted، Negotiating، Won و Lost.' },
  { name: 'leads.export',        label: 'خروجی لیدها',       group: 'لیدها و RFQ', description: 'دریافت خروجی از لیدها.' },

  // Inquiries / RFQ workflow
  { name: 'inquiries.create',  label: 'ایجاد درخواست',       group: 'درخواست‌ها و RFQ', description: 'ایجاد درخواست خرید یا RFQ جدید.' },
  { name: 'inquiries.read',    label: 'مشاهده درخواست‌ها',    group: 'درخواست‌ها و RFQ', description: 'مشاهده درخواست‌ها و جزئیات پاسخ‌ها.' },
  { name: 'inquiries.respond', label: 'پاسخ به درخواست',      group: 'درخواست‌ها و RFQ', description: 'ثبت پاسخ یا پیشنهاد قیمت برای یک درخواست باز.' },

  // Retail commerce — seller-scoped operational permissions
  { name: 'retail.orders.read', label: 'مشاهده سفارش‌های خرده‌فروشی', group: 'خرده‌فروشی', description: 'مشاهده سفارش‌های پرداخت‌شده متعلق به شرکت خود.' },
  { name: 'retail.admin.read', label: 'نظارت بر سفارش‌های خرده‌فروشی', group: 'خرده‌فروشی - مدیریت سامانه', description: 'مشاهده سراسری سفارش‌های خرده‌فروشی، تفکیک فروشندگان و وضعیت پرداخت در پنل STAFF.' },
  { name: 'retail.orders.manage', label: 'مدیریت سفارش‌های خرده‌فروشی', group: 'خرده‌فروشی', description: 'پذیرش سفارش و ثبت مراحل آماده‌سازی و ارسال برای شرکت خود.' },
  { name: 'retail.inventory.read', label: 'مشاهده موجودی خرده‌فروشی', group: 'خرده‌فروشی', description: 'مشاهده موجودی و گردش انبار محصولات متعلق به شرکت خود.' },

  // Sales
  { name: 'sales.create',  label: 'ثبت فروش',         group: 'فروش', description: 'ثبت فروش جدید.' },
  { name: 'sales.read',    label: 'مشاهده فروش‌ها',    group: 'فروش', description: 'مشاهده فروش‌ها.' },
  { name: 'sales.update',  label: 'ویرایش فروش',      group: 'فروش', description: 'ویرایش اطلاعات فروش.' },
  { name: 'sales.delete',  label: 'حذف فروش',         group: 'فروش', description: 'حذف فروش ثبت‌شده.' },
  { name: 'sales.approve', label: 'تأیید فروش',       group: 'فروش', description: 'تأیید فروش برای محاسبه کمیسیون.' },
  { name: 'sales.reject',  label: 'رد فروش',          group: 'فروش', description: 'رد فروش به دلیل نقص یا مغایرت اطلاعات.' },
  { name: 'sales.export',  label: 'خروجی فروش',       group: 'فروش', description: 'دریافت خروجی از اطلاعات فروش.' },

  // Commissions
  { name: 'commissions.read',   label: 'مشاهده کمیسیون‌ها',  group: 'کمیسیون‌ها', description: 'مشاهده کمیسیون‌های محاسبه‌شده.' },
  { name: 'commissions.update', label: 'ویرایش کمیسیون',    group: 'کمیسیون‌ها', description: 'ویرایش درصد یا مبلغ کمیسیون.' },
  { name: 'commissions.approve', label: 'تأیید کمیسیون',    group: 'کمیسیون‌ها', description: 'تأیید کمیسیون جهت تسویه.' },
  { name: 'commissions.reject',  label: 'رد کمیسیون',       group: 'کمیسیون‌ها', description: 'رد کمیسیون.' },
  { name: 'commissions.pay',     label: 'پرداخت کمیسیون',   group: 'کمیسیون‌ها', description: 'ثبت پرداخت کمیسیون.' },
  { name: 'commissions.export',  label: 'خروجی کمیسیون‌ها', group: 'کمیسیون‌ها', description: 'دریافت خروجی از کمیسیون‌ها.' },

  // Settlements
  { name: 'settlements.read',   label: 'مشاهده تسویه‌ها',    group: 'تسویه‌حساب', description: 'مشاهده تسویه‌حساب‌ها.' },
  { name: 'settlements.create', label: 'ایجاد تسویه',       group: 'تسویه‌حساب', description: 'ایجاد رکورد تسویه‌حساب جدید.' },
  { name: 'settlements.update', label: 'ویرایش تسویه',      group: 'تسویه‌حساب', description: 'ویرایش اطلاعات تسویه‌حساب.' },
  { name: 'settlements.pay',    label: 'ثبت پرداخت',        group: 'تسویه‌حساب', description: 'ثبت انجام پرداخت.' },
  { name: 'settlements.export', label: 'خروجی تسویه‌ها',    group: 'تسویه‌حساب', description: 'دریافت خروجی از تسویه‌حساب‌ها.' },

  // Reports
  { name: 'reports.read',  label: 'مشاهده گزارش‌ها',  group: 'گزارش‌ها', description: 'مشاهده گزارش‌ها و آمار سیستم.' },
  { name: 'reports.export', label: 'خروجی گزارش‌ها', group: 'گزارش‌ها', description: 'دریافت خروجی Excel یا PDF از گزارش‌ها.' },

  // Notifications
  { name: 'notifications.read',   label: 'مشاهده اعلان‌ها', group: 'اعلان‌ها', description: 'مشاهده اعلان‌ها.' },
  { name: 'notifications.send',   label: 'ارسال اعلان',    group: 'اعلان‌ها', description: 'ارسال اعلان به کاربران یا شرکت‌ها.' },
  { name: 'notifications.delete', label: 'حذف اعلان‌ها',   group: 'اعلان‌ها', description: 'حذف اعلان‌ها.' },

  // Tickets
  { name: 'tickets.create', label: 'ایجاد تیکت',  group: 'تیکت‌ها', description: 'ایجاد تیکت پشتیبانی.' },
  { name: 'tickets.read',   label: 'مشاهده تیکت‌ها', group: 'تیکت‌ها', description: 'مشاهده تیکت‌ها.' },
  { name: 'tickets.update', label: 'ویرایش تیکت', group: 'تیکت‌ها', description: 'ویرایش تیکت.' },
  { name: 'tickets.reply',  label: 'پاسخ به تیکت', group: 'تیکت‌ها', description: 'پاسخ به تیکت.' },
  { name: 'tickets.close',  label: 'بستن تیکت',   group: 'تیکت‌ها', description: 'بستن تیکت.' },

  // Banners
  { name: 'banners.create', label: 'ایجاد بنر',   group: 'بنرها', description: 'ایجاد بنر تبلیغاتی یا اطلاع‌رسانی.' },
  { name: 'banners.read',   label: 'مشاهده بنرها', group: 'بنرها', description: 'مشاهده بنرها.' },
  { name: 'banners.update', label: 'ویرایش بنر',  group: 'بنرها', description: 'ویرایش اطلاعات بنرها.' },
  { name: 'banners.publish', label: 'انتشار بنر', group: 'بنرها', description: 'انتشار یا فعال‌سازی عمومی بنرها.' },
  { name: 'banners.delete', label: 'حذف بنر',     group: 'بنرها', description: 'حذف بنرها.' },

  // Media
  { name: 'media.upload', label: 'آپلود فایل',     group: 'رسانه', description: 'آپلود فایل‌ها و تصاویر.' },
  { name: 'media.read',   label: 'مشاهده فایل‌ها',  group: 'رسانه', description: 'مشاهده فایل‌های آپلودشده.' },
  { name: 'media.delete', label: 'حذف فایل‌ها',    group: 'رسانه', description: 'حذف فایل‌ها.' },

  // Audit Logs
  { name: 'audit_logs.read', label: 'مشاهده لاگ‌ها', group: 'لاگ‌های ممیزی', description: 'مشاهده تاریخچه فعالیت‌ها و عملیات کاربران.' },

  // Settings
  { name: 'settings.read',  label: 'مشاهده تنظیمات', group: 'تنظیمات', description: 'مشاهده تنظیمات سامانه.' },
  { name: 'settings.update', label: 'ویرایش تنظیمات', group: 'تنظیمات', description: 'تغییر تنظیمات اصلی سامانه.' },

  // API Keys
  { name: 'api_keys.create', label: 'ایجاد کلید API',  group: 'کلیدهای API', description: 'ایجاد کلید دسترسی برای API.' },
  { name: 'api_keys.read',   label: 'مشاهده کلیدهای API', group: 'کلیدهای API', description: 'مشاهده کلیدهای API.' },
  { name: 'api_keys.delete', label: 'حذف کلید API',   group: 'کلیدهای API', description: 'حذف کلیدهای API.' },

  // System
  { name: 'system.jobs.read',     label: 'مشاهده Jobها',       group: 'سیستم', description: 'مشاهده وضعیت Jobها و صف‌های پردازشی.' },
  { name: 'system.jobs.retry',    label: 'اجرای مجدد Job',     group: 'سیستم', description: 'اجرای مجدد Jobهای ناموفق.' },
  { name: 'system.cache.clear',   label: 'پاک‌سازی Cache',      group: 'سیستم', description: 'پاک‌سازی Cache سیستم.' },
  { name: 'system.maintenance',   label: 'حالت نگهداری',       group: 'سیستم', description: 'فعال یا غیرفعال کردن حالت Maintenance سامانه.' },


  // CRM — STAFF-only customer relationship management (separate from RFQ leads.*)
  { name: 'crm.dashboard.read', label: 'مشاهده داشبورد CRM', group: 'CRM', description: 'مشاهده آمار و داشبورد مدیریت ارتباط با مشتریان.' },
  { name: 'crm.leads.read', label: 'مشاهده سرنخ‌های CRM', group: 'CRM', description: 'مشاهده سرنخ‌های فروش در CRM.' },
  { name: 'crm.leads.create', label: 'ایجاد سرنخ CRM', group: 'CRM', description: 'ثبت سرنخ جدید در CRM.' },
  { name: 'crm.leads.update', label: 'ویرایش سرنخ CRM', group: 'CRM', description: 'ویرایش اطلاعات و وضعیت سرنخ.' },
  { name: 'crm.leads.assign', label: 'تخصیص سرنخ CRM', group: 'CRM', description: 'تخصیص سرنخ به کارمند فعال.' },
  { name: 'crm.leads.convert', label: 'تبدیل سرنخ CRM', group: 'CRM', description: 'تبدیل سرنخ واجد شرایط به حساب و مخاطب CRM.' },
  { name: 'crm.leads.merge', label: 'ادغام سرنخ CRM', group: 'CRM', description: 'ادغام دستی و ثبت‌شده سرنخ‌های تکراری.' },
  { name: 'crm.leads.export', label: 'خروجی سرنخ‌های CRM', group: 'CRM', description: 'دریافت خروجی سرنخ‌ها.' },
  { name: 'crm.accounts.read', label: 'مشاهده حساب‌های CRM', group: 'CRM', description: 'مشاهده حساب‌ها و مشتریان بالقوه.' },
  { name: 'crm.accounts.create', label: 'ایجاد حساب CRM', group: 'CRM', description: 'ایجاد حساب CRM.' },
  { name: 'crm.accounts.update', label: 'ویرایش حساب CRM', group: 'CRM', description: 'ویرایش حساب CRM.' },
  { name: 'crm.contacts.read', label: 'مشاهده مخاطبان CRM', group: 'CRM', description: 'مشاهده مخاطبان حساب‌ها.' },
  { name: 'crm.contacts.create', label: 'ایجاد مخاطب CRM', group: 'CRM', description: 'ایجاد مخاطب حساب.' },
  { name: 'crm.contacts.update', label: 'ویرایش مخاطب CRM', group: 'CRM', description: 'ویرایش مخاطب حساب.' },
  { name: 'crm.sources.read', label: 'مشاهده منابع سرنخ', group: 'CRM', description: 'مشاهده منابع ثبت سرنخ.' },
  { name: 'crm.sources.manage', label: 'مدیریت منابع سرنخ', group: 'CRM', description: 'ایجاد و ویرایش منابع سرنخ.' },
  { name: 'crm.pipelines.read', label: 'مشاهده قیف فروش', group: 'CRM', description: 'مشاهده قیف‌ها و مراحل فروش.' },
  { name: 'crm.pipelines.manage', label: 'مدیریت قیف فروش', group: 'CRM', description: 'مدیریت قیف‌ها و مراحل فروش.' },
  { name: 'crm.opportunities.read', label: 'مشاهده فرصت‌ها', group: 'CRM', description: 'مشاهده فرصت‌های فروش.' },
  { name: 'crm.opportunities.create', label: 'ایجاد فرصت', group: 'CRM', description: 'ایجاد فرصت فروش.' },
  { name: 'crm.opportunities.update', label: 'ویرایش فرصت', group: 'CRM', description: 'ویرایش فرصت فروش و مراحل آن.' },
  { name: 'crm.activities.read', label: 'مشاهده تعاملات CRM', group: 'CRM', description: 'مشاهده تاریخچه تعاملات.' },
  { name: 'crm.activities.create', label: 'ثبت تعامل CRM', group: 'CRM', description: 'ثبت تماس، ایمیل، جلسه و تعامل.' },
  { name: 'crm.tasks.read', label: 'مشاهده وظایف CRM', group: 'CRM', description: 'مشاهده وظایف و پیگیری‌ها.' },
  { name: 'crm.tasks.create', label: 'ایجاد وظیفه CRM', group: 'CRM', description: 'ایجاد وظیفه و پیگیری.' },
  { name: 'crm.tasks.update', label: 'ویرایش وظیفه CRM', group: 'CRM', description: 'ویرایش وظیفه CRM.' },
  { name: 'crm.tasks.assign', label: 'تخصیص وظیفه CRM', group: 'CRM', description: 'تخصیص وظیفه به کارمند.' },
  { name: 'crm.notes.read', label: 'مشاهده یادداشت‌های CRM', group: 'CRM', description: 'مشاهده یادداشت‌های تیمی و خصوصی مجاز.' },
  { name: 'crm.notes.create', label: 'ثبت یادداشت CRM', group: 'CRM', description: 'ثبت یادداشت در رکورد CRM.' },

  // CMS - Articles
  { name: 'cms.articles.read',   label: 'مشاهده مقالات',  group: 'مدیریت محتوا - مقالات', description: 'مشاهده لیست مقالات و جزئیات.' },
  { name: 'cms.articles.create', label: 'ایجاد مقاله',    group: 'مدیریت محتوا - مقالات', description: 'ایجاد مقاله جدید.' },
  { name: 'cms.articles.update', label: 'ویرایش مقاله',   group: 'مدیریت محتوا - مقالات', description: 'ویرایش محتوای مقاله.' },
  { name: 'cms.articles.publish', label: 'انتشار مقاله', group: 'مدیریت محتوا - مقالات', description: 'انتشار یا زمان‌بندی انتشار مقاله.' },
  { name: 'cms.articles.delete', label: 'حذف مقاله',     group: 'مدیریت محتوا - مقالات', description: 'حذف و آرشیو مقاله.' },

  // CMS - Categories
  { name: 'cms.categories.read',   label: 'مشاهده دسته‌بندی مقالات', group: 'مدیریت محتوا - دسته‌بندی‌ها', description: 'مشاهده دسته‌بندی‌های مقالات.' },
  { name: 'cms.categories.create', label: 'ایجاد دسته‌بندی',         group: 'مدیریت محتوا - دسته‌بندی‌ها', description: 'ایجاد دسته‌بندی جدید.' },
  { name: 'cms.categories.update', label: 'ویرایش دسته‌بندی',       group: 'مدیریت محتوا - دسته‌بندی‌ها', description: 'ویرایش دسته‌بندی.' },
  { name: 'cms.categories.delete', label: 'حذف دسته‌بندی',         group: 'مدیریت محتوا - دسته‌بندی‌ها', description: 'حذف دسته‌بندی.' },

  // CMS - Tags
  { name: 'cms.tags.read',   label: 'مشاهده برچسب‌ها', group: 'مدیریت محتوا - برچسب‌ها', description: 'مشاهده برچسب‌های مقالات.' },
  { name: 'cms.tags.create', label: 'ایجاد برچسب',    group: 'مدیریت محتوا - برچسب‌ها', description: 'ایجاد برچسب جدید.' },
  { name: 'cms.tags.update', label: 'ویرایش برچسب',   group: 'مدیریت محتوا - برچسب‌ها', description: 'ویرایش برچسب.' },
  { name: 'cms.tags.delete', label: 'حذف برچسب',     group: 'مدیریت محتوا - برچسب‌ها', description: 'حذف برچسب.' },

  // CMS - FAQs
  { name: 'cms.faqs.read',   label: 'مشاهده سوالات متداول', group: 'مدیریت محتوا - سوالات متداول', description: 'مشاهده سوالات متداول.' },
  { name: 'cms.faqs.create', label: 'ایجاد سوال متداول',    group: 'مدیریت محتوا - سوالات متداول', description: 'ایجاد سوال متداول جدید.' },
  { name: 'cms.faqs.update', label: 'ویرایش سوال متداول',   group: 'مدیریت محتوا - سوالات متداول', description: 'ویرایش سوال متداول.' },
  { name: 'cms.faqs.delete', label: 'حذف سوال متداول',     group: 'مدیریت محتوا - سوالات متداول', description: 'حذف سوال متداول.' },

  // CMS - Pages
  { name: 'cms.pages.read',   label: 'مشاهده صفحات استاتیک', group: 'مدیریت محتوا - صفحات', description: 'مشاهده صفحات استاتیک.' },
  { name: 'cms.pages.create', label: 'ایجاد صفحه استاتیک',    group: 'مدیریت محتوا - صفحات', description: 'ایجاد صفحه استاتیک جدید.' },
  { name: 'cms.pages.update', label: 'ویرایش صفحه استاتیک',   group: 'مدیریت محتوا - صفحات', description: 'ویرایش صفحه استاتیک.' },
  { name: 'cms.pages.delete', label: 'حذف صفحه استاتیک',     group: 'مدیریت محتوا - صفحات', description: 'حذف صفحه استاتیک.' },
];

// ────────────────────────────────────────────────────────────
// ROLE → PERMISSION ASSIGNMENTS
// (SUPER_ADMIN bypasses everything at runtime via wildcard '*')
// ────────────────────────────────────────────────────────────
const ROLE_PERMISSIONS = {
  // ADMIN (STAFF): broad operational access, no sensitive role/settings management
  ADMIN: [
    'dashboard.read',
    'users.create', 'users.read', 'users.update', 'users.delete', 'users.activate', 'users.deactivate', 'users.assign_roles', 'users.reset_password',
    'roles.read', 'permissions.read',
    'companies.create', 'companies.read', 'companies.update', 'companies.delete', 'companies.activate', 'companies.deactivate', 'companies.manage_settings', 'companies.view_statistics', 'companies.change_owner', 'companies.restore',
    'categories.create', 'categories.read', 'categories.update', 'categories.delete',
    'products.create', 'products.read', 'products.update', 'products.delete', 'products.submit_review', 'products.review', 'products.publish', 'products.hide', 'products.archive', 'products.unpublish', 'products.approve', 'products.reject', 'products.feature', 'products.restore', 'products.import', 'products.export', 'products.change_status',
    'product_images.create', 'product_images.update', 'product_images.delete',
    'product_documents.create', 'product_documents.update', 'product_documents.delete',
    'product_reviews.read', 'product_reviews.approve', 'product_reviews.reject', 'product_reviews.delete',
    'leads.create', 'leads.read', 'leads.update', 'leads.delete', 'leads.assign', 'leads.change_status', 'leads.export',
    'inquiries.create', 'inquiries.read', 'inquiries.respond',
    'sales.create', 'sales.read', 'sales.update', 'sales.delete', 'sales.approve', 'sales.reject', 'sales.export',
    'retail.orders.read', 'retail.orders.manage', 'retail.inventory.read',
    'retail.admin.read',
    'commissions.read', 'commissions.approve', 'commissions.reject',
    'settlements.read', 'settlements.create', 'settlements.pay',
    'reports.read', 'reports.export',
    'notifications.read', 'notifications.send', 'notifications.delete',
    'tickets.create', 'tickets.read', 'tickets.update', 'tickets.reply', 'tickets.close',
    'system_settings.manage',
    'banners.create', 'banners.read', 'banners.update', 'banners.publish', 'banners.delete',
    'media.upload', 'media.read', 'media.delete',
    'audit_logs.read',

    // CRM — deliberately separate from Inquiry/RFQ leads.* permissions
    'crm.dashboard.read',
    'crm.leads.read', 'crm.leads.create', 'crm.leads.update', 'crm.leads.assign', 'crm.leads.convert', 'crm.leads.merge', 'crm.leads.export',
    'crm.accounts.read', 'crm.accounts.create', 'crm.accounts.update',
    'crm.contacts.read', 'crm.contacts.create', 'crm.contacts.update',
    'crm.sources.read', 'crm.sources.manage',
    'crm.pipelines.read', 'crm.pipelines.manage',
    'crm.opportunities.read', 'crm.opportunities.create', 'crm.opportunities.update',
    'crm.activities.read', 'crm.activities.create',
    'crm.tasks.read', 'crm.tasks.create', 'crm.tasks.update', 'crm.tasks.assign',
    'crm.notes.read', 'crm.notes.create',
    // CMS
    'cms.articles.read', 'cms.articles.create', 'cms.articles.update', 'cms.articles.publish', 'cms.articles.delete',
    'cms.categories.read', 'cms.categories.create', 'cms.categories.update', 'cms.categories.delete',
    'cms.tags.read', 'cms.tags.create', 'cms.tags.update', 'cms.tags.delete',
    'cms.faqs.read', 'cms.faqs.create', 'cms.faqs.update', 'cms.faqs.delete',
    'cms.pages.read', 'cms.pages.create', 'cms.pages.update', 'cms.pages.delete',
  ],

  // MODERATOR (STAFF): content moderation
  MODERATOR: [
    'dashboard.read',
    'retail.inventory.read',
    'products.read', 'products.review', 'products.approve', 'products.reject', 'products.publish', 'products.hide', 'products.archive', 'products.feature', 'products.unpublish', 'products.change_status',
    'product_images.read',
    'product_reviews.read', 'product_reviews.approve', 'product_reviews.reject', 'product_reviews.delete',
    'banners.read',
    // CMS (read + moderation)
    'cms.articles.read', 'cms.articles.update', 'cms.articles.delete',
    'cms.categories.read', 'cms.categories.update',
    'cms.tags.read', 'cms.tags.update',
    'cms.faqs.read', 'cms.faqs.update',
    'cms.pages.read', 'cms.pages.update',
  ],

  // COMPANY_MANAGER (COMPANY): full management of own company
  COMPANY_MANAGER: [
    'dashboard.read',
    'company_profile.read', 'company_profile.update',
    'users.read', 'users.activate', 'users.deactivate',
    'products.create', 'products.read', 'products.update', 'products.delete', 'products.submit_review', 'products.publish', 'products.import', 'products.export',
    'product_images.create', 'product_images.update', 'product_images.delete',
    'product_documents.create', 'product_documents.update', 'product_documents.delete',
    'leads.read', 'leads.update', 'leads.change_status',
    'inquiries.create', 'inquiries.read', 'inquiries.respond',
    'sales.create', 'sales.read', 'sales.update',
    'retail.orders.read', 'retail.orders.manage', 'retail.inventory.read',
    'commissions.read',
    'reports.read',
    'notifications.read',
    'tickets.create', 'tickets.read', 'tickets.reply',
    'media.upload', 'media.read',
  ],

  // COMPANY_USER (COMPANY): limited operational access within own company
  COMPANY_USER: [
    'dashboard.read',
    'company_profile.read',
    'products.create', 'products.read', 'products.update', 'products.submit_review', 'products.publish',
    'product_images.create', 'product_images.update',
    'product_documents.create', 'product_documents.update',
    'leads.read',
    'inquiries.read', 'inquiries.respond',
    'retail.orders.read', 'retail.inventory.read',
    'notifications.read',
    'tickets.create', 'tickets.read', 'tickets.reply',
    'media.upload', 'media.read',
  ],

  // CUSTOMER_USER (CUSTOMER): catalog and read-only access to their existing inquiries.
  // AD-1: customer-originated RFQ creation is disabled.
  CUSTOMER_USER: [
    'products.read',
    'companies.read',
    'inquiries.read',
    'notifications.read',
    'tickets.create', 'tickets.read', 'tickets.reply',
  ],
};

async function main() {
  const superAdminPassword = resolveSuperAdminPassword();
  console.log('Seeding default marketplace system data...\n');

  // ── 1. Default Main company ─────────────────────────────────
  console.log('Creating Main company...');
  const mainCompany = await seedMainCompany(prisma);
  console.log(`  ✓ Main company ready (id: ${mainCompany.id})`);

  // ── 2. Marketplace categories ───────────────────────────────
  console.log('Creating marketplace categories...');
  await seedMarketplaceCategories(prisma);
  const taxonomy = countTaxonomy();
  console.log(`  ✓ ${taxonomy.categories} categories, ${taxonomy.subcategories} subcategories`);

  // ── 3. Specification library ────────────────────────────────
  await seedSpecificationLibrary(prisma);

  // ── 4. Specification templates ──────────────────────────────
  await seedSpecificationTemplates(prisma);

  // ── 5. Permissions ──────────────────────────────────────────
  console.log('Creating permissions...');
  const permBy = {}; // name → record
  for (const p of PERMISSIONS) {
    permBy[p.name] = await prisma.permission.upsert({
      where: { name: p.name },
      update: { label: p.label, description: p.description, group: p.group },
      create: p,
    });
  }
  console.log(`  ✓ ${PERMISSIONS.length} permissions`);

  // ── 6. Roles ────────────────────────────────────────────────
  console.log('Creating roles...');
  const roleBy = {}; // name → record
  for (const r of ROLES) {
    roleBy[r.name] = await prisma.role.upsert({
      where: { name: r.name },
      update: { label: r.label, description: r.description, isSystem: r.isSystem, scope: r.scope },
      create: r,
    });
  }
  console.log(`  ✓ ${ROLES.length} roles`);

  // ── 7. Role-Permission assignments ──────────────────────────
  console.log('Assigning permissions to roles...');
  let assignmentCount = 0;
  for (const roleName of Object.keys(roleBy)) {
    const role = roleBy[roleName];
    if (!role) continue;
    const permNames = roleName === 'SUPER_ADMIN'
      ? Object.keys(permBy)
      : ROLE_PERMISSIONS[roleName] || [];
    for (const permName of permNames) {
      const perm = permBy[permName];
      if (!perm) {
        console.warn(`  ⚠ permission "${permName}" not found (skipped for ${roleName})`);
        continue;
      }
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId: role.id, permissionId: perm.id } },
        update: {},
        create: { roleId: role.id, permissionId: perm.id },
      });
      assignmentCount++;
    }
  }
  // Reconcile existing databases too: removing a permission from ROLE_PERMISSIONS
  // alone would leave stale RolePermission rows behind because the seed is additive.
  const companyRoleIds = Object.values(roleBy)
    .filter((role) => role.scope === 'COMPANY')
    .map((role) => role.id);
  const companyForbiddenPermissionIds = [
    'users.create',
    'users.update',
    'users.delete',
    'users.assign_roles',
  ].map((name) => permBy[name]?.id).filter(Boolean);
  if (companyRoleIds.length && companyForbiddenPermissionIds.length) {
    const revoked = await prisma.rolePermission.deleteMany({
      where: {
        roleId: { in: companyRoleIds },
        permissionId: { in: companyForbiddenPermissionIds },
      },
    });
    console.log(`  ✓ revoked ${revoked.count} forbidden COMPANY user-management grants`);
  }

  // CUSTOMER_USER is a buyer, not an internal CRM lead reader. Remove stale
  // legacy grants as well as keeping them out of the desired role map.
  const customerRoleIds = roleBy.CUSTOMER_USER ? [roleBy.CUSTOMER_USER.id] : [];
  const customerForbiddenPermissionIds = ['leads.read', 'leads.create', 'inquiries.create']
    .map((name) => permBy[name]?.id)
    .filter(Boolean);
  if (customerRoleIds.length && customerForbiddenPermissionIds.length) {
    const revoked = await prisma.rolePermission.deleteMany({
      where: {
        roleId: { in: customerRoleIds },
        permissionId: { in: customerForbiddenPermissionIds },
      },
    });
    console.log(`  ✓ revoked ${revoked.count} legacy CUSTOMER lead/RFQ creation grants`);
  }

  console.log(`  ✓ ${assignmentCount} role-permission assignments`);

  // ── 8. Super Admin user (identity) + AccessProfile ──────────
  // STAFF users have NO profile (Profile is customer-only in the seed).
  console.log('Creating Super Admin...');
  const passwordHash = await hashPassword(superAdminPassword);

  const admin = await prisma.user.upsert({
    where: { phone: SUPER_ADMIN_USER.phone },
    update: {
      passwordHash,
      status: SUPER_ADMIN_USER.status,
      email: SUPER_ADMIN_USER.email,
    },
    create: {
      email: SUPER_ADMIN_USER.email,
      phone: SUPER_ADMIN_USER.phone,
      passwordHash,
      status: SUPER_ADMIN_USER.status,
    },
  });

  // AccessProfile (exactly one per user) — STAFF domain, linked to Main company
  await prisma.accessProfile.upsert({
    where: { userId: admin.id },
    update: {
      type: 'STAFF',
      companyId: mainCompany.id,
      isActive: true,
    },
    create: {
      userId: admin.id,
      type: 'STAFF',
      companyId: mainCompany.id,
      isActive: true,
    },
  });

  // ── 9. Assign SUPER_ADMIN role to user ──────────────────────
  await prisma.userRole.upsert({
    where: { userId_roleId: { userId: admin.id, roleId: roleBy.SUPER_ADMIN.id } },
    update: {},
    create: { userId: admin.id, roleId: roleBy.SUPER_ADMIN.id },
  });
  console.log('  ✓ Super Admin ready (User + AccessProfile[STAFF] + SUPER_ADMIN role)');

  // ── 10. Default telecom companies ───────────────────────────
  console.log('Creating default telecom companies...');
  await seedCompanies(prisma);
  console.log(`  ✓ ${DEFAULT_COMPANIES.length} default telecom companies`);

  // ── 11. Development demo marketplace ────────────────────────
  const demoSeed = await seedDemoMarketplace(prisma, { permissionByName: permBy });

  // ── 12. CMS seed ──────────────────────────────────────────────
  console.log('Seeding CMS content...');
  await seedCms();
  console.log('  ✓ CMS content seeded');

  // ── 13. Auth & Audit demo data ───────────────────────────────
  console.log('Seeding Auth & Audit demo data...');
  const authAuditSeed = await seedAuthAuditDemo(prisma);
  console.log(`  ✓ AuthChallenges: ${authAuditSeed.authChallenges}, AuditLogs: ${authAuditSeed.auditLogs}`);

  // ── 14. CRM demo data (STAFF-owned, synthetic, production-guarded) ──
  const crmSeed = await seedCrm(prisma);
  if (!crmSeed.skipped) console.log(`  ✓ CRM leads: ${crmSeed.leads}, sources: ${crmSeed.sources}, opportunities: ${crmSeed.opportunities}`);

  // ── 15. Support foundation (queues, categories and SLA policies) ──
  const supportSeed = await seedSupport(prisma);
  console.log(`  ✓ Support categories: ${supportSeed.categories}, queues: ${supportSeed.queues}, SLA policies: ${supportSeed.policies}`);

  // ── 16. Retail inventory demo data (inventory balance, movements, reservations) ──
  const retailSeed = await seedRetail(prisma);
  if (!retailSeed.skipped) console.log(`  ✓ Retail stock: ${retailSeed.balancesCreated ?? 0} created, ${retailSeed.balancesSkipped ?? 0} existing preserved; movements: ${retailSeed.movementsCreated ?? 0}, reservations: ${retailSeed.reservationsCreated ?? 0}`);

  // ── Summary ─────────────────────────────────────────────────
  console.log('\n─────────────────────────────────────────');
  console.log('Seed completed successfully!');
  console.log(`  Roles:       ${ROLES.length}`);
  console.log(`  Permissions: ${PERMISSIONS.length}`);
  console.log(`  Assignments: ${assignmentCount}`);
  console.log(`  Categories:  ${taxonomy.categories} (subcategories: ${taxonomy.subcategories})`);
  console.log(`  Companies:   ${DEFAULT_COMPANIES.length + 1 + demoSeed.companies} (including demo)`);
  console.log(`  Demo users:  ${demoSeed.users}`);
  console.log(`  Demo products: ${demoSeed.products}`);
  console.log(`  Spec Fields: ~${LIBRARY_FIELDS.length} predefined`);
  console.log(`  CMS Articles: seeded`);
  console.log(`  CMS Categories: seeded`);
  console.log(`  CMS Tags: seeded`);
  console.log(`  CMS FAQs: seeded`);
  console.log(`  CMS Pages: seeded`);
  console.log(`  AuthChallenges: ${authAuditSeed.authChallenges}`);
  console.log(`  AuditLogs: ${authAuditSeed.auditLogs}`);
  console.log('\nSuper Admin bootstrap completed. Credentials are intentionally not written to logs.');
  console.log('Use the configured SUPER_ADMIN_PHONE and SUPER_ADMIN_PASSWORD values to sign in.');
  console.log('─────────────────────────────────────────');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());