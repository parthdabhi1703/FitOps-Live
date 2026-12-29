import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { createOrderController } from '../controllers/order.controller.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  createOrderSchema,
  listOrdersSchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
} from '../schemas/order.schemas.js';

export function createOrderRouter({ requireAuth, orderService }) {
  const router = Router();
  const controller = createOrderController(orderService);

  router.use(requireAuth);

  router.post('/', validate(createOrderSchema), controller.create);
  router.get('/', validate(listOrdersSchema), controller.list);
  router.get('/:id', validate(orderIdParamSchema), controller.getById);
  router.patch(
    '/:id/status',
    requireRole(ROLES.ADMIN),
    validate(updateOrderStatusSchema),
    controller.updateStatus
  );

  return router;
}
