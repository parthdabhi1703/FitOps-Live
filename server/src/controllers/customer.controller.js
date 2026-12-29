import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createCustomerController(customerService) {
  return {
    list: asyncHandler(async (req, res) => {
      const result = await customerService.listCustomers(req.query);
      sendSuccess(res, result.items, 200, result.meta);
    }),

    getProfile: asyncHandler(async (req, res) => {
      const profile = await customerService.getCustomerProfile(req.user, req.params.id);
      sendSuccess(res, profile);
    }),

    updateOnboarding: asyncHandler(async (req, res) => {
      const customer = await customerService.updateOnboarding(req.params.id, req.body);
      sendSuccess(res, { customer });
    }),

    getOrders: asyncHandler(async (req, res) => {
      const result = await customerService.getCustomerOrders(
        req.user,
        req.params.id,
        req.query
      );
      sendSuccess(res, result.items, 200, result.meta);
    }),

    overview: asyncHandler(async (_req, res) => {
      const data = await customerService.getAdminOverview();
      sendSuccess(res, data);
    }),
  };
}
