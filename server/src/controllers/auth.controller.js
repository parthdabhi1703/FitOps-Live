import { REFRESH_COOKIE_NAME } from '../constants/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function getCookieOptions(env, expires) {
  return {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    path: '/api/auth',
    ...(expires ? { expires } : {}),
  };
}

export function createAuthController(authService, env) {
  return {
    register: asyncHandler(async (req, res) => {
      const result = await authService.register(req.body, req.get('user-agent'));
      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getCookieOptions(env, result.refreshExpiresAt)
      );
      sendSuccess(
        res,
        {
          user: result.user,
          accessToken: result.accessToken,
        },
        201
      );
    }),

    login: asyncHandler(async (req, res) => {
      const result = await authService.login(req.body, req.get('user-agent'));
      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getCookieOptions(env, result.refreshExpiresAt)
      );
      sendSuccess(res, {
        user: result.user,
        accessToken: result.accessToken,
      });
    }),

    refresh: asyncHandler(async (req, res) => {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
      const result = await authService.refresh(rawToken, req.get('user-agent'));
      res.cookie(
        REFRESH_COOKIE_NAME,
        result.refreshToken,
        getCookieOptions(env, result.refreshExpiresAt)
      );
      sendSuccess(res, {
        user: result.user,
        accessToken: result.accessToken,
      });
    }),

    logout: asyncHandler(async (req, res) => {
      const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
      await authService.logout(rawToken);
      res.clearCookie(REFRESH_COOKIE_NAME, getCookieOptions(env));
      sendSuccess(res, { loggedOut: true });
    }),

    me: asyncHandler(async (req, res) => {
      sendSuccess(res, { user: req.user.toSafeJSON() });
    }),
  };
}
