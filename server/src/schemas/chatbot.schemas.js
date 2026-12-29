import { z } from 'zod';
import { LANGUAGES } from '../constants/index.js';

const historyItemSchema = z
  .object({
    role: z.enum(['user', 'assistant']),
    content: z.string().trim().min(1).max(1000),
  })
  .strict();

export const chatRequestSchema = {
  body: z
    .object({
      message: z
        .string()
        .trim()
        .min(1, 'Please enter a message')
        .max(600, 'Message must be 600 characters or fewer'),
      history: z.array(historyItemSchema).max(10).optional().default([]),
      language: z.enum(LANGUAGES).optional().default('en'),
    })
    .strict(),
};

export const updateChatbotSettingsSchema = {
  body: z
    .object({
      enabled: z.boolean().optional(),
      systemInstructions: z
        .string()
        .trim()
        .min(20, 'System instructions must be at least 20 characters')
        .max(2000, 'System instructions must be at most 2000 characters')
        .optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least enabled or systemInstructions to update',
    }),
};
