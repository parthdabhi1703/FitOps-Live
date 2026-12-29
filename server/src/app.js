import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createRequireAuth } from './middleware/auth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFoundHandler } from './middleware/notFound.js';
import { createRateLimiters } from './middleware/rateLimiter.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createAdminChatbotRouter, createChatbotRouter } from './routes/chatbot.routes.js';
import { createAdminRouter, createCustomerRouter } from './routes/customer.routes.js';
import {
  createNotificationRouter,
  createWebhookRouter,
} from './routes/notification.routes.js';
import { createAdminOfferRouter, createOfferRouter } from './routes/offer.routes.js';
import { createOrderRouter } from './routes/order.routes.js';
import {
  createPaymentRouter,
  createPaymentWebhookRouter,
} from './routes/payment.routes.js';
import { createProductRouter } from './routes/product.routes.js';
import { createSystemRouter } from './routes/system.routes.js';
import { createTicketRouter } from './routes/ticket.routes.js';
import {
  createAdminWellnessRouter,
  createFitnessRouter,
  createHealthProfileRouter,
  createPromotionRouter,
} from './routes/wellness.routes.js';
import { createChatbotService } from './services/chatbot.service.js';
import { createNotificationService } from './services/notification/notification.service.js';
import { createOfferService } from './services/offer.service.js';
import { createOrderService } from './services/order.service.js';
import { createPaymentService } from './services/payment.service.js';

export function createApp(env, { geminiClient = null, paymentFetchImpl } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.set('env', env.NODE_ENV);
  if (env.TRUST_PROXY > 0) {
    app.set('trust proxy', env.TRUST_PROXY);
  }

  // Expose instance header for easy load-balancer inspection in curl/DevTools
  app.use((_req, res, next) => {
    res.setHeader('X-FitOps-Instance', env.INSTANCE_ID);
    next();
  });

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const corsOptions = {
    origin(origin, callback) {
      // Allow server-to-server requests (curl, k6, Postman) with no Origin header
      if (!origin) return callback(null, true);
      const normalized = origin.trim().replace(/\/+$/, '').toLowerCase();
      if (env.allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
    exposedHeaders: ['X-FitOps-Instance'],
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  // Capture raw body for webhook HMAC verification while still parsing JSON cleanly
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        if (req.originalUrl?.startsWith('/api/webhooks/')) {
          req.rawBody = buf;
        }
      },
    })
  );
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());

  const { apiLimiter, authLimiter, chatLimiter } = createRateLimiters(env);
  const requireAuth = createRequireAuth(env);

  const notificationService = createNotificationService(env);
  const offerService = createOfferService();
  const orderService = createOrderService({ notificationService, offerService });
  const paymentService = createPaymentService(env, { fetchImpl: paymentFetchImpl });
  const chatbotService = createChatbotService(env, { geminiClient });

  app.use('/api', apiLimiter);
  app.use('/api', createSystemRouter(env));
  app.use('/api/auth', createAuthRouter({ env, requireAuth, authLimiter }));
  app.use('/api/products', createProductRouter({ env, requireAuth }));
  app.use('/api/offers', createOfferRouter({ env, offerService }));
  app.use('/api/orders', createOrderRouter({ requireAuth, orderService }));
  app.use('/api/payments', createPaymentRouter({ requireAuth, paymentService }));
  app.use('/api/customers', createCustomerRouter({ requireAuth }));
  app.use('/api/admin', createAdminRouter({ requireAuth }));
  app.use('/api/admin', createAdminWellnessRouter({ requireAuth }));
  app.use('/api/admin/offers', createAdminOfferRouter({ requireAuth, offerService }));
  app.use('/api/admin/chatbot', createAdminChatbotRouter({ requireAuth, chatbotService }));
  app.use('/api/chat', createChatbotRouter({ env, chatbotService, chatLimiter }));
  app.use('/api/health-profile', createHealthProfileRouter({ requireAuth }));
  app.use('/api/fitness', createFitnessRouter({ requireAuth }));
  app.use('/api/promotions', createPromotionRouter());
  app.use('/api/tickets', createTicketRouter({ requireAuth }));
  app.use(
    '/api/notifications',
    createNotificationRouter({ requireAuth, notificationService })
  );
  app.use('/api/webhooks', createWebhookRouter({ env, notificationService }));
  app.use('/api/webhooks', createPaymentWebhookRouter({ env, paymentService }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
