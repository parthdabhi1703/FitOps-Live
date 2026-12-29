import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';

describe('Module 10: Production Environment & Health Readiness', () => {
  const baseSecrets = {
    MONGO_URI: 'mongodb://example/fitops_prod',
    JWT_ACCESS_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
  };

  it('auto-defaults NODE_ENV=production, TRUST_PROXY=1, and Render instance ID on Render runtime', () => {
    const env = loadEnv({
      ...baseSecrets,
      RENDER: 'true',
      RENDER_INSTANCE_ID: 'srv-fitops-abc123',
      CLIENT_ORIGIN: 'https://fitops-live.vercel.app',
    });

    assert.equal(env.NODE_ENV, 'production');
    assert.equal(env.isProduction, true);
    assert.equal(env.TRUST_PROXY, 1);
    assert.equal(env.COOKIE_SECURE, true);
    assert.equal(env.INSTANCE_ID, 'srv-fitops-abc123');
    assert.notEqual(env.INSTANCE_ID, 'api-local');
  });

  it('uses explicit INSTANCE_ID over RENDER_INSTANCE_ID and falls back to RENDER_SERVICE_NAME', () => {
    const explicitEnv = loadEnv({
      ...baseSecrets,
      NODE_ENV: 'production',
      RENDER: 'true',
      RENDER_INSTANCE_ID: 'srv-auto',
      INSTANCE_ID: 'fitops-render-prod',
      CLIENT_ORIGIN: 'https://fitops-live.vercel.app',
    });
    assert.equal(explicitEnv.INSTANCE_ID, 'fitops-render-prod');

    const serviceEnv = loadEnv({
      ...baseSecrets,
      NODE_ENV: 'production',
      RENDER: 'true',
      RENDER_SERVICE_NAME: 'fitops-backend',
      CLIENT_ORIGIN: 'https://fitops-live.vercel.app',
    });
    assert.equal(serviceEnv.INSTANCE_ID, 'fitops-backend');
  });

  it('requires explicit CLIENT_ORIGIN in non-Render production and rejects localhost silent fallback', () => {
    assert.throws(
      () =>
        loadEnv({
          ...baseSecrets,
          NODE_ENV: 'production',
        }),
      /CLIENT_ORIGIN is required in production/
    );
  });

  it('on Render production, allows https://fitops-live.vercel.app, strips localhost, and supports CORS_ORIGIN/CLIENT_URL fallback', () => {
    const env = loadEnv({
      ...baseSecrets,
      RENDER: 'true',
      CLIENT_ORIGIN: 'http://localhost:5173, https://custom.fitops.app/',
    });
    assert.equal(env.allowedOrigins.includes('http://localhost:5173'), false);
    assert.equal(env.allowedOrigins.includes('https://custom.fitops.app'), true);
    assert.equal(env.allowedOrigins.includes('https://fitops-live.vercel.app'), true);

    const aliasEnv = loadEnv({
      ...baseSecrets,
      NODE_ENV: 'production',
      CORS_ORIGIN: 'https://fitops-live.vercel.app',
    });
    assert.deepEqual(aliasEnv.allowedOrigins, ['https://fitops-live.vercel.app']);

    const devEnv = loadEnv({
      ...baseSecrets,
      NODE_ENV: 'development',
    });
    assert.deepEqual(devEnv.allowedOrigins, ['http://localhost:5173']);
  });

  it('handles OPTIONS preflight with credentials and X-CSRF-Token header and blocks disallowed origins', async () => {
    const env = loadEnv({
      ...baseSecrets,
      RENDER: 'true',
      CLIENT_ORIGIN: 'https://fitops-live.vercel.app',
      COOKIE_SECURE: 'true',
      COOKIE_SAME_SITE: 'none',
    });
    const app = createApp(env);

    const preflightOk = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://fitops-live.vercel.app')
      .set('Access-Control-Request-Method', 'POST')
      .set('Access-Control-Request-Headers', 'Content-Type,Authorization,X-CSRF-Token');

    assert.equal(preflightOk.status, 204);
    assert.equal(
      preflightOk.headers['access-control-allow-origin'],
      'https://fitops-live.vercel.app'
    );
    assert.equal(preflightOk.headers['access-control-allow-credentials'], 'true');
    assert.match(preflightOk.headers['access-control-allow-headers'] || '', /X-CSRF-Token/i);

    const preflightBad = await request(app)
      .options('/api/auth/login')
      .set('Origin', 'https://evil.example.com')
      .set('Access-Control-Request-Method', 'POST');

    assert.equal(preflightBad.status, 403);
  });

  it('reports actual production environment and configurable instance ID on /api/health without leaking secrets', async () => {
    const mongod = await MongoMemoryServer.create();
    try {
      await connectDB(mongod.getUri(), { isProduction: true });
      const env = loadEnv({
        NODE_ENV: 'production',
        PORT: '5098',
        INSTANCE_ID: 'fitops-render-prod',
        MONGO_URI: mongod.getUri(),
        JWT_ACCESS_SECRET: 'c'.repeat(40),
        JWT_REFRESH_SECRET: 'd'.repeat(40),
        CLIENT_ORIGIN: 'https://fitops-live.vercel.app/',
        COOKIE_SECURE: 'true',
        COOKIE_SAME_SITE: 'none',
      });

      const app = createApp(env);
      const res = await request(app).get('/api/health');

      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
      assert.equal(res.body.data.status, 'ok');
      assert.equal(res.body.data.ready, true);
      assert.equal(res.body.data.database, 'connected');
      assert.equal(res.body.data.environment, 'production');
      assert.equal(res.body.data.instanceId, 'fitops-render-prod');
      assert.equal(res.headers['x-fitops-instance'], 'fitops-render-prod');

      // Verify zero secrets or internal URIs leak
      const bodyStr = JSON.stringify(res.body);
      assert.equal(bodyStr.includes(env.JWT_ACCESS_SECRET), false);
      assert.equal(bodyStr.includes(env.JWT_REFRESH_SECRET), false);
      assert.equal(bodyStr.includes('mongodb://'), false);
      assert.equal(bodyStr.includes('MONGO_URI'), false);

      // Verify trailing slash stripped on CORS allowlist
      const corsOk = await request(app)
        .get('/api/health')
        .set('Origin', 'https://fitops-live.vercel.app');
      assert.equal(corsOk.status, 200);
      assert.equal(
        corsOk.headers['access-control-allow-origin'],
        'https://fitops-live.vercel.app'
      );
      assert.equal(corsOk.headers['access-control-allow-credentials'], 'true');

      // Verify disallowed origin rejected
      const corsBad = await request(app)
        .get('/api/health')
        .set('Origin', 'https://evil.example.com');
      assert.equal(corsBad.status, 403);
    } finally {
      await disconnectDB();
      await mongod.stop();
    }
  });
});
