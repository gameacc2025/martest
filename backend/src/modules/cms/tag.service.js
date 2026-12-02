const prisma = require('../../config/db');
const { AppError } = require('../../utils/error');
const { recordAuditLogExplicit } = require('../audit/audit.service');
const { AUDIT_ACTIONS } = require('../audit/audit.events');

function slugify(text) {
  const slug = String(text ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[\s\u200c]+/gu, '-')
    .replace(/[^\p{L}\p{N}-]+/gu, '')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '');
  // Preserve Persian/Arabic letters instead of producing empty slugs.
  return slug || 'item';
}
async function generateUniqueSlug(baseSlug, excludeId = null, client = prisma) {
  const maxLength = 120;
  const base = Array.from(String(baseSlug || 'item')).slice(0, maxLength).join('').replace(/-+$/g, '') || 'item';
  let slug = base;
  let counter = 1;
  while (true) {
    const where = { slug };
    if (excludeId) where.id = { not: excludeId };
    const existing = await client.articleTag.findFirst({ where });
    if (!existing) return slug;
    const suffix = '-' + counter++;
    slug = Array.from(base).slice(0, maxLength - suffix.length).join('').replace(/-+$/g, '') + suffix;
  }
}
function tagSelectPublic() {
  return {
    id: true,
    slug: true,
    name: true,
    _count: { select: { articles: { where: { article: { status: 'PUBLISHED', OR: [{ publishedAt: { lte: new Date() } }, { publishedAt: null }] } } } } },
  };
}

function tagSelectAdmin() {
  return {
    id: true,
    slug: true,
    name: true,
    createdAt: true,
    _count: { select: { articles: true } },
  };
}

async function listPublic() {
  return prisma.articleTag.findMany({
    orderBy: { name: 'asc' },
    select: tagSelectPublic(),
  });
}

async function listAdmin({ page = 1, limit = 50, search = '' } = {}) {
  const where = search ? { name: { contains: search, mode: 'insensitive' } } : {};

  const [data, total] = await Promise.all([
    prisma.articleTag.findMany({
      where,
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
      select: tagSelectAdmin(),
    }),
    prisma.articleTag.count({ where }),
  ]);

  return { data, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

async function getAdminById(id, client = prisma) {
  const tag = await client.articleTag.findUnique({
    where: { id },
    select: tagSelectAdmin(),
  });
  if (!tag) throw new AppError('برچسب یافت نشد.', 404, true, 'TAG_NOT_FOUND');
  return tag;
}

async function createTag(data, actorUserId) {
  return prisma.$transaction(async (tx) => {
    const slug = await generateUniqueSlug(slugify(data.name), null, tx);
    const tag = await tx.articleTag.create({
      data: { slug, name: data.name.trim() },
      select: tagSelectAdmin(),
    });
    await recordAuditLogExplicit({
      tx, actorUserId, actorAccessType: 'STAFF', companyId: null,
      action: AUDIT_ACTIONS.CMS_TAG_CREATED, entityType: 'ArticleTag',
      entityId: tag.id, after: tag,
    });
    return tag;
  });
}

async function updateTag(id, data, actorUserId) {
  return prisma.$transaction(async (tx) => {
    const existing = await getAdminById(id, tx);
    const updateData = {};
    if (data.name !== undefined) {
      updateData.name = data.name.trim();
      if (data.name !== existing.name) {
        updateData.slug = await generateUniqueSlug(slugify(data.name), id, tx);
      }
    }
    const updated = await tx.articleTag.update({
      where: { id }, data: updateData, select: tagSelectAdmin(),
    });
    await recordAuditLogExplicit({
      tx, actorUserId, actorAccessType: 'STAFF', companyId: null,
      action: AUDIT_ACTIONS.CMS_TAG_UPDATED, entityType: 'ArticleTag',
      entityId: id, before: existing, after: updated,
      metadata: { changedFields: Object.keys(updateData) },
    });
    return updated;
  });
}

async function deleteTag(id, actorUserId) {
  return prisma.$transaction(async (tx) => {
    const existing = await getAdminById(id, tx);
    const articleCount = await tx.articleTagAssignment.count({ where: { tagId: id } });
    if (articleCount > 0) {
      throw new AppError('این برچسب دارای مقاله است و نمی‌توان آن را حذف کرد.', 400, true, 'TAG_HAS_ARTICLES');
    }
    await tx.articleTag.delete({ where: { id } });
    await recordAuditLogExplicit({
      tx, actorUserId, actorAccessType: 'STAFF', companyId: null,
      action: AUDIT_ACTIONS.CMS_TAG_DELETED, entityType: 'ArticleTag',
      entityId: id, before: existing,
    });
    return { success: true };
  });
}

module.exports = {
  listPublic,
  listAdmin,
  getAdminById,
  createTag,
  updateTag,
  deleteTag,
  slugify,
  generateUniqueSlug,
};