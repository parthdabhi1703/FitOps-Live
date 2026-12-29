import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  INSTANCE_ID: z.string().trim().min(1).default('api-local'),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(0),

  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL: z.string().trim().min(1).default('15m'),
  JWT_REFRESH_TTL: z.string().trim().min(1).default('7d'),

  CLIENT_ORIGIN: z.string().default('http://localhost:5173'),

  COOKIE_SECURE: booleanString.optional(),
  COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),

  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
  AUTH_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(15),
  CHAT_RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  CHAT_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),

  NOTIFICATION_PROVIDER: z.enum(['mock', 'whatsapp_cloud']).default('mock'),
  WHATSAPP_API_VERSION: z.string().trim().default('v21.0'),
  WHATSAPP_PHONE_NUMBER_ID: z.string().trim().optional().default(''),
  WHATSAPP_ACCESS_TOKEN: z.string().trim().optional().default(''),
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().trim().optional().default(''),
  WHATSAPP_APP_SECRET: z.string().trim().optional().default(''),

  // Gemini AI (server-side only — never expose to React)
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-3.8-flash'),

  // Payments (simulated | razorpay_test | razorpay_live — secrets stay server-side)
  PAYMENT_MODE: z.enum(['simulated', 'razorpay_test', 'razorpay_live']).default('simulated'),
  RAZORPAY_KEY_ID: z.string().trim().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().trim().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(''),
});

export function loadEnv(source = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;

  if (
    data.NODE_ENV === 'production' &&
    data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET
  ) {
    throw new Error(
      'Invalid environment configuration: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ in production'
    );
  }

  const allowedOrigins = data.CLIENT_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/$/, ''))
    .filter(Boolean);

  if (allowedOrigins.includes('*')) {
    throw new Error(
      'Invalid environment configuration: Wildcard (*) CLIENT_ORIGIN is not allowed with credentialed CORS'
    );
  }

  const cookieSecure = data.COOKIE_SECURE ?? data.NODE_ENV === 'production';
  if (data.COOKIE_SAME_SITE === 'none' && !cookieSecure) {
    throw new Error(
      'Invalid environment configuration: COOKIE_SAME_SITE=none requires COOKIE_SECURE=true'
    );
  }

  return Object.freeze({
    ...data,
    allowedOrigins,
    COOKIE_SECURE: cookieSecure,
  });
}

let cachedEnv = null;

export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = loadEnv();
  }
  return cachedEnv;
}
