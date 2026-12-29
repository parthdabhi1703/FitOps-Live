import { z } from 'zod';
import { FITNESS_GOALS } from '../constants/index.js';
import { objectIdSchema } from './product.schemas.js';

export const upsertHealthProfileSchema = {
  body: z
    .object({
      age: z.coerce.number().int().min(5).max(120),
      heightCm: z.coerce.number().min(80).max(260),
      weightKg: z.coerce.number().min(15).max(350),
      sex: z.enum(['unspecified', 'female', 'male', 'other']).optional().default('unspecified'),
      fitnessGoal: z.enum(FITNESS_GOALS).optional().default('general_fitness'),
      consentGiven: z.literal(true, {
        errorMap: () => ({ message: 'Explicit consent is required before saving health data' }),
      }),
    })
    .strict(),
};

export const startSubscribeSchema = {
  body: z
    .object({
      planCode: z.enum(['monthly', 'six_months', 'twelve_months']),
    })
    .strict(),
};

export const createActivitySchema = {
  body: z
    .object({
      type: z.enum(['weight', 'workout', 'activity', 'goal']),
      recordedAt: z.coerce.date().optional(),
      weightKg: z.coerce.number().min(15).max(350).optional().nullable(),
      heightCm: z.coerce.number().min(80).max(260).optional().nullable(),
      exercise: z.string().trim().max(120).optional().default(''),
      sets: z.coerce.number().int().min(0).max(50).optional().nullable(),
      reps: z.coerce.number().int().min(0).max(500).optional().nullable(),
      durationMinutes: z.coerce.number().int().min(0).max(600).optional().nullable(),
      targetWeightKg: z.coerce.number().min(15).max(350).optional().nullable(),
      weeklyWorkoutTarget: z.coerce.number().int().min(1).max(21).optional().nullable(),
      notes: z.string().trim().max(400).optional().default(''),
    })
    .strict(),
};

export const activityIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const updateActivitySchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      type: z.enum(['weight', 'workout', 'activity', 'goal']).optional(),
      recordedAt: z.coerce.date().optional(),
      weightKg: z.coerce.number().min(15).max(350).optional().nullable(),
      heightCm: z.coerce.number().min(80).max(260).optional().nullable(),
      exercise: z.string().trim().max(120).optional(),
      sets: z.coerce.number().int().min(0).max(50).optional().nullable(),
      reps: z.coerce.number().int().min(0).max(500).optional().nullable(),
      durationMinutes: z.coerce.number().int().min(0).max(600).optional().nullable(),
      targetWeightKg: z.coerce.number().min(15).max(350).optional().nullable(),
      weeklyWorkoutTarget: z.coerce.number().int().min(1).max(21).optional().nullable(),
      notes: z.string().trim().max(400).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
};

export const updatePromoBannerSchema = {
  body: z
    .object({
      enabled: z.boolean().optional(),
      messages: z
        .array(z.string().trim().min(3).max(160))
        .min(1)
        .max(6)
        .optional(),
      linkUrl: z
        .string()
        .trim()
        .min(1)
        .max(200)
        .refine(
          (v) => v.startsWith('/') || /^https?:\/\//i.test(v),
          'linkUrl must start with / or http(s)://'
        )
        .optional(),
      speedSeconds: z.coerce.number().int().min(8).max(90).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least one field to update',
    }),
};
