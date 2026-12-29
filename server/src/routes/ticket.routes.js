import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { createTicketController } from '../controllers/ticket.controller.js';
import { requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  addTicketMessageSchema,
  createTicketSchema,
  listTicketsSchema,
  ticketIdParamSchema,
  updateTicketSchema,
} from '../schemas/crm.schemas.js';
import { createTicketService } from '../services/ticket.service.js';

export function createTicketRouter({ requireAuth }) {
  const router = Router();
  const service = createTicketService();
  const controller = createTicketController(service);

  router.use(requireAuth);

  router.post('/', validate(createTicketSchema), controller.create);
  router.get('/', validate(listTicketsSchema), controller.list);
  router.get('/:id', validate(ticketIdParamSchema), controller.getById);
  router.post('/:id/messages', validate(addTicketMessageSchema), controller.addMessage);
  router.patch(
    '/:id',
    requireRole(ROLES.ADMIN),
    validate(updateTicketSchema),
    controller.update
  );

  return router;
}
