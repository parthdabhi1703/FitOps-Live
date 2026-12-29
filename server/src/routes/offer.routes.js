import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { createOptionalAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createOfferSchema,
  evaluateOffersSchema,
  offerIdParamSchema,
  updateOfferSchema,
} from '../schemas/offer.schemas.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createOfferRouter({ env, offerService }) {
  const router = Router();
  const optionalAuth = createOptionalAuth(env);

  router.get(
    '/active',
    asyncHandler(async (_req, res) => {
      sendSuccess(res, { offers: await offerService.listActiveOffers() });
    })
  );

  router.post(
    '/evaluate',
    optionalAuth,
    validate(evaluateOffersSchema),
    asyncHandler(async (req, res) => {
      const result = await offerService.evaluatePublicCart(
        req.body.items,
        req.user || null
      );
      sendSuccess(res, result);
    })
  );

  return router;
}

export function createAdminOfferRouter({ requireAuth, offerService }) {
  const router = Router();
  router.use(requireAuth, requireRole(ROLES.ADMIN));

  router.get(
    '/',
    asyncHandler(async (_req, res) => {
      sendSuccess(res, { offers: await offerService.listAllOffers() });
    })
  );

  router.post(
    '/',
    validate(createOfferSchema),
    asyncHandler(async (req, res) => {
      const offer = await offerService.createOffer(req.body);
      sendSuccess(res, { offer }, 201);
    })
  );

  router.patch(
    '/:id',
    validate(updateOfferSchema),
    asyncHandler(async (req, res) => {
      const offer = await offerService.updateOffer(req.params.id, req.body);
      sendSuccess(res, { offer });
    })
  );

  router.delete(
    '/:id',
    validate(offerIdParamSchema),
    asyncHandler(async (req, res) => {
      const result = await offerService.deleteOffer(req.params.id);
      sendSuccess(res, result);
    })
  );

  return router;
}
