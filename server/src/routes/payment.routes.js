import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import {
  paymentOrderParamSchema,
  verifyRazorpayPaymentSchema,
} from '../schemas/payment.schemas.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { verifyRazorpayWebhookSignature } from '../utils/webhookSignature.js';

export function createPaymentRouter({ requireAuth, paymentService }) {
  const router = Router();

  router.get('/config', (_req, res) => {
    sendSuccess(res, paymentService.getPublicConfig());
  });

  router.post(
    '/orders/:orderId/razorpay-order',
    requireAuth,
    validate(paymentOrderParamSchema),
    asyncHandler(async (req, res) => {
      const result = await paymentService.createRazorpayOrder(
        req.user,
        req.params.orderId
      );
      sendSuccess(res, result, 201);
    })
  );

  router.post(
    '/orders/:orderId/verify',
    requireAuth,
    validate(verifyRazorpayPaymentSchema),
    asyncHandler(async (req, res) => {
      const result = await paymentService.verifyRazorpayPayment(
        req.user,
        req.params.orderId,
        req.body
      );
      sendSuccess(res, result);
    })
  );

  return router;
}

export function createPaymentWebhookRouter({ env, paymentService }) {
  const router = Router();

  router.post(
    '/razorpay',
    asyncHandler(async (req, res) => {
      const signature = req.get('x-razorpay-signature');
      const isValid = verifyRazorpayWebhookSignature(
        req.rawBody,
        signature,
        env.RAZORPAY_WEBHOOK_SECRET
      );
      if (!isValid) {
        throw ApiError.unauthorized(
          'Invalid Razorpay webhook signature',
          'INVALID_SIGNATURE'
        );
      }

      const eventId = req.get('x-razorpay-event-id') || '';
      const result = await paymentService.processWebhookEvent(eventId, req.body);
      sendSuccess(res, result);
    })
  );

  return router;
}
