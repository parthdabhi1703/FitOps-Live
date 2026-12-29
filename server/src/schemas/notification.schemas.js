import { z } from 'zod';

export const listNotificationsSchema = {
  query: z.object({
    status: z.enum(['mock_sent', 'sent', 'delivered', 'read', 'failed']).optional(),
    eventType: z.enum(['order_created', 'order_status_updated', 'manual_test']).optional(),
    provider: z.enum(['mock', 'whatsapp_cloud']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  }),
};

export const testNotificationSchema = {
  body: z
    .object({
      phone: z
        .string()
        .trim()
        .regex(/^[+\d\s()-]{7,20}$/, 'Phone number format is invalid'),
      message: z.string().trim().min(3).max(500),
    })
    .strict(),
};
