// =============================================================
// Unit tests — product.service.js
//
// This is the largest service in the app (~1000 lines) and owns the
// most security-sensitive logic outside auth itself: which company
// can see/edit which product, and the DRAFT→PUBLISHED status state
// machine. Covers, in priority order:
//   1. Tenant isolation (assertCanManageProductById, via addPriceTier)
//   2. Visibility rules (getProductById, listProducts)
//   3. Status transition state machine (changeProductStatus)
//   4. createProduct / deleteProduct company scoping
//   5. Upload guard clauses (file type / missing file) — NOT the
//      actual stream-writing logic, which needs a real filesystem
//      and is out of scope for a unit test.
//
// Run with:  node --test
//
// Same require-cache injection technique as the other service tests:
// no real database needed.
// =============================================================

const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const { Readable } = require('node:stream');
const Module = require('node:module');

function injectMock(relativePath, exportsObj) {
  const resolved = require.resolve(path.join(__dirname, relativePath));
  const original = require.cache[resolved];
  require.cache[resolved] = new Module(resolved);
  require.cache[resolved].exports = exportsObj;
  require.cache[resolved].loaded = true;
  // require.cache is process-global — in newer Node versions test files
  // share a process by default, so leaving this in place would corrupt
  // whichever test file runs next and needs the real module (this file's
  // stubbed utils/rbac is exactly what broke utils/rbac.test.js).
  test.after(() => {
    if (original) require.cache[resolved] = original;
    else delete require.cache[resolved];
  });
  return resolved;
}

// ── Mock Prisma ─────────────────────────────────────────────
let fx;

function resetMocks() {
  fx = {
    product: null,           // prisma.product.findFirst(...) result
    category: { id: 1, status: 'ACTIVE' },
    subcategory: { id: 1, categoryId: 1, status: 'ACTIVE', specificationTemplate: null },
    company: { id: 1 },
    priceTiers: [],
    existingTier: null,      // prisma.productPriceTier.findFirst result
    createdProduct: { id: 1 },
    similarProducts: [],
    brandGroups: [],
    updatedProduct: { id: 1 },
    superAdminUserIds: [],
    companyUserIds: [],
    systemSetting: null,   // null → getReviewEditThreshold falls back to default 5
    slugQueue: [],         // sequential product.findUnique (slug collision) answers
    image: null,           // prisma.productImage.findFirst result
    imageQueue: [],        // sequential productImage.findFirst answers
    imageCount: 0,
    images: [],
    document: null,
    documentCount: 0,
    imageCreateError: null,
    documentCreateError: null,
    auditError: null,
  };
  // The call log must be cleared too: it used to accumulate across tests,
  // which made count-based assertions (e.g. "no product.update happened")
  // depend on execution order and fail depending on what earlier tests did.
  Object.keys(calls).forEach((key) => {
    calls[key].length = 0;
  });
}

const calls = {};
function recordCall(name, args) {
  calls[name] = calls[name] || [];
  calls[name].push(args);
}

const mockPrisma = {
  product: {
    findFirst: async (args) => { recordCall('product.findFirst', args); return fx.product; },
    findUnique: async (args) => {
      recordCall('product.findUnique', args);
      if (fx.slugQueue.length) return fx.slugQueue.shift();
      return null; // slug lookups: free unless a test queues a collision
    },
    create: async (args) => { recordCall('product.create', args); return fx.createdProduct; },
    update: async (args) => { recordCall('product.update', args); return fx.updatedProduct; },
    count: async () => 0,
    findMany: async (args) => { recordCall('product.findMany', args); return fx.similarProducts; },
    groupBy: async (args) => { recordCall('product.groupBy', args); return fx.brandGroups; },
  },
  category: { findUnique: async () => fx.category },
  subcategory: { findUnique: async () => fx.subcategory },
  company: { findFirst: async () => fx.company },
  productPriceSnapshot: {
    create: async (args) => { recordCall('productPriceSnapshot.create', args); return { id: 501, ...args.data }; },
    findMany: async (args) => { recordCall('productPriceSnapshot.findMany', args); return []; },
  },
  productPriceTier: {
    findMany: async (args) => { recordCall('productPriceTier.findMany', args); return fx.priceTiers; },
    create: async (args) => { recordCall('productPriceTier.create', args); return { id: 99, ...args.data }; },
    findFirst: async (args) => {
      recordCall('productPriceTier.findFirst', args);
      if (!fx.existingTier) return null;
      // Check productId match if specified in where clause AND fixture has productId
      const whereProductId = args?.where?.productId;
      const fixtureProductId = fx.existingTier.productId;
      if (whereProductId !== undefined && fixtureProductId !== undefined && whereProductId !== fixtureProductId) {
        return null;
      }
      return fx.existingTier;
    },
    update: async (args) => { recordCall('productPriceTier.update', args); return { id: args.where?.id, ...args.data }; },
    delete: async (args) => { recordCall('productPriceTier.delete', args); return { id: args.where?.id }; },
  },
  productImage: {
    count: async (args) => { recordCall('productImage.count', args); return fx.imageCount; },
    findFirst: async (args) => {
      recordCall('productImage.findFirst', args);
      if (fx.imageQueue.length) return fx.imageQueue.shift();
      if (!fx.image) return null;
      // Check productId match if specified in where clause AND fixture has productId
      const whereProductId = args?.where?.productId;
      const fixtureProductId = fx.image.productId;
      if (whereProductId !== undefined && fixtureProductId !== undefined && whereProductId !== fixtureProductId) {
        return null;
      }
      return fx.image;
    },
    findMany: async () => fx.images,
    create: async (args) => {
      if (fx.imageCreateError) {
        const error = fx.imageCreateError;
        fx.imageCreateError = null;
        throw error;
      }
      recordCall('productImage.create', args);
      return { id: 10, ...args.data };
    },
    update: async (args) => { recordCall('productImage.update', args); return { id: args.where?.id, ...args.data }; },
    updateMany: async (args) => { recordCall('productImage.updateMany', args); return { count: 1 }; },
    delete: async (args) => { recordCall('productImage.delete', args); return {}; },
  },
  productDocument: {
    count: async (args) => { recordCall('productDocument.count', args); return fx.documentCount; },
    findFirst: async (args) => {
      recordCall('productDocument.findFirst', args);
      if (!fx.document) return null;
      // Check productId match if specified in where clause AND fixture has productId
      const whereProductId = args?.where?.productId;
      const fixtureProductId = fx.document.productId;
      if (whereProductId !== undefined && fixtureProductId !== undefined && whereProductId !== fixtureProductId) {
        return null;
      }
      return fx.document;
    },
    create: async (args) => {
      if (fx.documentCreateError) {
        const error = fx.documentCreateError;
        fx.documentCreateError = null;
        throw error;
      }
      recordCall('productDocument.create', args);
      return { id: 11, ...args.data };
    },
    delete: async (args) => { recordCall('productDocument.delete', args); return {}; },
  },
  productStatusHistory: {
    create: async (args) => { recordCall('productStatusHistory.create', args); return {}; },
    findMany: async (args) => { recordCall('productStatusHistory.findMany', args); return []; },
  },
  user: { findMany: async () => fx.superAdminUserIds.map((id) => ({ id })) },
  notification: { createMany: async (args) => { recordCall('notification.createMany', args); } },
  systemSetting: {
    // null (fx.systemSetting) → fall back to the default threshold.
    findUnique: async () => fx.systemSetting,
  },
  productActivityLog: {
    create: async (args) => { recordCall('productActivityLog.create', args); return { id: 1 }; },
    findMany: async (args) => { recordCall('productActivityLog.findMany', args); return []; },
  },
  $transaction: async (arg) => {
    if (typeof arg === 'function') return arg(mockPrisma);
    return Promise.all(arg);
  },
};

injectMock('../../config/db', mockPrisma);
injectMock('../../utils/rbac', { SUPER_ADMIN_ROLE: 'SUPER_ADMIN' });
const auditPath = injectMock('../audit/audit.service', {
  recordAuditLogExplicit: async (entry) => { recordCall('audit.record', entry); if (fx.auditError) throw fx.auditError; return { id: 1 }; },
});
const service = require('./product.service');

const defaultProductMethods = { ...mockPrisma.product };

test.beforeEach(() => {
  resetMocks();
  Object.assign(mockPrisma.product, defaultProductMethods);
});

// ── Callers used across tests ────────────────────────────────
const superAdmin = { id: 1, roles: ['SUPER_ADMIN'], permissions: ['*'], accessType: 'STAFF' };
const companySuperAdmin = { id: 2, roles: ['SUPER_ADMIN'], permissions: ['*', 'products.read', 'products.update', 'products.create'], accessType: 'COMPANY', companyId: 10 };
const companyA = { id: 2, roles: ['COMPANY_MANAGER'], accessType: 'COMPANY', permissions: ['products.read', 'products.create', 'products.update', 'products.delete', 'products.submit_review', 'products.publish', 'product_images.create', 'product_images.update', 'product_images.delete', 'product_documents.create', 'product_documents.delete'], companyId: 10 };
const companyB = { id: 3, roles: ['COMPANY_MANAGER'], accessType: 'COMPANY', permissions: ['products.read'], companyId: 20 };
const staffModerator = { id: 5, roles: ['PRODUCT_MODERATOR'], accessType: 'STAFF', permissions: ['products.read'], companyId: 999 };
const anonymous = null;

function draftProduct(overrides = {}) {
  return { id: 1, companyId: 10, status: 'DRAFT', visibility: 'PUBLIC', title: 'X', ...overrides };
}

// A multipart file as @fastify/multipart hands it to the service:
// { filename, mimetype, fields: { name: { value } }, file: Readable }.
function makeFile({ filename = 'doc.pdf', mimetype = 'application/pdf', content = null, fields = {} } = {}) {
  const signatures = {
    'image/jpeg': Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    'image/gif': Buffer.from('GIF89a'),
    'image/webp': Buffer.from('RIFF0000WEBP'),
    'application/pdf': Buffer.from('%PDF-1.7\\n'),
  };
  const payload = content === null ? (signatures[mimetype] || Buffer.from('invalid')) : Buffer.from(content);
  return { filename, mimetype, fields, file: Readable.from([payload]) };
}

function largeStream(megabytes) {
  let sent = 0;
  return Readable.from((function* generate() {
    while (sent < megabytes) {
      sent += 1;
      yield Buffer.alloc(1024 * 1024);
    }
  })());
}

const imageDir = path.join(process.cwd(), 'uploads', 'products', 'images');
const documentDir = path.join(process.cwd(), 'uploads', 'products', 'documents');

// A subcategory whose template drives specification validation.
function templateSubcategory(fields, overrides = {}) {
  return {
    id: 1,
    categoryId: 1,
    status: 'ACTIVE',
    specificationTemplate: { isActive: true, fields },
    ...overrides,
  };
}

// ── Tenant isolation (assertCanManageProductById, exercised via addPriceTier) ──

test('tenant isolation: a company cannot manage another company\'s product (403)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyB), // companyB.companyId = 20
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('nested product writes re-check tenant ownership inside the write transaction', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const originalTransaction = mockPrisma.$transaction;
  mockPrisma.$transaction = async (callback) => {
    // Simulate an ownership transfer after the initial authorization read but
    // before the transaction starts. The in-transaction check must fail closed.
    fx.product = { ...fx.product, companyId: 20 };
    return callback(mockPrisma);
  };

  try {
    await assert.rejects(
      () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyA),
      (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
    );
    assert.equal((calls['productPriceTier.create'] || []).length, 0);
    assert.equal((calls['productStatusHistory.create'] || []).length, 0);
  } finally {
    mockPrisma.$transaction = originalTransaction;
  }
});

test('tenant isolation: SUPER_ADMIN role in COMPANY context cannot manage another company product', async () => {
  fx.product = draftProduct({ companyId: 20 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, companySuperAdmin),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
});

test('tenant isolation: a company CAN manage its own product', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const result = await service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyA);
  assert.ok(result); // did not throw
});

test('tenant isolation: SUPER_ADMIN can manage any company\'s product', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const result = await service.addPriceTier(1, { minQuantity: 1, price: 100 }, superAdmin);
  assert.ok(result);
});

test('tenant isolation: a company CAN manage its own post-approval (PUBLISHED) product — review threshold decides re-review', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'PUBLISHED', editsSinceApproval: 0 });
  const result = await service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyA);
  assert.ok(result); // did not throw: post-approval products are editable
});

test('tenant isolation: a company CANNOT edit a product that is pending review or archived', async () => {
  for (const status of ['PENDING_REVIEW', 'ARCHIVED']) {
    fx.product = draftProduct({ companyId: 10, status });
    await assert.rejects(
      () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyA),
      (err) => err.statusCode === 403 && err.code === 'PRODUCT_NOT_EDITABLE'
    );
  }
});

test('tenant isolation: a missing/soft-deleted product 404s regardless of caller', async () => {
  fx.product = null;
  await assert.rejects(
    () => service.addPriceTier(999, { minQuantity: 1, price: 100 }, superAdmin),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
});

// ── Cross-company Price Tier tests (Workstream A: A2) ───────────

test('Price Tier cross-company: companyB cannot read/update another company tier (updatePriceTier)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, productId: 1, minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR', validFrom: new Date(), validTo: null };
  await assert.rejects(
    () => service.updatePriceTier(1, 5, { price: 150 }, companyB), // companyB.companyId = 20
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('Price Tier cross-company: companyB cannot delete another company tier (deletePriceTier)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, productId: 1, minQuantity: 1, price: 100 };
  await assert.rejects(
    () => service.deletePriceTier(1, 5, companyB), // companyB.companyId = 20
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('Price Tier cross-company: companyB cannot add tier to another company product (addPriceTier)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyB),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

// ── Cross-company Image tests (Workstream A: A3) ────────────────

test('Image cross-company: companyB cannot upload image to another company product (uploadImage)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageCount = 0;
  const file = makeFile({ filename: 'photo.jpg', mimetype: 'image/jpeg' });
  await assert.rejects(
    () => service.uploadImage(1, file, companyB),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('Image cross-company: companyB cannot delete another company image (deleteImage)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, productId: 1, url: '/uploads/products/images/test.jpg', isPrimary: false };
  await assert.rejects(
    () => service.deleteImage(1, 33, companyB),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('Image cross-company: companyB cannot set primary on another company image (setPrimaryImage)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, productId: 1, url: '/uploads/products/images/test.jpg', isPrimary: false };
  await assert.rejects(
    () => service.setPrimaryImage(1, 33, companyB),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('Image cross-company: companyB cannot sort images on another company product (sortImages)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.images = [{ id: 1, productId: 1 }, { id: 2, productId: 1 }];
  await assert.rejects(
    () => service.sortImages(1, [{ id: 1, sortOrder: 1 }, { id: 2, sortOrder: 0 }], companyB),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

// ── Cross-company Document tests (Workstream A: A4) ──────────────

test('Document cross-company: companyB cannot upload document to another company product (uploadDocument)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.documentCount = 0;
  const file = makeFile({ filename: 'doc.pdf', mimetype: 'application/pdf', fields: { type: { value: 'manual' } } });
  await assert.rejects(
    () => service.uploadDocument(1, file, companyB),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('Document cross-company: companyB cannot delete another company document (deleteDocument)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.document = { id: 44, productId: 1, type: 'DATASHEET', title: 'Test', url: '/uploads/products/documents/test.pdf', sortOrder: 0 };
  await assert.rejects(
    () => service.deleteDocument(1, 44, companyB),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

// ── Route/service permission parity tests (Workstream A: A5) ─────

test('permission parity: COMPANY without products.update cannot addPriceTier (direct service call)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const noUpdatePerm = { id: 22, accessType: 'COMPANY', companyId: 10, permissions: ['products.read'] };
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, noUpdatePerm),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('permission parity: COMPANY without product_images.create cannot uploadImage (direct service call)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageCount = 0;
  const noImageCreate = { id: 22, accessType: 'COMPANY', companyId: 10, permissions: ['products.read', 'products.update'] };
  const file = makeFile({ filename: 'photo.jpg', mimetype: 'image/jpeg' });
  await assert.rejects(
    () => service.uploadImage(1, file, noImageCreate),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('permission parity: COMPANY without product_documents.create cannot uploadDocument (direct service call)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.documentCount = 0;
  const noDocCreate = { id: 22, accessType: 'COMPANY', companyId: 10, permissions: ['products.read', 'products.update'] };
  const file = makeFile({ filename: 'doc.pdf', mimetype: 'application/pdf', fields: { type: { value: 'manual' } } });
  await assert.rejects(
    () => service.uploadDocument(1, file, noDocCreate),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('permission parity: COMPANY requires exact image delete/update permissions for nested mutations', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, productId: 1, url: '/uploads/products/images/test.jpg', isPrimary: false };
  const noImageDelete = { ...companyA, permissions: ['products.read', 'products.update'] };
  const noImageUpdate = { ...companyA, permissions: ['products.read', 'product_images.create', 'product_images.delete'] };

  await assert.rejects(
    () => service.deleteImage(1, 33, noImageDelete),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => service.setPrimaryImage(1, 33, noImageUpdate),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => service.sortImages(1, [{ id: 33, sortOrder: 0 }], noImageUpdate),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
});

test('permission parity: COMPANY requires product_documents.delete for document deletion', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.document = { id: 44, productId: 1, type: 'DATASHEET', title: 'Test', url: '/uploads/products/documents/test.pdf', sortOrder: 0 };
  const noDocumentDelete = { ...companyA, permissions: ['products.read', 'products.update', 'product_documents.create'] };
  await assert.rejects(
    () => service.deleteDocument(1, 44, noDocumentDelete),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
});

test('permission parity: STAFF must hold each image/document operation permission in direct service calls', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, productId: 1, url: '/uploads/products/images/test.jpg', isPrimary: false };
  fx.document = { id: 44, productId: 1, type: 'DATASHEET', title: 'Test', url: '/uploads/products/documents/test.pdf', sortOrder: 0 };
  const staffReadOnly = { id: 5, accessType: 'STAFF', permissions: ['products.read'] };
  const file = makeFile({ filename: 'photo.jpg', mimetype: 'image/jpeg' });

  await assert.rejects(
    () => service.uploadImage(1, file, staffReadOnly),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => service.deleteImage(1, 33, staffReadOnly),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => service.setPrimaryImage(1, 33, staffReadOnly),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => service.sortImages(1, [{ id: 33, sortOrder: 0 }], staffReadOnly),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => service.uploadDocument(1, makeFile({ filename: 'doc.pdf', mimetype: 'application/pdf', fields: { type: { value: 'manual' } } }), staffReadOnly),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
  await assert.rejects(
    () => service.deleteDocument(1, 44, staffReadOnly),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
});

test('permission parity: STAFF without products.update cannot addPriceTier across companies (direct service call)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const staffNoUpdate = { id: 5, accessType: 'STAFF', companyId: 999, permissions: ['products.read'] };
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, staffNoUpdate),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('permission parity: CUSTOMER cannot invoke any product management operations (direct service call)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const customer = { id: 8, accessType: 'CUSTOMER', companyId: 10, roles: ['CUSTOMER_USER'], permissions: ['products.read', 'products.create'] };
  const file = makeFile({ filename: 'photo.jpg', mimetype: 'image/jpeg' });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, customer),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => service.uploadImage(1, file, customer),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => service.uploadDocument(1, makeFile({ filename: 'doc.pdf', mimetype: 'application/pdf', fields: { type: { value: 'manual' } } }), customer),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

// ── getProductById visibility ─────────────────────────────────

test('getProductById: an anonymous visitor only sees PUBLISHED + PUBLIC products', async () => {
  fx.product = draftProduct({ status: 'DRAFT', visibility: 'PUBLIC' });
  assert.equal(await service.getProductById(1, anonymous), null);

  fx.product = draftProduct({ status: 'PUBLISHED', visibility: 'PRIVATE' });
  assert.equal(await service.getProductById(1, anonymous), null);

  fx.product = draftProduct({ status: 'PUBLISHED', visibility: 'PUBLIC' });
  assert.ok(await service.getProductById(1, anonymous));
});

test('getProductById: public B2B product detail remains available when retail sales are disabled', async () => {
  fx.product = draftProduct({
    status: 'PUBLISHED',
    visibility: 'PUBLIC',
    retailEnabled: false,
  });

  const result = await service.getProductById(1, anonymous);

  assert.ok(result);
  assert.equal(result.retailEnabled, false);
});

test('getProductById: public detail requires an active, non-deleted seller', async () => {
  let capturedWhere;
  fx.product = draftProduct({ status: 'PUBLISHED', visibility: 'PUBLIC' });
  mockPrisma.product.findFirst = async (args) => {
    capturedWhere = args.where;
    return fx.product;
  };

  assert.ok(await service.getProductById(1, anonymous));
  assert.deepEqual(capturedWhere.company, { status: 'ACTIVE', deletedAt: null });
});

test('getProductById: public detail excludes internal status history', async () => {
  let capturedSelect;
  fx.product = draftProduct({ status: 'PUBLISHED', visibility: 'PUBLIC' });
  mockPrisma.product.findFirst = async (args) => { capturedSelect = args.select; return fx.product; };
  await service.getProductById(1, anonymous);
  assert.equal(capturedSelect.statusHistory, undefined);
  assert.equal(capturedSelect.createdByUserId, undefined);
  assert.equal(capturedSelect.editsSinceApproval, undefined);
  assert.equal(capturedSelect.deletedAt, undefined);
});

test('getProductById: authorized management detail retains status history', async () => {
  let capturedInclude;
  fx.product = draftProduct({ companyId: 10, status: 'DRAFT' });
  mockPrisma.product.findFirst = async (args) => { capturedInclude = args.include; return fx.product; };
  await service.getProductById(1, companyA);
  assert.ok(capturedInclude.statusHistory);
});

test('getProductById: a company sees its own product regardless of status', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'DRAFT' });
  assert.ok(await service.getProductById(1, companyA));
});

test('getProductById: a company is hidden from another company\'s product (looks like 404, not 403)', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'PUBLISHED', visibility: 'PUBLIC' });
  assert.equal(await service.getProductById(1, companyB), null);
});

test('getProductById: SUPER_ADMIN role in COMPANY context cannot see another company product', async () => {
  fx.product = draftProduct({ companyId: 20, status: 'PUBLISHED', visibility: 'PUBLIC' });
  assert.equal(await service.getProductById(1, companySuperAdmin), null);
});

test('getProductById: SUPER_ADMIN sees any product regardless of status/visibility/owner', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'DRAFT', visibility: 'PRIVATE' });
  assert.ok(await service.getProductById(1, superAdmin));
});

test('getProductById: STAFF with products.read can load pending/private products across companies', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'PENDING_REVIEW', visibility: 'PRIVATE' });
  assert.ok(await service.getProductById(1, staffModerator));
});

test('getProductById: STAFF without products.read is forbidden from management detail', async () => {
  fx.product = draftProduct({ status: 'PENDING_REVIEW', visibility: 'PRIVATE' });
  await assert.rejects(
    () => service.getProductById(1, { ...staffModerator, permissions: [] }),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('listProducts: authorized STAFF management sees pending products across companies', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({ skip: 0, take: 10, filters: { status: 'PENDING_REVIEW' }, caller: staffModerator });
  assert.equal(capturedWhere.status, 'PENDING_REVIEW');
  assert.equal(capturedWhere.visibility, undefined);
  assert.equal(capturedWhere.companyId, undefined);
});

test('listProducts: STAFF management requires products.read but public catalog remains available', async () => {
  await assert.rejects(
    () => service.listProducts({ skip: 0, take: 10, caller: { ...staffModerator, permissions: [] } }),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({
    skip: 0, take: 10, caller: { ...staffModerator, permissions: [] }, publicOnly: true,
  });
  assert.equal(capturedWhere.status, 'PUBLISHED');
  assert.equal(capturedWhere.visibility, 'PUBLIC');
});

test('listProducts: even STAFF sessions on the public route remain clamped to PUBLISHED + PUBLIC', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({
    skip: 0, take: 10, filters: { status: 'PENDING_REVIEW' }, caller: staffModerator, publicOnly: true,
  });
  assert.equal(capturedWhere.status, 'PUBLISHED');
  assert.equal(capturedWhere.visibility, 'PUBLIC');
});

test('listProducts: public catalog excludes products from inactive or soft-deleted sellers', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => {
    capturedWhere = args.where;
    return [];
  };

  await service.listProducts({ skip: 0, take: 10, caller: anonymous, publicOnly: true });
  assert.deepEqual(capturedWhere.company, { status: 'ACTIVE', deletedAt: null });
});

test('listProducts: public catalog excludes internal status history', async () => {
  let capturedArgs;
  mockPrisma.product.findMany = async (args) => { capturedArgs = args; return []; };
  await service.listProducts({ skip: 0, take: 10, caller: anonymous, publicOnly: true });
  assert.equal(capturedArgs.select.statusHistory, undefined);
  assert.equal(capturedArgs.select.createdByUserId, undefined);
  assert.equal(capturedArgs.select.editsSinceApproval, undefined);
  assert.equal(capturedArgs.select.deletedAt, undefined);
});

// ── listProducts scoping ──────────────────────────────────────

test('listProducts: anonymous callers are clamped to PUBLISHED + PUBLIC, and cannot use ?status= to bypass it', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({ skip: 0, take: 10, filters: { status: 'DRAFT' }, caller: anonymous });
  assert.equal(capturedWhere.status, 'PUBLISHED'); // filters.status is IGNORED for public callers
  assert.equal(capturedWhere.visibility, 'PUBLIC');
});

test('listProducts: retailEnabled=true restricts public catalogue results to retail-enabled products', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({ skip: 0, take: 10, filters: { retailEnabled: 'true' }, caller: anonymous, publicOnly: true });
  assert.equal(capturedWhere.retailEnabled, true);
  assert.equal(capturedWhere.status, 'PUBLISHED');
  assert.equal(capturedWhere.visibility, 'PUBLIC');
});

test('listProducts: retailPurchasable requires an active minQuantity=1 price tier', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({
    skip: 0,
    take: 10,
    filters: { retailEnabled: true, retailPurchasable: true, minPrice: '100' },
    caller: anonymous,
    publicOnly: true,
  });

  assert.equal(capturedWhere.retailEnabled, true);
  const conditions = capturedWhere.prices.some.AND;
  assert.equal(conditions.length, 2);
  assert.deepEqual(conditions[0], { price: { gt: 0, gte: 100 } });
  assert.equal(conditions[1].minQuantity, 1);
  assert.deepEqual(conditions[1].price, { gt: 0 });
  const validFromCutoff = conditions[1].validFrom.lte;
  const validToCutoff = conditions[1].OR[1].validTo.gte;
  assert.ok(validFromCutoff instanceof Date);
  assert.deepEqual(conditions[1].OR, [
    { validTo: null },
    { validTo: { gte: validFromCutoff } },
  ]);
  assert.equal(validToCutoff.getTime(), validFromCutoff.getTime());
});

test('listProducts: applies price range, featured flag, and allowlisted sorting without weakening public visibility', async () => {
  let capturedWhere;
  let capturedOrderBy;
  mockPrisma.product.findMany = async (args) => {
    capturedWhere = args.where;
    capturedOrderBy = args.orderBy;
    return [];
  };
  mockPrisma.product.count = async (args) => { recordCall('product.count', args); return 0; };

  await service.listProducts({
    skip: 0,
    take: 10,
    filters: { minPrice: '100', maxPrice: '500', featured: 'true', sortBy: 'title', sortOrder: 'asc', status: 'DRAFT' },
    caller: anonymous,
  });

  assert.equal(capturedWhere.status, 'PUBLISHED');
  assert.equal(capturedWhere.visibility, 'PUBLIC');
  assert.equal(capturedWhere.isFeatured, true);
  assert.deepEqual(capturedWhere.prices, { some: { AND: [{ price: { gt: 0, gte: 100, lte: 500 } }] } });
  assert.deepEqual(capturedOrderBy, [{ title: 'asc' }, { id: 'asc' }]);
});

test('listProducts: rejects invalid price ranges and unsupported sort fields', async () => {
  await assert.rejects(
    () => service.listProducts({ skip: 0, take: 10, filters: { minPrice: 900, maxPrice: 100 }, caller: anonymous }),
    (err) => err.statusCode === 400 && err.code === 'INVALID_PRICE_RANGE'
  );
  await assert.rejects(
    () => service.listProducts({ skip: 0, take: 10, filters: { sortBy: 'password' }, caller: anonymous }),
    (err) => err.statusCode === 400 && err.code === 'INVALID_SORT_FIELD'
  );
});

test('listProducts: a company user is forced to their own companyId, ignoring any filters.companyId', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({ skip: 0, take: 10, filters: { companyId: 999 }, caller: companyA });
  assert.equal(capturedWhere.companyId, 10); // caller's own company, not the requested 999
});

test('listProducts: SUPER_ADMIN can filter by any companyId and any status', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({ skip: 0, take: 10, filters: { companyId: 999, status: 'DRAFT' }, caller: superAdmin });
  assert.equal(capturedWhere.companyId, 999);
  assert.equal(capturedWhere.status, 'DRAFT');
});

// ── changeProductStatus: state machine ────────────────────────

test('changeProductStatus: DRAFT --submitReview--> PENDING_REVIEW succeeds when ready', async () => {
  fx.product = draftProduct({ status: 'DRAFT' });
  mockPrisma.product.findFirst = async (args) => {
    // validateProductReadyForReview does its own findFirst with `include` —
    // return a fully "ready" product for that call, and the plain product
    // for the initial existence check.
    if (args.include) {
      return {
        ...fx.product,
        title: 'Valid title', description: 'desc', categoryId: 1, subcategoryId: 1,
        images: [{ id: 1 }], prices: [{ id: 1 }],
        subcategory: { specificationTemplate: null },
      };
    }
    return fx.product;
  };
  const result = await service.changeProductStatus(1, 'submitReview', companyA);
  assert.ok(result);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_STATUS_CHANGED');
  assert.equal(audit.entityType, 'Product');
  assert.equal(audit.actorUserId, Number(companyA.id));
  assert.equal(audit.actorAccessType, 'COMPANY');
  assert.equal(audit.before.status, 'DRAFT');
  assert.equal(audit.after.status, 'PENDING_REVIEW');
});

test('changeProductStatus: submitReview fails if the product isn\'t ready (missing images/prices)', async () => {
  fx.product = draftProduct({ status: 'DRAFT' });
  mockPrisma.product.findFirst = async (args) => {
    if (args.include) {
      return {
        ...fx.product,
        title: '', description: '', categoryId: null, subcategoryId: null,
        images: [], prices: [],
        subcategory: { specificationTemplate: null },
      };
    }
    return fx.product;
  };
  await assert.rejects(
    () => service.changeProductStatus(1, 'submitReview', companyA),
    (err) => err.statusCode === 400 && err.code === 'PRODUCT_REVIEW_VALIDATION_FAILED' && err.details.length > 0
  );
});

test('changeProductStatus: an invalid transition (e.g. DRAFT -> publish) is rejected', async () => {
  fx.product = draftProduct({ status: 'DRAFT' });
  await assert.rejects(
    () => service.changeProductStatus(1, 'publish', superAdmin),
    (err) => err.statusCode === 400 && err.code === 'INVALID_STATUS_TRANSITION'
  );
});

test('changeProductStatus: company can publish its own product after STAFF approval', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'APPROVED' });

  await service.changeProductStatus(1, 'publish', companyA);

  const updateArgs = calls['product.update'].at(-1);
  assert.equal(updateArgs.data.status, 'PUBLISHED');
});

test('changeProductStatus: company cannot publish a HIDDEN product without renewed STAFF approval', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'HIDDEN' });

  await assert.rejects(
    () => service.changeProductStatus(1, 'publish', companyA),
    (err) => err.statusCode === 403 && err.code === 'PRODUCT_REQUIRES_STAFF_APPROVAL'
  );
  assert.equal((calls['product.update'] || []).length, 0, 'product status must not change');
});

test('changeProductStatus: STAFF can republish a previously approved HIDDEN product', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'HIDDEN' });

  await service.changeProductStatus(1, 'publish', superAdmin);

  const updateArgs = calls['product.update'].at(-1);
  assert.equal(updateArgs.data.status, 'PUBLISHED');
});

test('changeProductStatus: STAFF with products.publish can publish across companies', async () => {
  const staffPublisher = { id: 5, roles: ['PRODUCT_MODERATOR'], accessType: 'STAFF', permissions: ['products.publish'] };
  for (const status of ['APPROVED', 'HIDDEN']) {
    fx.product = draftProduct({ companyId: 10, status });
    await service.changeProductStatus(1, 'publish', staffPublisher);
    assert.equal(calls['product.update'].at(-1).data.status, 'PUBLISHED');
  }
});

test('changeProductStatus: reject requires a non-empty comment', async () => {
  fx.product = draftProduct({ status: 'PENDING_REVIEW' });
  await assert.rejects(
    () => service.changeProductStatus(1, 'reject', superAdmin, '   '),
    (err) => err.statusCode === 400 && err.code === 'REJECTION_REASON_REQUIRED'
  );
});

test('changeProductStatus: PENDING_REVIEW --reject--> REJECTED succeeds with a reason', async () => {
  fx.product = draftProduct({ status: 'PENDING_REVIEW' });
  const result = await service.changeProductStatus(1, 'reject', superAdmin, 'Missing certificate');
  assert.ok(result);
  const historyCall = calls['productStatusHistory.create'].at(-1);
  assert.equal(historyCall.data.newStatus, 'REJECTED');
  assert.equal(historyCall.data.comment, 'Missing certificate');
});

test('changeProductStatus: PUBLISHED --archive--> ARCHIVED succeeds (archive is allowed from almost any state)', async () => {
  fx.product = draftProduct({ status: 'PUBLISHED' });
  const result = await service.changeProductStatus(1, 'archive', superAdmin);
  assert.ok(result);
});

test('changeProductStatus: a company user cannot submitReview on another company\'s product', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'DRAFT' });
  await assert.rejects(
    () => service.changeProductStatus(1, 'submitReview', companyB),
    (err) => err.statusCode === 403
  );
});

// ── createProduct: company scoping ────────────────────────────

test('createProduct: SUPER_ADMIN role in COMPANY context cannot spoof companyId', async () => {
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1, companyId: 999 }, companySuperAdmin),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN',
  );
});

test('createProduct: SUPER_ADMIN must specify a companyId explicitly (no implicit own-company fallback unless caller has one)', async () => {
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, superAdmin),
    (err) => err.statusCode === 400 && err.code === 'COMPANY_REQUIRED'
  );
});

test('createProduct: a company user cannot spoof a companyId that isn\'t their own (rejected, not silently overridden)', async () => {
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1, companyId: 999 }, companyA),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('createProduct: CUSTOMER cannot impersonate a company through a stale companyId claim', async () => {
  const customer = {
    id: 8,
    accessType: 'CUSTOMER',
    roles: ['CUSTOMER_USER'],
    permissions: ['products.create', 'products.read'],
    companyId: 10,
  };
  await assert.rejects(
    () => service.createProduct({ title: 'Spoofed', categoryId: 1, subcategoryId: 1 }, customer),
    (error) => error.statusCode === 403 && error.code === 'FORBIDDEN',
  );
  assert.equal(calls['product.create']?.length ?? 0, 0);
});

test('createProduct: writes central audit in the product transaction', async () => {
  fx.createdProduct = { id: 1, companyId: 10, categoryId: 1, subcategoryId: 1, status: 'DRAFT', visibility: 'PUBLIC', prices: [] };
  await service.createProduct({ title: 'Audited product', categoryId: 1, subcategoryId: 1 }, companyA);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_CREATED');
  assert.equal(audit.entityType, 'Product');
  assert.equal(audit.entityId, 1);
  assert.equal(audit.actorUserId, companyA.id);
  assert.equal(audit.companyId, 10);
  assert.equal(audit.tx, mockPrisma);
  assert.equal(audit.after.companyId, 10);
});

test('createProduct: retail eligibility is explicit and passed through only when enabled', async () => {
  await service.createProduct({
    title: 'Retail candidate',
    categoryId: 1,
    subcategoryId: 1,
    retailEnabled: true,
  }, companyA);
  const createArgs = calls['product.create'].at(-1);
  assert.equal(createArgs.data.retailEnabled, true);
});

test('createProduct: a company user creates products under their own company when no companyId is sent', async () => {
  await service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA);
  const createArgs = calls['product.create'].at(-1);
  assert.equal(createArgs.data.companyId, 10);
});

test('createProduct: derives a shared catalogCode from manufacturer and model when omitted', async () => {
  await service.createProduct({
    title: 'Cisco Catalyst',
    categoryId: 1,
    subcategoryId: 1,
    brand: 'Cisco',
    model: 'C9300-48P',
  }, companyA);
  const createArgs = calls['product.create'].at(-1);
  assert.equal(createArgs.data.catalogCode, 'TEL-CISCO-C9300-48P');
});

test('createProduct: rejects a missing title before touching the database', async () => {
  await assert.rejects(
    () => service.createProduct({ categoryId: 1, subcategoryId: 1 }, companyA),
    (err) => err.statusCode === 400 && err.code === 'TITLE_REQUIRED'
  );
});

// ── deleteProduct: soft delete + tenant isolation ─────────────

test('deleteProduct: soft-deletes and atomically records lifecycle/activity audit', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await service.deleteProduct(1, companyA);
  const updateArgs = calls['product.update'].at(-1);
  assert.ok(updateArgs.data.deletedAt instanceof Date);
  assert.equal(updateArgs.data.status, 'ARCHIVED');
  const statusEvent = calls['productStatusHistory.create'].at(-1).data;
  assert.equal(statusEvent.previousStatus, 'DRAFT');
  assert.equal(statusEvent.newStatus, 'ARCHIVED');
  assert.equal(statusEvent.changedByUserId, companyA.id);
  const activity = calls['productActivityLog.create'].at(-1).data;
  assert.equal(activity.action, 'DELETE');
  assert.equal(activity.productId, 1);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_ARCHIVED');
  assert.equal(audit.entityType, 'Product');
  assert.equal(audit.actorUserId, companyA.id);
  assert.equal(audit.before.status, 'DRAFT');
  assert.equal(audit.after.status, 'ARCHIVED');
});

test('deleteProduct: a company cannot delete another company\'s product', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.deleteProduct(1, companyB),
    (err) => err.statusCode === 403
  );
});

// ── Upload guard clauses (file type / presence — not stream I/O) ─

test('uploadImage: rejects when no file was provided', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.uploadImage(1, undefined, companyA),
    (err) => err.statusCode === 400 && err.code === 'FILE_REQUIRED'
  );
});

test('uploadImage: records central audit with the database mutation', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const file = makeFile({
    filename: 'product.jpg',
    mimetype: 'image/jpeg',
    fields: { altText: { value: 'Front view' }, isPrimary: { value: 'true' } },
  });
  const image = await service.uploadImage(1, file, companyA);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_IMAGE_CREATED');
  assert.equal(audit.entityId, image.id);
  assert.equal(audit.after.altText, 'Front view');
  assert.equal(audit.after.isPrimary, true);
  assert.equal(audit.tx, mockPrisma);
  await fs.promises.rm(path.join(process.cwd(), 'uploads', 'products', 'images'), { recursive: true, force: true });
});

test('uploadImage: rejects an unsupported mimetype/extension before any file I/O', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const fakeFile = { filename: 'malware.exe', mimetype: 'application/x-msdownload', fields: {} };
  await assert.rejects(
    () => service.uploadImage(1, fakeFile, companyA),
    (err) => err.statusCode === 400 && err.code === 'INVALID_IMAGE_TYPE'
  );
});

test('uploadImage: still enforces tenant isolation before even checking the file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const fakeFile = { filename: 'photo.jpg', mimetype: 'image/jpeg', fields: {} };
  await assert.rejects(
    () => service.uploadImage(1, fakeFile, companyB), // wrong company
    (err) => err.statusCode === 403
  );
});

test('uploadDocument: records central audit with the database mutation', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const file = makeFile({
    filename: 'catalog.pdf',
    mimetype: 'application/pdf',
    fields: { type: { value: 'catalog' }, title: { value: 'Catalog 2026' } },
  });
  const document = await service.uploadDocument(1, file, companyA);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_DOCUMENT_CREATED');
  assert.equal(audit.entityId, document.id);
  assert.equal(audit.after.type, 'CATALOG');
  assert.equal(audit.after.title, 'Catalog 2026');
  assert.equal(audit.tx, mockPrisma);
  await fs.promises.rm(path.join(process.cwd(), 'uploads', 'products', 'documents'), { recursive: true, force: true });
});

test('uploadDocument: rejects a non-PDF file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const fakeFile = { filename: 'spec.docx', mimetype: 'application/msword', fields: {} };
  await assert.rejects(
    () => service.uploadDocument(1, fakeFile, companyA),
    (err) => err.statusCode === 400 && err.code === 'INVALID_DOCUMENT_TYPE'
  );
});

// ── Review-edit threshold (post-approval edits) ────────────────
// updateProduct is exercised here. In the mock, category/subcategory always
// resolve and slug lookups always return a free slug, so only the policy
// logic (status / editsSinceApproval / activity / notifications) is asserted.

function publishedProduct(overrides = {}) {
  return draftProduct({
    companyId: 10,
    status: 'PUBLISHED',
    categoryId: 1,
    subcategoryId: 1,
    editsSinceApproval: 0,
    ...overrides,
  });
}

test('updateProduct: persists explicit retail opt-in under normal product ownership rules', async () => {
  fx.product = publishedProduct({ retailEnabled: false, editsSinceApproval: 0 });
  await service.updateProduct(1, { retailEnabled: true }, companyA);
  const updateArgs = calls['product.update'].at(-1);
  assert.equal(updateArgs.data.retailEnabled, true);
});

test('updateProduct: writes central audit with changed field names and safe lifecycle snapshots', async () => {
  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1, visibility: 'PUBLIC' });
  fx.updatedProduct = { id: 1, companyId: 10, categoryId: 1, subcategoryId: 1, status: 'DRAFT', visibility: 'PUBLIC' };
  await service.updateProduct(1, { title: 'Changed title' }, companyA);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_UPDATED');
  assert.equal(audit.entityId, 1);
  assert.equal(audit.actorUserId, companyA.id);
  assert.equal(audit.tx, mockPrisma);
  assert.deepEqual(audit.metadata.changedFields, ['title', 'slug']);
  assert.equal(audit.before.companyId, 10);
  assert.equal(audit.after.companyId, 10);
  assert.equal(audit.after.visibility, 'PUBLIC');
});

test('updateProduct: below threshold — PUBLISHED edit keeps status and increments editsSinceApproval', async () => {
  fx.product = publishedProduct({ editsSinceApproval: 2, title: 'Old' });
  await service.updateProduct(1, { title: 'New' }, companyA);
  const updateArgs = calls['product.update'].at(-1);
  // Status field is not touched (still PUBLISHED); only the counter is bumped.
  assert.equal(updateArgs.data.status, undefined);
  assert.equal(updateArgs.data.editsSinceApproval, 3);
});

test('updateProduct: at threshold — PUBLISHED edit goes back to PENDING_REVIEW, counter resets, super admins notified', async () => {
  fx.product = publishedProduct({ editsSinceApproval: 4, title: 'Old' });
  fx.superAdminUserIds = [10, 11];
  await service.updateProduct(1, { description: 'New desc' }, companyA);

  const updateArgs = calls['product.update'].at(-1);
  assert.equal(updateArgs.data.status, 'PENDING_REVIEW');
  assert.equal(updateArgs.data.editsSinceApproval, 0);

  // Status history records the auto re-review.
  const historyCall = calls['productStatusHistory.create'].at(-1);
  assert.equal(historyCall.data.previousStatus, 'PUBLISHED');
  assert.equal(historyCall.data.newStatus, 'PENDING_REVIEW');

  // Every edit is written to the immutable activity trail.
  const activity = calls['productActivityLog.create'].at(-1);
  assert.equal(activity.data.action, 'EDIT');
  assert.equal(activity.data.productId, 1);

  // Staff are notified that the product needs re-review.
  const notify = calls['notification.createMany'].at(-1);
  assert.deepEqual(notify.data.map((item) => item.userId), [10, 11]);
});

test('updateProduct: a company user with a customized threshold crosses earlier', async () => {
  fx.systemSetting = { value: '2' };
  fx.product = publishedProduct({ editsSinceApproval: 1 });
  await service.updateProduct(1, { title: 'New' }, companyA);
  const updateArgs = calls['product.update'].at(-1);
  assert.equal(updateArgs.data.status, 'PENDING_REVIEW');
  assert.equal(updateArgs.data.editsSinceApproval, 0);
});

test('updateProduct: admin edits never bump editsSinceApproval and never auto re-review', async () => {
  fx.product = publishedProduct({ editsSinceApproval: 3 });
  await service.updateProduct(1, { title: 'New' }, superAdmin);
  const updateArgs = calls['product.update'].at(-1);
  assert.equal(updateArgs.data.status, undefined);
  assert.equal(updateArgs.data.editsSinceApproval, undefined);
});

test('updateProduct: company cannot edit PENDING_REVIEW / ARCHIVED post-approval or not', async () => {
  for (const status of ['PENDING_REVIEW', 'ARCHIVED']) {
    fx.product = publishedProduct({ status });
    await assert.rejects(
      () => service.updateProduct(1, { title: 'New' }, companyA),
      (err) => err.statusCode === 403 && err.code === 'PRODUCT_NOT_EDITABLE'
    );
  }
});

test('getReviewEditThreshold: reads the configured value and falls back to the default', async () => {
  fx.systemSetting = { value: '7' };
  assert.equal(await service.getReviewEditThreshold(), 7);
  fx.systemSetting = { value: 'bogus' };
  assert.equal(await service.getReviewEditThreshold(), 5);
  fx.systemSetting = null;
  assert.equal(await service.getReviewEditThreshold(), 5);
});

test('changeProductStatus: approve resets editsSinceApproval to 0', async () => {
  fx.product = draftProduct({ status: 'PENDING_REVIEW', editsSinceApproval: 3 });
  await service.changeProductStatus(1, 'approve', superAdmin);
  const updateArgs = calls['product.update'].at(-1);
  assert.equal(updateArgs.data.status, 'APPROVED');
  assert.equal(updateArgs.data.editsSinceApproval, 0);
});

test('changeProductStatus: every transition writes an activity log row', async () => {
  fx.product = draftProduct({ status: 'PUBLISHED' });
  await service.changeProductStatus(1, 'archive', superAdmin);
  const activity = calls['productActivityLog.create'].at(-1);
  assert.equal(activity.data.action, 'ARCHIVE');
  assert.equal(activity.data.detail, 'Status PUBLISHED → ARCHIVED');
});

test('createProduct: logs a CREATE activity row for the new product', async () => {
  fx.createdProduct = { id: 15 };
  await service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA);
  const activity = calls['productActivityLog.create'].at(-1);
  assert.equal(activity.data.action, 'CREATE');
  assert.equal(activity.data.productId, 15);
});

// ── Input guards / argument normalization ────────────────────

test('createProduct: a non-numeric categoryId is rejected', async () => {
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 'abc', subcategoryId: 1 }, companyA),
    (err) => err.statusCode === 400 && err.code === 'VALIDATION_ERROR'
  );
});

test('createProduct: a caller without a company cannot create a product', async () => {
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, { id: 9, roles: [], permissions: [] }),
    (err) => err.statusCode === 400 && err.code === 'COMPANY_REQUIRED'
  );
});

test('createProduct: specifications must be a plain object', async () => {
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1, specifications: 'nope' }, companyA),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
});

test('createProduct: an unknown category is rejected', async () => {
  fx.category = null;
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA),
    (err) => err.code === 'CATEGORY_NOT_FOUND'
  );
});

test('createProduct: an inactive category is rejected', async () => {
  fx.category = { id: 1, status: 'DISABLED' };
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA),
    (err) => err.code === 'CATEGORY_INACTIVE'
  );
});

test('createProduct: an unknown subcategory is rejected', async () => {
  fx.subcategory = null;
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA),
    (err) => err.code === 'SUBCATEGORY_NOT_FOUND'
  );
});

test('createProduct: an inactive subcategory is rejected', async () => {
  fx.subcategory = { id: 1, categoryId: 1, status: 'DISABLED', specificationTemplate: null };
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA),
    (err) => err.code === 'SUBCATEGORY_INACTIVE'
  );
});

test('createProduct: a subcategory from another category is rejected', async () => {
  fx.subcategory = { id: 1, categoryId: 2, status: 'ACTIVE', specificationTemplate: null };
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA),
    (err) => err.code === 'SUBCATEGORY_CATEGORY_MISMATCH'
  );
});

test('createProduct: a missing company row is rejected', async () => {
  fx.company = null;
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, companyA),
    (err) => err.code === 'COMPANY_NOT_FOUND'
  );
});

test('createProduct: a taken slug is suffixed until it is free', async () => {
  fx.slugQueue = [{ id: 77 }, null];
  await service.createProduct({ title: 'Cool Product', categoryId: 1, subcategoryId: 1 }, companyA);
  const args = calls['product.create'].at(-1);
  assert.equal(args.data.slug, 'cool-product-2');
});

test('createProduct: price tiers are normalized and stored on create', async () => {
  await service.createProduct({
    title: 'New',
    categoryId: 1,
    subcategoryId: 1,
    priceTiers: [{ minQuantity: 1, maxQuantity: 10, price: 100, unit: 'IRR' }],
  }, companyA);
  const args = calls['product.create'].at(-1);
  assert.equal(args.data.prices.create[0].minQuantity, 1);
  assert.equal(args.data.prices.create[0].maxQuantity, 10);
  assert.equal(args.data.prices.create[0].price, 100);
});

test('createProduct: overlapping price tiers are rejected', async () => {
  await assert.rejects(
    () => service.createProduct({
      title: 'New',
      categoryId: 1,
      subcategoryId: 1,
      priceTiers: [
        { minQuantity: 1, maxQuantity: 10, price: 100 },
        { minQuantity: 5, maxQuantity: 20, price: 90 },
      ],
    }, companyA),
    (err) => err.code === 'PRICE_TIER_OVERLAP' && err.statusCode === 409
  );
});

// ── Price tier validation (normalizePriceTier) ───────────────

test('addPriceTier: a negative price is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: -5 }, companyA),
    (err) => err.code === 'INVALID_PRICE'
  );
});

test('addPriceTier: maxQuantity below minQuantity is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 10, maxQuantity: 5, price: 100 }, companyA),
    (err) => err.code === 'INVALID_PRICE_TIER_RANGE'
  );
});

test('addPriceTier: a malformed validFrom is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100, validFrom: 'not-a-date' }, companyA),
    (err) => err.code === 'INVALID_PRICE_TIER_DATES'
  );
});

test('addPriceTier: a malformed validTo is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100, validTo: 'not-a-date' }, companyA),
    (err) => err.code === 'INVALID_PRICE_TIER_DATES'
  );
});

test('addPriceTier: validTo before validFrom is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, {
      minQuantity: 1,
      price: 100,
      validFrom: '2030-01-01',
      validTo: '2029-01-01',
    }, companyA),
    (err) => err.code === 'INVALID_PRICE_TIER_DATES'
  );
});

test('addPriceTier: a non-positive minQuantity is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 0, price: 100 }, companyA),
    (err) => err.code === 'VALIDATION_ERROR'
  );
});

test('addPriceTier: a quantity range overlapping an existing tier is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.priceTiers = [{ id: 1, minQuantity: 1, maxQuantity: null }];
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyA),
    (err) => err.code === 'PRICE_TIER_OVERLAP' && err.statusCode === 409
  );
});

test('addPriceTier: crossing the review threshold pushes the product back to review', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'PUBLISHED', editsSinceApproval: 4 });
  fx.superAdminUserIds = [10];
  await service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyA);

  const productUpdate = calls['product.update'].at(-1);
  assert.equal(productUpdate.data.status, 'PENDING_REVIEW');
  assert.equal(productUpdate.data.editsSinceApproval, 0);
  assert.ok(calls['notification.createMany'].length > 0);
});

// ── updatePriceTier / deletePriceTier / upsertPrice ──────────

test('updatePriceTier: a missing tier is 404', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = null;
  await assert.rejects(
    () => service.updatePriceTier(1, 5, { minQuantity: 1, price: 100 }, companyA),
    (err) => err.statusCode === 404 && err.code === 'PRICE_TIER_NOT_FOUND'
  );
});

test('addPriceTier: writes central audit atomically with price history', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await service.addPriceTier(1, { minQuantity: 1, price: 500, unit: 'IRR' }, companyA);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_PRICE_TIER_CREATED');
  assert.equal(audit.entityType, 'ProductPriceTier');
  assert.equal(audit.actorUserId, companyA.id);
  assert.equal(audit.companyId, 10);
  assert.equal(audit.tx, mockPrisma);
  assert.equal(audit.before, null);
  assert.equal(audit.after.productId, 1);
  assert.equal(audit.after.price, 500);
});

test('updatePriceTier: rewrites the tier and records what changed', async () => {
  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR' };
  await service.updatePriceTier(1, 5, { price: 150 }, companyA);

  const args = calls['productPriceTier.update'].at(-1);
  assert.equal(args.where.id, 5);
  assert.equal(args.data.price, 150);

  const history = calls['productStatusHistory.create'].at(-1);
  assert.match(history.data.comment, /قیمت: 100 → 150/);
  assert.equal(calls['productActivityLog.create'].at(-1).data.action, 'PRICE_TIER_UPDATE');
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_PRICE_TIER_UPDATED');
  assert.equal(audit.before.price, 100);
  assert.equal(audit.after.price, 150);
  assert.equal(audit.tx, mockPrisma);
});

test('updatePriceTier: an unchanged tier writes no status history', async () => {
  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR' };
  const historyBefore = (calls['productStatusHistory.create'] || []).length;
  await service.updatePriceTier(1, 5, { price: 100, minQuantity: 1, maxQuantity: null }, companyA);
  assert.equal((calls['productStatusHistory.create'] || []).length, historyBefore);
});

test('updatePriceTier: an overlapping range is rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: 10, price: 100 };
  fx.priceTiers = [{ id: 6, minQuantity: 1, maxQuantity: 5 }];
  await assert.rejects(
    () => service.updatePriceTier(1, 5, { minQuantity: 1, maxQuantity: 10, price: 100 }, companyA),
    (err) => err.code === 'PRICE_TIER_OVERLAP' && err.statusCode === 409
  );
});

test('updatePriceTier: crossing the review threshold also updates the product row', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'PUBLISHED', editsSinceApproval: 4 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR' };
  fx.superAdminUserIds = [10];
  await service.updatePriceTier(1, 5, { price: 150 }, companyA);

  const productUpdate = calls['product.update'].at(-1);
  assert.equal(productUpdate.where.id, 1);
  assert.equal(productUpdate.data.status, 'PENDING_REVIEW');
  assert.equal(productUpdate.data.editsSinceApproval, 0);
});

test('deletePriceTier: a missing tier is 404', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = null;
  await assert.rejects(
    () => service.deletePriceTier(1, 5, companyA),
    (err) => err.statusCode === 404 && err.code === 'PRICE_TIER_NOT_FOUND'
  );
});

test('deletePriceTier: deletes the tier and logs the removal', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, minQuantity: 1, price: 100 };
  await service.deletePriceTier(1, 5, companyA);
  assert.equal(calls['productPriceTier.delete'].at(-1).where.id, 5);
  assert.equal(calls['productActivityLog.create'].at(-1).data.action, 'PRICE_TIER_DELETE');
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_PRICE_TIER_DELETED');
  assert.equal(audit.before.price, 100);
  assert.equal(audit.after, null);
  assert.equal(audit.tx, mockPrisma);
});

test('deletePriceTier: crossing the review threshold updates status and notifies staff', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'PUBLISHED', editsSinceApproval: 4 });
  fx.existingTier = { id: 5, minQuantity: 1, price: 100 };
  fx.superAdminUserIds = [10];

  await service.deletePriceTier(1, 5, companyA);

  const productUpdate = calls['product.update'].at(-1);
  assert.equal(productUpdate.data.status, 'PENDING_REVIEW');
  assert.equal(productUpdate.data.editsSinceApproval, 0);
  assert.equal(calls['productStatusHistory.create'].at(-1).data.newStatus, 'PENDING_REVIEW');
  assert.equal(calls['notification.createMany'].length > 0, true);
});

test('price tier creation records an immutable price snapshot', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10 });
  await service.addPriceTier(1, { minQuantity: 1, maxQuantity: 5, price: 100, unit: 'IRR' }, companyA);
  const snapshot = calls['productPriceSnapshot.create'].at(-1).data;
  assert.equal(snapshot.productId, 1);
  assert.equal(snapshot.priceTierId, 99);
  assert.equal(snapshot.price, 100);
  assert.equal(snapshot.action, 'CREATE');
});

test('price tier update records a snapshot only for a changed tier', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR' };
  await service.updatePriceTier(1, 5, { price: 150 }, companyA);
  assert.equal(calls['productPriceSnapshot.create'].at(-1).data.action, 'UPDATE');
  assert.equal(calls['productPriceSnapshot.create'].at(-1).data.price, 150);
});

test('price tier deletion records the deleted tier value', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR' };
  await service.deletePriceTier(1, 5, companyA);
  const snapshot = calls['productPriceSnapshot.create'].at(-1).data;
  assert.equal(snapshot.action, 'DELETE');
  assert.equal(snapshot.priceTierId, 5);
  assert.equal(snapshot.price, 100);
});

test('wholesale price tiers never create retail chart snapshots', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10 });
  await service.addPriceTier(1, { minQuantity: 10, maxQuantity: 20, price: 80, unit: 'IRR' }, companyA);
  assert.equal(calls['productPriceSnapshot.create']?.length || 0, 0);
});

test('updating a wholesale tier does not create retail chart snapshots', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, minQuantity: 10, maxQuantity: 20, price: 80, unit: 'IRR' };
  await service.updatePriceTier(1, 5, { price: 75 }, companyA);
  assert.equal(calls['productPriceSnapshot.create']?.length || 0, 0);
});

test('changing the retail tier into a wholesale tier preserves the last retail value', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: 9, price: 100, unit: 'IRR' };
  await service.updatePriceTier(1, 5, { minQuantity: 10, maxQuantity: 20, price: 80 }, companyA);
  const snapshot = calls['productPriceSnapshot.create'].at(-1).data;
  assert.equal(snapshot.action, 'DELETE');
  assert.equal(snapshot.minQuantity, 1);
  assert.equal(snapshot.price, 100);
  assert.equal(calls['productPriceSnapshot.create'].length, 1);
});

test('retail tier metadata edits do not add duplicate chart points when price is unchanged', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, minQuantity: 1, maxQuantity: 9, price: 100, unit: 'IRR' };
  await service.updatePriceTier(1, 5, { maxQuantity: 8 }, companyA);
  assert.equal(calls['productPriceSnapshot.create']?.length || 0, 0);
});

test('a wholesale tier promoted to retail starts a retail history series', async () => {
  resetMocks();
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, minQuantity: 10, maxQuantity: 20, price: 80, unit: 'IRR' };
  await service.updatePriceTier(1, 5, { minQuantity: 1, maxQuantity: 9, price: 100 }, companyA);
  const snapshot = calls['productPriceSnapshot.create'].at(-1).data;
  assert.equal(snapshot.action, 'CREATE');
  assert.equal(snapshot.minQuantity, 1);
  assert.equal(snapshot.price, 100);
});

test('public retail price history returns all stored points and filters to retail', async () => {
  resetMocks();
  fx.product = { id: 1, status: 'PUBLISHED', visibility: 'PUBLIC', deletedAt: null };
  await service.getPublicPriceHistory(1);
  const query = calls['productPriceSnapshot.findMany'].at(-1);
  assert.equal(query.where.productId, 1);
  assert.equal(query.where.minQuantity, 1);
  assert.equal(query.where.recordedAt, undefined);
  assert.deepEqual(query.orderBy, { recordedAt: 'asc' });
});

test('upsertPrice: delegates to addPriceTier', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await service.upsertPrice(1, { minQuantity: 1, price: 100 }, companyA);
  assert.equal(calls['productPriceTier.create'].at(-1).data.minQuantity, 1);
});

// ── Specification validation ─────────────────────────────────

const valueFields = [
  { id: 1, key: 'weight', name: 'Weight', type: 'NUMBER', isRequired: true },
  { id: 2, key: 'color', name: 'Color', type: 'SELECT', isRequired: false, options: [{ value: 'red' }, { key: 'blue' }, { label: 'green' }, { name: 'cyan' }, 'plain'] },
  { id: 3, key: 'tags', name: 'Tags', type: 'MULTI_SELECT', isRequired: false, options: [{ value: 'a' }] },
  { id: 4, key: 'inStock', name: 'In stock', type: 'BOOLEAN', isRequired: false },
  { id: 5, key: 'releasedAt', name: 'Released', type: 'DATE', isRequired: false },
  { id: 6, key: 'note', name: 'Note', type: 'TEXT', isRequired: false },
  { id: 7, key: 'mystery', name: 'Mystery', type: 'WEIRD', isRequired: false },
];

// Template used by the `attributes` tests: nothing required, so a payload
// containing only `attributes` is valid on its own.
const attributeFields = [
  { id: 1, key: 'note', name: 'Note', type: 'TEXT', isRequired: false },
];

function createWithSpecs(specifications) {
  return service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1, specifications }, companyA);
}

test('specifications: every supported field type accepts a valid value', async () => {
  fx.subcategory = templateSubcategory(valueFields);
  await createWithSpecs({
    standard: {
      weight: 3.5,
      color: 'red',
      tags: ['a'],
      inStock: true,
      releasedAt: '2024-05-01',
      note: 'ok',
      mystery: { anything: true }, // unknown types fall through as valid
    },
  });
  assert.ok(calls['product.create'].length > 0);
});

test('specifications: a NUMBER field rejects text, SELECT rejects unknown options', async () => {
  fx.subcategory = templateSubcategory(valueFields);
  await assert.rejects(
    () => createWithSpecs({ standard: { weight: 'heavy' } }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
  await assert.rejects(
    () => createWithSpecs({ standard: { weight: 1, color: 'purple' } }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
  await assert.rejects(
    () => createWithSpecs({ standard: { weight: 1, color: 42 } }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
});

test('specifications: BOOLEAN / DATE / TEXT / MULTI_SELECT reject the wrong shape', async () => {
  fx.subcategory = templateSubcategory(valueFields);
  await assert.rejects(() => createWithSpecs({ standard: { weight: 1, inStock: 'yes' } }), (err) => err.code === 'INVALID_SPECIFICATIONS');
  await assert.rejects(() => createWithSpecs({ standard: { weight: 1, releasedAt: 'yesterday' } }), (err) => err.code === 'INVALID_SPECIFICATIONS');
  await assert.rejects(() => createWithSpecs({ standard: { weight: 1, tags: 'a' } }), (err) => err.code === 'INVALID_SPECIFICATIONS');
  await assert.rejects(() => createWithSpecs({ standard: { weight: 1, tags: ['zzz'] } }), (err) => err.code === 'INVALID_SPECIFICATIONS');
});

test('specifications: a missing required field fails validation', async () => {
  fx.subcategory = templateSubcategory(valueFields);
  await assert.rejects(
    () => createWithSpecs({ standard: { note: 'x' } }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
});

test('specifications: a SELECT with a non-array option list allows nothing', async () => {
  fx.subcategory = templateSubcategory([
    { id: 1, key: 'mode', name: 'Mode', type: 'SELECT', isRequired: false, options: 'nope' },
  ]);
  await assert.rejects(
    () => createWithSpecs({ standard: { mode: 'fast' } }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
});

test('specifications: only standard/attributes keys are allowed at the top level', async () => {
  fx.subcategory = templateSubcategory(valueFields);
  await assert.rejects(
    () => createWithSpecs({ extra: {} }),
    (err) => err.code === 'INVALID_SPECIFICATIONS' && /Unknown specification key/.test(err.message)
  );
  await assert.rejects(
    () => createWithSpecs({ standard: 'not-an-object' }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
});

test('specifications: an unknown standard key is rejected', async () => {
  fx.subcategory = templateSubcategory(valueFields);
  await assert.rejects(
    () => createWithSpecs({ standard: { weight: 1, colour: 'red' } }),
    (err) => err.code === 'INVALID_SPECIFICATIONS' && /Unknown standard specification key/.test(err.message)
  );
});

test('specifications: with no template any standard key is unknown', async () => {
  fx.subcategory = templateSubcategory([], { specificationTemplate: { isActive: false, fields: [] } });
  await assert.rejects(
    () => createWithSpecs({ standard: { weight: 1 } }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
  // …but an empty `standard` is fine.
  await createWithSpecs({ standard: {} });
});

test('specifications: reserved core fields in the template are skipped, not required', async () => {
  fx.subcategory = templateSubcategory([
    { id: 1, key: 'brand', name: 'Brand', type: 'TEXT', isRequired: true },
    { id: 2, key: 'model', name: 'Model', type: 'TEXT', isRequired: true },
    { id: 3, key: 'note', name: 'Note', type: 'TEXT', isRequired: false },
  ]);
  await createWithSpecs({ standard: {} });
  assert.ok(calls['product.create'].length > 0);
});

test('specifications: attributes must be an array of valid entries', async () => {
  fx.subcategory = templateSubcategory(attributeFields);
  await assert.rejects(
    () => createWithSpecs({ attributes: 'nope' }),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
  await assert.rejects(
    () => createWithSpecs({ attributes: ['x'] }),
    (err) => err.code === 'INVALID_SPECIFICATIONS' && /Each attribute must be an object/.test(err.message)
  );
  await assert.rejects(
    () => createWithSpecs({ attributes: Array.from({ length: 21 }, (_, i) => ({ fieldId: null, title: `t${i}`, value: 'v' })) }),
    (err) => err.code === 'INVALID_SPECIFICATIONS' && /Too many attributes/.test(err.message)
  );
});

test('specifications: attribute fieldId must be null or a template field', async () => {
  fx.subcategory = templateSubcategory(attributeFields);
  await assert.rejects(
    () => createWithSpecs({ attributes: [{ fieldId: 0, title: 't', value: 'v' }] }),
    (err) => /positive integer or null/.test(err.message)
  );
  await assert.rejects(
    () => createWithSpecs({ attributes: [{ fieldId: 999, title: 't', value: 'v' }] }),
    (err) => /does not exist in this subcategory template/.test(err.message)
  );
  await createWithSpecs({ attributes: [{ fieldId: 1, title: 't', value: 'v' }] });
  await createWithSpecs({ attributes: [{ fieldId: null, title: 'fresh', value: 'v' }] });
});

test('specifications: attribute titles are required, bounded and not reserved', async () => {
  fx.subcategory = templateSubcategory(attributeFields);
  await assert.rejects(
    () => createWithSpecs({ attributes: [{ fieldId: null, title: '   ', value: 'v' }] }),
    (err) => /title is required/.test(err.message)
  );
  await assert.rejects(
    () => createWithSpecs({ attributes: [{ fieldId: null, title: 'x'.repeat(101), value: 'v' }] }),
    (err) => /at most 100 characters/.test(err.message)
  );
  // Reserved product-core titles (latin, Persian, and ZWNJ-joined spellings).
  for (const title of ['Brand', ' برند ', 'زیر\u200cدسته']) {
    await assert.rejects(
      () => createWithSpecs({ attributes: [{ fieldId: null, title, value: 'v' }] }),
      (err) => err.code === 'RESERVED_SPECIFICATION_TITLE'
    );
  }
});

test('specifications: attribute values must be non-empty scalars within the length cap', async () => {
  fx.subcategory = templateSubcategory(attributeFields);
  await assert.rejects(
    () => createWithSpecs({ attributes: [{ fieldId: null, title: 'ok', value: {} }] }),
    (err) => /must be a non-empty text, number, or boolean/.test(err.message)
  );
  await assert.rejects(
    () => createWithSpecs({ attributes: [{ fieldId: null, title: 'ok', value: '' }] }),
    (err) => /must be a non-empty text, number, or boolean/.test(err.message)
  );
  await assert.rejects(
    () => createWithSpecs({ attributes: [{ fieldId: null, title: 'ok', value: 'x'.repeat(501) }] }),
    (err) => /too long/.test(err.message)
  );
  await createWithSpecs({ attributes: [{ fieldId: null, title: 'ok', value: 42 }] });
  await createWithSpecs({ attributes: [{ fieldId: null, title: 'ok', value: true }] });
});

test('specifications: duplicate attribute titles are rejected case-insensitively', async () => {
  fx.subcategory = templateSubcategory(attributeFields);
  await assert.rejects(
    () => createWithSpecs({
      attributes: [
        { fieldId: null, title: 'Range', value: 'a' },
        { fieldId: null, title: 'range', value: 'b' },
      ],
    }),
    (err) => /Duplicate attribute title/.test(err.message)
  );
});

// ── updateProduct paths ──────────────────────────────────────

function editableProduct(overrides = {}) {
  return draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1, specifications: {}, ...overrides });
}

test('updateProduct: a missing product is 404', async () => {
  fx.product = null;
  await assert.rejects(
    () => service.updateProduct(1, { title: 'New' }, companyA),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
});

test('updateProduct: a blank title is rejected', async () => {
  fx.product = editableProduct();
  await assert.rejects(
    () => service.updateProduct(1, { title: '   ' }, companyA),
    (err) => err.code === 'TITLE_REQUIRED'
  );
});

test('updateProduct: SUPER_ADMIN may transfer the product to another company', async () => {
  fx.product = editableProduct();
  await service.updateProduct(1, { companyId: 55 }, superAdmin);
  assert.equal(calls['product.update'].at(-1).data.companyId, 55);
});

test('updateProduct: replaces changed price tiers atomically and records the price audit', async () => {
  fx.product = editableProduct({ status: 'DRAFT' });
  fx.priceTiers = [{ id: 1, productId: 1, minQuantity: 1, maxQuantity: null, price: 100, unit: null }];

  await service.updateProduct(1, {
    title: 'Updated',
    priceTiers: [
      { minQuantity: 1, maxQuantity: 9, price: 125 },
      { minQuantity: 10, price: 100, unit: 'box' },
    ],
  }, companyA);

  assert.equal(calls['productPriceTier.delete'].at(-1).where.id, 1);
  const created = calls['productPriceTier.create'];
  assert.equal(created.length, 2);
  assert.equal(created[0].data.price, 125);
  assert.equal(created[1].data.minQuantity, 10);
  assert.equal(created[1].data.productId, 1);
  assert.equal(calls['productActivityLog.create'].some((call) => call.data.action === 'PRICE_TIER_UPDATE'), true);
  assert.equal(calls['productStatusHistory.create'].some((call) => call.data.comment === 'تغییر ردیف‌های قیمت محصول'), true);
  assert.equal(calls['productPriceSnapshot.create'].length, 1);
  assert.equal(calls['productPriceSnapshot.create'][0].data.action, 'UPDATE');
  assert.equal(Number(calls['productPriceSnapshot.create'][0].data.price), 125);
});

test('updateProduct: price tier reconciliation still completes when the edit threshold is crossed', async () => {
  fx.product = publishedProduct({ editsSinceApproval: 4 });
  fx.priceTiers = [{
    id: 7, productId: 1, minQuantity: 1, maxQuantity: null, price: '100', unit: null,
    validFrom: new Date('2020-01-01T00:00:00.000Z'), validTo: null,
  }];
  fx.superAdminUserIds = [99];

  await service.updateProduct(1, {
    title: 'Updated',
    priceTiers: [{ id: 7, minQuantity: 1, price: 125 }],
  }, companyA);

  const productUpdate = calls['product.update'].at(-1);
  assert.equal(productUpdate.data.status, 'PENDING_REVIEW');
  assert.equal(productUpdate.data.editsSinceApproval, 0);
  assert.equal(calls['productPriceTier.update'].at(-1).data.price, 125);
  assert.equal(calls['notification.createMany'].length > 0, true);
});

test('updateProduct: updates an existing price tier by ID and preserves validity metadata', async () => {
  const validFrom = new Date('2020-01-01T00:00:00.000Z');
  fx.product = editableProduct({ status: 'DRAFT' });
  fx.priceTiers = [{
    id: 7, productId: 1, minQuantity: 1, maxQuantity: 10, price: '100', unit: 'box',
    validFrom, validTo: null,
  }];

  await service.updateProduct(1, {
    title: 'Updated',
    priceTiers: [{ id: 7, minQuantity: 1, maxQuantity: 10, price: 125, unit: 'box' }],
  }, companyA);

  const update = calls['productPriceTier.update'].at(-1);
  assert.equal(update.where.id, 7);
  assert.equal(update.data.price, 125);
  assert.equal(update.data.validFrom.getTime(), validFrom.getTime());
  assert.equal(update.data.validTo, null);
  assert.equal((calls['productPriceTier.delete'] || []).length, 0);
  assert.equal((calls['productPriceTier.create'] || []).length, 0);
});

test('updateProduct: replacing the retail row at the same price does not create chart points', async () => {
  resetMocks();
  fx.product = editableProduct({ status: 'DRAFT' });
  fx.priceTiers = [{
    id: 7, productId: 1, minQuantity: 1, maxQuantity: null, price: '100', unit: 'IRR',
    validFrom: new Date('2020-01-01T00:00:00.000Z'), validTo: null,
  }];
  await service.updateProduct(1, {
    priceTiers: [{ minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR' }],
  }, companyA);
  assert.equal(calls['productPriceSnapshot.create']?.length || 0, 0);
});

test('updateProduct: full tier reconciliation records retail price changes for the chart', async () => {
  resetMocks();
  fx.product = editableProduct({ status: 'DRAFT' });
  fx.priceTiers = [{
    id: 7, productId: 1, minQuantity: 1, maxQuantity: 9, price: '100', unit: 'IRR',
    validFrom: new Date('2020-01-01T00:00:00.000Z'), validTo: null,
  }];
  await service.updateProduct(1, {
    priceTiers: [{ id: 7, minQuantity: 1, maxQuantity: 9, price: 125, unit: 'IRR' }],
  }, companyA);
  const snapshot = calls['productPriceSnapshot.create'].at(-1).data;
  assert.equal(calls['productPriceSnapshot.create'].length, 1);
  assert.equal(snapshot.action, 'UPDATE');
  assert.equal(snapshot.minQuantity, 1);
  assert.equal(Number(snapshot.price), 125);
});

test('updateProduct: full tier reconciliation does not record wholesale price changes', async () => {
  resetMocks();
  fx.product = editableProduct({ status: 'DRAFT' });
  fx.priceTiers = [{
    id: 7, productId: 1, minQuantity: 10, maxQuantity: 20, price: '80', unit: 'IRR',
    validFrom: new Date('2020-01-01T00:00:00.000Z'), validTo: null,
  }];
  await service.updateProduct(1, {
    priceTiers: [{ id: 7, minQuantity: 10, maxQuantity: 20, price: 75, unit: 'IRR' }],
  }, companyA);
  assert.equal(calls['productPriceSnapshot.create']?.length || 0, 0);
});

test('public retail price history requires an active, non-deleted seller', async () => {
  resetMocks();
  let capturedWhere;
  fx.product = { id: 1 };
  mockPrisma.product.findFirst = async (args) => {
    capturedWhere = args.where;
    return fx.product;
  };

  await service.getPublicPriceHistory(1);
  assert.deepEqual(capturedWhere.company, { status: 'ACTIVE', deletedAt: null });
});

test('public retail price history is not exposed for unpublished products', async () => {
  resetMocks();
  // Prisma enforces the status/visibility predicate; the unit mock represents
  // a non-matching query with no returned row.
  fx.product = null;
  assert.equal(await service.getPublicPriceHistory(1), null);
  assert.equal(calls['productPriceSnapshot.findMany']?.length || 0, 0);
});

test('updateProduct: does not recreate unchanged price tiers', async () => {
  fx.product = editableProduct({ status: 'DRAFT' });
  fx.priceTiers = [{
    id: 1, productId: 1, minQuantity: 1, maxQuantity: null, price: '100', unit: null,
    validFrom: new Date('2020-01-01T00:00:00.000Z'), validTo: null,
  }];

  await service.updateProduct(1, {
    title: 'Updated',
    priceTiers: [{ id: 1, minQuantity: 1, price: 100 }],
  }, companyA);

  assert.equal((calls['productPriceTier.delete'] || []).length, 0);
  assert.equal((calls['productPriceTier.create'] || []).length, 0);
  assert.equal((calls['productPriceTier.update'] || []).length, 0);
});

test('updateProduct: a company user may not transfer the product', async () => {
  fx.product = editableProduct();
  await assert.rejects(
    () => service.updateProduct(1, { companyId: 999 }, companyA),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('updateProduct: an admin status override is written to the status history', async () => {
  fx.product = editableProduct({ status: 'APPROVED' });
  await service.updateProduct(1, { status: 'HIDDEN', changeReason: 'temporarily hidden' }, superAdmin);

  const history = calls['productStatusHistory.create'].at(-1);
  assert.equal(history.data.previousStatus, 'APPROVED');
  assert.equal(history.data.newStatus, 'HIDDEN');
  assert.equal(history.data.comment, 'temporarily hidden');
});

test('updateProduct: changing the category re-validates the stored specifications', async () => {
  fx.product = editableProduct({ specifications: { bogus: 1 } });
  await assert.rejects(
    () => service.updateProduct(1, { categoryId: 1 }, companyA),
    (err) => err.code === 'INVALID_SPECIFICATIONS'
  );
});

test('updateProduct: a non-numeric subcategoryId is rejected', async () => {
  fx.product = editableProduct();
  await assert.rejects(
    () => service.updateProduct(1, { subcategoryId: 'x' }, companyA),
    (err) => err.code === 'VALIDATION_ERROR'
  );
});

test('deleteProduct: a missing product is 404', async () => {
  fx.product = null;
  await assert.rejects(
    () => service.deleteProduct(1, companyA),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
});

// ── listProducts filters ─────────────────────────────────────

test('listProducts: a search term becomes a case-insensitive OR over title/description/sku', async () => {
  let capturedWhere;
  mockPrisma.product.findMany = async (args) => { capturedWhere = args.where; return []; };
  await service.listProducts({ skip: 0, take: 10, filters: { search: 'router', categoryId: 3 }, caller: companyA });
  assert.equal(capturedWhere.OR[0].title.contains, 'router');
  assert.equal(capturedWhere.OR[2].sku.contains, 'router');
  assert.equal(capturedWhere.categoryId, 3);
});

// ── changeProductStatus edge cases ───────────────────────────

test('changeProductStatus: a missing product is 404', async () => {
  fx.product = null;
  await assert.rejects(
    () => service.changeProductStatus(999, 'archive', superAdmin),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
});

test('changeProductStatus: no recipients means no notification row is written', async () => {
  fx.product = draftProduct({ status: 'PENDING_REVIEW' });
  fx.superAdminUserIds = [];
  const notificationsBefore = (calls['notification.createMany'] || []).length;
  await service.changeProductStatus(1, 'approve', superAdmin);
  assert.equal((calls['notification.createMany'] || []).length, notificationsBefore);
});

test('changeProductStatus: submitReview notifies staff (super admins)', async () => {
  fx.product = draftProduct({ status: 'DRAFT' });
  fx.superAdminUserIds = [10, 11];
  mockPrisma.product.findFirst = async (args) => {
    if (args.include) {
      return {
        ...fx.product,
        title: 'Valid title', description: 'desc', categoryId: 1, subcategoryId: 1,
        images: [{ id: 1 }], prices: [{ id: 1 }],
        subcategory: { specificationTemplate: null },
      };
    }
    return fx.product;
  };
  await service.changeProductStatus(1, 'submitReview', companyA);
  assert.deepEqual(calls['notification.createMany'].at(-1).data.map((n) => n.userId), [10, 11]);
  // restore the default findFirst for later tests
  mockPrisma.product.findFirst = async (args) => { recordCall('product.findFirst', args); return fx.product; };
});

test('changeProductStatus: a review blocked by bad specifications reports the spec error', async () => {
  fx.product = draftProduct({ status: 'DRAFT' });
  mockPrisma.product.findFirst = async (args) => {
    if (args.include) {
      return {
        ...fx.product,
        title: 'Valid title', description: 'desc', categoryId: 1, subcategoryId: 1,
        images: [{ id: 1 }], prices: [{ id: 1 }],
        specifications: { bogus: 1 },
        subcategory: templateSubcategory(valueFields),
      };
    }
    return fx.product;
  };
  await assert.rejects(
    () => service.changeProductStatus(1, 'submitReview', companyA),
    (err) => err.code === 'PRODUCT_REVIEW_VALIDATION_FAILED'
      && err.details.some((d) => /Unknown specification key/.test(d))
  );
  mockPrisma.product.findFirst = async (args) => { recordCall('product.findFirst', args); return fx.product; };
});

// ── Image / document management ──────────────────────────────

test('uploadImage: stores the first image and makes it primary', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageCount = 0;
  const file = makeFile({
    filename: 'photo.jpg',
    mimetype: 'image/jpeg',
    fields: { altText: { value: 'front' }, isPrimary: { value: 'true' }, sortOrder: { value: '2' } },
  });

  const image = await service.uploadImage(1, file, companyA);
  assert.equal(image.altText, 'front');
  assert.equal(image.isPrimary, true);
  assert.equal(image.sortOrder, 2);
  assert.ok(image.url.startsWith('/uploads/products/images/'));

  const storedPath = path.join(process.cwd(), image.url.replace(/^\//, ''));
  assert.ok(fs.existsSync(storedPath));
  fs.rmSync(storedPath, { force: true });
  assert.equal(calls['productActivityLog.create'].at(-1).data.action, 'IMAGE_UPLOAD');
});

test('uploadImage: a non-primary upload on an image-bearing product', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageCount = 3;
  const file = makeFile({ filename: 'photo.png', mimetype: 'image/png', fields: {} });
  const image = await service.uploadImage(1, file, companyA);
  assert.equal(image.isPrimary, false);
  assert.equal(image.sortOrder, 3);
  fs.rmSync(path.join(process.cwd(), image.url.replace(/^\//, '')), { force: true });
});

test('uploadImage: audit failure rejects the operation and removes the stored file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.auditError = new Error('audit unavailable');
  const file = makeFile({ filename: 'audit-failure.jpg', mimetype: 'image/jpeg' });
  await assert.rejects(
    () => service.uploadImage(1, file, companyA),
    (err) => err.message === 'audit unavailable'
  );
  const files = fs.existsSync(imageDir) ? fs.readdirSync(imageDir) : [];
  assert.equal(files.some((name) => name.includes('audit-failure')), false);
});

test('uploadImage: rejects content that only spoofs an allowed MIME type and extension', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const before = fs.existsSync(imageDir) ? fs.readdirSync(imageDir).sort() : [];
  const file = makeFile({ filename: 'fake.jpg', mimetype: 'image/jpeg', content: 'not an image' });
  await assert.rejects(
    () => service.uploadImage(1, file, companyA),
    (err) => err.statusCode === 400 && err.code === 'INVALID_FILE_CONTENT'
  );
  assert.deepEqual(fs.existsSync(imageDir) ? fs.readdirSync(imageDir).sort() : [], before);
});

test('uploadImage: an invalid isPrimary flag is rejected before any I/O', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const file = makeFile({ filename: 'photo.jpg', mimetype: 'image/jpeg', fields: { isPrimary: { value: 'maybe' } } });
  await assert.rejects(
    () => service.uploadImage(1, file, companyA),
    (err) => err.code === 'INVALID_BOOLEAN'
  );
});

test('uploadImage: an invalid sortOrder is rejected before any I/O', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const file = makeFile({ filename: 'photo.jpg', mimetype: 'image/jpeg', fields: { sortOrder: { value: '-1' } } });
  await assert.rejects(
    () => service.uploadImage(1, file, companyA),
    (err) => err.code === 'INVALID_SORT_ORDER'
  );
});

test('uploadImage: an oversized image is rejected and cleaned up', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fs.mkdirSync(imageDir, { recursive: true });
  const before = fs.readdirSync(imageDir).sort();
  const file = { filename: 'big.jpg', mimetype: 'image/jpeg', fields: {}, file: largeStream(6) };

  await assert.rejects(
    () => service.uploadImage(1, file, companyA),
    (err) => err.code === 'FILE_TOO_LARGE' && err.statusCode === 413
  );
  assert.deepEqual(fs.readdirSync(imageDir).sort(), before);
});

test('uploadImage: a failed row insert removes the stored file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageCreateError = new Error('db down');
  fs.mkdirSync(imageDir, { recursive: true });
  const before = fs.readdirSync(imageDir).sort();
  const file = makeFile({ filename: 'photo.jpg', mimetype: 'image/jpeg' });

  await assert.rejects(
    () => service.uploadImage(1, file, companyA),
    (err) => err.message === 'db down'
  );
  assert.deepEqual(fs.readdirSync(imageDir).sort(), before);
});

test('deleteImage: a missing image is 404', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = null;
  await assert.rejects(
    () => service.deleteImage(1, 33, companyA),
    (err) => err.statusCode === 404 && err.code === 'IMAGE_NOT_FOUND'
  );
});

test('deleteImage: deletes the row and the file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, url: '/uploads/products/images/old.jpg', isPrimary: false };
  await service.deleteImage(1, 33, companyA);
  assert.equal(calls['productImage.delete'].at(-1).where.id, 33);
  assert.equal(calls['productActivityLog.create'].at(-1).data.action, 'IMAGE_DELETE');
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_IMAGE_DELETED');
  assert.equal(audit.entityId, 33);
  assert.equal(audit.tx, mockPrisma);
});

test('deleteImage: deleting the primary image promotes the next one', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageQueue = [
    { id: 33, url: '/uploads/products/images/old.jpg', isPrimary: true },
    { id: 34, url: '/uploads/products/images/next.jpg' },
  ];
  await service.deleteImage(1, 33, companyA);
  const promotion = calls['productImage.update'].at(-1);
  assert.equal(promotion.where.id, 34);
  assert.equal(promotion.data.isPrimary, true);
});

test('setPrimaryImage: a missing image is 404', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = null;
  await assert.rejects(
    () => service.setPrimaryImage(1, 33, companyA),
    (err) => err.statusCode === 404 && err.code === 'IMAGE_NOT_FOUND'
  );
});

test('setPrimaryImage: clears the old primary and sets the new one', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, url: '/uploads/products/images/new.jpg' };
  await service.setPrimaryImage(1, 33, companyA);
  assert.equal(calls['productImage.updateMany'].at(-1).data.isPrimary, false);
  assert.equal(calls['productImage.update'].at(-1).data.isPrimary, true);
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_IMAGE_PRIMARY_CHANGED');
  assert.equal(audit.after.isPrimary, true);
});

test('sortImages: duplicate ids are rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.sortImages(1, [{ id: 1, sortOrder: 0 }, { id: 1, sortOrder: 1 }], companyA),
    (err) => err.code === 'DUPLICATE_IMAGE_SORT'
  );
});

test('sortImages: images from another product are rejected', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageCount = 1;
  await assert.rejects(
    () => service.sortImages(1, [{ id: 1, sortOrder: 0 }, { id: 2, sortOrder: 1 }], companyA),
    (err) => err.code === 'INVALID_IMAGE_SORT'
  );
});

test('sortImages: reorders the images and logs the change', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.imageCount = 2;
  fx.images = [{ id: 2, sortOrder: 1 }];
  const result = await service.sortImages(1, [{ id: 1, sortOrder: 1 }, { id: 2, sortOrder: 0 }], companyA);
  assert.deepEqual(result, fx.images);
  assert.equal(calls['productActivityLog.create'].at(-1).data.action, 'IMAGE_SORT');
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_IMAGES_REORDERED');
  assert.equal(audit.entityId, 1);
  assert.deepEqual(audit.metadata.imageSort, [{ id: 1, sortOrder: 1 }, { id: 2, sortOrder: 0 }]);
});

test('uploadDocument: stores a typed document', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.documentCount = 0;
  const file = makeFile({
    filename: 'spec-sheet.pdf',
    mimetype: 'application/pdf',
    fields: { type: { value: 'datasheet' } },
  });

  const document = await service.uploadDocument(1, file, companyA);
  assert.equal(document.type, 'DATASHEET');
  assert.equal(document.title, 'spec-sheet.pdf'); // no title field → filename
  assert.ok(document.url.startsWith('/uploads/products/documents/'));
  fs.rmSync(path.join(process.cwd(), document.url.replace(/^\//, '')), { force: true });
  assert.equal(calls['productActivityLog.create'].at(-1).data.action, 'DOCUMENT_UPLOAD');
});

test('uploadDocument: audit failure rejects the operation and removes the stored file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.auditError = new Error('audit unavailable');
  const file = makeFile({ filename: 'audit-failure.pdf', mimetype: 'application/pdf', fields: { type: { value: 'MANUAL' } } });
  await assert.rejects(
    () => service.uploadDocument(1, file, companyA),
    (err) => err.message === 'audit unavailable'
  );
  const files = fs.existsSync(documentDir) ? fs.readdirSync(documentDir) : [];
  assert.equal(files.some((name) => name.includes('audit-failure')), false);
});

test('uploadDocument: rejects content that only spoofs the PDF MIME type and extension', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const before = fs.existsSync(documentDir) ? fs.readdirSync(documentDir).sort() : [];
  const file = makeFile({ filename: 'fake.pdf', mimetype: 'application/pdf', content: 'not a PDF', fields: { type: { value: 'MANUAL' } } });
  await assert.rejects(
    () => service.uploadDocument(1, file, companyA),
    (err) => err.statusCode === 400 && err.code === 'INVALID_FILE_CONTENT'
  );
  assert.deepEqual(fs.existsSync(documentDir) ? fs.readdirSync(documentDir).sort() : [], before);
});

test('uploadDocument: rejects an unknown document type', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const file = makeFile({ filename: 'spec.pdf', mimetype: 'application/pdf', fields: { type: { value: 'brochure' } } });
  await assert.rejects(
    () => service.uploadDocument(1, file, companyA),
    (err) => err.code === 'INVALID_DOCUMENT_TYPE' && /DATASHEET/.test(err.message)
  );
});

test('uploadDocument: a failed row insert removes the stored file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.documentCreateError = new Error('db down');
  fs.mkdirSync(documentDir, { recursive: true });
  const before = fs.readdirSync(documentDir).sort();
  const file = makeFile({ filename: 'spec.pdf', mimetype: 'application/pdf', fields: { type: { value: 'MANUAL' } } });

  await assert.rejects(
    () => service.uploadDocument(1, file, companyA),
    (err) => err.message === 'db down'
  );
  assert.deepEqual(fs.readdirSync(documentDir).sort(), before);
});

test('deleteDocument: a missing document is 404', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.document = null;
  await assert.rejects(
    () => service.deleteDocument(1, 44, companyA),
    (err) => err.statusCode === 404 && err.code === 'DOCUMENT_NOT_FOUND'
  );
});

test('deleteDocument: deletes the row and the file', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.document = { id: 44, type: 'DATASHEET', title: 'Datasheet', url: '/uploads/products/documents/old.pdf', sortOrder: 0 };
  await service.deleteDocument(1, 44, companyA);
  assert.equal(calls['productDocument.delete'].at(-1).where.id, 44);
  assert.equal(calls['productActivityLog.create'].at(-1).data.action, 'DOCUMENT_DELETE');
  const audit = calls['audit.record'].at(-1);
  assert.equal(audit.action, 'PRODUCT_DOCUMENT_DELETED');
  assert.equal(audit.entityId, 44);
  assert.equal(audit.before.type, 'DATASHEET');
  assert.equal(audit.tx, mockPrisma);
});

// ── History / activity trail ─────────────────────────────────

test('getProductHistory: a missing product is 404', async () => {
  fx.product = null;
  await assert.rejects(
    () => service.getProductHistory(999),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
});

test('getProductHistory: requires products.read for a management caller', async () => {
  fx.product = draftProduct();
  await assert.rejects(
    () => service.getProductHistory(1, { ...companyA, permissions: [] }),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('getProductHistory: company can read its own status timeline', async () => {
  fx.product = draftProduct({ companyId: 10 });
  assert.deepEqual(await service.getProductHistory(1, companyA), []);
  assert.deepEqual(calls['productStatusHistory.findMany'].at(-1).where, {
    productId: 1,
    product: { is: { companyId: 10, deletedAt: null } },
  });
});

test('getProductHistory: another company receives 404 and no audit query', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.getProductHistory(1, companyB),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
  assert.equal((calls['productStatusHistory.findMany'] || []).length, 0);
});

test('getProductHistory: STAFF moderator with products.read can read cross-company history', async () => {
  fx.product = draftProduct({ companyId: 10 });
  assert.deepEqual(await service.getProductHistory(1, staffModerator), []);
});

test('getProductHistory: CUSTOMER cannot read audit data even with a companyId claim', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.getProductHistory(1, { id: 8, accessType: 'CUSTOMER', companyId: 10, permissions: ['products.read'] }),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['productStatusHistory.findMany'] || []).length, 0);
});

test('getProductActivityLog: a missing product is 404', async () => {
  fx.product = null;
  await assert.rejects(
    () => service.getProductActivityLog(999),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
});

test('getProductActivityLog: requires products.read for a management caller', async () => {
  fx.product = draftProduct();
  await assert.rejects(
    () => service.getProductActivityLog(1, { ...companyA, permissions: [] }),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
});

test('getProductActivityLog: company can read its own activity rows', async () => {
  fx.product = draftProduct({ companyId: 10 });
  assert.deepEqual(await service.getProductActivityLog(1, companyA), []);
  assert.deepEqual(calls['productActivityLog.findMany'].at(-1).where, {
    productId: 1,
    product: { is: { companyId: 10, deletedAt: null } },
  });
});

test('getProductActivityLog: another company receives 404 and no audit query', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.getProductActivityLog(1, companyB),
    (err) => err.statusCode === 404 && err.code === 'PRODUCT_NOT_FOUND'
  );
  assert.equal((calls['productActivityLog.findMany'] || []).length, 0);
});

test('getProductActivityLog: STAFF moderator with products.read can read cross-company activity', async () => {
  fx.product = draftProduct({ companyId: 10 });
  assert.deepEqual(await service.getProductActivityLog(1, staffModerator), []);
});

test('getProductActivityLog: CUSTOMER cannot read audit data even with a companyId claim', async () => {
  fx.product = draftProduct({ companyId: 10 });
  await assert.rejects(
    () => service.getProductActivityLog(1, { id: 8, accessType: 'CUSTOMER', companyId: 10, permissions: ['products.read'] }),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['productActivityLog.findMany'] || []).length, 0);
});

// ── Explicit STAFF write scope and featured permission ───────────────

test('STAFF product creation requires products.create and an explicit target company', async () => {
  const staffWithoutCreate = { id: 5, accessType: 'STAFF', permissions: [], roles: ['PRODUCT_MODERATOR'] };
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1, companyId: 10 }, staffWithoutCreate),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );

  const staffCreator = { id: 5, accessType: 'STAFF', permissions: ['products.create'], roles: ['PRODUCT_MODERATOR'] };
  await assert.rejects(
    () => service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1 }, staffCreator),
    (err) => err.statusCode === 400 && err.code === 'COMPANY_REQUIRED'
  );

  await service.createProduct({ title: 'New', categoryId: 1, subcategoryId: 1, companyId: 20 }, staffCreator);
  assert.equal(calls['product.create'].at(-1).data.companyId, 20);
});

test('STAFF with products.update may update another company product; STAFF without it is denied', async () => {
  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1 });
  const unauthorizedStaff = { id: 5, accessType: 'STAFF', permissions: ['products.read'], companyId: 999 };
  await assert.rejects(
    () => service.updateProduct(1, { title: 'Changed' }, unauthorizedStaff),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['product.update'] || []).length, 0);

  const authorizedStaff = { id: 5, accessType: 'STAFF', permissions: ['products.update'], companyId: 999 };
  await service.updateProduct(1, { title: 'Changed' }, authorizedStaff);
  assert.equal(calls['product.update'].at(-1).data.title, 'Changed');
});

test('STAFF with products.delete may delete another company product', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const staffDeleter = { id: 5, accessType: 'STAFF', permissions: ['products.delete'], companyId: 999 };
  await service.deleteProduct(1, staffDeleter);
  assert.equal(calls['product.update'].at(-1).data.status, 'ARCHIVED');
  assert.ok(calls['product.update'].at(-1).data.deletedAt instanceof Date);
});

test('STAFF product price/media writes require the exact operation permission across companies', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const staffWithoutMedia = { id: 5, accessType: 'STAFF', permissions: ['products.update'], companyId: 999 };
  await assert.rejects(
    () => service.uploadImage(1, undefined, staffWithoutMedia),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );

  const staffWithMedia = { id: 5, accessType: 'STAFF', permissions: ['product_images.create'], companyId: 999 };
  await assert.rejects(
    () => service.uploadImage(1, undefined, staffWithMedia),
    (err) => err.statusCode === 400 && err.code === 'FILE_REQUIRED'
  );
});

test('createProduct requires products.feature to create a featured product', async () => {
  const staffCreator = { id: 5, accessType: 'STAFF', permissions: ['products.create'], roles: ['PRODUCT_MODERATOR'] };
  await assert.rejects(
    () => service.createProduct({ title: 'Featured', categoryId: 1, subcategoryId: 1, companyId: 10, isFeatured: true }, staffCreator),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );

  const featuredCreator = { ...staffCreator, permissions: ['products.create', 'products.feature'] };
  await service.createProduct({ title: 'Featured', categoryId: 1, subcategoryId: 1, companyId: 10, isFeatured: true }, featuredCreator);
  assert.equal(calls['product.create'].at(-1).data.isFeatured, true);
});

test('updateProduct requires products.feature only when isFeatured changes', async () => {
  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1, isFeatured: false });
  await assert.rejects(
    () => service.updateProduct(1, { isFeatured: true }, companyA),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['product.update'] || []).length, 0);

  const featuredCompany = { ...companyA, permissions: ['products.read', 'products.update', 'products.feature'] };
  await service.updateProduct(1, { isFeatured: true }, featuredCompany);
  assert.equal(calls['product.update'].at(-1).data.isFeatured, true);
});

test('company cannot call STAFF-only moderation actions directly through the service', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'PENDING_REVIEW' });
  await assert.rejects(
    () => service.changeProductStatus(1, 'approve', companyA),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['product.update'] || []).length, 0);
});


test('CUSTOMER with stray companyId and product permissions cannot create or publish products', async () => {
  const customer = { id: 8, accessType: 'CUSTOMER', companyId: 10, permissions: ['products.create', 'products.publish'] };
  await assert.rejects(
    () => service.createProduct({ title: 'Invalid', categoryId: 1, subcategoryId: 1 }, customer),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );

  fx.product = draftProduct({ companyId: 10, status: 'APPROVED' });
  await assert.rejects(
    () => service.changeProductStatus(1, 'publish', customer),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['product.update'] || []).length, 0);
});


test('STAFF with products.update and products.feature may change featured placement cross-company', async () => {
  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1, isFeatured: false });
  const staffFeaturedEditor = { id: 5, accessType: 'STAFF', companyId: 999, permissions: ['products.update', 'products.feature'] };
  await service.updateProduct(1, { isFeatured: true }, staffFeaturedEditor);
  assert.equal(calls['product.update'].at(-1).data.isFeatured, true);
});

test('SUPER_ADMIN may set featured placement during create and update', async () => {
  await service.createProduct({ title: 'Featured', categoryId: 1, subcategoryId: 1, companyId: 10, isFeatured: true }, superAdmin);
  assert.equal(calls['product.create'].at(-1).data.isFeatured, true);

  fx.product = draftProduct({ companyId: 10, categoryId: 1, subcategoryId: 1, isFeatured: false });
  await service.updateProduct(1, { isFeatured: true }, superAdmin);
  assert.equal(calls['product.update'].at(-1).data.isFeatured, true);
});

test('STAFF without products.publish cannot publish across companies', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'APPROVED' });
  const staffWithoutPublish = { id: 5, accessType: 'STAFF', companyId: 999, permissions: ['products.read'] };
  await assert.rejects(
    () => service.changeProductStatus(1, 'publish', staffWithoutPublish),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['product.update'] || []).length, 0);
});

test('COMPANY service calls enforce the same operation permissions as the routes', async () => {
  const readOnlyCompany = { id: 22, accessType: 'COMPANY', companyId: 10, permissions: ['products.read'] };
  fx.product = draftProduct({ companyId: 10 });

  await assert.rejects(
    () => service.updateProduct(1, { title: 'Unauthorized edit' }, readOnlyCompany),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => service.addPriceTier(1, { minQuantity: 1, price: 100 }, readOnlyCompany),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => service.uploadImage(1, makeFile({ filename: 'x.jpg', mimetype: 'image/jpeg' }), readOnlyCompany),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  await assert.rejects(
    () => service.uploadDocument(1, makeFile({ filename: 'x.pdf', mimetype: 'application/pdf', fields: { type: { value: 'manual' } } }), readOnlyCompany),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['product.update'] || []).length, 0);
  assert.equal((calls['productPriceTier.create'] || []).length, 0);
  assert.equal((calls['productImage.create'] || []).length, 0);
  assert.equal((calls['productDocument.create'] || []).length, 0);
});

test('COMPANY createProduct requires products.create when called without route middleware', async () => {
  const readOnlyCompany = { id: 22, accessType: 'COMPANY', companyId: 10, permissions: ['products.read'] };
  await assert.rejects(
    () => service.createProduct({ title: 'Unauthorized', categoryId: 1, subcategoryId: 1 }, readOnlyCompany),
    (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
  );
  assert.equal((calls['product.create'] || []).length, 0);
});

test('STAFF with products.update may manage price tiers across companies', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const staffPriceEditor = { id: 5, accessType: 'STAFF', companyId: 999, permissions: ['products.update'] };
  await service.addPriceTier(1, { minQuantity: 1, price: 500 }, staffPriceEditor);
  assert.equal(calls['productPriceTier.create'].at(-1).data.productId, 1);
});

// ── Parent-child ID mismatch tests (IDOR regression) ─────────────

test('addPriceTier: tier is created with the validated productId from URL', async () => {
  fx.product = draftProduct({ companyId: 10 });
  const tier = await service.addPriceTier(1, { minQuantity: 1, price: 100 }, companyA);
  assert.equal(tier.productId, 1);
});

test('updatePriceTier: rejects when tierId does not belong to the productId in URL (parent-child mismatch)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, productId: 999, minQuantity: 1, maxQuantity: null, price: 100, unit: 'IRR' };

  await assert.rejects(
    () => service.updatePriceTier(1, 5, { price: 150 }, companyA),
    (err) => err.statusCode === 404 && err.code === 'PRICE_TIER_NOT_FOUND'
  );
});

test('deletePriceTier: rejects when tierId does not belong to the productId in URL (parent-child mismatch)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.existingTier = { id: 5, productId: 999, minQuantity: 1, price: 100 };

  await assert.rejects(
    () => service.deletePriceTier(1, 5, companyA),
    (err) => err.statusCode === 404 && err.code === 'PRICE_TIER_NOT_FOUND'
  );
});

test('deleteImage: rejects when imageId does not belong to the productId in URL (parent-child mismatch)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, productId: 999, url: '/uploads/products/images/foreign.jpg', isPrimary: false };

  await assert.rejects(
    () => service.deleteImage(1, 33, companyA),
    (err) => err.statusCode === 404 && err.code === 'IMAGE_NOT_FOUND'
  );
});

test('setPrimaryImage: rejects when imageId does not belong to the productId in URL (parent-child mismatch)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.image = { id: 33, productId: 999, url: '/uploads/products/images/foreign.jpg', isPrimary: false };

  await assert.rejects(
    () => service.setPrimaryImage(1, 33, companyA),
    (err) => err.statusCode === 404 && err.code === 'IMAGE_NOT_FOUND'
  );
});

test('deleteDocument: rejects when documentId does not belong to the productId in URL (parent-child mismatch)', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.document = { id: 44, productId: 999, type: 'DATASHEET', title: 'Foreign', url: '/uploads/products/documents/foreign.pdf', sortOrder: 0 };

  await assert.rejects(
    () => service.deleteDocument(1, 44, companyA),
    (err) => err.statusCode === 404 && err.code === 'DOCUMENT_NOT_FOUND'
  );
});

// ── Sequential service-level price tier overlap guards ─────────────

test('addPriceTier: rejects an overlapping range when the existing tier is visible to the pre-check', async () => {
  // This is a sequential unit test of the service pre-check, not a database concurrency test.
  
  fx.product = draftProduct({ companyId: 10 });
  fx.priceTiers = []; // No existing tiers
  
  const tier1 = { minQuantity: 1, maxQuantity: 10, price: 100 };
  const tier2 = { minQuantity: 5, maxQuantity: 15, price: 90 };
  
  // Both tiers overlap (1-10 overlaps with 5-15)
  // The mock makes the existing range visible only after the first request completes.
  
  // First request succeeds
  const result1 = await service.addPriceTier(1, tier1, companyA);
  assert.ok(result1);
  
  // Second request should fail because the first tier was created
  // The mock's findMany will still return empty, but we can check
  // that the service correctly rejects when tiers overlap
  fx.priceTiers = [{ id: 99, minQuantity: 1, maxQuantity: 10, price: 100 }];
  
  await assert.rejects(
    () => service.addPriceTier(1, tier2, companyA),
    (err) => err.code === 'PRICE_TIER_OVERLAP'
  );
});

test('updatePriceTier: rejects a range overlapping another existing tier', async () => {
  fx.product = draftProduct({ companyId: 10, status: 'DRAFT' });
  fx.existingTier = { id: 5, productId: 1, minQuantity: 1, maxQuantity: 10, price: 100, unit: 'IRR', validFrom: new Date(), validTo: null };
  fx.priceTiers = [{ id: 6, minQuantity: 20, maxQuantity: 30, price: 80 }];
  
  // Try to update tier 5 to overlap with tier 6 (15-25 overlaps with 20-30)
  await assert.rejects(
    () => service.updatePriceTier(1, 5, { minQuantity: 15, maxQuantity: 25, price: 95 }, companyA),
    (err) => err.code === 'PRICE_TIER_OVERLAP'
  );
});

test('addPriceTier followed by updatePriceTier: rejects the resulting overlapping range', async () => {
  fx.product = draftProduct({ companyId: 10 });
  fx.priceTiers = [{ id: 1, minQuantity: 1, maxQuantity: 10, price: 100 }];
  
  // Existing tier 1-10
  // New tier request: 15-20 (should succeed)
  const newTier = await service.addPriceTier(1, { minQuantity: 15, maxQuantity: 20, price: 90 }, companyA);
  assert.ok(newTier);
  
  // Now try to update existing tier 1-10 to overlap with new 15-20
  fx.existingTier = { id: 1, productId: 1, minQuantity: 1, maxQuantity: 10, price: 100, unit: 'IRR', validFrom: new Date(), validTo: null };
  
  await assert.rejects(
    () => service.updatePriceTier(1, 1, { minQuantity: 1, maxQuantity: 16, price: 95 }, companyA),
    (err) => err.code === 'PRICE_TIER_OVERLAP'
  );
});



test('public brand directory aggregates only published public products from active sellers', async () => {
  fx.brandGroups = [
    { brand: 'Cisco', _count: { _all: 4 } },
    { brand: 'نوکیا', _count: { _all: 2 } },
    { brand: '   ', _count: { _all: 1 } },
  ];

  const brands = await service.listPublicBrands();
  assert.deepEqual(brands, [
    { id: 'Cisco', name: 'Cisco', productCount: 4 },
    { id: 'نوکیا', name: 'نوکیا', productCount: 2 },
  ]);

  const query = calls['product.groupBy'].at(-1);
  assert.deepEqual(query.by, ['brand']);
  assert.equal(query.where.status, 'PUBLISHED');
  assert.equal(query.where.visibility, 'PUBLIC');
  assert.deepEqual(query.where.company, { status: 'ACTIVE', deletedAt: null });
  assert.equal(query.where.deletedAt, null);
});

test('public product listing applies an exact brand filter without relaxing visibility', async () => {
  await service.listProducts({
    skip: 0,
    take: 12,
    filters: { brand: 'Cisco' },
    caller: null,
    publicOnly: true,
  });

  const query = calls['product.findMany'].at(-1);
  assert.equal(query.where.brand, 'Cisco');
  assert.equal(query.where.status, 'PUBLISHED');
  assert.equal(query.where.visibility, 'PUBLIC');
  assert.deepEqual(query.where.company, { status: 'ACTIVE', deletedAt: null });
});


test('product sorting supports featured status with stable ordering and rejects unsupported price ordering', async () => {
  await service.listProducts({ skip: 0, take: 10, filters: { sortBy: 'isFeatured', sortOrder: 'desc' }, caller: null, publicOnly: true });
  assert.deepEqual(calls['product.findMany'].at(-1).orderBy, [
    { isFeatured: 'desc' },
    { id: 'desc' },
  ]);
  await assert.rejects(
    () => service.listProducts({ skip: 0, take: 10, filters: { sortBy: 'price' }, caller: null, publicOnly: true }),
    (error) => error.code === 'INVALID_SORT_FIELD',
  );
});

test('retailEnabled query filters accept booleans and validated query-string values', async () => {
  await service.listProducts({ skip: 0, take: 10, filters: { retailEnabled: 'false' }, caller: null, publicOnly: true });
  assert.equal(calls['product.findMany'].at(-1).where.retailEnabled, false);

  await service.listProducts({ skip: 0, take: 10, filters: { retailEnabled: true }, caller: null, publicOnly: true });
  assert.equal(calls['product.findMany'].at(-1).where.retailEnabled, true);

  await assert.rejects(
    () => service.listProducts({ skip: 0, take: 10, filters: { retailEnabled: 'sometimes' }, caller: null, publicOnly: true }),
    (error) => error.code === 'INVALID_RETAIL_FILTER',
  );
});
