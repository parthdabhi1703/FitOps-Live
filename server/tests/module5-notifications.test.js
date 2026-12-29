import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { ROLES } from '../src/constants/index.js';
import { NotificationLog } from '../src/models/NotificationLog.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';
import { createWhatsAppCloudProvider } from '../src/services/notification/whatsapp.provider.js';

let mongod;
let app;
let env;
let adminToken;
let customerToken;
let product;

const APP_SECRET = 'test-meta-webhook-app-secret-123';
const VERIFY_TOKEN = 'test-meta-verify-token-456';

function signBody(bodyString, secret = APP_SECRET) {
  return `sha256=${crypto.createHmac('sha256', secret).update(bodyString).digest('hex')}`;
}

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-m5',
    MONGO_URI: mongod.getUri(),
    JWT_ACCESS_SECRET: 'test-access-secret-key-with-at-least-32-chars',
    JWT_REFRESH_SECRET: 'test-refresh-secret-key-with-at-least-32-chars',
    RATE_LIMIT_MAX: '500',
    AUTH_RATE_LIMIT_MAX: '100',
    NOTIFICATION_PROVIDER: 'mock',
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: VERIFY_TOKEN,
    WHATSAPP_APP_SECRET: APP_SECRET,
  });
  await connectDB(env.MONGO_URI);
  app = createApp(env);
});

beforeEach(async () => {
  await Promise.all([
    NotificationLog.deleteMany({}),
    Order.deleteMany({}),
    Product.deleteMany({}),
    User.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);

  const hash = await bcrypt.hash('Password123', 4);
  await User.create({ name: 'Admin', email: 'admin@test.local', passwordHash: hash, role: ROLES.ADMIN });
  await User.create({
    name: 'Aarav',
    email: 'aarav@test.local',
    passwordHash: hash,
    role: ROLES.CUSTOMER,
    phone: '+919876543210',
  });
  product = await Product.create({
    sku: 'WHEY-M5',
    name: 'Whey Isolate',
    category: 'protein',
    pricePaise: 150000,
    stock: 10,
  });

  adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@test.local', password: 'Password123' })).body.data.accessToken;
  customerToken = (await request(app).post('/api/auth/login').send({ email: 'aarav@test.local', password: 'Password123' })).body.data.accessToken;
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('Module 5: Notifications & WhatsApp Webhook', () => {
  it('logs mock notifications automatically on order creation and status update', async () => {
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        items: [{ productId: product._id.toString(), qty: 1 }],
        shippingAddress: {
          fullName: 'Aarav',
          phone: '+919876543210',
          line1: '101 Park Street',
          city: 'Mumbai',
          state: 'MH',
          postalCode: '400001',
        },
      })
      .expect(201);

    await request(app)
      .patch(`/api/orders/${orderRes.body.data.order.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed' })
      .expect(200);

    // Customers cannot access notification logs or status
    await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    const status = await request(app)
      .get('/api/notifications/status')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(status.body.data.activeProvider, 'mock');
    assert.equal(status.body.data.isMockMode, true);
    assert.equal(status.body.data.webhookConfigured, true);
    // Ensure no secret is leaked
    assert.equal(JSON.stringify(status.body).includes(APP_SECRET), false);
    assert.equal(JSON.stringify(status.body).includes(VERIFY_TOKEN), false);

    const logs = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(logs.body.data.length, 2);
    assert.ok(logs.body.data.every((l) => l.status === 'mock_sent' && l.provider === 'mock'));
  });

  it('sends admin manual test notifications in mock mode', async () => {
    const res = await request(app)
      .post('/api/notifications/test')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ phone: '+919876543210', message: 'Test FitOps dispatch alert' })
      .expect(201);
    assert.equal(res.body.data.log.eventType, 'manual_test');
    assert.equal(res.body.data.log.status, 'mock_sent');
  });

  it('unit-tests WhatsApp Cloud provider payload and failure handling via stubbed fetch', async () => {
    const unconfigured = createWhatsAppCloudProvider({});
    const missingRes = await unconfigured.sendTextMessage({ to: '+919876543210', body: 'hi' });
    assert.equal(missingRes.status, 'failed');

    let capturedUrl = '';
    let capturedHeaders = null;
    let capturedBody = null;
    const provider = createWhatsAppCloudProvider(
      {
        WHATSAPP_API_VERSION: 'v21.0',
        WHATSAPP_PHONE_NUMBER_ID: '123456',
        WHATSAPP_ACCESS_TOKEN: 'secret-token',
      },
      {
        fetchImpl: async (url, opts) => {
          capturedUrl = url;
          capturedHeaders = opts.headers;
          capturedBody = JSON.parse(opts.body);
          return {
            ok: true,
            status: 200,
            json: async () => ({ messages: [{ id: 'wamid.test123' }] }),
          };
        },
      }
    );

    const okRes = await provider.sendTextMessage({
      to: '+91 98765-43210',
      body: 'Order confirmed!',
    });
    assert.equal(okRes.status, 'sent');
    assert.equal(okRes.providerMessageId, 'wamid.test123');
    assert.equal(capturedUrl, 'https://graph.facebook.com/v21.0/123456/messages');
    assert.equal(capturedHeaders.Authorization, 'Bearer secret-token');
    assert.equal(capturedBody.to, '919876543210');

    const failProvider = createWhatsAppCloudProvider(
      {
        WHATSAPP_PHONE_NUMBER_ID: '123456',
        WHATSAPP_ACCESS_TOKEN: 'secret-token',
      },
      {
        fetchImpl: async () => ({
          ok: false,
          status: 401,
          json: async () => ({ error: { message: 'Invalid OAuth access token' } }),
        }),
      }
    );
    const errRes = await failProvider.sendTextMessage({ to: '+919876543210', body: 'hi' });
    assert.equal(errRes.status, 'failed');
    assert.match(errRes.errorMessage, /Invalid OAuth/);
  });

  it('verifies Meta webhook GET handshake and HMAC-SHA256 POST status callbacks', async () => {
    const challenge = await request(app)
      .get('/api/webhooks/whatsapp')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': VERIFY_TOKEN, 'hub.challenge': '999888' })
      .expect(200);
    assert.equal(challenge.text, '999888');

    await request(app)
      .get('/api/webhooks/whatsapp')
      .query({ 'hub.mode': 'subscribe', 'hub.verify_token': 'wrong', 'hub.challenge': '999888' })
      .expect(403);

    const log = await NotificationLog.create({
      eventType: 'order_created',
      channel: 'whatsapp',
      provider: 'whatsapp_cloud',
      recipientPhone: '+919876543210',
      status: 'sent',
      providerMessageId: 'wamid.abc123',
      messageBody: 'Order placed',
    });

    const payloadString = JSON.stringify({
      entry: [
        {
          changes: [
            {
              value: {
                statuses: [{ id: 'wamid.abc123', status: 'delivered' }],
              },
            },
          ],
        },
      ],
    });

    // Bad signature rejected
    await request(app)
      .post('/api/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', signBody(payloadString, 'wrong-secret'))
      .send(payloadString)
      .expect(401);

    // Valid signature accepted and updates log
    const accepted = await request(app)
      .post('/api/webhooks/whatsapp')
      .set('Content-Type', 'application/json')
      .set('X-Hub-Signature-256', signBody(payloadString))
      .send(payloadString)
      .expect(200);

    assert.equal(accepted.body.data.updatedCount, 1);
    const updatedLog = await NotificationLog.findById(log._id);
    assert.equal(updatedLog.status, 'delivered');
  });
});
