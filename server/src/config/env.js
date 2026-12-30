import os from 'node:os';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const booleanString = z
  .enum(['true', 'false'])
  .transform((value) => value === 'true');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).optional(),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  INSTANCE_ID: z.string().trim().min(1).optional(),
  TRUST_PROXY: z.coerce.number().int().min(0).max(10).optional(),

  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),

  JWT_ACCESS_SECRET: z
    .string()
    .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  JWT_ACCESS_TTL: z.string().trim().min(1).default('15m'),
  JWT_REFRESH_TTL: z.string().trim().min(1).default('7d'),

  CLIENT_ORIGIN: z.string().optional(),
  CORS_ORIGIN: z.string().optional(),
  CLIENT_URL: z.string().optional(),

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

  // Keep default Gemini model verified and low-latency; always overridable via GEMINI_MODEL
  GEMINI_API_KEY: z.string().trim().optional().default(''),
  GEMINI_MODEL: z.string().trim().min(1).default('gemini-2.5-flash'),
  GEMINI_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60_000).default(12_000),
  GEMINI_CACHE_TTL_MS: z.coerce.number().int().min(0).max(300_000).default(30_000),

  // Payments (simulated | razorpay_test | razorpay_live — secrets stay server-side)
  PAYMENT_MODE: z.enum(['simulated', 'razorpay_test', 'razorpay_live']).default('simulated'),
  RAZORPAY_KEY_ID: z.string().trim().optional().default(''),
  RAZORPAY_KEY_SECRET: z.string().trim().optional().default(''),
  RAZORPAY_WEBHOOK_SECRET: z.string().trim().optional().default(''),
});

const PRODUCTION_FRONTEND_ORIGINS = Object.freeze([
  'https://fitops-live.vercel.app',
]);

function isLocalhostOrigin(origin) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
}

function normalizeOrigin(origin) {
  return String(origin || '')
    .trim()
    .replace(/\/+$/, '')
    .toLowerCase();
}

function isRenderRuntime(source) {
  return (
    source.RENDER === 'true' ||
    Boolean(source.RENDER_SERVICE_ID || source.RENDER_INSTANCE_ID)
  );
}

function resolveInstanceId(source, nodeEnv) {
  if (source.INSTANCE_ID && source.INSTANCE_ID.trim()) {
    return source.INSTANCE_ID.trim();
  }
  if (source.RENDER_INSTANCE_ID && source.RENDER_INSTANCE_ID.trim()) {
    return source.RENDER_INSTANCE_ID.trim();
  }
  if (source.RENDER_SERVICE_NAME && source.RENDER_SERVICE_NAME.trim()) {
    return source.RENDER_SERVICE_NAME.trim();
  }
  if (nodeEnv === 'production') {
    const host = os.hostname();
    return host ? `api-${host}` : 'api-prod';
  }
  return nodeEnv === 'test' ? 'api-test' : 'api-dev';
}

export function loadEnv(source = process.env) {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  const data = parsed.data;
  const onRender = isRenderRuntime(source);
  const nodeEnv = data.NODE_ENV ?? (onRender ? 'production' : 'development');
  const isProduction = nodeEnv === 'production';

  if (isProduction && data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
    throw new Error(
      'Invalid environment configuration: JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must differ in production'
    );
  }

  const configuredOriginRaw = [data.CLIENT_ORIGIN, data.CORS_ORIGIN, data.CLIENT_URL]
    .find((val) => typeof val === 'string' && val.trim() !== '') || '';

  const rawClientOrigin = configuredOriginRaw
    ? configuredOriginRaw
    : isProduction
      ? onRender
        ? PRODUCTION_FRONTEND_ORIGINS.join(',')
        : ''
      : 'http://localhost:5173';

  if (isProduction && !rawClientOrigin) {
    throw new Error(
      'Invalid environment configuration: CLIENT_ORIGIN is required in production'
    );
  }

  let allowedOrigins = rawClientOrigin
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  if (allowedOrigins.includes('*')) {
    throw new Error(
      'Invalid environment configuration: Wildcard (*) CLIENT_ORIGIN is not allowed with credentialed CORS'
    );
  }

  // On Render production, never allow stale localhost origins and always include
  // the exact deployed FitOps Live storefront origin (never wildcard).
  if (isProduction && onRender) {
    allowedOrigins = allowedOrigins.filter((origin) => !isLocalhostOrigin(origin));
    for (const prodOrigin of PRODUCTION_FRONTEND_ORIGINS) {
      if (!allowedOrigins.includes(prodOrigin)) {
        allowedOrigins.push(prodOrigin);
      }
    }
  }

  allowedOrigins = Array.from(new Set(allowedOrigins));

  if (isProduction && allowedOrigins.length === 0) {
    throw new Error(
      'Invalid environment configuration: CLIENT_ORIGIN must include at least one allowed origin in production'
    );
  }

  const cookieSecure = data.COOKIE_SECURE ?? isProduction;
  if (data.COOKIE_SAME_SITE === 'none' && !cookieSecure) {
    throw new Error(
      'Invalid environment configuration: COOKIE_SAME_SITE=none requires COOKIE_SECURE=true'
    );
  }

  const trustProxy = data.TRUST_PROXY ?? (isProduction || onRender ? 1 : 0);
  const instanceId = resolveInstanceId(source, nodeEnv);

  return Object.freeze({
    ...data,
    NODE_ENV: nodeEnv,
    isProduction,
    INSTANCE_ID: instanceId,
    TRUST_PROXY: trustProxy,
    CLIENT_ORIGIN: allowedOrigins.join(','),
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
