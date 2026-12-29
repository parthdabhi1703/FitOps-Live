import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { createCustomerController } from '../controllers/customer.controller.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  customerIdParamSchema,
  customerOrdersSchema,
  listCustomersSchema,
  updateOnboardingSchema,
} from '../schemas/crm.schemas.js';
import { createCustomerService } from '../services/customer.service.js';

export function createCustomerRouter({ requireAuth }) {
  const router = Router();
  const service = createCustomerService();
  const controller = createCustomerController(service);

  router.use(requireAuth);

  router.get('/', requireRole(ROLES.ADMIN), validate(listCustomersSchema), controller.list);
  router.get('/:id', validate(customerIdParamSchema), controller.getProfile);
  router.get('/:id/orders', validate(customerOrdersSchema), controller.getOrders);
  router.patch(
    '/:id/onboarding',
    requireRole(ROLES.ADMIN),
    validate(updateOnboardingSchema),
    controller.updateOnboarding
  );

  return router;
}

export function createAdminRouter({ requireAuth }) {
  const router = Router();
  const service = createCustomerService();
  const controller = createCustomerController(service);

  router.use(requireAuth, requireRole(ROLES.ADMIN));
  router.get('/overview', controller.overview);

  return router;
}
