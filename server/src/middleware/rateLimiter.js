import rateLimit from 'express-rate-limit';
import { sendError } from '../utils/apiResponse.js';

function buildLimiter({ windowMs, max, message, skip }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip,
    handler: (_req, res) =>
      sendError(res, 429, 'RATE_LIMITED', message),
  });
}

export function createRateLimiters(env) {
  const apiLimiter = buildLimiter({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX,
    message: 'Too many requests, please try again shortly.',
    skip: (req) => req.path === '/health' || req.path === '/instance',
  });

  const authLimiter = buildLimiter({
    windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
    max: env.AUTH_RATE_LIMIT_MAX,
    message: 'Too many authentication attempts, please try again later.',
  });

  const chatLimiter = buildLimiter({
    windowMs: env.CHAT_RATE_LIMIT_WINDOW_MS,
    max: env.CHAT_RATE_LIMIT_MAX,
    message: 'Too many FitBuddy AI messages. Please wait a moment and try again.',
  });

  return { apiLimiter, authLimiter, chatLimiter };
}
