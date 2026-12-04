const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const Module = require('node:module');

function injectMock(relativePath, exportsObj) {
  const resolved = require.resolve(path.join(__dirname, relativePath));
  const original = require.cache[resolved];
  require.cache[resolved] = new Module(resolved);
  require.cache[resolved].exports = exportsObj;
  require.cache[resolved].loaded = true;
  test.after(() => {
    if (original) require.cache[resolved] = original;
    else delete require.cache[resolved];
  });
}

const tx = { marker: 'inventory-transaction' };
let transactionCalls = 0;
let receivedArgs = null;
let ownedProduct = null;
let productScopeQuery = null;
let balanceCalls = 0;
const inventoryReadCalls = {};
let reservationLookup = null;

const dbMock = {
  $transaction: async (callback) => {
    transactionCalls += 1;
    return callback(tx);
  },
  product: {
    findFirst: async (args) => {
      productScopeQuery = args;
      return ownedProduct;
    },
  },
};
injectMock('../../config/db', dbMock);

injectMock('./inventory.service', {
  INVENTORY_MOVEMENT_TYPES: { RECEIPT: 'RECEIPT' },
  getBalance: async (client, productId, companyId) => { inventoryReadCalls.balance = { client, productId, companyId }; balanceCalls++; return { productId, onHand: 5, reserved: 1 }; },
  getAvailableStock: async (client, productId, companyId) => { inventoryReadCalls.available = { client, productId, companyId }; return { productId, available: 4 }; },
  getMovements: async (client, options) => { inventoryReadCalls.movements = { client, options }; return { items: [], total: 0 }; },
  getActiveReservations: async (client, productId, companyId) => { inventoryReadCalls.reservations = { client, productId, companyId }; return []; },
  getReservationByCheckoutKey: async (client, checkoutKey, companyId) => {
    reservationLookup = { client, checkoutKey, companyId };
    return { id: 1, productId: 77, checkoutKey };
  },
  adjustStock: async (transaction, args) => {
    assert.equal(transaction, tx);
    receivedArgs = args;
    return { balance: { productId: args.productId, onHand: args.quantityDelta, reserved: 0 } };
  },
});

injectMock('../products/product.service', {
  toPositiveInt: (value) => {
    const parsed = Number(value);
    if (!Number.isInteger(parsed) || parsed <= 0) throw new Error('Invalid positive integer');
    return parsed;
  },
});

const controller = require('./inventory.controller');

test('adjustStock runs the Prisma transaction and forwards the authenticated actor', async () => {
  transactionCalls = 0;
  receivedArgs = null;
  let response;
  const reply = {
    send(value) {
      response = value;
      return value;
    },
    code() {
      return this;
    },
  };

  await controller.adjustStock({
    params: { id: '7' },
    body: {
      quantityDelta: 5,
      movementType: 'RECEIPT',
      referenceType: 'TestReceipt',
      referenceId: 'receipt-7',
      idempotencyKey: 'inventory-controller-test-7',
      reason: 'Controller regression test',
    },
    user: { id: 42 },
  }, reply);

  assert.equal(transactionCalls, 1);
  assert.deepEqual(receivedArgs, {
    productId: 7,
    quantityDelta: 5,
    movementType: 'RECEIPT',
    actorUserId: 42,
    referenceType: 'TestReceipt',
    referenceId: 'receipt-7',
    idempotencyKey: 'inventory-controller-test-7',
    reason: 'Controller regression test',
    metadata: undefined,
  });
  assert.ok(response);
});

test('COMPANY inventory reads are scoped to the authenticated company product set', async () => {
  ownedProduct = null;
  productScopeQuery = null;
  balanceCalls = 0;
  let statusCode = 200;
  let response;
  const reply = {
    send(value) { response = value; return value; },
    code(value) { statusCode = value; return this; },
  };

  await controller.getBalance({ params: { id: '77' }, user: { id: 42, accessType: 'COMPANY', companyId: 12 } }, reply);

  assert.equal(statusCode, 404);
  assert.equal(response.error.code, 'NOT_FOUND');
  assert.deepEqual(productScopeQuery.where, { id: 77, companyId: 12, deletedAt: null });
  assert.equal(balanceCalls, 0);
});

test('COMPANY can read inventory only for its own product', async () => {
  ownedProduct = { id: 77 };
  balanceCalls = 0;
  let response;
  const reply = { send(value) { response = value; return value; }, code() { return this; } };

  await controller.getBalance({ params: { id: '77' }, user: { id: 42, accessType: 'COMPANY', companyId: 12 } }, reply);

  assert.equal(balanceCalls, 1);
  assert.equal(inventoryReadCalls.balance.companyId, 12);
  assert.equal(response.data.available, 4);
});

test('inventory read handlers pass the Prisma client to every transaction-aware service query', async () => {
  Object.keys(inventoryReadCalls).forEach((key) => delete inventoryReadCalls[key]);
  const user = { id: 42, accessType: 'STAFF' };
  const reply = { send(value) { return value; }, code() { return this; } };

  await controller.getBalance({ params: { id: '77' }, user }, reply);
  await controller.getAvailableStock({ params: { id: '77' }, user }, reply);
  await controller.listMovements({ params: { id: '77' }, query: { page: 1, limit: 10 }, user }, reply);
  await controller.listActiveReservations({ params: { id: '77' }, user }, reply);

  assert.deepEqual(inventoryReadCalls.balance, { client: dbMock, productId: 77, companyId: null });
  assert.deepEqual(inventoryReadCalls.available, { client: dbMock, productId: 77, companyId: null });
  assert.equal(inventoryReadCalls.movements.client, dbMock);
  assert.equal(inventoryReadCalls.movements.options.productId, 77);
  assert.equal(inventoryReadCalls.movements.options.companyId, null);
  assert.deepEqual(inventoryReadCalls.reservations, { client: dbMock, productId: 77, companyId: null });
});
test('COMPANY inventory reads pass the verified company ID into each scoped service query', async () => {
  Object.keys(inventoryReadCalls).forEach((key) => delete inventoryReadCalls[key]);
  ownedProduct = { id: 77 };
  const user = { id: 42, accessType: 'COMPANY', companyId: 12 };
  const reply = { send(value) { return value; }, code() { return this; } };

  await controller.getBalance({ params: { id: '77' }, user }, reply);
  await controller.getAvailableStock({ params: { id: '77' }, user }, reply);
  await controller.listMovements({ params: { id: '77' }, query: { page: 1, limit: 10 }, user }, reply);
  await controller.listActiveReservations({ params: { id: '77' }, user }, reply);

  assert.equal(inventoryReadCalls.balance.companyId, 12);
  assert.equal(inventoryReadCalls.available.companyId, 12);
  assert.equal(inventoryReadCalls.movements.options.companyId, 12);
  assert.equal(inventoryReadCalls.reservations.companyId, 12);
});

test('reservation lookup receives the Prisma client and applies company ownership checks', async () => {
  ownedProduct = null;
  reservationLookup = null;
  let statusCode = 200;
  let response;
  const reply = {
    send(value) { response = value; return value; },
    code(value) { statusCode = value; return this; },
  };

  await controller.getReservationByCheckoutKey({
    params: { checkoutKey: 'company-reservation-lookup-key' },
    user: { id: 42, accessType: 'COMPANY', companyId: 12 },
  }, reply);

  assert.equal(reservationLookup.client, dbMock);
  assert.equal(reservationLookup.checkoutKey, 'company-reservation-lookup-key');
  assert.equal(reservationLookup.companyId, 12);
  assert.equal(statusCode, 404);
  assert.equal(response.error.code, 'NOT_FOUND');
});
