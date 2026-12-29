import os from 'node:os';
import { Router } from 'express';
import { getDbStateLabel, isDbReady } from '../config/db.js';
import { sendSuccess } from '../utils/apiResponse.js';

export function createSystemRouter(env) {
  const router = Router();

  router.get('/health', (_req, res) => {
    const dbState = getDbStateLabel();
    const isHealthy = isDbReady();
    const statusCode = isHealthy ? 200 : 503;

    return res.status(statusCode).json({
      success: isHealthy,
      data: {
        status: isHealthy ? 'ok' : 'degraded',
        ready: isHealthy,
        environment: env.NODE_ENV,
        instanceId: env.INSTANCE_ID,
        database: dbState,
        uptimeSec: Math.round(process.uptime()),
        timestamp: new Date().toISOString(),
      },
    });
  });

  router.get('/ready', (_req, res) => {
    const isHealthy = isDbReady();
    return res.status(isHealthy ? 200 : 503).json({
      success: isHealthy,
      data: {
        ready: isHealthy,
        database: getDbStateLabel(),
        timestamp: new Date().toISOString(),
      },
    });
  });

  router.get('/instance', (_req, res) => {
    sendSuccess(res, {
      instanceId: env.INSTANCE_ID,
      hostname: os.hostname(),
      pid: process.pid,
      uptimeSec: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}
