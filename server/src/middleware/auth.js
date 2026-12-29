import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createRequireAuth(env) {
  return asyncHandler(async (req, _res, next) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      throw ApiError.unauthorized('Missing or invalid Authorization header');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw ApiError.unauthorized('Missing bearer token');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
        algorithms: ['HS256'],
      });
    } catch {
      throw ApiError.unauthorized('Access token is invalid or expired', 'TOKEN_EXPIRED');
    }

    if (payload.type !== 'access' || !payload.sub) {
      throw ApiError.unauthorized('Invalid access token payload');
    }

    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
      throw ApiError.unauthorized('Account is unavailable or deactivated');
    }

    req.user = user;
    next();
  });
}

export function createOptionalAuth(env) {
  return async (req, _res, next) => {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) return next();
    const token = authHeader.slice(7).trim();
    if (!token) return next();
    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET, {
        algorithms: ['HS256'],
      });
      if (payload.type === 'access' && payload.sub) {
        const user = await User.findById(payload.sub);
        if (user?.isActive) req.user = user;
      }
    } catch {
      // Ignore invalid optional auth on public/hybrid endpoints
    }
    return next();
  };
}

export function requireRole(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to perform this action'));
    }
    return next();
  };
}
