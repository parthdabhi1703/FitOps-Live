import { NotificationLog } from '../../models/NotificationLog.js';
import { createMockNotificationProvider } from './mock.provider.js';
import { createWhatsAppCloudProvider } from './whatsapp.provider.js';

function formatInr(paise) {
  return `₹${(paise / 100).toFixed(2)}`;
}

export function createNotificationService(env, { providerOverride = null, fetchImpl } = {}) {
  const provider =
    providerOverride ||
    (env.NOTIFICATION_PROVIDER === 'whatsapp_cloud'
      ? createWhatsAppCloudProvider(env, { fetchImpl })
      : createMockNotificationProvider());

  async function dispatch({
    eventType,
    orderId = null,
    recipientUserId = null,
    recipientPhone,
    messageBody,
  }) {
    const safePhone = String(recipientPhone || '').trim() || 'unknown';
    let result;

    if (safePhone === 'unknown') {
      result = {
        status: 'failed',
        providerMessageId: null,
        errorMessage: 'No phone number available for recipient',
      };
    } else {
      result = await provider.sendTextMessage({ to: safePhone, body: messageBody });
    }

    const log = await NotificationLog.create({
      eventType,
      channel: 'whatsapp',
      provider: provider.name,
      orderId,
      recipientUserId,
      recipientPhone: safePhone,
      status: result.status,
      providerMessageId: result.providerMessageId || null,
      errorMessage: result.errorMessage || '',
      messageBody: String(messageBody).slice(0, 1000),
    });

    return log.toDTO();
  }

  async function notifyOrderCreated(order, user) {
    const phone = order.shippingAddress?.phone || user.phone;
    const messageBody = `FitOps Lite: Hi ${user.name}, your order ${order.orderNumber} for ${formatInr(order.totalPaise)} has been received and is pending confirmation.`;
    return dispatch({
      eventType: 'order_created',
      orderId: order._id,
      recipientUserId: user._id,
      recipientPhone: phone,
      messageBody,
    });
  }

  async function notifyOrderStatusUpdated(order, user) {
    const phone = order.shippingAddress?.phone || user.phone;
    const name = user.name || 'Customer';
    const messageBody = `FitOps Lite: Hi ${name}, order ${order.orderNumber} status is now '${order.status}'.`;
    return dispatch({
      eventType: 'order_status_updated',
      orderId: order._id,
      recipientUserId: user._id,
      recipientPhone: phone,
      messageBody,
    });
  }

  async function sendTestNotification(adminUser, { phone, message }) {
    return dispatch({
      eventType: 'manual_test',
      recipientUserId: adminUser._id,
      recipientPhone: phone,
      messageBody: message,
    });
  }

  async function listLogs(query) {
    const filter = {};
    if (query.status) filter.status = query.status;
    if (query.eventType) filter.eventType = query.eventType;
    if (query.provider) filter.provider = query.provider;

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const [logs, total] = await Promise.all([
      NotificationLog.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
      NotificationLog.countDocuments(filter),
    ]);

    return {
      items: logs.map((doc) => doc.toDTO()),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    };
  }

  function getStatus() {
    // Expose only safe non-secret metadata
    return {
      activeProvider: provider.name,
      isMockMode: provider.name === 'mock',
      credentialsConfigured: provider.isConfigured(),
      webhookConfigured: Boolean(
        env.WHATSAPP_WEBHOOK_VERIFY_TOKEN && env.WHATSAPP_APP_SECRET
      ),
    };
  }

  async function applyWebhookStatuses(payload) {
    const entries = Array.isArray(payload?.entry) ? payload.entry : [];
    const allowedStatuses = new Set(['sent', 'delivered', 'read', 'failed']);
    let updatedCount = 0;

    for (const entry of entries) {
      for (const change of entry?.changes || []) {
        for (const statusEvent of change?.value?.statuses || []) {
          const messageId = statusEvent?.id;
          const status = statusEvent?.status;
          if (!messageId || !allowedStatuses.has(status)) continue;

          const errText = statusEvent?.errors?.[0]?.title || '';
          const res = await NotificationLog.updateOne(
            { providerMessageId: messageId },
            {
              $set: {
                status,
                ...(errText ? { errorMessage: String(errText).slice(0, 500) } : {}),
              },
            }
          );
          if (res.modifiedCount > 0) updatedCount += 1;
        }
      }
    }

    return { updatedCount };
  }

  return {
    notifyOrderCreated,
    notifyOrderStatusUpdated,
    sendTestNotification,
    listLogs,
    getStatus,
    applyWebhookStatuses,
  };
}
