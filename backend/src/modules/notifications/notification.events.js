// مسیر فایل: backend/src/modules/notifications/notification.events.js
// =============================================================
// Event catalog — the single source of truth for notification events
// (flow/06-plan-notifications.md §5, assembled from plan docs 01–04).
//
// Every module that wants to notify users MUST go through
// notification.dispatch.service.js with one of the event keys defined
// here — never prisma.notification.create directly.
//
// Contract per event:
//   key        stable string used in Notification.type / preferences / API
//   label      human label (Persian) for the preferences UI
//   sourceDoc  which plan doc promised this notification
//   recipients who receives it (documentation for integrators)
//   channels   per-channel defaults: IN_APP + EMAIL on, SMS off (opt-in).
//              The USER may override every channel per event — no channel
//              is ever mandatory (flow/06 §3 decision).
//   template(context) → { title, message, data } — Persian UI strings +
//              a structured payload for deep-linking. For events already
//              dispatched by existing modules (products) the templates
//              reproduce the EXACT strings those call sites used before.
//
// ORDER_* events belong to the active B2C sandbox order lifecycle approved
// under Workstream H. Live charges, refunds, payouts and provider callbacks
// remain gated by explicit owner/provider approval. Keep these stable event
// keys aligned with the existing order lifecycle (see docs/NOTIFICATIONS.md).
// =============================================================

// =============================================================

const EVENT_CATALOG = {
  // ── Account / registration (flow/01) ───────────────────────
  // Company registration submitted → STAFF users allowed to approve companies.
  COMPANY_REGISTERED: {
    key: 'COMPANY_REGISTERED',
    label: 'ثبت‌نام شرکت',
    recipients: 'STAFF users holding the companies.activate permission (SUPER_ADMIN included)',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ company }) => ({
      title: 'ثبت‌نام شرکت جدید',
      message: `شرکت «${company?.name || company?.nameFa || 'نامشخص'}» در انتظار بررسی و تأیید است.`,
      data: { companyId: company?.id },
    }),
  },

  // Company registration reviewed (approve / reject / suspend ...) → its manager.
  COMPANY_STATUS_CHANGED: {
    key: 'COMPANY_STATUS_CHANGED',
    label: 'تغییر وضعیت شرکت',
    recipients: 'Company manager(s) of the affected company',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ company, status, reason }) => ({
      title: status === 'ACTIVE' ? 'تأیید ثبت‌نام شرکت' : 'تغییر وضعیت شرکت',
      message: status === 'ACTIVE'
        ? `ثبت‌نام شرکت «${company?.name || 'شما'}» تأیید شد. خوش آمدید.`
        : `وضعیت شرکت «${company?.name || 'شما'}» به ${status} تغییر کرد.${reason ? ` دلیل: ${reason}` : ''}`,
      data: { companyId: company?.id, status },
    }),
  },

  // ── Product lifecycle (flow/02) ────────────────────────────
  // Company submitted a product for review → STAFF reviewers.
  PRODUCT_SUBMITTED_FOR_REVIEW: {
    key: 'PRODUCT_SUBMITTED_FOR_REVIEW',
    label: 'ارسال محصول برای بررسی',
    recipients: 'STAFF users with product-review permission (currently: SUPER_ADMINs)',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    // Reproduces the exact strings product.service.js used pre-dispatch.
    template: ({ product }) => ({
      title: 'Product pending review',
      message: `Product "${product?.title}" status changed to PENDING_REVIEW.`,
      data: { productId: product?.id, status: 'PENDING_REVIEW' },
    }),
  },

  // Any non-submit workflow transition (approve/reject/publish/hide/archive/
  // restoreDraft) → company users of the owning company.
  PRODUCT_STATUS_CHANGED: {
    key: 'PRODUCT_STATUS_CHANGED',
    label: 'تغییر وضعیت محصول',
    recipients: 'Company users of the product-owning company',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ product, status, comment }) => {
      const reason = status === 'REJECTED' && comment ? ` Reason: ${comment}` : '';
      return {
        title: `Product ${String(status).toLowerCase().replace('_', ' ')}`,
        message: `Product "${product?.title}" status changed to ${status}.${reason}`,
        data: { productId: product?.id, status, comment: comment || null },
      };
    },
  },

  // A published product crossed the post-approval edit threshold and was
  // pushed back to PENDING_REVIEW → STAFF (products.review holders).
  PRODUCT_RE_REVIEW: {
    key: 'PRODUCT_RE_REVIEW',
    label: 'بازگشت محصول به بازبینی',
    recipients: 'STAFF users with product-review permission',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ product, threshold }) => ({
      title: 'بازبینی مجدد محصول',
      message: `محصول «${product?.title}» پس از ${threshold} ویرایش پس از تأیید به وضعیت در انتظار بررسی برگشت.`,
      data: { productId: product?.id, threshold },
    }),
  },

  // ── Inquiry / RFQ (flow/03) ────────────────────────────────
  INQUIRY_PUBLISHED: {
    key: 'INQUIRY_PUBLISHED',
    label: 'انتشار استعلام جدید',
    recipients: 'STAFF observers + all eligible companies (resolved by the inquiries module)',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ inquiry }) => ({
      title: 'استعلام جدید',
      message: `استعلام «${inquiry?.title || inquiry?.id || ''}» منتشر شد.`,
      data: { inquiryId: inquiry?.id },
    }),
  },

  INQUIRY_MESSAGE_RECEIVED: {
    key: 'INQUIRY_MESSAGE_RECEIVED',
    label: 'پیام جدید در گفت‌وگوی استعلام',
    recipients: 'The inquiry buyer or responding company participating in the conversation',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ inquiry }) => ({
      title: 'پیام جدید در استعلام',
      message: `پیام جدیدی درباره استعلام «${inquiry?.title || inquiry?.id || ''}» دریافت کرده‌اید.`,
      data: { inquiryId: inquiry?.id },
    }),
  },

  INQUIRY_RESPONSE_RECEIVED: {
    key: 'INQUIRY_RESPONSE_RECEIVED',
    label: 'دریافت پاسخ استعلام',
    recipients: 'The requesting company or customer user',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ inquiry, response }) => ({
      title: 'پاسخ جدید برای استعلام',
      message: `برای استعلام «${inquiry?.title || inquiry?.id || ''}» پاسخ جدیدی ثبت شد.`,
      data: { inquiryId: inquiry?.id, responseId: response?.id },
    }),
  },

  INQUIRY_STATUS_CHANGED: {
    key: 'INQUIRY_STATUS_CHANGED',
    label: 'تغییر وضعیت استعلام',
    recipients: 'The inquiry owner and companies that submitted a response',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ inquiry, status }) => ({
      title: 'تغییر وضعیت استعلام',
      message: `وضعیت استعلام «${inquiry?.title || inquiry?.id || ''}» به ${status || 'جدید'} تغییر کرد.`,
      data: { inquiryId: inquiry?.id, status },
    }),
  },

  INQUIRY_RESPONSE_SELECTED: {
    key: 'INQUIRY_RESPONSE_SELECTED',
    label: 'انتخاب پاسخ استعلام',
    recipients: 'The company whose quote was selected by the inquiry buyer',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ inquiry, response }) => ({
      title: 'پیشنهاد شما انتخاب شد',
      message: `پیشنهاد شما برای استعلام «${inquiry?.title || inquiry?.id || ''}» انتخاب شد.`,
      data: { inquiryId: inquiry?.id, responseId: response?.id },
    }),
  },

  INQUIRY_RESPONSE_REJECTED: {
    key: 'INQUIRY_RESPONSE_REJECTED',
    label: 'رد پاسخ استعلام',
    recipients: 'The company whose quote was rejected by the inquiry buyer',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ inquiry, response }) => ({
      title: 'پیشنهاد شما انتخاب نشد',
      message: `پیشنهاد شما برای استعلام «${inquiry?.title || inquiry?.id || ''}» انتخاب نشد.`,
      data: { inquiryId: inquiry?.id, responseId: response?.id },
    }),
  },

  INQUIRY_RESPONSE_WITHDRAWN: {
    key: 'INQUIRY_RESPONSE_WITHDRAWN',
    label: 'انصراف از پاسخ استعلام',
    recipients: 'The inquiry owner whose supplier response was withdrawn',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    // Do not include supplier identity: withdrawal may occur on sealed RFQs.
    template: ({ inquiry, response }) => ({
      title: 'انصراف از پاسخ استعلام',
      message: `یکی از شرکت‌ها از پاسخ خود برای استعلام «${inquiry?.title || inquiry?.id || ''}» انصراف داد.`,
      data: { inquiryId: inquiry?.id, responseId: response?.id },
    }),
  },

  INQUIRY_RESPONSE_AUTO_REJECTED: {
    key: 'INQUIRY_RESPONSE_AUTO_REJECTED',
    label: 'رد خودکار پاسخ استعلام',
    recipients: 'Companies whose responses lost the selection',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ inquiry, company }) => ({
      title: 'پاسخ استعلام انتخاب نشد',
      message: `پاسخ شما به استعلام «${inquiry?.title || inquiry?.id || ''}» پس از انتخاب پاسخ برنده به‌صورت خودکار رد شد.`,
      data: { inquiryId: inquiry?.id, companyId: company?.id },
    }),
  },

  // Catalog contract only: there is currently no admin broadcast route/caller.
  // Do not expose this event until audience selection, permission checks,
  // deduplication, rate limits and a central AuditLog producer are implemented.
  // Admin-created announcement sent to an explicitly selected audience.
  ADMIN_ANNOUNCEMENT: {
    key: 'ADMIN_ANNOUNCEMENT',
    label: 'اطلاعیه مدیریت',
    recipients: 'Active users selected by an authorized staff member',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ title, message }) => ({
      title: String(title || 'اطلاعیه جدید').trim(),
      message: String(message || 'اطلاعیه جدید از مدیریت').trim(),
      data: { source: 'admin' },
    }),
  },

  // ── Order / Cart (flow/04) — RESERVED contract, no Order model yet ──
  ORDER_PLACED: {
    key: 'ORDER_PLACED',
    label: 'ثبت سفارش',
    recipients: 'Customer + involved companies',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ order }) => ({
      title: 'ثبت سفارش',
      message: `سفارش شما با شماره ${order?.id ?? order?.reference ?? ''} ثبت شد.`,
      data: { orderId: order?.id },
    }),
  },

  ORDER_PAYMENT_FAILED: {
    key: 'ORDER_PAYMENT_FAILED',
    label: 'شکست پرداخت سفارش',
    recipients: 'Customer',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ order, reason }) => ({
      title: 'پرداخت سفارش ناموفق بود',
      message: `پرداخت سفارش ${order?.id ?? ''} ناموفق بود.${reason ? ` دلیل: ${reason}` : ''}`,
      data: { orderId: order?.id, reason: reason || null },
    }),
  },

  ORDER_ITEM_STATUS_CHANGED: {
    key: 'ORDER_ITEM_STATUS_CHANGED',
    label: 'تغییر وضعیت قلم سفارش',
    recipients: 'Customer',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ order, item, status }) => ({
      title: 'تغییر وضعیت قلم سفارش',
      message: `وضعیت قلم «${item?.name || item?.id || ''}» از سفارش ${order?.id ?? ''} به ${status} تغییر کرد.`,
      data: { orderId: order?.id, itemId: item?.id, status },
    }),
  },

  ORDER_UNANSWERED_REMINDER: {
    key: 'ORDER_UNANSWERED_REMINDER',
    label: 'یادآوری سفارش بی‌پاسخ',
    recipients: 'Company (order unanswered > 48h)',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ order, company }) => ({
      title: 'یادآوری سفارش بی‌پاسخ',
      message: `سفارش ${order?.id ?? ''} بیش از ۴۸ ساعت بدون پاسخ است.`,
      data: { orderId: order?.id, companyId: company?.id },
    }),
  },

  // ── Support Ticketing ─────────────────────────────────────────
  SUPPORT_TICKET_CREATED: {
    key: 'SUPPORT_TICKET_CREATED',
    label: 'ایجاد تیکت پشتیبانی',
    recipients: 'Ticket requester + assigned staff/queue members',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ ticket }) => ({
      title: 'تیکت پشتیبانی ایجاد شد',
      message: `تیکت «${ticket?.subject || ticket?.ticketNumber || ''}» با شماره ${ticket?.ticketNumber || ''} ثبت شد.`,
      data: { ticketId: ticket?.id, ticketNumber: ticket?.ticketNumber },
    }),
  },

  SUPPORT_MESSAGE_RECEIVED: {
    key: 'SUPPORT_MESSAGE_RECEIVED',
    label: 'پیام جدید در تیکت پشتیبانی',
    recipients: 'Ticket participants (requester, assignee, queue members)',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ ticket, message, sender }) => ({
      title: 'پیام جدید در تیکت پشتیبانی',
      message: `پیام جدیدی در تیکت «${ticket?.subject || ticket?.ticketNumber || ''}» ثبت شد.`,
      data: { ticketId: ticket?.id, ticketNumber: ticket?.ticketNumber, messageId: message?.id },
    }),
  },

  SUPPORT_TICKET_STATUS_CHANGED: {
    key: 'SUPPORT_TICKET_STATUS_CHANGED',
    label: 'تغییر وضعیت تیکت پشتیبانی',
    recipients: 'Ticket participants',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ ticket, status, previousStatus }) => ({
      title: 'تغییر وضعیت تیکت پشتیبانی',
      message: `وضعیت تیکت «${ticket?.subject || ticket?.ticketNumber || ''}» از ${previousStatus || '—'} به ${status} تغییر کرد.`,
      data: { ticketId: ticket?.id, ticketNumber: ticket?.ticketNumber, status, previousStatus },
    }),
  },

  SUPPORT_TICKET_ASSIGNED: {
    key: 'SUPPORT_TICKET_ASSIGNED',
    label: 'تخصیص تیکت پشتیبانی',
    recipients: 'Assigned staff member + ticket requester',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ ticket, assignee, queue }) => ({
      title: 'تیکت پشتیبانی به شما تخصیص داده شد',
      message: `تیکت «${ticket?.subject || ticket?.ticketNumber || ''}» به شما ارجاع داده شد.`,
      data: { ticketId: ticket?.id, ticketNumber: ticket?.ticketNumber, assigneeId: assignee?.id, queueId: queue?.id },
    }),
  },

  // SLA Escalation and Warning events
  SUPPORT_SLA_ESCALATED: {
    key: 'SUPPORT_SLA_ESCALATED',
    label: 'نقض مهلت SLA تیکت',
    recipients: 'Assigned staff, queue members, and supervisors',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ ticket, escalationType, slaDetails }) => ({
      title: '⚠️ نقض مهلت SLA',
      message: `تیکت «${ticket?.subject || ticket?.ticketNumber || ''}» مهلت ${escalationType === 'FIRST_RESPONSE_BREACHED' ? 'پاسخ اول' : 'حل'} را از دست داد.`,
      data: { ticketId: ticket?.id, ticketNumber: ticket?.ticketNumber, escalationType, slaDetails },
    }),
  },

  SUPPORT_SLA_WARNING: {
    key: 'SUPPORT_SLA_WARNING',
    label: 'هشدار نزدیک بودن مهلت SLA',
    recipients: 'Assigned staff and queue members',
    channels: { IN_APP: true, EMAIL: true, SMS: false },
    template: ({ ticket, warningType, slaInfo }) => ({
      title: '⏰ هشدار مهلت SLA',
      message: `تیکت «${ticket?.subject || ticket?.ticketNumber || ''}» در حال نزدیک شدن به مهلت ${warningType === 'FIRST_RESPONSE_AT_RISK' ? 'پاسخ اول' : 'حل'} است.`,
      data: { ticketId: ticket?.id, ticketNumber: ticket?.ticketNumber, warningType, slaInfo },
    }),
  },
};

// Default channel matrix for every event: in-app + email ON, SMS OFF.
// SMS opt-in is available only when Twilio is configured; dispatch enforces quota.
const DEFAULT_CHANNELS = Object.freeze({
  IN_APP: true,
  EMAIL: true,
  SMS: false, // explicit opt-in only; provider and quota checks apply
});

/** @returns {NotificationEvent} */
function getEvent(key) {
  return EVENT_CATALOG[key] || null;
}

function isKnownEvent(key) {
  return Boolean(EVENT_CATALOG[key]);
}

/** All event keys — the stable contract surface. */
function listEventKeys() {
  return Object.keys(EVENT_CATALOG);
}

/** All events (copy) — for the preferences matrix and docs generation. */
function listEvents() {
  return Object.values(EVENT_CATALOG);
}

module.exports = {
  EVENT_CATALOG,
  DEFAULT_CHANNELS,
  getEvent,
  isKnownEvent,
  listEventKeys,
  listEvents,
};
