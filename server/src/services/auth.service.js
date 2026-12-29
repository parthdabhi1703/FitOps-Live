import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { BCRYPT_SALT_ROUNDS, ROLES } from '../constants/index.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function signAccessToken(user, env) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      type: 'access',
    },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_ACCESS_TTL,
    }
  );
}

function signRefreshToken(user, env) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    {
      sub: user._id.toString(),
      jti,
      type: 'refresh',
    },
    env.JWT_REFRESH_SECRET,
    {
      algorithm: 'HS256',
      expiresIn: env.JWT_REFRESH_TTL,
    }
  );
  const decoded = jwt.decode(token);
  const expiresAt = new Date(decoded.exp * 1000);
  return { token, tokenHash: hashToken(token), expiresAt };
}

export function createAuthService(env) {
  async function issueTokenPair(user, userAgent = '') {
    const accessToken = signAccessToken(user, env);
    const refresh = signRefreshToken(user, env);

    await RefreshToken.create({
      userId: user._id,
      tokenHash: refresh.tokenHash,
      expiresAt: refresh.expiresAt,
      userAgent: String(userAgent || '').slice(0, 255),
    });

    return {
      accessToken,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
    };
  }

  async function register({ name, email, password, phone = '' }, userAgent = '') {
    const existing = await User.findOne({ email });
    if (existing) {
      throw ApiError.conflict('An account with this email already exists', undefined, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
    const user = await User.create({
      name,
      email,
      passwordHash,
      phone,
      // Always force lowest-privilege role on public signup
      role: ROLES.CUSTOMER,
    });

    const tokens = await issueTokenPair(user, userAgent);
    return {
      user: user.toSafeJSON(),
      ...tokens,
    };
  }

  async function login({ email, password }, userAgent = '') {
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !user.isActive) {
      throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
    }

    const tokens = await issueTokenPair(user, userAgent);
    return {
      user: user.toSafeJSON(),
      ...tokens,
    };
  }

  async function refresh(rawRefreshToken, userAgent = '') {
    if (!rawRefreshToken) {
      throw ApiError.unauthorized('Refresh token missing', 'REFRESH_MISSING');
    }

    let payload;
    try {
      payload = jwt.verify(rawRefreshToken, env.JWT_REFRESH_SECRET, {
        algorithms: ['HS256'],
      });
    } catch {
      throw ApiError.unauthorized('Refresh token is invalid or expired', 'REFRESH_INVALID');
    }

    if (payload.type !== 'refresh' || !payload.sub) {
      throw ApiError.unauthorized('Invalid refresh token payload', 'REFRESH_INVALID');
    }

    const tokenHash = hashToken(rawRefreshToken);
    const stored = await RefreshToken.findOne({ tokenHash });

    if (!stored) {
      throw ApiError.unauthorized('Refresh token not recognized', 'REFRESH_INVALID');
    }

    // Reuse detection: if an already-revoked token is replayed, revoke all user sessions
    if (stored.revokedAt) {
      await RefreshToken.updateMany(
        { userId: stored.userId, revokedAt: null },
        { $set: { revokedAt: new Date() } }
      );
      throw ApiError.unauthorized(
        'Refresh token reuse detected. Please log in again.',
        'REFRESH_REUSED'
      );
    }

    if (stored.expiresAt <= new Date()) {
      throw ApiError.unauthorized('Refresh token expired', 'REFRESH_EXPIRED');
    }

    const user = await User.findById(stored.userId);
    if (!user || !user.isActive) {
      throw ApiError.unauthorized('Account is unavailable or deactivated');
    }

    // Rotate refresh token
    const nextTokens = await issueTokenPair(user, userAgent);
    stored.revokedAt = new Date();
    stored.replacedByTokenHash = hashToken(nextTokens.refreshToken);
    await stored.save();

    return {
      user: user.toSafeJSON(),
      ...nextTokens,
    };
  }

  async function logout(rawRefreshToken) {
    if (!rawRefreshToken) return;
    const tokenHash = hashToken(rawRefreshToken);
    await RefreshToken.updateOne(
      { tokenHash, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
  }

  return {
    register,
    login,
    refresh,
    logout,
  };
}
