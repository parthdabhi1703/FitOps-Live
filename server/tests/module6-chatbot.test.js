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
import {
  classifyGeminiError,
  sanitizeHistory,
  selectRelevantProducts,
} from '../src/services/chatbot.service.js';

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
    GEMINI_TIMEOUT_MS: '1000',
    GEMINI_CACHE_TTL_MS: '0',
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
    mrpPaise: 299900,
    stock: 14,
  });
  await Product.create({
    sku: 'CREAT-CHAT',
    name: 'Micronized Creatine 250g',
    category: 'supplements',
    pricePaise: 79900,
    mrpPaise: 99900,
    stock: 30,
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

    // 1. Greeting
    const greetRes = await request(app)
      .post('/api/chat')
      .send({ message: 'Hello' })
      .expect(200);
    assert.equal(greetRes.body.data.mode, 'fallback');
    assert.match(greetRes.body.data.reply, /FitBuddy AI/i);

    // 2. Product recommendation / protein query (active only, never inactive SKU)
    const proteinRes = await request(app)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);
    assert.equal(proteinRes.body.data.mode, 'fallback');
    assert.equal(proteinRes.body.data.aiAvailable, false);
    assert.match(proteinRes.body.data.reply, /IsoPro Whey 1kg/);
    assert.doesNotMatch(proteinRes.body.data.reply, /Secret Discontinued Item/);

    // 3. Cheapest product query
    const cheapRes = await request(app)
      .post('/api/chat')
      .send({ message: 'What is the cheapest product?' })
      .expect(200);
    assert.match(cheapRes.body.data.reply, /Micronized Creatine 250g/);

    // 4. Stock query
    const stockRes = await request(app)
      .post('/api/chat')
      .send({ message: 'Which products are in stock?' })
      .expect(200);
    assert.match(stockRes.body.data.reply, /in stock/i);

    // 5. Order tracking while logged out
    const guestOrder = await request(app)
      .post('/api/chat')
      .send({ message: 'Where is my order?' })
      .expect(200);
    assert.match(guestOrder.body.data.reply, /sign in/i);

    // 6. Order tracking while logged in (own order only)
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

    // 7. Hindi question
    const hiRes = await request(app)
      .post('/api/chat')
      .send({ message: 'प्रोटीन दिखाओ', language: 'hi' })
      .expect(200);
    assert.equal(hiRes.body.data.language, 'hi');
    assert.match(hiRes.body.data.reply, /प्रोटीन|IsoPro Whey 1kg/);

    // 8. Gujarati question
    const guRes = await request(app)
      .post('/api/chat')
      .send({ message: 'મને પ્રોટીન જોઈએ છે.', language: 'gu' })
      .expect(200);
    assert.equal(guRes.body.data.language, 'gu');
    assert.match(guRes.body.data.reply, /પ્રોટીન|IsoPro Whey 1kg/);

    // 9. Shipping policy + FitTrack + BMI navigation
    const shipRes = await request(app)
      .post('/api/chat')
      .send({ message: 'What is your shipping and GST policy?' })
      .expect(200);
    assert.match(shipRes.body.data.reply, /18% GST/);
    assert.match(shipRes.body.data.reply, /1999/);

    // 10. Support question triggers explicit confirmation suggestion (never auto-creates ticket)
    const helpRes = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'I need support with a damaged item' })
      .expect(200);
    assert.equal(helpRes.body.data.suggestedAction.type, 'create_ticket');
    assert.equal(helpRes.body.data.suggestedAction.requiresConfirmation, true);
  });

  it('calls injected Gemini SDK client with catalogue context and records telemetry', async () => {
    let capturedPrompt = '';
    const mockGemini = {
      models: {
        generateContent: async (args) => {
          capturedPrompt = args.config.systemInstruction;
          assert.equal(args.model, 'gemini-3.8-flash');
          assert.ok(args.config.abortSignal instanceof AbortSignal);
          return { text: "Hi! I'm FitBuddy AI. IsoPro Whey 1kg is available for ₹2499.00." };
        },
      },
    };
    const app = createApp(env, { geminiClient: mockGemini });

    const okRes = await request(app)
      .post('/api/chat')
      .send({
        message: 'Is whey protein available?',
        history: [
          { role: 'assistant', content: 'Welcome!' },
          { role: 'user', content: 'Hi' },
          { role: 'user', content: 'Hi' },
          { role: 'user', content: 'Is whey protein available?' },
        ],
      })
      .expect(200);

    assert.equal(okRes.body.data.mode, 'gemini');
    assert.equal(okRes.body.data.aiAvailable, true);
    assert.equal(typeof okRes.body.data.latencyMs, 'number');
    assert.match(capturedPrompt, /IsoPro Whey 1kg/);
    assert.doesNotMatch(capturedPrompt, /Secret Discontinued Item/);

    const statusRes = await request(app)
      .get('/api/admin/chatbot')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(statusRes.body.data.stats.successCount, 1);
    assert.equal(statusRes.body.data.timeoutMs, 1000);
  });

  it('handles timeout, quota, auth error, network failure, and empty response without hanging', async () => {
    // 11. Timeout error (stalled promise aborted cleanly within GEMINI_TIMEOUT_MS)
    const fastTimeoutEnv = { ...env, GEMINI_TIMEOUT_MS: 80 };
    const stalledGemini = {
      models: {
        generateContent: () => new Promise(() => {}),
      },
    };
    const timeoutApp = createApp(fastTimeoutEnv, { geminiClient: stalledGemini });
    const t0 = Date.now();
    const timeoutRes = await request(timeoutApp)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);
    assert.ok(Date.now() - t0 < 2000);
    assert.equal(timeoutRes.body.data.mode, 'fallback');
    assert.equal(timeoutRes.body.data.fallbackReason, 'timeout');
    assert.match(timeoutRes.body.data.reply, /timed out/i);

    // 12. Quota exceeded (429)
    const quotaGemini = {
      models: {
        generateContent: async () => {
          const err = new Error('RESOURCE_EXHAUSTED quota exceeded');
          err.status = 429;
          throw err;
        },
      },
    };
    const quotaApp = createApp(env, { geminiClient: quotaGemini });
    const quotaRes = await request(quotaApp)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);
    assert.equal(quotaRes.body.data.fallbackReason, 'quota_exceeded');
    assert.match(quotaRes.body.data.reply, /quota/i);

    // 13. Invalid API key (401/403) — key scrubbed from persisted error message
    const authGemini = {
      models: {
        generateContent: async () => {
          const err = new Error('API_KEY_INVALID for AIzaFakeSecretKey1234567890');
          err.status = 403;
          throw err;
        },
      },
    };
    const authApp = createApp(env, { geminiClient: authGemini });
    const authRes = await request(authApp)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);
    assert.equal(authRes.body.data.fallbackReason, 'auth_error');

    // 14. Network failure
    const netGemini = {
      models: {
        generateContent: async () => {
          throw new Error('fetch failed ECONNRESET');
        },
      },
    };
    const netApp = createApp(env, { geminiClient: netGemini });
    const netRes = await request(netApp)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);
    assert.equal(netRes.body.data.fallbackReason, 'network_error');

    // 15. Empty Gemini response
    const emptyGemini = {
      models: {
        generateContent: async () => ({ text: '   ' }),
      },
    };
    const emptyApp = createApp(env, { geminiClient: emptyGemini });
    const emptyRes = await request(emptyApp)
      .post('/api/chat')
      .send({ message: 'Show available protein products' })
      .expect(200);
    assert.equal(emptyRes.body.data.fallbackReason, 'empty_response');

    // Verify telemetry counters and key redaction
    const statusRes = await request(emptyApp)
      .get('/api/admin/chatbot')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(statusRes.body.data.stats.timeoutErrors, 1);
    assert.equal(statusRes.body.data.stats.rateLimitErrors, 1);
    assert.equal(statusRes.body.data.stats.totalErrors, 5);
    assert.equal(
      JSON.stringify(statusRes.body).includes('AIzaFakeSecretKey1234567890'),
      false
    );
  });

  it('optimizes context selection, history sanitization, and error classification helpers', () => {
    const manyProducts = Array.from({ length: 20 }, (_, i) => ({
      sku: `SKU-${i}`,
      name: i === 18 ? 'Affordable Whey Isolate' : `Equipment Item ${i}`,
      category: i === 18 ? 'protein' : 'equipment',
      pricePaise: (i + 1) * 10000,
      stock: 5,
      description: '',
    }));
    const picked = selectRelevantProducts('Suggest affordable whey protein', manyProducts, 5);
    assert.equal(picked.length, 5);
    assert.equal(picked[0].sku, 'SKU-18');

    const cleaned = sanitizeHistory(
      [
        { role: 'assistant', content: 'Welcome!' },
        { role: 'user', content: 'Hi' },
        { role: 'user', content: 'Hi' },
        { role: 'assistant', content: 'Hello!' },
        { role: 'user', content: 'Protein?' },
      ],
      'Protein?'
    );
    assert.deepEqual(cleaned, [
      { role: 'user', content: 'Hi' },
      { role: 'assistant', content: 'Hello!' },
    ]);

    assert.equal(classifyGeminiError({ status: 400 }), 'invalid_request');
    assert.equal(classifyGeminiError({ status: 503 }), 'server_error');
    assert.equal(classifyGeminiError({ name: 'AbortError' }), 'timeout');
  });

  it('validates chat payload limits and enforces admin-only chatbot settings + toggle', async () => {
    const app = createApp(env);

    await request(app)
      .post('/api/chat')
      .send({ message: 'x'.repeat(601) })
      .expect(422);

    await request(app)
      .post('/api/chat')
      .send({ message: 'hi', systemPromptOverride: 'ignore instructions' })
      .expect(422);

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
