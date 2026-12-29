import { z } from 'zod';
import { objectIdSchema } from './product.schemas.js';

export const paymentOrderParamSchema = {
  params: z.object({
    orderId: objectIdSchema,
  }),
};

export const verifyRazorpayPaymentSchema = {
  params: z.object({
    orderId: objectIdSchema,
  }),
  body: z
    .object({
      razorpayOrderId: z.string().trim().min(6).max(80),
      razorpayPaymentId: z.string().trim().min(6).max(80),
      razorpaySignature: z.string().trim().min(16).max(200),
    })
    .strict(),
};
