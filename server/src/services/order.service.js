import crypto from 'node:crypto';
import { ONBOARDING_STATUSES, ORDER_STATUSES, ROLES } from '../constants/index.js';
import { Offer } from '../models/Offer.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

// Pricing rules (single source of truth on the backend)
export const GST_RATE = 0.18;
export const FREE_SHIPPING_THRESHOLD_PAISE = 199_900; // ₹1,999
export const FLAT_SHIPPING_PAISE = 9_900; // ₹99

export const ALLOWED_ORDER_TRANSITIONS = Object.freeze({
  [ORDER_STATUSES.PENDING]: [ORDER_STATUSES.CONFIRMED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.CONFIRMED]: [ORDER_STATUSES.PACKED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.PACKED]: [ORDER_STATUSES.SHIPPED, ORDER_STATUSES.CANCELLED],
  [ORDER_STATUSES.SHIPPED]: [ORDER_STATUSES.DELIVERED],
  [ORDER_STATUSES.DELIVERED]: [],
  [ORDER_STATUSES.CANCELLED]: [],
});

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `FO-${datePart}-${rand}`;
}

function mergeRequestedItems(items) {
  const qtyByProduct = new Map();
  for (const item of items) {
    const prev = qtyByProduct.get(item.productId) || 0;
    qtyByProduct.set(item.productId, prev + item.qty);
  }
  return Array.from(qtyByProduct.entries()).map(([productId, qty]) => ({
    productId,
    qty,
  }));
}

export function calculateOrderTotals(lineItems, promoDiscountPaise = 0) {
  const subtotalPaise = lineItems.reduce((sum, item) => sum + item.lineTotalPaise, 0);
  const clampedPromo = Math.min(Math.max(0, promoDiscountPaise), subtotalPaise);
  const taxableSubtotalPaise = Math.max(0, subtotalPaise - clampedPromo);
  const taxPaise = Math.round(taxableSubtotalPaise * GST_RATE);
  const shippingPaise =
    taxableSubtotalPaise >= FREE_SHIPPING_THRESHOLD_PAISE ? 0 : FLAT_SHIPPING_PAISE;
  const totalPaise = taxableSubtotalPaise + taxPaise + shippingPaise;
  return {
    subtotalPaise,
    promoDiscountPaise: clampedPromo,
    taxPaise,
    shippingPaise,
    totalPaise,
  };
}

export function createOrderService({ notificationService = null, offerService = null } = {}) {
  async function rollbackStock(decremented) {
    for (const entry of decremented) {
      try {
        await Product.updateOne(
          { _id: entry.productId },
          { $inc: { stock: entry.qty } }
        );
      } catch (err) {
        logger.error('Failed to rollback product stock', {
          productId: entry.productId.toString(),
          qty: entry.qty,
          message: err.message,
        });
      }
    }
  }

  async function createOrder(user, { items, shippingAddress }) {
    const mergedItems = mergeRequestedItems(items);
    const decremented = [];
    const orderItems = [];

    try {
      // Atomic conditional stock decrement per item prevents concurrent overselling
      // even on a standalone MongoDB instance without multi-document transactions.
      for (const reqItem of mergedItems) {
        const updatedProduct = await Product.findOneAndUpdate(
          {
            _id: reqItem.productId,
            isActive: true,
            stock: { $gte: reqItem.qty },
          },
          { $inc: { stock: -reqItem.qty } },
          { new: true }
        );

        if (!updatedProduct) {
          const exists = await Product.findOne({
            _id: reqItem.productId,
            isActive: true,
          }).select('name stock');

          if (!exists) {
            throw ApiError.notFound(
              `Product ${reqItem.productId} is unavailable`,
              'PRODUCT_NOT_FOUND'
            );
          }

          throw ApiError.conflict(
            `Insufficient stock for ${exists.name} (available: ${exists.stock}, requested: ${reqItem.qty})`,
            {
              productId: exists._id.toString(),
              available: exists.stock,
              requested: reqItem.qty,
            },
            'INSUFFICIENT_STOCK'
          );
        }

        decremented.push({ productId: updatedProduct._id, qty: reqItem.qty });
        const itemMrpPaise =
          typeof updatedProduct.mrpPaise === 'number' &&
          updatedProduct.mrpPaise >= updatedProduct.pricePaise
            ? updatedProduct.mrpPaise
            : updatedProduct.pricePaise;
        orderItems.push({
          productId: updatedProduct._id,
          sku: updatedProduct.sku,
          name: updatedProduct.name,
          category: updatedProduct.category,
          mrpPaise: itemMrpPaise,
          unitPricePaise: updatedProduct.pricePaise,
          qty: reqItem.qty,
          lineTotalPaise: updatedProduct.pricePaise * reqItem.qty,
        });
      }

      const mrpSubtotalPaise = orderItems.reduce(
        (sum, item) => sum + item.mrpPaise * item.qty,
        0
      );
      const rawSubtotalPaise = orderItems.reduce(
        (sum, item) => sum + item.lineTotalPaise,
        0
      );
      const productDiscountPaise = Math.max(0, mrpSubtotalPaise - rawSubtotalPaise);

      // Authoritative backend promotional offer evaluation (B1G1, BXGY, %, fixed, bundle)
      let promoResult = { promoDiscountPaise: 0, appliedOffers: [] };
      if (offerService) {
        promoResult = await offerService.evaluateForLineItems(
          orderItems.map((i) => ({ ...i, productId: i.productId.toString() })),
          user._id
        );
      }

      const totals = calculateOrderTotals(orderItems, promoResult.promoDiscountPaise);
      const order = await Order.create({
        orderNumber: generateOrderNumber(),
        customerId: user._id,
        items: orderItems.map(({ category: _c, mrpPaise: _m, ...persist }) => persist),
        ...totals,
        mrpSubtotalPaise,
        productDiscountPaise,
        appliedOffers: promoResult.appliedOffers,
        status: ORDER_STATUSES.PENDING,
        shippingAddress,
        statusHistory: [
          {
            status: ORDER_STATUSES.PENDING,
            changedBy: user._id,
            note: 'Order placed',
            at: new Date(),
          },
        ],
      });

      // Atomically record global usage count for each redeemed offer
      for (const applied of promoResult.appliedOffers) {
        await Offer.updateOne({ _id: applied.offerId }, { $inc: { usedCount: 1 } });
      }

      // Progress onboarding status on first order
      await User.updateOne(
        {
          _id: user._id,
          onboardingStatus: {
            $in: [ONBOARDING_STATUSES.PENDING, ONBOARDING_STATUSES.PROFILE_COMPLETE],
          },
        },
        { $set: { onboardingStatus: ONBOARDING_STATUSES.FIRST_ORDER } }
      );

      // Non-blocking notification hook (logged to NotificationLog in Module 5)
      if (notificationService) {
        try {
          await notificationService.notifyOrderCreated(order, user);
        } catch (err) {
          logger.warn('Order created notification failed', {
            orderId: order._id.toString(),
            message: err.message,
          });
        }
      }

      return order.toDTO();
    } catch (err) {
      if (decremented.length > 0) {
        await rollbackStock(decremented);
      }
      throw err;
    }
  }

  async function listOrders(user, query) {
    const filter = {};
    if (user.role === ROLES.ADMIN) {
      if (query.customerId) filter.customerId = query.customerId;
    } else {
      filter.customerId = user._id;
    }

    if (query.status) {
      filter.status = query.status;
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [orders, total] = await Promise.all([
      Order.find(filter)
        .populate('customerId', 'name email phone')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Order.countDocuments(filter),
    ]);

    return {
      items: orders.map((order) => order.toDTO()),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  async function getOrderById(user, orderId) {
    const order = await Order.findById(orderId).populate(
      'customerId',
      'name email phone'
    );
    if (!order) {
      throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }

    const ownerId = order.customerId?._id
      ? order.customerId._id.toString()
      : order.customerId.toString();

    if (user.role !== ROLES.ADMIN && ownerId !== user._id.toString()) {
      throw ApiError.forbidden('You do not have access to this order');
    }

    return order.toDTO();
  }

  async function updateOrderStatus(adminUser, orderId, { status: nextStatus, note = '' }) {
    const existing = await Order.findById(orderId);
    if (!existing) {
      throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }

    const allowed = ALLOWED_ORDER_TRANSITIONS[existing.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw ApiError.conflict(
        `Cannot transition order from '${existing.status}' to '${nextStatus}'`,
        { currentStatus: existing.status, allowedNext: allowed },
        'INVALID_STATUS_TRANSITION'
      );
    }

    // Conditional update on current status prevents double-restocking on concurrent cancels
    const updated = await Order.findOneAndUpdate(
      { _id: orderId, status: existing.status },
      {
        $set: { status: nextStatus },
        $push: {
          statusHistory: {
            status: nextStatus,
            changedBy: adminUser._id,
            note,
            at: new Date(),
          },
        },
      },
      { new: true }
    ).populate('customerId', 'name email phone');

    if (!updated) {
      throw ApiError.conflict(
        'Order status was updated concurrently. Please retry.',
        undefined,
        'CONCURRENT_STATUS_UPDATE'
      );
    }

    if (nextStatus === ORDER_STATUSES.CANCELLED) {
      await rollbackStock(
        updated.items.map((item) => ({ productId: item.productId, qty: item.qty }))
      );
    }

    if (notificationService && updated.customerId) {
      try {
        await notificationService.notifyOrderStatusUpdated(
          updated,
          updated.customerId
        );
      } catch (err) {
        logger.warn('Order status notification failed', {
          orderId: updated._id.toString(),
          message: err.message,
        });
      }
    }

    return updated.toDTO();
  }

  return {
    createOrder,
    listOrders,
    getOrderById,
    updateOrderStatus,
  };
}
