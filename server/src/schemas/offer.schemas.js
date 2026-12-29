import { z } from 'zod';
import { OFFER_TYPES } from '../models/Offer.js';
import { objectIdSchema } from './product.schemas.js';

export const offerIdParamSchema = {
  params: z.object({ id: objectIdSchema }),
};

export const evaluateOffersSchema = {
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
        .min(1)
        .max(25),
    })
    .strict(),
};

const baseOfferBody = {
  name: z.string().trim().min(2).max(120),
  code: z
    .string()
    .trim()
    .min(2)
    .max(40)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens, underscores')
    .transform((v) => v.toUpperCase()),
  type: z.enum(OFFER_TYPES),
  description: z.string().trim().max(300).optional().default(''),
  eligibleProductIds: z.array(objectIdSchema).optional().default([]),
  eligibleCategories: z
    .array(z.string().trim().min(1).max(60).transform((v) => v.toLowerCase()))
    .optional()
    .default([]),
  minQty: z.coerce.number().int().min(1).optional().default(1),
  buyQty: z.coerce.number().int().min(1).optional().default(1),
  freeQty: z.coerce.number().int().min(0).optional().default(1),
  percentOff: z.coerce.number().min(0).max(90).optional().default(0),
  fixedOffPaise: z.coerce.number().int().min(0).optional().default(0),
  startsAt: z.coerce.date().optional().nullable(),
  endsAt: z.coerce.date().optional().nullable(),
  usageLimit: z.coerce.number().int().min(1).optional().nullable(),
  perCustomerLimit: z.coerce.number().int().min(1).optional().nullable(),
  isActive: z.boolean().optional().default(true),
  priority: z.coerce.number().int().min(0).max(1000).optional().default(10),
  stackable: z.boolean().optional().default(false),
};

export const createOfferSchema = {
  body: z.object(baseOfferBody).strict(),
};

export const updateOfferSchema = {
  params: z.object({ id: objectIdSchema }),
  body: z
    .object(baseOfferBody)
    .partial()
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
};
