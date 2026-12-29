import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  listNotificationsSchema,
  testNotificationSchema,
} from '../schemas/notification.schemas.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyMetaSignature } from '../utils/webhookSignature.js';

export function createNotificationRouter({ requireAuth, notificationService }) {
  const router = Router();
  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get('/status', (_req, res) => {
    sendSuccess(res, notificationService.getStatus());
  });

  router.get(
    '/',
    validate(listNotificationsSchema),
    asyncHandler(async (req, res) => {
      const result = await notificationService.listLogs(req.query);
      sendSuccess(res, result.items, 200, result.meta);
    })
  );

  router.post(
    '/test',
    validate(testNotificationSchema),
    asyncHandler(async (req, res) => {
      const log = await notificationService.sendTestNotification(req.user, req.body);
      sendSuccess(res, { log }, 201);
    })
  );

  return router;
}

export function createWebhookRouter({ env, notificationService }) {
  const router = Router();

  // Meta webhook verification handshake
  router.get('/whatsapp', (req, res, next) => {
    const mode = req.query['hub.mode'];
    const token = req.query['hub.verify_token'];
    const challenge = req.query['hub.challenge'];

    if (!env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
      return next(
        ApiError.forbidden('WhatsApp webhook verification token is not configured')
      );
    }

    if (mode === 'subscribe' && token === env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
      return res.status(200).type('text/plain').send(String(challenge || ''));
    }
    return next(ApiError.forbidden('Webhook verification failed', 'INVALID_VERIFY_TOKEN'));
  });

  // Meta webhook status events (protected with HMAC-SHA256 signature verification)
  router.post(
    '/whatsapp',
    asyncHandler(async (req, res) => {
      const signature = req.get('x-hub-signature-256');
      const isValid = verifyMetaSignature(
        req.rawBody,
        signature,
        env.WHATSAPP_APP_SECRET
      );
      if (!isValid) {
        throw ApiError.unauthorized('Invalid webhook signature', 'INVALID_SIGNATURE');
      }

      const result = await notificationService.applyWebhookStatuses(req.body);
      sendSuccess(res, result);
    })
  );

  return router;
}
