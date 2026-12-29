import { z } from 'zod';
import {
  ONBOARDING_STATUSES,
  ORDER_STATUSES,
  TICKET_CATEGORIES,
  TICKET_PRIORITIES,
  TICKET_STATUSES,
} from '../constants/index.js';
import { objectIdSchema } from './product.schemas.js';

export const listCustomersSchema = {
  query: z.object({
    q: z.string().trim().max(100).optional(),
    onboardingStatus: z.enum(Object.values(ONBOARDING_STATUSES)).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const customerIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const customerOrdersSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  query: z.object({
    status: z.enum(Object.values(ORDER_STATUSES)).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const updateOnboardingSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      onboardingStatus: z.enum(Object.values(ONBOARDING_STATUSES)),
      onboardingNotes: z.string().trim().max(500).optional().default(''),
    })
    .strict(),
};

export const createTicketSchema = {
  body: z
    .object({
      subject: z.string().trim().min(3).max(160),
      category: z
        .enum(Object.values(TICKET_CATEGORIES))
        .optional()
        .default(TICKET_CATEGORIES.OTHER),
      priority: z
        .enum(Object.values(TICKET_PRIORITIES))
        .optional()
        .default(TICKET_PRIORITIES.MEDIUM),
      orderId: objectIdSchema.optional().nullable(),
      message: z.string().trim().min(5).max(2000),
    })
    .strict(),
};

export const listTicketsSchema = {
  query: z.object({
    status: z.enum(Object.values(TICKET_STATUSES)).optional(),
    priority: z.enum(Object.values(TICKET_PRIORITIES)).optional(),
    category: z.enum(Object.values(TICKET_CATEGORIES)).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const ticketIdParamSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
};

export const addTicketMessageSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      body: z.string().trim().min(1).max(2000),
    })
    .strict(),
};

export const updateTicketSchema = {
  params: z.object({
    id: objectIdSchema,
  }),
  body: z
    .object({
      status: z.enum(Object.values(TICKET_STATUSES)).optional(),
      priority: z.enum(Object.values(TICKET_PRIORITIES)).optional(),
    })
    .strict()
    .refine((data) => Object.keys(data).length > 0, {
      message: 'Provide at least status or priority to update',
    }),
};
