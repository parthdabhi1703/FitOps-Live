import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createTicketController(ticketService) {
  return {
    create: asyncHandler(async (req, res) => {
      const ticket = await ticketService.createTicket(req.user, req.body);
      sendSuccess(res, { ticket }, 201);
    }),

    list: asyncHandler(async (req, res) => {
      const result = await ticketService.listTickets(req.user, req.query);
      sendSuccess(res, result.items, 200, result.meta);
    }),

    getById: asyncHandler(async (req, res) => {
      const ticket = await ticketService.getTicketById(req.user, req.params.id);
      sendSuccess(res, { ticket });
    }),

    addMessage: asyncHandler(async (req, res) => {
      const ticket = await ticketService.addMessage(req.user, req.params.id, req.body);
      sendSuccess(res, { ticket });
    }),

    update: asyncHandler(async (req, res) => {
      const ticket = await ticketService.updateTicket(req.params.id, req.body);
      sendSuccess(res, { ticket });
    }),
  };
}
