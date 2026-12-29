import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { REFRESH_COOKIE_NAME, ROLES } from '../src/constants/index.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';

let mongod;
let app;
let env;

function extractCookieValue(setCookieHeaders, name) {
  if (!Array.isArray(setCookieHeaders)) return null;
  const match = setCookieHeaders.find((line) => line.startsWith(`${name}=`));
  if (!match) return null;
  return match.split(';')[0].slice(name.length + 1);
}

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-1',
    MONGO_URI: mongod.getUri(),
    JWT_ACCESS_SECRET: 'test-access-secret-key-with-at-least-32-chars',
    JWT_REFRESH_SECRET: 'test-refresh-secret-key-with-at-least-32-chars',
    JWT_ACCESS_TTL: '15m',
    JWT_REFRESH_TTL: '7d',
    CLIENT_ORIGIN: 'http://localhost:5173',
    RATE_LIMIT_MAX: '500',
    AUTH_RATE_LIMIT_MAX: '100',
    NOTIFICATION_PROVIDER: 'mock',
  });
  await connectDB(env.MONGO_URI);
  app = createApp(env);
});

beforeEach(async () => {
  await User.deleteMany({});
  await RefreshToken.deleteMany({});
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('Module 1: System endpoints', () => {
  it('returns healthy status and instance metadata', async () => {
    const health = await request(app).get('/api/health').expect(200);
    assert.equal(health.body.success, true);
    assert.equal(health.body.data.status, 'ok');
    assert.equal(health.body.data.database, 'connected');
    assert.equal(health.headers['x-fitops-instance'], 'api-test-1');
    assert.ok(health.headers['x-content-type-options']); // Helmet header

    const instance = await request(app).get('/api/instance').expect(200);
    assert.equal(instance.body.data.instanceId, 'api-test-1');
    assert.equal(typeof instance.body.data.pid, 'number');
  });

  it('returns consistent 404 envelope for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist').expect(404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'NOT_FOUND');
  });

  it('blocks disallowed CORS origins', async () => {
    const res = await request(app)
      .get('/api/instance')
      .set('Origin', 'https://evil.example.com')
      .expect(403);
    assert.equal(res.body.error.code, 'CORS_FORBIDDEN');
  });
});

describe('Module 1: Authentication & Refresh Rotation', () => {
  it('registers a customer, hashes password, and sets HttpOnly refresh cookie', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Athlete',
        email: 'Athlete@Example.com',
        password: 'StrongPassword123',
        phone: '+919876543210',
      })
      .expect(201);

    assert.equal(res.body.success, true);
    assert.equal(res.body.data.user.email, 'athlete@example.com');
    assert.equal(res.body.data.user.role, ROLES.CUSTOMER);
    assert.equal(res.body.data.user.passwordHash, undefined);
    assert.ok(res.body.data.accessToken);

    const setCookie = res.headers['set-cookie'] || [];
    const cookieLine = setCookie.find((c) => c.startsWith(`${REFRESH_COOKIE_NAME}=`));
    assert.ok(cookieLine, 'Refresh cookie should be set');
    assert.match(cookieLine, /HttpOnly/i);

    const dbUser = await User.findOne({ email: 'athlete@example.com' }).select('+passwordHash');
    assert.ok(dbUser.passwordHash.startsWith('$2'));
    assert.notEqual(dbUser.passwordHash, 'StrongPassword123');
    assert.equal(await bcrypt.compare('StrongPassword123', dbUser.passwordHash), true);
  });

  it('rejects role escalation attempt during public registration via strict Zod schema', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Sneaky User',
        email: 'sneaky@example.com',
        password: 'StrongPassword123',
        role: 'admin',
      })
      .expect(422);

    assert.equal(res.body.success, false);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  });

  it('rejects duplicate email registration with 409', async () => {
    const payload = {
      name: 'Dup User',
      email: 'dup@example.com',
      password: 'StrongPassword123',
    };
    await request(app).post('/api/auth/register').send(payload).expect(201);
    const res = await request(app).post('/api/auth/register').send(payload).expect(409);
    assert.equal(res.body.error.code, 'EMAIL_EXISTS');
  });

  it('logs in, fetches /me, rejects bad password, and rejects missing/invalid bearer token', async () => {
    await request(app)
      .post('/api/auth/register')
      .send({ name: 'Login User', email: 'login@example.com', password: 'StrongPassword123' })
      .expect(201);

    await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'WrongPassword123' })
      .expect(401);

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'login@example.com', password: 'StrongPassword123' })
      .expect(200);

    const token = loginRes.body.data.accessToken;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    assert.equal(meRes.body.data.user.email, 'login@example.com');

    await request(app).get('/api/auth/me').expect(401);
    await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer not-a-valid-jwt')
      .expect(401);
  });

  it('rotates refresh tokens and revokes all sessions on token reuse', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Rotate User', email: 'rotate@example.com', password: 'StrongPassword123' })
      .expect(201);

    const firstRefresh = extractCookieValue(reg.headers['set-cookie'], REFRESH_COOKIE_NAME);
    assert.ok(firstRefresh);

    const rotated = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${firstRefresh}`)
      .expect(200);

    const secondRefresh = extractCookieValue(rotated.headers['set-cookie'], REFRESH_COOKIE_NAME);
    assert.ok(secondRefresh);
    assert.notEqual(secondRefresh, firstRefresh);

    // Replaying the old token triggers reuse detection
    const reuseRes = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${firstRefresh}`)
      .expect(401);
    assert.equal(reuseRes.body.error.code, 'REFRESH_REUSED');

    // Second token should also now be revoked
    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${secondRefresh}`)
      .expect(401);
  });

  it('revokes refresh token on logout', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Logout User', email: 'logout@example.com', password: 'StrongPassword123' })
      .expect(201);

    const refreshToken = extractCookieValue(reg.headers['set-cookie'], REFRESH_COOKIE_NAME);

    await request(app)
      .post('/api/auth/logout')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${refreshToken}`)
      .expect(200);

    await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', `${REFRESH_COOKIE_NAME}=${refreshToken}`)
      .expect(401);
  });

  it('enforces auth rate limiting', async () => {
    const strictEnv = loadEnv({
      NODE_ENV: 'test',
      PORT: '5000',
      INSTANCE_ID: 'api-rl',
      MONGO_URI: mongod.getUri(),
      JWT_ACCESS_SECRET: 'test-access-secret-key-with-at-least-32-chars',
      JWT_REFRESH_SECRET: 'test-refresh-secret-key-with-at-least-32-chars',
      AUTH_RATE_LIMIT_MAX: '2',
      AUTH_RATE_LIMIT_WINDOW_MS: '60000',
    });
    const rlApp = createApp(strictEnv);

    await request(rlApp)
      .post('/api/auth/login')
      .send({ email: 'x@example.com', password: 'Password123' })
      .expect(401);
    await request(rlApp)
      .post('/api/auth/login')
      .send({ email: 'x@example.com', password: 'Password123' })
      .expect(401);
    const blocked = await request(rlApp)
      .post('/api/auth/login')
      .send({ email: 'x@example.com', password: 'Password123' })
      .expect(429);

    assert.equal(blocked.body.error.code, 'RATE_LIMITED');
  });
});
