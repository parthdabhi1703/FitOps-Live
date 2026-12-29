import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { createProductController } from '../controllers/product.controller.js';
import { createOptionalAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createProductSchema,
  listProductsSchema,
  productIdParamSchema,
  updateProductSchema,
} from '../schemas/product.schemas.js';
import { createProductService } from '../services/product.service.js';

export function createProductRouter({ env, requireAuth }) {
  const router = Router();
  const productService = createProductService();
  const controller = createProductController(productService);
  const optionalAuth = createOptionalAuth(env);

  router.get('/', optionalAuth, validate(listProductsSchema), controller.list);
  router.get('/:id', optionalAuth, validate(productIdParamSchema), controller.getById);

  router.post(
    '/',
    requireAuth,
    requireRole(ROLES.ADMIN),
    validate(createProductSchema),
    controller.create
  );
  router.patch(
    '/:id',
    requireAuth,
    requireRole(ROLES.ADMIN),
    validate(updateProductSchema),
    controller.update
  );
  router.delete(
    '/:id',
    requireAuth,
    requireRole(ROLES.ADMIN),
    validate(productIdParamSchema),
    controller.remove
  );

  return router;
}
