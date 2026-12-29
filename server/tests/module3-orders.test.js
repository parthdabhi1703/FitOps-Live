import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { ONBOARDING_STATUSES, ROLES } from '../src/constants/index.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';

let mongod;
let app;
let adminToken;
let customerAToken;
let customerBToken;
let customerA;
let productA;
let productB;

const sampleAddress = {
  fullName: 'Aarav Mehta',
  phone: '+919876543210',
  line1: '12 MG Road, Suite 4',
  city: 'Bengaluru',
  state: 'Karnataka',
  postalCode: '560001',
};

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  const env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-m3',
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
    Order.deleteMany({}),
    Product.deleteMany({}),
    User.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);

  const hash = await bcrypt.hash('Password123', 4);
  await User.create({ name: 'Admin', email: 'admin@test.local', passwordHash: hash, role: ROLES.ADMIN });
  customerA = await User.create({
    name: 'Customer A',
    email: 'a@test.local',
    passwordHash: hash,
    role: ROLES.CUSTOMER,
    onboardingStatus: ONBOARDING_STATUSES.PENDING,
  });
  await User.create({ name: 'Customer B', email: 'b@test.local', passwordHash: hash, role: ROLES.CUSTOMER });

  productA = await Product.create({
    sku: 'WHEY-1KG',
    name: 'Whey Protein 1kg',
    category: 'protein',
    pricePaise: 100000, // ₹1,000
    stock: 10,
  });
  productB = await Product.create({
    sku: 'SHAKER-01',
    name: 'Steel Shaker',
    category: 'accessories',
    pricePaise: 50000, // ₹500
    stock: 2,
  });

  adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@test.local', password: 'Password123' })).body.data.accessToken;
  customerAToken = (await request(app).post('/api/auth/login').send({ email: 'a@test.local', password: 'Password123' })).body.data.accessToken;
  customerBToken = (await request(app).post('/api/auth/login').send({ email: 'b@test.local', password: 'Password123' })).body.data.accessToken;
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('Module 3: Orders & Safe Inventory Updates', () => {
  it('calculates totals on the backend, merges duplicates, decrements stock, and progresses onboarding', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        items: [
          { productId: productA._id.toString(), qty: 1 },
          { productId: productA._id.toString(), qty: 1 }, // duplicate merged -> qty 2
        ],
        shippingAddress: sampleAddress,
      })
      .expect(201);

    const order = res.body.data.order;
    assert.equal(order.items.length, 1);
    assert.equal(order.items[0].qty, 2);
    assert.equal(order.subtotalPaise, 200000); // ₹2,000 >= ₹1,999 -> free shipping
    assert.equal(order.taxPaise, 36000); // 18% GST
    assert.equal(order.shippingPaise, 0);
    assert.equal(order.totalPaise, 236000);

    const updatedProduct = await Product.findById(productA._id);
    assert.equal(updatedProduct.stock, 8);

    const refreshedCustomer = await User.findById(customerA._id);
    assert.equal(refreshedCustomer.onboardingStatus, ONBOARDING_STATUSES.FIRST_ORDER);
  });

  it('adds flat shipping below free-shipping threshold and rejects client-supplied prices', async () => {
    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        items: [{ productId: productB._id.toString(), qty: 1, unitPricePaise: 1 }],
        shippingAddress: sampleAddress,
      })
      .expect(422);

    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        items: [{ productId: productB._id.toString(), qty: 1 }],
        shippingAddress: sampleAddress,
      })
      .expect(201);

    assert.equal(res.body.data.order.subtotalPaise, 50000);
    assert.equal(res.body.data.order.taxPaise, 9000);
    assert.equal(res.body.data.order.shippingPaise, 9900);
    assert.equal(res.body.data.order.totalPaise, 68900);
  });

  it('rolls back earlier decremented stock if a later line item lacks stock', async () => {
    const res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        items: [
          { productId: productA._id.toString(), qty: 3 }, // available: 10
          { productId: productB._id.toString(), qty: 5 }, // available: 2 -> fails
        ],
        shippingAddress: sampleAddress,
      })
      .expect(409);

    assert.equal(res.body.error.code, 'INSUFFICIENT_STOCK');
    assert.equal((await Product.findById(productA._id)).stock, 10);
    assert.equal((await Product.findById(productB._id)).stock, 2);
    assert.equal(await Order.countDocuments({}), 0);
  });

  it('prevents overselling under concurrent order requests', async () => {
    const results = await Promise.all(
      Array.from({ length: 5 }).map(() =>
        request(app)
          .post('/api/orders')
          .set('Authorization', `Bearer ${customerAToken}`)
          .send({
            items: [{ productId: productB._id.toString(), qty: 1 }], // stock is 2
            shippingAddress: sampleAddress,
          })
      )
    );

    const successes = results.filter((r) => r.status === 201);
    const conflicts = results.filter((r) => r.status === 409);
    assert.equal(successes.length, 2);
    assert.equal(conflicts.length, 3);
    assert.equal((await Product.findById(productB._id)).stock, 0);
  });

  it('isolates customer orders and enforces valid admin status transitions & cancellation restock', async () => {
    const created = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        items: [{ productId: productA._id.toString(), qty: 2 }],
        shippingAddress: sampleAddress,
      })
      .expect(201);

    const orderId = created.body.data.order.id;

    // Customer B cannot read Customer A's order
    await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(403);

    const listB = await request(app)
      .get('/api/orders')
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(200);
    assert.equal(listB.body.data.length, 0);

    // Customer cannot update status
    await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ status: 'confirmed' })
      .expect(403);

    // Admin invalid skip transition rejected
    const badTransition = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'delivered' })
      .expect(409);
    assert.equal(badTransition.body.error.code, 'INVALID_STATUS_TRANSITION');

    // Admin valid transition pending -> confirmed -> cancelled (restocks once)
    await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed', note: 'Payment verified' })
      .expect(200);

    await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'cancelled', note: 'Customer requested cancel' })
      .expect(200);

    assert.equal((await Product.findById(productA._id)).stock, 10);

    // Re-cancelling is rejected and does NOT double-restock
    await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'cancelled' })
      .expect(409);
    assert.equal((await Product.findById(productA._id)).stock, 10);
  });
});
