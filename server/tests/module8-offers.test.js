import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { ROLES } from '../src/constants/index.js';
import { Offer } from '../src/models/Offer.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';

let mongod;
let app;
let adminToken;
let custToken;
let whey;
let mat;

const addr = {
  fullName: 'Aarav',
  phone: '+919876543210',
  line1: '10 MG Road',
  city: 'Ahmedabad',
  state: 'GJ',
  postalCode: '380001',
};

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  const env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-m8',
    MONGO_URI: mongod.getUri(),
    JWT_ACCESS_SECRET: 'test-access-secret-key-with-at-least-32-chars',
    JWT_REFRESH_SECRET: 'test-refresh-secret-key-with-at-least-32-chars',
    RATE_LIMIT_MAX: '500',
    AUTH_RATE_LIMIT_MAX: '100',
  });
  await connectDB(env.MONGO_URI);
  app = createApp(env);
});

beforeEach(async () => {
  await Promise.all([
    Offer.deleteMany({}),
    Order.deleteMany({}),
    Product.deleteMany({}),
    User.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);
  const hash = await bcrypt.hash('Password123', 4);
  await User.create({ name: 'Admin', email: 'admin@o.local', passwordHash: hash, role: ROLES.ADMIN });
  await User.create({ name: 'Cust', email: 'cust@o.local', passwordHash: hash, role: ROLES.CUSTOMER });
  whey = await Product.create({
    sku: 'WHEY-B1G1',
    name: 'IsoPro Whey 1kg',
    category: 'protein',
    pricePaise: 199900,
    mrpPaise: 299900,
    stock: 10,
  });
  mat = await Product.create({
    sku: 'MAT-NO',
    name: 'Yoga Mat',
    category: 'equipment',
    pricePaise: 100000,
    mrpPaise: 120000,
    stock: 10,
  });

  adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@o.local', password: 'Password123' })).body.data.accessToken;
  custToken = (await request(app).post('/api/auth/login').send({ email: 'cust@o.local', password: 'Password123' })).body.data.accessToken;
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('FitOps Lite 3.2: Promotional Offers & B1G1 Engine', () => {
  it('applies B1G1 server-side for eligible products, handles qty 4 -> 2 free, skips ineligible, decrements full stock', async () => {
    await request(app)
      .post('/api/admin/offers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Buy 1 Get 1 Whey',
        code: 'BOGO-WHEY',
        type: 'bogo',
        eligibleProductIds: [whey._id.toString()],
        buyQty: 1,
        freeQty: 1,
        isActive: true,
        priority: 100,
        perCustomerLimit: 1,
      })
      .expect(201);

    // Customer cannot access admin offers CRUD
    await request(app)
      .get('/api/admin/offers')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(403);

    // Ineligible product gets 0 promo discount
    const inelig = await request(app)
      .post('/api/offers/evaluate')
      .send({ items: [{ productId: mat._id.toString(), qty: 2 }] })
      .expect(200);
    assert.equal(inelig.body.data.promoDiscountPaise, 0);

    // Eligible qty 4 -> 2 free units (discount = 2 * 199900 = 399800)
    const eval4 = await request(app)
      .post('/api/offers/evaluate')
      .send({ items: [{ productId: whey._id.toString(), qty: 4 }] })
      .expect(200);
    assert.equal(eval4.body.data.promoDiscountPaise, 399800);
    assert.equal(eval4.body.data.appliedOffers[0].freeItems[0].freeUnits, 2);

    // Checkout order with qty 2 -> 1 free, full physical stock decremented (10 -> 8)
    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ items: [{ productId: whey._id.toString(), qty: 2 }], shippingAddress: addr })
      .expect(201);

    const o = order.body.data.order;
    assert.equal(o.mrpSubtotalPaise, 599800); // 2 * 299900
    assert.equal(o.productDiscountPaise, 200000); // 2 * 100000
    assert.equal(o.promoDiscountPaise, 199900); // 1 free unit!
    assert.equal(o.subtotalPaise, 399800);
    assert.equal((await Product.findById(whey._id)).stock, 8);

    // Per-customer limit = 1 blocks second B1G1 redemption!
    const secondOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ items: [{ productId: whey._id.toString(), qty: 2 }], shippingAddress: addr })
      .expect(201);
    assert.equal(secondOrder.body.data.order.promoDiscountPaise, 0);
  });

  it('ignores expired offers and rejects duplicate offer codes', async () => {
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    await request(app)
      .post('/api/admin/offers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Expired Promo',
        code: 'OLD10',
        type: 'percent',
        percentOff: 10,
        endsAt: yesterday,
        isActive: true,
      })
      .expect(201);

    await request(app)
      .post('/api/admin/offers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Duplicate Code',
        code: 'OLD10',
        type: 'percent',
        percentOff: 10,
      })
      .expect(409);

    const evalRes = await request(app)
      .post('/api/offers/evaluate')
      .send({ items: [{ productId: mat._id.toString(), qty: 2 }] })
      .expect(200);
    assert.equal(evalRes.body.data.promoDiscountPaise, 0);
  });

  it('supports B2G1 (buy 2 get 1 free) and prevents non-stackable double discounts', async () => {
    await request(app)
      .post('/api/admin/offers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'B2G1 Mat',
        code: 'B2G1-MAT',
        type: 'bxgy',
        eligibleProductIds: [mat._id.toString()],
        buyQty: 2,
        freeQty: 1,
        priority: 50,
        stackable: false,
      })
      .expect(201);

    await request(app)
      .post('/api/admin/offers')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: '10% Off All',
        code: 'ALL10',
        type: 'percent',
        percentOff: 10,
        priority: 10,
        stackable: false,
      })
      .expect(201);

    const res = await request(app)
      .post('/api/offers/evaluate')
      .send({ items: [{ productId: mat._id.toString(), qty: 3 }] })
      .expect(200);

    // Only higher-priority B2G1 applies (not stacked with ALL10)
    assert.equal(res.body.data.appliedOffers.length, 1);
    assert.equal(res.body.data.appliedOffers[0].code, 'B2G1-MAT');
    assert.equal(res.body.data.promoDiscountPaise, 100000);
  });
});
