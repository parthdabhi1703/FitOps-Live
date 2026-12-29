import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .regex(/^[a-fA-F0-9]{24}$/, 'Invalid identifier format');

const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val === '' || /^https?:\/\//i.test(val) || /^\/images\/[a-zA-Z0-9_.-]+$/.test(val),
    'imageUrl must start with http://, https://, or /images/'
  )
  .optional()
  .default('');

export const listProductsSchema = {
  query: z.object({
    q: z.string().trim().max(100).optional(),
    category: z.string().trim().max(60).optional(),
    inStock: z.enum(['true', 'false']).optional(),
    includeInactive: z.enum(['true', 'false']).optional(),
    minPricePaise: z.coerce.number().int().min(0).optional(),
    maxPricePaise: z.coerce.number().int().min(0).optional(),
    sort: z
      .enum(['newest', 'price_asc', 'price_desc', 'name_asc', 'stock_asc'])
      .optional()
      .default('newest'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const productIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const createProductSchema = {
  body: z
    .object({
      sku: z
        .string()
        .trim()
        .min(2)
        .max(40)
        .regex(/^[A-Za-z0-9_-]+$/, 'SKU may only contain letters, numbers, hyphens, and underscores')
        .transform((val) => val.toUpperCase()),
      name: z.string().trim().min(2).max(140),
      category: z
        .string()
        .trim()
        .min(2)
        .max(60)
        .transform((val) => val.toLowerCase()),
      description: z.string().trim().max(1000).optional().default(''),
      pricePaise: z.number().int().positive('pricePaise must be greater than 0'),
      mrpPaise: z.number().int().positive('mrpPaise must be greater than 0').optional(),
      stock: z.number().int().min(0).default(0),
      imageUrl: imageUrlSchema,
    })
    .strict()
    .refine(
      (data) => data.mrpPaise === undefined || data.mrpPaise >= data.pricePaise,
      {
        message: 'MRP (mrpPaise) must be greater than or equal to selling price (pricePaise)',
        path: ['mrpPaise'],
      }
    ),
};

export const updateProductSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      name: z.string().trim().min(2).max(140).optional(),
      category: z
        .string()
        .trim()
        .min(2)
        .max(60)
        .transform((val) => val.toLowerCase())
        .optional(),
      description: z.string().trim().max(1000).optional(),
      pricePaise: z.number().int().positive().optional(),
      mrpPaise: z.number().int().positive().optional(),
      stock: z.number().int().min(0).optional(),
      imageUrl: imageUrlSchema,
      isActive: z.boolean().optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one field must be provided for update',
    }),
};
