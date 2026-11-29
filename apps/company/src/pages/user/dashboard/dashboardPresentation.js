export const PRODUCT_STATUSES = Object.freeze([
  'PUBLISHED',
  'APPROVED',
  'PENDING_REVIEW',
  'DRAFT',
  'REJECTED',
  'HIDDEN',
  'ARCHIVED',
])

const SEGMENT_DEFINITIONS = [
  { status: 'PUBLISHED', label: 'منتشر شده', color: 'var(--ds-status-success-fg)' },
  { status: 'APPROVED', label: 'تأیید شده', color: 'var(--ds-status-info-fg)' },
  { status: 'PENDING_REVIEW', label: 'در انتظار تأیید', color: 'var(--ds-status-warning-fg)' },
  { status: 'DRAFT', label: 'پیش‌نویس', color: 'var(--ds-status-muted-fg)' },
  { status: 'HIDDEN', label: 'پنهان', color: 'var(--ds-status-muted-fg)' },
  { status: 'ARCHIVED', label: 'بایگانی', color: 'var(--ds-status-danger-fg)' },
  { status: 'REJECTED', label: 'رد شده', color: 'var(--ds-status-danger-fg)' },
]

export function buildProductSegments(counts) {
  if (!counts || PRODUCT_STATUSES.some((status) => !Number.isFinite(counts[status]) || counts[status] < 0)) return []
  return SEGMENT_DEFINITIONS.map((segment) => ({
    label: segment.label,
    value: counts[segment.status],
    color: segment.color,
  }))
}

export function sumProductStatusCounts(segments) {
  return segments.reduce((sum, segment) => sum + (Number(segment.value) || 0), 0)
}

export function buildProductLegendItems(segments) {
  const total = sumProductStatusCounts(segments)
  if (!total) return []
  return segments
    .filter((segment) => segment.value > 0)
    .map((segment) => ({
      ...segment,
      percent: Math.round((segment.value / total) * 100),
    }))
}

function isNonNegativeCount(value) {
  return Number.isInteger(value) && value >= 0
}

function sumRequiredCounts(source, keys) {
  // Prisma groupBy omits statuses with a true zero count; a missing key is
  // therefore zero only after the aggregate object itself is validated.
  if (!source || typeof source !== 'object' || Array.isArray(source)) return null
  if (!Object.values(source).every(isNonNegativeCount)) return null
  return keys.reduce((total, key) => total + (source[key] ?? 0), 0)
}

function isCountMap(value) {
  return Boolean(value)
    && typeof value === 'object'
    && !Array.isArray(value)
    && Object.values(value).every(isNonNegativeCount)
}

export function isValidInquiryStats(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const isCount = isNonNegativeCount
  return Boolean(
    value.sent
      && isCount(value.sent.total)
      && isCountMap(value.sent.byStatus)
      && value.received
      && isCount(value.received.total)
      && isCountMap(value.received.byStatus)
      && isCount(value.received.new)
      && isCount(value.received.closed)
      && value.responses
      && isCount(value.responses.total)
      && isCountMap(value.responses.byStatus)
      && isCount(value.responses.awaiting)
      && isCount(value.responses.selected)
      && typeof value.responses.successRate === 'number'
      && Number.isFinite(value.responses.successRate)
      && value.responses.successRate >= 0
      && value.responses.successRate <= 100
      && Array.isArray(value.recentInquiries)
      && Array.isArray(value.recentResponses),
  )
}

export function buildCompanyDashboardMetrics({ stats, productStatusCounts }) {
  const by = stats?.received?.byStatus
  const active = sumRequiredCounts(by, ['SUBMITTED', 'OPEN'])
  const answered = sumRequiredCounts(by, ['CLOSED', 'COMPLETED'])
  const responseTotal = isNonNegativeCount(stats?.responses?.total)
    ? stats.responses.total
    : isNonNegativeCount(stats?.responses?.count)
      ? stats.responses.count
      : null
  const approvedProducts = productStatusCounts && Number.isFinite(productStatusCounts.APPROVED) && Number.isFinite(productStatusCounts.PUBLISHED) ? productStatusCounts.APPROVED + productStatusCounts.PUBLISHED : null
  const unapprovedProducts = productStatusCounts && ['PENDING_REVIEW', 'DRAFT', 'REJECTED'].every(status => Number.isFinite(productStatusCounts[status])) ? productStatusCounts.PENDING_REVIEW + productStatusCounts.DRAFT + productStatusCounts.REJECTED : null
  const make = (key, label, value, icon, tone, to, hint = '') => ({
    key,
    label,
    value: value == null ? null : Number(value),
    icon,
    tone,
    to,
    hint: value == null ? 'داده در دسترس نیست' : hint,
  })
  return [
    make('active-inquiries', 'استعلام‌های فعال', active, 'pi pi-inbox', 'violet', { name: 'company-inquiries', query: { scope: 'received' } }, 'شامل وضعیت‌های جدید و در حال بررسی'),
    make('answered-inquiries', 'استعلام‌های پاسخ‌داده‌شده', answered, 'pi pi-reply', 'green', { name: 'company-inquiries', query: { scope: 'received' } }, 'بر اساس استعلام‌های دریافتی'),
    make('participated-inquiries', 'استعلام‌های مشارکت‌شده', responseTotal, 'pi pi-send', 'cyan', { name: 'company-inquiries' }, 'بر اساس پاسخ‌های ثبت‌شده'),
    make('approved-products', 'محصولات تأییدشده', approvedProducts, 'pi pi-check-circle', 'green', { name: 'manage-products', query: { status: 'APPROVED' } }, 'بر اساس کاتالوگ شرکت'),
    make('pending-products', 'محصولات تأییدنشده', unapprovedProducts, 'pi pi-clock', 'amber', { name: 'manage-products', query: { status: 'PENDING_REVIEW' } }, 'بر اساس کاتالوگ شرکت'),
  ]
}


export function sortRecentDashboardItems(items, limit = 5) {
  return [...(items || [])]
    .filter((item) => item?.createdAt && Number.isFinite(new Date(item.createdAt).getTime()))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, limit)
}


export function reconcileProductStatusCounts(counts, expectedTotal = null) {
  if (!counts || PRODUCT_STATUSES.some((status) => !Number.isFinite(counts[status]) || counts[status] < 0)) {
    return null
  }
  const statusTotal = sumProductStatusCounts(
    PRODUCT_STATUSES.map((status) => ({ value: counts[status] })),
  )
  if (expectedTotal !== null && (!Number.isFinite(expectedTotal) || expectedTotal < 0 || statusTotal !== expectedTotal)) {
    return null
  }
  return { ...counts }
}
