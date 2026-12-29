import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

let listenersAttached = false;

function attachConnectionListeners() {
  if (listenersAttached) return;
  listenersAttached = true;

  mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected');
  });

  mongoose.connection.on('reconnected', () => {
    logger.info('MongoDB reconnected', {
      db: mongoose.connection.name,
    });
  });

  mongoose.connection.on('error', (err) => {
    logger.error('MongoDB connection error', {
      message: err?.message,
    });
  });
}

export async function connectDB(mongoUri, { isProduction } = {}) {
  mongoose.set('strictQuery', true);
  attachConnectionListeners();

  const isProd =
    typeof isProduction === 'boolean'
      ? isProduction
      : process.env.NODE_ENV === 'production';
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: isProd ? 10_000 : 5_000,
    connectTimeoutMS: 10_000,
    socketTimeoutMS: 45_000,
    heartbeatFrequencyMS: 10_000,
    maxPoolSize: isProd ? 20 : 10,
    minPoolSize: isProd ? 2 : 0,
  });

  logger.info('MongoDB connected', {
    db: mongoose.connection.name,
    poolMax: isProd ? 20 : 10,
  });
  return mongoose.connection;
}

export async function disconnectDB() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    logger.info('MongoDB disconnected cleanly');
  }
}

export function getDbStateLabel() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] ?? 'unknown';
}

export function isDbReady() {
  return mongoose.connection.readyState === 1;
}
