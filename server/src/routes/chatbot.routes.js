import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import { createChatbotController } from '../controllers/chatbot.controller.js';
import { createOptionalAuth, requireRole } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  chatRequestSchema,
  updateChatbotSettingsSchema,
} from '../schemas/chatbot.schemas.js';

export function createChatbotRouter({ env, chatbotService, chatLimiter }) {
  const router = Router();
  const controller = createChatbotController(chatbotService);
  const optionalAuth = createOptionalAuth(env);

  router.get('/status', controller.status);
  router.post('/', chatLimiter, optionalAuth, validate(chatRequestSchema), controller.chat);

  return router;
}

export function createAdminChatbotRouter({ requireAuth, chatbotService }) {
  const router = Router();
  const controller = createChatbotController(chatbotService);

  router.use(requireAuth, requireRole(ROLES.ADMIN));
  router.get('/', controller.adminGet);
  router.patch('/', validate(updateChatbotSettingsSchema), controller.adminUpdate);

  return router;
}
