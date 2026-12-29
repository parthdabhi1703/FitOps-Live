import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { DEFAULT_PROMO_MESSAGES, Promotion } from '../models/Promotion.js';
import {
  activityIdParamSchema,
  createActivitySchema,
  startSubscribeSchema,
  updateActivitySchema,
  updatePromoBannerSchema,
  upsertHealthProfileSchema,
} from '../schemas/wellness.schemas.js';
import { createFitnessService } from '../services/fitness.service.js';
import { createHealthProfileService } from '../services/healthProfile.service.js';
import { createProductService } from '../services/product.service.js';
import { updateProductSchema } from '../schemas/product.schemas.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

async function ensurePromoBanner() {
  return Promotion.findOneAndUpdate(
    { key: 'top_banner' },
    {
      $setOnInsert: {
        key: 'top_banner',
        enabled: true,
        messages: DEFAULT_PROMO_MESSAGES,
        linkUrl: '/fitness-tracker',
        speedSeconds: 26,
      },
    },
    { upsert: true, new: true }
  );
}

export function createHealthProfileRouter({ requireAuth }) {
  const router = Router();
  const service = createHealthProfileService();
  router.use(requireAuth);

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const profile = await service.getMine(req.user);
      sendSuccess(res, { profile });
    })
  );

  router.post(
    '/',
    validate(upsertHealthProfileSchema),
    asyncHandler(async (req, res) => {
      const profile = await service.upsertMine(req.user, req.body);
      sendSuccess(res, { profile }, 201);
    })
  );

  router.delete(
    '/',
    asyncHandler(async (req, res) => {
      const result = await service.deleteMine(req.user);
      sendSuccess(res, result);
    })
  );

  return router;
}

export function createFitnessRouter({ requireAuth }) {
  const router = Router();
  const service = createFitnessService();

  router.get('/plans', (_req, res) => {
    sendSuccess(res, { plans: service.getPlans() });
  });

  router.get(
    '/subscription',
    requireAuth,
    asyncHandler(async (req, res) => {
      const data = await service.getSubscriptionState(req.user);
      sendSuccess(res, data);
    })
  );

  router.post(
    '/start-trial',
    requireAuth,
    asyncHandler(async (req, res) => {
      const data = await service.startFreeTrial(req.user);
      sendSuccess(res, data, 201);
    })
  );

  router.post(
    '/claim-bonus-trial',
    requireAuth,
    asyncHandler(async (req, res) => {
      const data = await service.claimSupplementBonusTrial(req.user);
      sendSuccess(res, data, 201);
    })
  );

  router.post(
    '/subscribe',
    requireAuth,
    validate(startSubscribeSchema),
    asyncHandler(async (req, res) => {
      const data = await service.subscribeSimulated(req.user, req.body);
      sendSuccess(res, data, 201);
    })
  );

  router.post(
    '/cancel',
    requireAuth,
    asyncHandler(async (req, res) => {
      const data = await service.cancelActive(req.user);
      sendSuccess(res, data);
    })
  );

  router.post(
    '/activity',
    requireAuth,
    validate(createActivitySchema),
    asyncHandler(async (req, res) => {
      const data = await service.logActivity(req.user, req.body);
      sendSuccess(res, data, 201);
    })
  );

  router.patch(
    '/activity/:id',
    requireAuth,
    validate(updateActivitySchema),
    asyncHandler(async (req, res) => {
      const data = await service.updateActivity(req.user, req.params.id, req.body);
      sendSuccess(res, data);
    })
  );

  router.delete(
    '/activity/:id',
    requireAuth,
    validate(activityIdParamSchema),
    asyncHandler(async (req, res) => {
      const data = await service.deleteActivity(req.user, req.params.id);
      sendSuccess(res, data);
    })
  );

  router.get(
    '/progress',
    requireAuth,
    asyncHandler(async (req, res) => {
      const data = await service.getProgress(req.user);
      sendSuccess(res, data);
    })
  );

  return router;
}

export function createPromotionRouter() {
  const router = Router();
  router.get(
    '/banner',
    asyncHandler(async (_req, res) => {
      const doc = await ensurePromoBanner();
      sendSuccess(res, {
        enabled: doc.enabled,
        messages: doc.messages,
        linkUrl: doc.linkUrl,
        speedSeconds: doc.speedSeconds,
      });
    })
  );
  return router;
}

export function createAdminWellnessRouter({ requireAuth }) {
  const router = Router();
  const fitnessService = createFitnessService();
  const healthService = createHealthProfileService();
  const productService = createProductService();

  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get(
    '/fitness/overview',
    asyncHandler(async (_req, res) => {
      sendSuccess(res, await fitnessService.getAdminOverview());
    })
  );

  router.get(
    '/subscriptions',
    asyncHandler(async (_req, res) => {
      sendSuccess(res, await fitnessService.listAdminSubscriptions());
    })
  );

  router.get(
    '/health-profiles',
    asyncHandler(async (_req, res) => {
      sendSuccess(res, await healthService.listConsentAudits());
    })
  );

  router.delete(
    '/health-profiles/:userId',
    asyncHandler(async (req, res) => {
      sendSuccess(res, await healthService.deleteByAdmin(req.params.userId));
    })
  );

  router.get(
    '/promotions/banner',
    asyncHandler(async (_req, res) => {
      const doc = await ensurePromoBanner();
      sendSuccess(res, {
        enabled: doc.enabled,
        messages: doc.messages,
        linkUrl: doc.linkUrl,
        speedSeconds: doc.speedSeconds,
      });
    })
  );

  router.patch(
    '/promotions/banner',
    validate(updatePromoBannerSchema),
    asyncHandler(async (req, res) => {
      await ensurePromoBanner();
      const doc = await Promotion.findOneAndUpdate(
        { key: 'top_banner' },
        { $set: req.body },
        { new: true, runValidators: true }
      );
      sendSuccess(res, {
        enabled: doc.enabled,
        messages: doc.messages,
        linkUrl: doc.linkUrl,
        speedSeconds: doc.speedSeconds,
      });
    })
  );

  // Convenience alias requested in spec (reuses existing productService)
  router.patch(
    '/products/:id',
    validate(updateProductSchema),
    asyncHandler(async (req, res) => {
      const product = await productService.updateProduct(req.params.id, req.body);
      sendSuccess(res, { product });
    })
  );

  return router;
}
