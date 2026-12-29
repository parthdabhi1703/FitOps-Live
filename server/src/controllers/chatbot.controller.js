import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export function createChatbotController(chatbotService) {
  return {
    status: asyncHandler(async (_req, res) => {
      const data = await chatbotService.getPublicStatus();
      sendSuccess(res, data);
    }),

    chat: asyncHandler(async (req, res) => {
      const result = await chatbotService.chat(req.body, req.user || null);
      sendSuccess(res, result);
    }),

    adminGet: asyncHandler(async (_req, res) => {
      const data = await chatbotService.getAdminStatus();
      sendSuccess(res, data);
    }),

    adminUpdate: asyncHandler(async (req, res) => {
      const data = await chatbotService.updateAdminSettings(req.body);
      sendSuccess(res, data);
    }),
  };
}
