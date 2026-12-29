import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { Product } from '../src/models/Product.js';

describe('Module 9: Razorpay Payment Mode, Verification & Webhook Idempotency', () => {
  let mongod;
  let app;
  let env;
  let customerToken;
  let otherCustomerToken;
  let product;
  const webhookSecret = 'rzp_whsec_test_secret_1234567890';
  const keySecret = 'rzp_key_test_secret_1234567890';
  const keyId = 'rzp_test_fitops123456';

  before(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());

    env = loadEnv({
      NODE_ENV: 'test',
      PORT: '5099',
      MONGO_URI: mongod.getUri(),
      JWT_ACCESS_SECRET: 'a'.repeat(40),
      JWT_REFRESH_SECRET: 'b'.repeat(40),
      CLIENT_ORIGIN: 'https://fitops-live.vercel.app',
      COOKIE_SECURE: 'false',
      COOKIE_SAME_SITE: 'lax',
      PAYMENT_MODE: 'razorpay_test',
      RAZORPAY_KEY_ID: keyId,
      RAZORPAY_KEY_SECRET: keySecret,
      RAZORPAY_WEBHOOK_SECRET: webhookSecret,
    });

    const stubFetch = async (url, options) => {
      assert.equal(url, 'https://api.razorpay.com/v1/orders');
      const parsed = JSON.parse(options.body);
      assert.equal(parsed.currency, 'INR');
      assert.ok(parsed.amount > 0);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          id: `order_rzp_${parsed.receipt.slice(-6)}`,
          amount: parsed.amount,
          currency: 'INR',
        }),
      };
    };

    app = createApp(env, { paymentFetchImpl: stubFetch });

    product = await Product.create({
      sku: 'FIT-PAY-TEST',
      name: 'Payment Test Whey 1kg',
      category: 'protein',
      pricePaise: 200000,
      mrpPaise: 250000,
      stock: 10,
    });

    const reg1 = await request(app).post('/api/auth/register').send({
      name: 'Payer One',
      email: 'payer1@test.local',
      password: 'Password@123',
      phone: '+919900000011',
    });
    customerToken = reg1.body.data.accessToken;

    const reg2 = await request(app).post('/api/auth/register').send({
      name: 'Other User',
      email: 'payer2@test.local',
      password: 'Password@123',
      phone: '+919900000012',
    });
    otherCustomerToken = reg2.body.data.accessToken;
  });

  after(async () => {
    await disconnectDB();
    await mongod.stop();
  });

  it('exposes only safe non-secret payment configuration', async () => {
    const res = await request(app).get('/api/payments/config');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.activeMode, 'razorpay_test');
    assert.equal(res.body.data.isLive, false);
    assert.equal(res.body.data.keyId, keyId);
    assert.equal(res.body.data.razorpayConfigured, true);
    assert.equal(JSON.stringify(res.body).includes(keySecret), false);
    assert.equal(JSON.stringify(res.body).includes(webhookSecret), false);
  });

  it('creates Razorpay test order from backend total, rejects cross-user and tampered signatures, and verifies validly', async () => {
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        items: [{ productId: product._id.toString(), qty: 1 }],
        shippingAddress: {
          fullName: 'Payer One',
          phone: '+919900000011',
          line1: '10 Test Street',
          city: 'Ahmedabad',
          state: 'Gujarat',
          postalCode: '380001',
        },
      });
    assert.equal(orderRes.status, 201);
    const orderId = orderRes.body.data.order.id;
    const expectedAmount = orderRes.body.data.order.totalPaise;

    // Cross-user forbidden
    const crossRes = await request(app)
      .post(`/api/payments/orders/${orderId}/razorpay-order`)
      .set('Authorization', `Bearer ${otherCustomerToken}`);
    assert.equal(crossRes.status, 403);

    // Owner creates Razorpay order
    const rzpRes = await request(app)
      .post(`/api/payments/orders/${orderId}/razorpay-order`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(rzpRes.status, 201);
    assert.equal(rzpRes.body.data.amountPaise, expectedAmount);
    assert.equal(rzpRes.body.data.mode, 'razorpay_test');
    const razorpayOrderId = rzpRes.body.data.razorpayOrderId;
    const razorpayPaymentId = 'pay_test_999000111';

    // Tampered signature rejected
    const badVerify = await request(app)
      .post(`/api/payments/orders/${orderId}/verify`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: 'deadbeef'.repeat(8),
      });
    assert.equal(badVerify.status, 401);

    // Confirm order is still pending / unpaid
    const checkUnpaid = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    assert.equal(checkUnpaid.body.data.order.paymentStatus, 'pending');
    assert.equal(checkUnpaid.body.data.order.status, 'pending');

    // Valid signature verifies and marks paid + confirmed
    const validSig = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    const okVerify = await request(app)
      .post(`/api/payments/orders/${orderId}/verify`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: validSig,
      });
    assert.equal(okVerify.status, 200);
    assert.equal(okVerify.body.data.verified, true);
    assert.equal(okVerify.body.data.alreadyProcessed, false);
    assert.equal(okVerify.body.data.order.paymentStatus, 'paid');
    assert.equal(okVerify.body.data.order.status, 'confirmed');

    // Replay is idempotent
    const replayVerify = await request(app)
      .post(`/api/payments/orders/${orderId}/verify`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: validSig,
      });
    assert.equal(replayVerify.status, 200);
    assert.equal(replayVerify.body.data.alreadyProcessed, true);
  });

  it('verifies Razorpay webhook HMAC signature and enforces event idempotency', async () => {
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        items: [{ productId: product._id.toString(), qty: 1 }],
        shippingAddress: {
          fullName: 'Payer One',
          phone: '+919900000011',
          line1: '12 Test Street',
          city: 'Ahmedabad',
          state: 'Gujarat',
          postalCode: '380001',
        },
      });
    const orderId = orderRes.body.data.order.id;
    const totalPaise = orderRes.body.data.order.totalPaise;

    const rzpRes = await request(app)
      .post(`/api/payments/orders/${orderId}/razorpay-order`)
      .set('Authorization', `Bearer ${customerToken}`);
    const razorpayOrderId = rzpRes.body.data.razorpayOrderId;

    const bodyObj = {
      event: 'payment.captured',
      payload: {
        payment: {
          entity: {
            id: 'pay_wh_001',
            order_id: razorpayOrderId,
            amount: totalPaise,
          },
        },
      },
    };
    const raw = JSON.stringify(bodyObj);
    const sig = crypto
      .createHmac('sha256', webhookSecret)
      .update(raw)
      .digest('hex');

    // Invalid signature rejected
    const badWh = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'bad_sig')
      .send(raw);
    assert.equal(badWh.status, 401);

    // Valid webhook processed
    const okWh = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', 'evt_001')
      .send(raw);
    assert.equal(okWh.status, 200);
    assert.equal(okWh.body.data.processed, true);
    assert.equal(okWh.body.data.status, 'paid');

    // Duplicate event ID ignored idempotently
    const dupWh = await request(app)
      .post('/api/webhooks/razorpay')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', sig)
      .set('x-razorpay-event-id', 'evt_001')
      .send(raw);
    assert.equal(dupWh.status, 200);
    assert.equal(dupWh.body.data.duplicate, true);
  });

  it('rejects wildcard CORS and SameSite=None without Secure in loadEnv', () => {
    assert.throws(() =>
      loadEnv({
        NODE_ENV: 'production',
        MONGO_URI: 'mongodb://example/test',
        JWT_ACCESS_SECRET: 'x'.repeat(40),
        JWT_REFRESH_SECRET: 'y'.repeat(40),
        CLIENT_ORIGIN: '*',
      })
    );
    assert.throws(() =>
      loadEnv({
        NODE_ENV: 'production',
        MONGO_URI: 'mongodb://example/test',
        JWT_ACCESS_SECRET: 'x'.repeat(40),
        JWT_REFRESH_SECRET: 'y'.repeat(40),
        CLIENT_ORIGIN: 'https://fitops-live.vercel.app',
        COOKIE_SAME_SITE: 'none',
        COOKIE_SECURE: 'false',
      })
    );
  });
});
