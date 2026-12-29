import { ROLES } from '../constants/index.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createProductController(productService) {
  return {
    list: asyncHandler(async (req, res) => {
      const allowInactive = req.user?.role === ROLES.ADMIN;
      const result = await productService.listProducts(req.query, { allowInactive });
      sendSuccess(res, result.items, 200, result.meta);
    }),

    getById: asyncHandler(async (req, res) => {
      const allowInactive = req.user?.role === ROLES.ADMIN;
      const product = await productService.getProductById(req.params.id, { allowInactive });
      sendSuccess(res, { product });
    }),

    create: asyncHandler(async (req, res) => {
      const product = await productService.createProduct(req.body);
      sendSuccess(res, { product }, 201);
    }),

    update: asyncHandler(async (req, res) => {
      const product = await productService.updateProduct(req.params.id, req.body);
      sendSuccess(res, { product });
    }),

    remove: asyncHandler(async (req, res) => {
      const product = await productService.softDeleteProduct(req.params.id);
      sendSuccess(res, { product });
    }),
  };
}
