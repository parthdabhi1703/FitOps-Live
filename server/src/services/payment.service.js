import { ORDER_STATUSES, ROLES } from '../constants/index.js';
import { Order } from '../models/Order.js';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';
import { verifyRazorpayPaymentSignature } from '../utils/webhookSignature.js';

export function createPaymentService(env, { fetchImpl = globalThis.fetch } = {}) {
  function isRazorpayConfigured() {
    return Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
  }

  function isLiveMode() {
    return env.PAYMENT_MODE === 'razorpay_live' && env.RAZORPAY_KEY_ID.startsWith('rzp_live_');
  }

  function getActiveMode() {
    if (env.PAYMENT_MODE === 'simulated') return 'simulated';
    if (!isRazorpayConfigured()) return 'simulated';
    return isLiveMode() ? 'razorpay_live' : 'razorpay_test';
  }

  function getPublicConfig() {
    const activeMode = getActiveMode();
    return {
      configuredMode: env.PAYMENT_MODE,
      activeMode,
      razorpayConfigured: isRazorpayConfigured(),
      webhookConfigured: Boolean(env.RAZORPAY_WEBHOOK_SECRET),
      isLive: activeMode === 'razorpay_live',
      // Publishable key ID only — NEVER return keySecret or webhookSecret
      keyId: activeMode !== 'simulated' ? env.RAZORPAY_KEY_ID : null,
      currency: 'INR',
    };
  }

  async function findOwnedOrder(user, orderId) {
    const order = await Order.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order not found', 'ORDER_NOT_FOUND');
    }
    if (
      user.role !== ROLES.ADMIN &&
      order.customerId.toString() !== user._id.toString()
    ) {
      throw ApiError.forbidden('You do not have access to this order');
    }
    return order;
  }

  async function createRazorpayOrder(user, orderId) {
    if (env.PAYMENT_MODE === 'simulated' || !isRazorpayConfigured()) {
      throw ApiError.conflict(
        'Razorpay is not enabled on this server. Configure RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, and PAYMENT_MODE=razorpay_test.',
        undefined,
        'RAZORPAY_NOT_CONFIGURED'
      );
    }

    const order = await findOwnedOrder(user, orderId);
    if (order.status === ORDER_STATUSES.CANCELLED) {
      throw ApiError.conflict('Cannot pay for a cancelled order', undefined, 'ORDER_CANCELLED');
    }
    if (order.paymentStatus === 'paid') {
      throw ApiError.conflict('Order is already paid', undefined, 'ORDER_ALREADY_PAID');
    }

    // Idempotent reuse if a Razorpay order was already created for this order
    if (order.razorpayOrderId) {
      return {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        razorpayOrderId: order.razorpayOrderId,
        amountPaise: order.totalPaise,
        currency: 'INR',
        keyId: env.RAZORPAY_KEY_ID,
        mode: getActiveMode(),
      };
    }

    const auth = Buffer.from(
      `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`
    ).toString('base64');

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    try {
      const response = await fetchImpl('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          // Authoritative backend total in paise — never accept client-supplied amounts
          amount: order.totalPaise,
          currency: 'INR',
          receipt: order.orderNumber,
          notes: {
            fitopsOrderId: order._id.toString(),
            orderNumber: order.orderNumber,
            mode: getActiveMode(),
          },
        }),
        signal: controller.signal,
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.id) {
        const msg =
          payload?.error?.description ||
          `Razorpay API responded with HTTP ${response.status}`;
        logger.error('Failed to create Razorpay order', {
          orderNumber: order.orderNumber,
          status: response.status,
          message: msg.slice(0, 200),
        });
        throw new ApiError(502, 'Unable to initialize payment gateway order', 'PAYMENT_GATEWAY_ERROR');
      }

      order.razorpayOrderId = payload.id;
      order.paymentMode = getActiveMode();
      await order.save();

      return {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
        razorpayOrderId: payload.id,
        amountPaise: order.totalPaise,
        currency: 'INR',
        keyId: env.RAZORPAY_KEY_ID,
        mode: order.paymentMode,
      };
    } catch (err) {
      if (err instanceof ApiError) throw err;
      logger.error('Razorpay network error', {
        orderNumber: order.orderNumber,
        message: err?.message,
      });
      throw new ApiError(502, 'Payment gateway temporarily unreachable', 'PAYMENT_GATEWAY_ERROR');
    } finally {
      clearTimeout(timeout);
    }
  }

  async function verifyRazorpayPayment(
    user,
    orderId,
    { razorpayOrderId, razorpayPaymentId, razorpaySignature }
  ) {
    if (!isRazorpayConfigured()) {
      throw ApiError.conflict(
        'Razorpay verification is unavailable because credentials are not configured.',
        undefined,
        'RAZORPAY_NOT_CONFIGURED'
      );
    }

    const order = await findOwnedOrder(user, orderId);

    if (!order.razorpayOrderId || order.razorpayOrderId !== razorpayOrderId) {
      throw ApiError.badRequest(
        'Razorpay order ID does not match this order',
        undefined,
        'PAYMENT_ORDER_MISMATCH'
      );
    }

    // Verify HMAC-SHA256 signature BEFORE any state mutation
    const isValid = verifyRazorpayPaymentSignature({
      razorpayOrderId,
      razorpayPaymentId,
      signature: razorpaySignature,
      keySecret: env.RAZORPAY_KEY_SECRET,
    });

    if (!isValid) {
      logger.warn('Rejected invalid Razorpay payment signature', {
        orderId: order._id.toString(),
        orderNumber: order.orderNumber,
      });
      throw ApiError.unauthorized('Invalid payment signature', 'INVALID_PAYMENT_SIGNATURE');
    }

    // Idempotent return if already marked paid with the same payment ID
    if (order.paymentStatus === 'paid') {
      return {
        verified: true,
        alreadyProcessed: true,
        order: order.toDTO(),
      };
    }

    const now = new Date();
    const updateSet = {
      paymentStatus: 'paid',
      razorpayPaymentId,
      paidAt: now,
    };
    const updateOps = { $set: updateSet };

    if (order.status === ORDER_STATUSES.PENDING) {
      updateSet.status = ORDER_STATUSES.CONFIRMED;
      updateOps.$push = {
        statusHistory: {
          status: ORDER_STATUSES.CONFIRMED,
          changedBy: user._id,
          note: `Payment verified (${order.paymentMode}: ${razorpayPaymentId})`,
          at: now,
        },
      };
    }

    const updated = await Order.findOneAndUpdate(
      { _id: order._id, paymentStatus: { $ne: 'paid' } },
      updateOps,
      { new: true }
    );

    if (!updated) {
      const fresh = await Order.findById(order._id);
      return {
        verified: true,
        alreadyProcessed: true,
        order: fresh.toDTO(),
      };
    }

    return {
      verified: true,
      alreadyProcessed: false,
      order: updated.toDTO(),
    };
  }

  async function processWebhookEvent(eventId, payload) {
    const event = payload?.event || '';
    const paymentEntity = payload?.payload?.payment?.entity;
    const razorpayOrderId = paymentEntity?.order_id;
    const razorpayPaymentId = paymentEntity?.id;

    if (!razorpayOrderId) {
      return { ignored: true, reason: 'No order_id in webhook payload' };
    }

    const order = await Order.findOne({ razorpayOrderId }).select('+paymentWebhookEvents');
    if (!order) {
      return { ignored: true, reason: 'Order not found for razorpayOrderId' };
    }

    const dedupeKey = eventId || `${event}:${razorpayPaymentId || ''}`;
    if (dedupeKey && order.paymentWebhookEvents.includes(dedupeKey)) {
      return { duplicate: true, orderNumber: order.orderNumber };
    }

    const now = new Date();
    if (event === 'payment.captured' || event === 'order.paid') {
      const capturedAmount = paymentEntity?.amount;
      if (typeof capturedAmount === 'number' && capturedAmount !== order.totalPaise) {
        logger.warn('Razorpay webhook amount mismatch', {
          orderNumber: order.orderNumber,
          expectedPaise: order.totalPaise,
          receivedPaise: capturedAmount,
        });
        return { ignored: true, reason: 'Amount mismatch' };
      }

      const updateOps = {
        $set: {
          paymentStatus: 'paid',
          razorpayPaymentId: razorpayPaymentId || order.razorpayPaymentId,
          paidAt: order.paidAt || now,
        },
        $addToSet: { paymentWebhookEvents: dedupeKey },
      };

      if (order.status === ORDER_STATUSES.PENDING) {
        updateOps.$set.status = ORDER_STATUSES.CONFIRMED;
        updateOps.$push = {
          statusHistory: {
            status: ORDER_STATUSES.CONFIRMED,
            changedBy: order.customerId,
            note: `Payment captured via webhook (${order.paymentMode})`,
            at: now,
          },
        };
      }

      await Order.updateOne({ _id: order._id }, updateOps);
      return { processed: true, status: 'paid', orderNumber: order.orderNumber };
    }

    if (event === 'payment.failed') {
      const updateSet = order.paymentStatus === 'paid' ? {} : { paymentStatus: 'failed' };
      await Order.updateOne(
        { _id: order._id },
        {
          ...(Object.keys(updateSet).length > 0 ? { $set: updateSet } : {}),
          $addToSet: { paymentWebhookEvents: dedupeKey },
        }
      );
      return { processed: true, status: 'failed', orderNumber: order.orderNumber };
    }

    return { ignored: true, reason: `Unhandled event ${event}` };
  }

  return {
    getPublicConfig,
    createRazorpayOrder,
    verifyRazorpayPayment,
    processWebhookEvent,
  };
}
