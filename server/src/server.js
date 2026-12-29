import { createApp } from './app.js';
import { connectDB, disconnectDB } from './config/db.js';
import { getEnv } from './config/env.js';
import { logger } from './utils/logger.js';

async function bootstrap() {
  const env = getEnv();
  // Keep process.env.NODE_ENV aligned with validated runtime environment
  process.env.NODE_ENV = env.NODE_ENV;
  await connectDB(env.MONGO_URI, { isProduction: env.isProduction });

  const app = createApp(env);
  const HOST = '0.0.0.0';
  const server = app.listen(env.PORT, HOST, () => {
    logger.info('FitOps Lite API listening', {
      host: HOST,
      port: env.PORT,
      env: env.NODE_ENV,
      instanceId: env.INSTANCE_ID,
      trustProxy: env.TRUST_PROXY,
      cookieSecure: env.COOKIE_SECURE,
      cookieSameSite: env.COOKIE_SAME_SITE,
      allowedOriginsCount: env.allowedOrigins.length,
      notificationProvider: env.NOTIFICATION_PROVIDER,
      paymentMode: env.PAYMENT_MODE,
    });
  });

  let shuttingDown = false;
  const shutdown = async (signal, exitCode = 0) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info('Shutdown signal received', { signal });
    server.close(async () => {
      try {
        await disconnectDB();
        process.exit(exitCode);
      } catch (err) {
        logger.error('Error during shutdown', { message: err.message });
        process.exit(1);
      }
    });

    setTimeout(() => {
      logger.error('Forced shutdown after timeout');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled promise rejection', {
      message: reason instanceof Error ? reason.message : String(reason),
    });
  });
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception — shutting down', {
      name: err?.name,
      message: err?.message,
    });
    shutdown('uncaughtException', 1);
  });
}

bootstrap().catch((err) => {
  logger.error('Fatal startup failure', { message: err.message });
  process.exit(1);
});
