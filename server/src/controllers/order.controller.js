import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createOrderController(orderService) {
  return {
    create: asyncHandler(async (req, res) => {
      const order = await orderService.createOrder(req.user, req.body);
      sendSuccess(res, { order }, 201);
    }),

    list: asyncHandler(async (req, res) => {
      const result = await orderService.listOrders(req.user, req.query);
      sendSuccess(res, result.items, 200, result.meta);
    }),

    getById: asyncHandler(async (req, res) => {
      const order = await orderService.getOrderById(req.user, req.params.id);
      sendSuccess(res, { order });
    }),

    updateStatus: asyncHandler(async (req, res) => {
      const order = await orderService.updateOrderStatus(
        req.user,
        req.params.id,
        req.body
      );
      sendSuccess(res, { order });
    }),
  };
}
