import { Router } from 'express';
import { createAuthController } from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { User } from '../models/User.js';
import { loginSchema, preferencesSchema, registerSchema } from '../schemas/auth.schemas.js';
import { createAuthService } from '../services/auth.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createAuthRouter({ env, requireAuth, authLimiter }) {
  const router = Router();
  const authService = createAuthService(env);
  const controller = createAuthController(authService, env);

  router.post('/register', authLimiter, validate(registerSchema), controller.register);
  router.post('/login', authLimiter, validate(loginSchema), controller.login);
  router.post('/refresh', controller.refresh);
  router.post('/logout', controller.logout);
  router.get('/me', requireAuth, controller.me);
  router.patch(
    '/preferences',
    requireAuth,
    validate(preferencesSchema),
    asyncHandler(async (req, res) => {
      const updated = await User.findByIdAndUpdate(
        req.user._id,
        { $set: req.body },
        { new: true, runValidators: true }
      );
      sendSuccess(res, { user: updated.toSafeJSON() });
    })
  );

  return router;
}
