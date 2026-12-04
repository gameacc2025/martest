const prisma = require('../../config/db');
const { recordAuditLogExplicit } = require('../audit/audit.service');
const { AUDIT_ACTIONS } = require('../audit/audit.events');

/**
 * Inventory Service
 *
 * Provides atomic stock operations for retail products.
 * All balance/movement/reservation operations use database transactions
 * with row-level locking to ensure consistency under concurrent access.
 *
 * Key invariants:
 * - onHand >= 0 (no negative physical stock)
 * - reserved >= 0 (no negative reserved quantity)
 * - available = onHand - reserved >= 0 (no over-allocation)
 * - Every stock change creates an InventoryMovement audit record
 * - Reservations expire automatically and release stock
 */

const INVENTORY_MOVEMENT_TYPES = {
  RECEIPT: 'RECEIPT',
  ADJUSTMENT_IN: 'ADJUSTMENT_IN',
  ADJUSTMENT_OUT: 'ADJUSTMENT_OUT',
  RESERVATION: 'RESERVATION',
  RELEASE: 'RELEASE',
  SALE: 'SALE',
  RETURN: 'RETURN',
  DAMAGE: 'DAMAGE',
};

const RESERVATION_STATUSES = {
  ACTIVE: 'ACTIVE',
  CONSUMED: 'CONSUMED',
  RELEASED: 'RELEASED',
  EXPIRED: 'EXPIRED',
};

// Namespace keeps inventory advisory locks isolated from other application domains.
const INVENTORY_LOCK_NAMESPACE = 74201;

async function lockInventoryProduct(tx, productId) {
  if (!tx || typeof tx.$queryRaw !== 'function') {
    throw new Error('Inventory mutations require a PostgreSQL transaction client.');
  }
  await tx.$queryRaw`WITH acquired AS MATERIALIZED (SELECT pg_advisory_xact_lock(${INVENTORY_LOCK_NAMESPACE}, ${productId})) SELECT 1::int AS locked FROM acquired`;
}

/**
 * Get or create inventory balance for a product.
 * Callers that mutate a balance must first acquire lockInventoryProduct(tx, productId).
 * @param {Prisma.TransactionClient} tx - Prisma transaction client
 * @param {number} productId - Product ID
 * @returns {Promise<{id: number, productId: number, onHand: number, reserved: number}>}
 */
async function getOrCreateBalance(tx, productId) {
  // Try to find existing balance with lock
  let balance = await tx.inventoryBalance.findUnique({
    where: { productId },
    select: { id: true, productId: true, onHand: true, reserved: true },
  });

  if (!balance) {
    // Create new balance with zero stock
    balance = await tx.inventoryBalance.create({
      data: {
        productId,
        onHand: 0,
        reserved: 0,
      },
      select: { id: true, productId: true, onHand: true, reserved: true },
    });
  }

  return balance;
}

/**
 * Atomically adjust physical stock (onHand) with validation.
 * Creates an InventoryMovement record for audit trail.
 *
 * @param {Prisma.TransactionClient} tx - Prisma transaction client
 * @param {Object} params
 * @param {number} params.productId - Product ID
 * @param {number} params.quantityDelta - Change in onHand (positive = increase, negative = decrease)
 * @param {string} params.movementType - InventoryMovementType enum value
 * @param {number} [params.actorUserId] - User performing the action
 * @param {string} [params.referenceType] - Reference entity type (e.g., 'RetailOrder')
 * @param {string} [params.referenceId] - Reference entity ID
 * @param {string} [params.idempotencyKey] - Idempotency key for duplicate prevention
 * @param {string} [params.reason] - Human-readable reason
 * @param {Object} [params.metadata] - Additional structured metadata
 * @returns {Promise<{balance: Object, movement: Object}>}
 */
async function adjustStock(tx, {
  productId,
  quantityDelta,
  movementType,
  actorUserId,
  referenceType,
  referenceId,
  idempotencyKey,
  reason,
  metadata,
}) {
  if (!Number.isSafeInteger(quantityDelta)) {
    throw { statusCode: 400, code: 'INVALID_QUANTITY_DELTA', message: 'quantityDelta must be a safe integer' };
  }
  await lockInventoryProduct(tx, productId);

  // Validate movement type
  if (!Object.values(INVENTORY_MOVEMENT_TYPES).includes(movementType)) {
    throw { statusCode: 400, code: 'INVALID_MOVEMENT_TYPE', message: `Invalid movement type: ${movementType}` };
  }

  // Idempotency check
  if (idempotencyKey) {
    const existing = await tx.inventoryMovement.findUnique({
      where: { idempotencyKey },
      select: { id: true },
    });
    if (existing) {
      throw { statusCode: 409, code: 'IDEMPOTENCY_CONFLICT', message: 'Operation already processed' };
    }
  }

  // Advisory lock above serializes the read/modify/write sequence.
  const balance = await getOrCreateBalance(tx, productId);
  const newOnHand = balance.onHand + quantityDelta;

  if (newOnHand < 0 || newOnHand < balance.reserved) {
    throw {
      statusCode: 400,
      code: newOnHand >= 0 && newOnHand < balance.reserved ? 'STOCK_RESERVED' : 'INSUFFICIENT_STOCK',
      message: newOnHand >= 0 && newOnHand < balance.reserved
        ? `Adjustment would reduce physical stock below reserved quantity (${balance.reserved}).`
        : `Insufficient stock: requested ${Math.abs(quantityDelta)}, available ${balance.onHand}`,
      available: balance.onHand,
    };
  }

  // Update balance
  const updatedBalance = await tx.inventoryBalance.update({
    where: { productId },
    data: { onHand: newOnHand },
    select: { id: true, productId: true, onHand: true, reserved: true, updatedAt: true },
  });

  // Create movement record
  const movement = await tx.inventoryMovement.create({
    data: {
      productId,
      actorUserId: actorUserId ?? null,
      movementType,
      quantityDelta,
      referenceType: referenceType ?? null,
      referenceId: referenceId ?? null,
      idempotencyKey: idempotencyKey ?? null,
      reason: reason ?? null,
      metadata: metadata ?? null,
    },
    select: {
      id: true,
      productId: true,
      actorUserId: true,
      movementType: true,
      quantityDelta: true,
      referenceType: true,
      referenceId: true,
      idempotencyKey: true,
      reason: true,
      metadata: true,
      createdAt: true,
    },
  });

  await recordAuditLogExplicit({
    tx,
    actorUserId: actorUserId ?? null,
    actorAccessType: 'STAFF',
    companyId: null,
    action: AUDIT_ACTIONS.INVENTORY_ITEM_CREATED,
    entityType: 'InventoryMovement',
    entityId: movement.id,
    after: movement,
    metadata: { movementType, quantityDelta, reason },
  });

  return { balance: updatedBalance, movement };
}

/**
 * Atomically reserve stock for an order/checkout.
 * Decreases available stock by increasing reserved quantity.
 *
 * @param {Prisma.TransactionClient} tx - Prisma transaction client
 * @param {Object} params
 * @param {number} params.productId - Product ID
 * @param {number} params.quantity - Quantity to reserve
 * @param {number} params.buyerUserId - Buyer user ID
 * @param {number} [params.orderId] - RetailOrder ID (optional, for linking)
 * @param {string} params.checkoutKey - Unique checkout identifier for idempotency
 * @param {Date} params.expiresAt - Reservation expiry timestamp
 * @param {string} [params.reason] - Reason for reservation
 * @returns {Promise<{reservation: Object, balance: Object, movement: Object}>}
 */
async function reserveStock(tx, {
  productId,
  quantity,
  buyerUserId,
  orderId,
  checkoutKey,
  expiresAt,
  reason,
}) {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw { statusCode: 400, code: 'INVALID_QUANTITY', message: 'Reservation quantity must be a positive safe integer' };
  }
  if (!checkoutKey || typeof checkoutKey !== 'string') {
    throw { statusCode: 400, code: 'INVALID_CHECKOUT_KEY', message: 'A checkout key is required' };
  }
  await lockInventoryProduct(tx, productId);

  // Check for existing reservation with same checkout key (idempotency).
  const existingReservation = await tx.inventoryReservation.findUnique({
    where: { checkoutKey },
    select: { id: true, status: true, quantity: true, productId: true, buyerUserId: true, orderId: true },
  });
  if (existingReservation) {
    if (existingReservation.productId !== productId) {
      throw { statusCode: 409, code: 'CHECKOUT_KEY_CONFLICT', message: 'Checkout key already used for different product' };
    }
    if (
      existingReservation.status === RESERVATION_STATUSES.ACTIVE
      && existingReservation.buyerUserId === buyerUserId
      && existingReservation.quantity === quantity
      && (existingReservation.orderId ?? null) === (orderId ?? null)
    ) {
      const balance = await tx.inventoryBalance.findUnique({
        where: { productId },
        select: { id: true, productId: true, onHand: true, reserved: true },
      });
      return { reservation: existingReservation, balance, movement: null };
    }
    throw {
      statusCode: 409,
      code: 'CHECKOUT_KEY_CONFLICT',
      message: 'Checkout key has already been used by a different or completed reservation.',
    };
  }

  // Product advisory lock serializes the balance read/modify/write sequence.
  const balance = await getOrCreateBalance(tx, productId);
  const available = balance.onHand - balance.reserved;

  if (quantity > available) {
    throw {
      statusCode: 400,
      code: 'INSUFFICIENT_AVAILABLE_STOCK',
      message: `Insufficient available stock: requested ${quantity}, available ${available}`,
      available,
      onHand: balance.onHand,
      reserved: balance.reserved,
    };
  }

  // Update balance: increase reserved
  const updatedBalance = await tx.inventoryBalance.update({
    where: { productId },
    data: { reserved: balance.reserved + quantity },
    select: { id: true, productId: true, onHand: true, reserved: true, updatedAt: true },
  });

  // Create reservation
  const reservation = await tx.inventoryReservation.create({
    data: {
      productId,
      buyerUserId,
      orderId: orderId ?? null,
      quantity,
      checkoutKey,
      expiresAt,
      status: RESERVATION_STATUSES.ACTIVE,
    },
    select: {
      id: true,
      productId: true,
      buyerUserId: true,
      orderId: true,
      quantity: true,
      status: true,
      checkoutKey: true,
      expiresAt: true,
      consumedAt: true,
      releasedAt: true,
      createdAt: true,
    },
  });

  // Create movement record for reservation
  const movement = await tx.inventoryMovement.create({
    data: {
      productId,
      actorUserId: buyerUserId,
      movementType: INVENTORY_MOVEMENT_TYPES.RESERVATION,
      quantityDelta: -quantity, // Reserved stock is not physically removed but not available
      referenceType: 'InventoryReservation',
      referenceId: String(reservation.id),
      idempotencyKey: checkoutKey,
      reason: reason ?? `Stock reserved for checkout ${checkoutKey}`,
      metadata: { buyerUserId, orderId: orderId ?? null },
    },
    select: {
      id: true,
      productId: true,
      actorUserId: true,
      movementType: true,
      quantityDelta: true,
      referenceType: true,
      referenceId: true,
      idempotencyKey: true,
      reason: true,
      metadata: true,
      createdAt: true,
    },
  });

  await recordAuditLogExplicit({
    tx,
    actorUserId: buyerUserId,
    actorAccessType: 'CUSTOMER', // or STAFF depending on context
    companyId: null,
    action: AUDIT_ACTIONS.INVENTORY_RESERVATION_CREATED,
    entityType: 'InventoryReservation',
    entityId: reservation.id,
    after: reservation,
    metadata: { quantity, checkoutKey, expiresAt: reservation.expiresAt },
  });

  return { reservation, balance: updatedBalance, movement };
}

/**
 * Atomically release a reservation, making stock available again.
 *
 * @param {Prisma.TransactionClient} tx - Prisma transaction client
 * @param {Object} params
 * @param {number} params.reservationId - Reservation ID
 * @param {number} [params.actorUserId] - User releasing the reservation
 * @param {string} [params.reason] - Reason for release
 * @returns {Promise<{reservation: Object, balance: Object, movement: Object}>}
 */
async function releaseReservation(tx, { reservationId, actorUserId, reason }) {
  // Read once to determine the product lock key, then re-read after acquiring it.
  let reservation = await tx.inventoryReservation.findUnique({
    where: { id: reservationId },
    select: { id: true, productId: true, quantity: true, status: true, buyerUserId: true, checkoutKey: true },
  });

  if (!reservation) {
    throw { statusCode: 404, code: 'RESERVATION_NOT_FOUND', message: 'Reservation not found' };
  }
  await lockInventoryProduct(tx, reservation.productId);
  reservation = await tx.inventoryReservation.findUnique({
    where: { id: reservationId },
    select: { id: true, productId: true, quantity: true, status: true, buyerUserId: true, checkoutKey: true },
  });
  if (!reservation) {
    throw { statusCode: 404, code: 'RESERVATION_NOT_FOUND', message: 'Reservation not found' };
  }

  if (reservation.status !== RESERVATION_STATUSES.ACTIVE) {
    throw {
      statusCode: 400,
      code: 'RESERVATION_NOT_ACTIVE',
      message: `Cannot release reservation with status ${reservation.status}`,
    };
  }

  // Lock balance and decrease reserved
  const balance = await getOrCreateBalance(tx, reservation.productId);
  const newReserved = balance.reserved - reservation.quantity;

  if (newReserved < 0) {
    // Data inconsistency - should not happen with proper locking
    throw { statusCode: 500, code: 'INVENTORY_INCONSISTENCY', message: 'Reserved quantity would go negative' };
  }

  const updatedBalance = await tx.inventoryBalance.update({
    where: { productId: reservation.productId },
    data: { reserved: newReserved },
    select: { id: true, productId: true, onHand: true, reserved: true, updatedAt: true },
  });

  // Update reservation status
  const releasedAt = new Date();
  const transition = await tx.inventoryReservation.updateMany({
    where: { id: reservationId, status: RESERVATION_STATUSES.ACTIVE },
    data: { status: RESERVATION_STATUSES.RELEASED, releasedAt },
  });
  if (transition.count !== 1) {
    throw { statusCode: 409, code: 'RESERVATION_NOT_ACTIVE', message: 'Reservation is no longer active' };
  }
  const updatedReservation = { ...reservation, status: RESERVATION_STATUSES.RELEASED, releasedAt };

  // Create movement record for release
  const movement = await tx.inventoryMovement.create({
    data: {
      productId: reservation.productId,
      actorUserId: actorUserId ?? reservation.buyerUserId,
      movementType: INVENTORY_MOVEMENT_TYPES.RELEASE,
      quantityDelta: reservation.quantity, // Released stock becomes available
      referenceType: 'InventoryReservation',
      referenceId: String(reservationId),
      idempotencyKey: `release-${reservation.checkoutKey}`,
      reason: reason ?? `Reservation released: ${reservation.checkoutKey}`,
      metadata: { buyerUserId: reservation.buyerUserId },
    },
    select: {
      id: true,
      productId: true,
      actorUserId: true,
      movementType: true,
      quantityDelta: true,
      referenceType: true,
      referenceId: true,
      idempotencyKey: true,
      reason: true,
      metadata: true,
      createdAt: true,
    },
  });

  return { reservation: updatedReservation, balance: updatedBalance, movement };
}

/**
 * Atomically consume a reservation (convert to sale).
 * Moves stock from reserved to physically removed (onHand decreases).
 *
 * @param {Prisma.TransactionClient} tx - Prisma transaction client
 * @param {Object} params
 * @param {number} params.reservationId - Reservation ID
 * @param {number} [params.actorUserId] - User consuming the reservation
 * @param {string} [params.referenceType] - Reference entity type (e.g., 'RetailOrder')
 * @param {string} [params.referenceId] - Reference entity ID
 * @param {string} [params.reason] - Reason for consumption
 * @returns {Promise<{reservation: Object, balance: Object, movement: Object}>}
 */
async function consumeReservation(tx, { reservationId, actorUserId, referenceType, referenceId, reason }) {
  // Read once to determine the product lock key, then re-read after acquiring it.
  let reservation = await tx.inventoryReservation.findUnique({
    where: { id: reservationId },
    select: { id: true, productId: true, quantity: true, status: true, buyerUserId: true, checkoutKey: true, orderId: true },
  });

  if (!reservation) {
    throw { statusCode: 404, code: 'RESERVATION_NOT_FOUND', message: 'Reservation not found' };
  }
  await lockInventoryProduct(tx, reservation.productId);
  reservation = await tx.inventoryReservation.findUnique({
    where: { id: reservationId },
    select: { id: true, productId: true, quantity: true, status: true, buyerUserId: true, checkoutKey: true, orderId: true },
  });
  if (!reservation) {
    throw { statusCode: 404, code: 'RESERVATION_NOT_FOUND', message: 'Reservation not found' };
  }

  if (reservation.status !== RESERVATION_STATUSES.ACTIVE) {
    throw {
      statusCode: 400,
      code: 'RESERVATION_NOT_ACTIVE',
      message: `Cannot consume reservation with status ${reservation.status}`,
    };
  }

  // Lock balance: decrease both reserved and onHand
  const balance = await getOrCreateBalance(tx, reservation.productId);
  const newReserved = balance.reserved - reservation.quantity;
  const newOnHand = balance.onHand - reservation.quantity;

  if (newReserved < 0 || newOnHand < 0) {
    throw { statusCode: 500, code: 'INVENTORY_INCONSISTENCY', message: 'Stock would go negative on consumption' };
  }

  const updatedBalance = await tx.inventoryBalance.update({
    where: { productId: reservation.productId },
    data: { reserved: newReserved, onHand: newOnHand },
    select: { id: true, productId: true, onHand: true, reserved: true, updatedAt: true },
  });

  // Update reservation status
  const consumedAt = new Date();
  const linkedOrderId = referenceId && Number.isSafeInteger(Number(referenceId))
    ? Number(referenceId)
    : reservation.orderId;
  const transition = await tx.inventoryReservation.updateMany({
    where: { id: reservationId, status: RESERVATION_STATUSES.ACTIVE },
    data: { status: RESERVATION_STATUSES.CONSUMED, consumedAt, orderId: linkedOrderId },
  });
  if (transition.count !== 1) {
    throw { statusCode: 409, code: 'RESERVATION_NOT_ACTIVE', message: 'Reservation is no longer active' };
  }
  const updatedReservation = { ...reservation, status: RESERVATION_STATUSES.CONSUMED, consumedAt, orderId: linkedOrderId };

  // Create movement record for sale
  const movement = await tx.inventoryMovement.create({
    data: {
      productId: reservation.productId,
      actorUserId: actorUserId ?? reservation.buyerUserId,
      movementType: INVENTORY_MOVEMENT_TYPES.SALE,
      quantityDelta: -reservation.quantity,
      referenceType: referenceType ?? 'RetailOrder',
      referenceId: referenceId ?? (reservation.orderId ? String(reservation.orderId) : null),
      idempotencyKey: `consume-${reservation.checkoutKey}`,
      reason: reason ?? `Reservation consumed for order ${referenceId ?? reservation.orderId}`,
      metadata: { buyerUserId: reservation.buyerUserId, checkoutKey: reservation.checkoutKey },
    },
    select: {
      id: true,
      productId: true,
      actorUserId: true,
      movementType: true,
      quantityDelta: true,
      referenceType: true,
      referenceId: true,
      idempotencyKey: true,
      reason: true,
      metadata: true,
      createdAt: true,
    },
  });

  return { reservation: updatedReservation, balance: updatedBalance, movement };
}

/**
 * Expire old reservations and release their stock.
 * This can be run as a scheduled job.
 *
 * @param {Prisma.TransactionClient} tx - Prisma transaction client
 * @param {Date} [before] - Expire reservations before this timestamp (default: now)
 * @returns {Promise<number>} - Number of expired reservations
 */
async function expireReservations(client, before = new Date()) {
  const expiredCandidates = await client.inventoryReservation.findMany({
    where: {
      status: RESERVATION_STATUSES.ACTIVE,
      expiresAt: { lt: before },
    },
    select: { id: true, productId: true },
  });

  let expiredCount = 0;
  for (const candidate of expiredCandidates) {
    const expireOne = async (tx) => {
      await lockInventoryProduct(tx, candidate.productId);
      const reservation = await tx.inventoryReservation.findUnique({
        where: { id: candidate.id },
        select: { id: true, productId: true, quantity: true, status: true, checkoutKey: true, buyerUserId: true, expiresAt: true },
      });
      if (!reservation || reservation.status !== RESERVATION_STATUSES.ACTIVE || reservation.expiresAt >= before) {
        return false;
      }

      const transition = await tx.inventoryReservation.updateMany({
        where: {
          id: reservation.id,
          status: RESERVATION_STATUSES.ACTIVE,
          expiresAt: { lt: before },
        },
        data: { status: RESERVATION_STATUSES.EXPIRED, releasedAt: before },
      });
      if (transition.count !== 1) return false;

      const balance = await getOrCreateBalance(tx, reservation.productId);
      const newReserved = balance.reserved - reservation.quantity;
      if (newReserved < 0) {
        throw { statusCode: 500, code: 'INVENTORY_INCONSISTENCY', message: 'Reserved quantity would go negative during expiry' };
      }

      await tx.inventoryBalance.update({
        where: { productId: reservation.productId },
        data: { reserved: newReserved },
      });
      await tx.inventoryMovement.create({
        data: {
          productId: reservation.productId,
          actorUserId: reservation.buyerUserId,
          movementType: INVENTORY_MOVEMENT_TYPES.RELEASE,
          quantityDelta: reservation.quantity,
          referenceType: 'InventoryReservation',
          referenceId: String(reservation.id),
          idempotencyKey: `expire-${reservation.checkoutKey}`,
          reason: `Reservation expired: ${reservation.checkoutKey}`,
          metadata: { buyerUserId: reservation.buyerUserId, expiredAt: before.toISOString() },
        },
      });
      await recordAuditLogExplicit({
        tx,
        actorUserId: reservation.buyerUserId,
        actorAccessType: 'SYSTEM',
        companyId: null,
        action: AUDIT_ACTIONS.INVENTORY_RESERVATION_EXPIRED,
        entityType: 'InventoryReservation',
        entityId: reservation.id,
        before: { status: 'ACTIVE', quantity: reservation.quantity },
        after: { status: 'EXPIRED', quantity: reservation.quantity },
        metadata: { checkoutKey: reservation.checkoutKey, expiredAt: before.toISOString() },
      });
      return true;
    };

    const expired = typeof client.$transaction === 'function'
      ? await client.$transaction(expireOne)
      : await expireOne(client);
    if (expired) expiredCount++;
  }
  return expiredCount;
}
function buildInventoryProductWhere(productId, companyId = null) {
  const where = { productId: Number(productId) };
  if (companyId !== null && companyId !== undefined) {
    where.product = { is: { companyId: Number(companyId), deletedAt: null } };
  }
  return where;
}

/**
 * Get current inventory balance for a product.
 * @param {Prisma.TransactionClient|PrismaClient} tx - Prisma transaction client or main client
 * @param {number} productId - Product ID
 * @param {number|null} [companyId] - Optional owning company scope for panel reads
 * @returns {Promise<Object|null>}
 */
async function getBalance(tx, productId, companyId = null) {
  const where = buildInventoryProductWhere(productId, companyId);
  const select = { id: true, productId: true, onHand: true, reserved: true, createdAt: true, updatedAt: true };
  return companyId === null || companyId === undefined
    ? tx.inventoryBalance.findUnique({ where: { productId: Number(productId) }, select })
    : tx.inventoryBalance.findFirst({ where, select });
}

/**
 * Get available stock (onHand - reserved) for a product.
 * @param {Prisma.TransactionClient|PrismaClient} tx - Prisma transaction client or main client
 * @param {number} productId - Product ID
 * @returns {Promise<{onHand: number, reserved: number, available: number}>}
 */
async function getAvailableStock(tx, productId, companyId = null) {
  const balance = await getBalance(tx, productId, companyId);
  if (!balance) return { onHand: 0, reserved: 0, available: 0 };
  return {
    onHand: balance.onHand,
    reserved: balance.reserved,
    available: balance.onHand - balance.reserved,
  };
}

/**
 * Get inventory movements for a product with pagination.
 * @param {Prisma.TransactionClient|PrismaClient} tx - Prisma transaction client or main client
 * @param {Object} params
 * @param {number} params.productId - Product ID
 * @param {number} [params.skip] - Pagination offset
 * @param {number} [params.take] - Pagination limit
 * @param {string} [params.movementType] - Filter by movement type
 * @param {Date} [params.from] - Filter by date from
 * @param {Date} [params.to] - Filter by date to
 * @returns {Promise<{items: Array, total: number}>}
 */
async function getMovements(tx, { productId, skip = 0, take = 50, movementType, from, to, companyId = null }) {
  const where = buildInventoryProductWhere(productId, companyId);
  if (movementType) where.movementType = movementType;
  if (from || to) {
    where.createdAt = {};
    if (from) where.createdAt.gte = from;
    if (to) where.createdAt.lte = to;
  }

  const [items, total] = await Promise.all([
    tx.inventoryMovement.findMany({
      where,
      skip,
      take,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        productId: true,
        actorUserId: true,
        movementType: true,
        quantityDelta: true,
        referenceType: true,
        referenceId: true,
        idempotencyKey: true,
        reason: true,
        metadata: true,
        createdAt: true,
        actor: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } },
      },
    }),
    tx.inventoryMovement.count({ where }),
  ]);

  return { items, total };
}

/**
 * Get active reservations for a product.
 * @param {Prisma.TransactionClient|PrismaClient} tx - Prisma transaction client or main client
 * @param {number} productId - Product ID
 * @returns {Promise<Array>}
 */
async function getActiveReservations(tx, productId, companyId = null) {
  return tx.inventoryReservation.findMany({
    where: {
      ...buildInventoryProductWhere(productId, companyId),
      status: RESERVATION_STATUSES.ACTIVE,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      productId: true,
      buyerUserId: true,
      orderId: true,
      quantity: true,
      status: true,
      checkoutKey: true,
      expiresAt: true,
      createdAt: true,
      buyer: { select: { id: true, email: true, profile: { select: { firstName: true, lastName: true } } } },
    },
  });
}

/**
 * Get reservation by checkout key (idempotency lookup).
 * @param {Prisma.TransactionClient|PrismaClient} tx - Prisma transaction client or main client
 * @param {string} checkoutKey - Checkout key
 * @returns {Promise<Object|null>}
 */
async function getReservationByCheckoutKey(tx, checkoutKey, companyId = null) {
  const where = companyId === null || companyId === undefined
    ? { checkoutKey }
    : { checkoutKey, product: { is: { companyId: Number(companyId), deletedAt: null } } };
  const query = {
    where,
    select: {
      id: true,
      productId: true,
      buyerUserId: true,
      orderId: true,
      quantity: true,
      status: true,
      checkoutKey: true,
      expiresAt: true,
      consumedAt: true,
      releasedAt: true,
      createdAt: true,
    },
  };
  return companyId === null || companyId === undefined
    ? tx.inventoryReservation.findUnique(query)
    : tx.inventoryReservation.findFirst(query);
}

/**
 * Adjust stock with raw SQL for maximum atomicity (fallback for high concurrency).
 * Uses PostgreSQL advisory locks for cross-transaction coordination.
 *
 * @param {Object} params
 * @param {number} params.productId
 * @param {number} params.delta - Quantity change (positive or negative)
 * @param {string} params.movementType
 * @param {number} [params.actorUserId]
 * @param {string} [params.referenceType]
 * @param {string} [params.referenceId]
 * @param {string} [params.idempotencyKey]
 * @param {string} [params.reason]
 * @returns {Promise<{onHand: number, reserved: number, movementId: bigint}>}
 */
async function adjustStockAtomic(params) {
  const { productId, delta, movementType, actorUserId, referenceType, referenceId, idempotencyKey, reason } = params;

  return prisma.$transaction(async (tx) => {
    await lockInventoryProduct(tx, productId);
    // Read the balance after acquiring the product lock
    const balance = await tx.inventoryBalance.findUnique({
      where: { productId },
      select: { onHand: true, reserved: true },
    });

    if (!balance) {
      throw { statusCode: 404, code: 'PRODUCT_NOT_FOUND', message: 'Product inventory balance not found' };
    }

    const newOnHand = balance.onHand + delta;
    if (newOnHand < 0 || newOnHand < balance.reserved) {
      throw {
        statusCode: 400,
        code: newOnHand >= 0 && newOnHand < balance.reserved ? 'STOCK_RESERVED' : 'INSUFFICIENT_STOCK',
        message: newOnHand >= 0 && newOnHand < balance.reserved
          ? `Adjustment would reduce physical stock below reserved quantity (${balance.reserved}).`
          : `Insufficient stock: available ${balance.onHand}`,
        available: balance.onHand,
      };
    }

    // Update balance
    await tx.inventoryBalance.update({
      where: { productId },
      data: { onHand: newOnHand },
    });

    // Create movement
    const movement = await tx.inventoryMovement.create({
      data: {
        productId,
        actorUserId: actorUserId ?? null,
        movementType,
        quantityDelta: delta,
        referenceType: referenceType ?? null,
        referenceId: referenceId ?? null,
        idempotencyKey: idempotencyKey ?? null,
        reason: reason ?? null,
      },
      select: { id: true },
    });

    return { onHand: newOnHand, reserved: balance.reserved, movementId: movement.id };
  }, { isolationLevel: 'Serializable' });
}

module.exports = {
  INVENTORY_MOVEMENT_TYPES,
  RESERVATION_STATUSES,
  getOrCreateBalance,
  adjustStock,
  reserveStock,
  releaseReservation,
  consumeReservation,
  expireReservations,
  getBalance,
  getAvailableStock,
  getMovements,
  getActiveReservations,
  getReservationByCheckoutKey,
  adjustStockAtomic,
};