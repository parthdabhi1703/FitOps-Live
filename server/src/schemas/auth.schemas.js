import { z } from 'zod';
import { HEALTH_CHECKUP_STATUSES, LANGUAGES } from '../constants/index.js';

const emailSchema = z
  .string()
  .trim()
  .email('Valid email address is required')
  .max(160)
  .transform((val) => val.toLowerCase());

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters');

export const registerSchema = {
  body: z
    .object({
      name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
      email: emailSchema,
      password: passwordSchema,
      phone: z
        .string()
        .trim()
        .regex(/^[+\d\s()-]{7,20}$/, 'Phone number format is invalid')
        .optional()
        .or(z.literal('')),
    })
    .strict(),
};

export const loginSchema = {
  body: z
    .object({
      email: emailSchema,
      password: z.string().min(1, 'Password is required').max(72),
    })
    .strict(),
};

export const preferencesSchema = {
  body: z
    .object({
      preferredLanguage: z.enum(LANGUAGES).optional(),
      healthCheckupStatus: z
        .enum([HEALTH_CHECKUP_STATUSES.SKIPPED, HEALTH_CHECKUP_STATUSES.PENDING])
        .optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one preference to update',
    }),
};
