import { z } from 'zod';
import { ORDER_STATUSES } from '../constants/index.js';
import { objectIdSchema } from './product.schemas.js';

export const createOrderSchema = {
  body: z
    .object({
      items: z
        .array(
          z
            .object({
              productId: objectIdSchema,
              qty: z.number().int().min(1).max(50),
            })
            .strict()
        )
        .min(1, 'Order must include at least one item')
        .max(25, 'Order cannot exceed 25 line items'),
      shippingAddress: z
        .object({
          fullName: z.string().trim().min(2).max(100),
          phone: z
            .string()
            .trim()
            .regex(/^[+\d\s()-]{7,20}$/, 'Phone number format is invalid'),
          line1: z.string().trim().min(4).max(200),
          line2: z.string().trim().max(200).optional().default(''),
          city: z.string().trim().min(2).max(80),
          state: z.string().trim().min(2).max(80),
          postalCode: z.string().trim().min(4).max(16),
        })
        .strict(),
    })
    .strict(),
};

export const orderIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const listOrdersSchema = {
  query: z.object({
    status: z.enum(Object.values(ORDER_STATUSES)).optional(),
    customerId: objectIdSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const updateOrderStatusSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(Object.values(ORDER_STATUSES)),
      note: z.string().trim().max(300).optional().default(''),
    })
    .strict(),
};
