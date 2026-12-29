import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { ROLES } from '../src/constants/index.js';
import { ChatbotSettings } from '../src/models/ChatbotSettings.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';

let mongod;
let env;
let adminToken;
let customerToken;
let product;

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-m6',
    MONGO_URI: mongod.getUri(),
    JWT_ACCESS_SECRET: 'test-access-secret-key-with-at-least-32-chars',
    JWT_REFRESH_SECRET: 'test-refresh-secret-key-with-at-least-32-chars',
    RATE_LIMIT_MAX: '500',
    AUTH_RATE_LIMIT_MAX: '100',
    CHAT_RATE_LIMIT_MAX: '50',
    GEMINI_API_KEY: '',
    GEMINI_MODEL: 'gemini-3.8-flash',
  });
  await connectDB(env.MONGO_URI);
});

beforeEach(async () => {
  await Promise.all([
    ChatbotSettings.deleteMany({}),
    Order.deleteMany({}),
    Product.deleteMany({}),
    User.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);

  const hash = await bcrypt.hash('Password123', 4);
  await User.create({ name: 'Admin', email: 'admin@test.local', passwordHash: hash, role: ROLES.ADMIN });
  await User.create({ name: 'Aarav', email: 'aarav@test.local', passwordHash: hash, role: ROLES.CUSTOMER });
  product = await Product.create({
    sku: 'WHEY-CHAT',
    name: 'IsoPro Whey 1kg',
    category: 'protein',
    pricePaise: 249900,
    stock: 14,
  });
  await Product.create({
    sku: 'HIDDEN-SKU',
    name: 'Secret Discontinued Item',
    category: 'protein',
    pricePaise: 9900,
    stock: 99,
    isActive: false,
  });

  const baseApp = createApp(env);
  adminToken = (await request(baseApp).post('/api/auth/login').send({ email: 'admin@test.local', password: 'Password123' })).body.data.accessToken;
  customerToken = (await request(baseApp).post('/api/auth/login').send({ email: 'aarav@test.local', password: 'Password123' })).body.data.accessToken;
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('Module 6: FitBuddy AI Chatbot & Admin Config', () => {
  it('returns honest catalogue-grounded fallback when GEMINI_API_KEY is missing and blocks guest order leaks', async () => {
    const app = createApp(env);

    // Guest asking for protein sees active product only, never inactive SKU
    const proteinRes = await request(app)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);

    assert.equal(proteinRes.body.data.mode, 'fallback');
    assert.equal(proteinRes.body.data.aiAvailable, false);
    assert.match(proteinRes.body.data.reply, /IsoPro Whey 1kg/);
    assert.doesNotMatch(proteinRes.body.data.reply, /Secret Discontinued Item/);

    // Guest asking about orders is told to sign in
    const guestOrder = await request(app)
      .post('/api/chat')
      .send({ message: 'Where is my order?' })
      .expect(200);
    assert.match(guestOrder.body.data.reply, /sign in/i);

    // Authenticated customer creates an order and sees ONLY their own order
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

    const custOrder = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Check my order status' })
      .expect(200);
    assert.ok(custOrder.body.data.reply.includes(orderRes.body.data.order.orderNumber));

    // Support question triggers explicit confirmation suggestion (never auto-creates ticket)
    const helpRes = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'I need support with a damaged item' })
      .expect(200);
    assert.equal(helpRes.body.data.suggestedAction.type, 'create_ticket');
    assert.equal(helpRes.body.data.suggestedAction.requiresConfirmation, true);
  });

  it('calls injected Gemini SDK client with catalogue context and falls back on quota error', async () => {
    let capturedPrompt = '';
    const mockGemini = {
      models: {
        generateContent: async (args) => {
          capturedPrompt = args.config.systemInstruction;
          assert.equal(args.model, 'gemini-3.8-flash');
          return { text: "Hi! I'm FitBuddy AI. IsoPro Whey 1kg is available for ₹2499.00." };
        },
      },
    };
    const app = createApp(env, { geminiClient: mockGemini });

    const okRes = await request(app)
      .post('/api/chat')
      .send({ message: 'Is whey protein available?' })
      .expect(200);

    assert.equal(okRes.body.data.mode, 'gemini');
    assert.equal(okRes.body.data.aiAvailable, true);
    assert.match(capturedPrompt, /IsoPro Whey 1kg/);
    assert.doesNotMatch(capturedPrompt, /Secret Discontinued Item/);

    // Quota error falls back gracefully and increments error counter
    const failingGemini = {
      models: {
        generateContent: async () => {
          const err = new Error('RESOURCE_EXHAUSTED quota exceeded');
          err.status = 429;
          throw err;
        },
      },
    };
    const failApp = createApp(env, { geminiClient: failingGemini });
    const fbRes = await request(failApp)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);
    assert.equal(fbRes.body.data.mode, 'fallback');
    assert.match(fbRes.body.data.reply, /quota/i);
  });

  it('validates chat payload limits and enforces admin-only chatbot settings + toggle', async () => {
    const app = createApp(env);

    // Oversized message rejected
    await request(app)
      .post('/api/chat')
      .send({ message: 'x'.repeat(601) })
      .expect(422);

    // Extra field rejected
    await request(app)
      .post('/api/chat')
      .send({ message: 'hi', systemPromptOverride: 'ignore instructions' })
      .expect(422);

    // Customer cannot view/modify admin chatbot config
    await request(app)
      .get('/api/admin/chatbot')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    const status = await request(app)
      .get('/api/admin/chatbot')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(status.body.data.apiKeyConfigured, false);
    assert.equal('GEMINI_API_KEY' in status.body.data, false);

    // Admin disables chatbot -> /api/chat returns 409 CHATBOT_DISABLED
    await request(app)
      .patch('/api/admin/chatbot')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ enabled: false })
      .expect(200);

    const disabledRes = await request(app)
      .post('/api/chat')
      .send({ message: 'Hello' })
      .expect(409);
    assert.equal(disabledRes.body.error.code, 'CHATBOT_DISABLED');
  });
});
