import crypto from 'node:crypto';
import { logger } from '../../utils/logger.js';

export function createMockNotificationProvider() {
  return {
    name: 'mock',
    isConfigured: () => true,
    async sendTextMessage({ to, body }) {
      const providerMessageId = `mock_${crypto.randomUUID()}`;
      logger.info('Mock WhatsApp notification sent', {
        providerMessageId,
        to,
      });
      return {
        status: 'mock_sent',
        providerMessageId,
      };
    },
  };
}
