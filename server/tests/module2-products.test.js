import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { ROLES } from '../src/constants/index.js';
import { Product } from '../src/models/Product.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { User } from '../src/models/User.js';

let mongod;
let app;
let adminToken;
let customerToken;

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  const env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-m2',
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
  await Product.deleteMany({});
  await User.deleteMany({});
  await RefreshToken.deleteMany({});

  const hash = await bcrypt.hash('Password123', 4);
  await User.create({
    name: 'Admin',
    email: 'admin@test.local',
    passwordHash: hash,
    role: ROLES.ADMIN,
  });
  await User.create({
    name: 'Customer',
    email: 'customer@test.local',
    passwordHash: hash,
    role: ROLES.CUSTOMER,
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'Password123' })
    .expect(200);
  adminToken = adminLogin.body.data.accessToken;

  const custLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'customer@test.local', password: 'Password123' })
    .expect(200);
  customerToken = custLogin.body.data.accessToken;
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('Module 2: Products & Inventory', () => {
  it('enforces admin-only RBAC for create, edit, and delete', async () => {
    const payload = {
      sku: 'fit-whey-01',
      name: 'Whey Isolate 1kg',
      category: 'Protein',
      pricePaise: 249900,
      stock: 15,
    };

    // Unauthenticated
    await request(app).post('/api/products').send(payload).expect(401);

    // Customer forbidden
    await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(payload)
      .expect(403);

    // Admin creates
    const created = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(201);

    const product = created.body.data.product;
    assert.equal(product.sku, 'FIT-WHEY-01');
    assert.equal(product.category, 'protein');
    assert.equal(product.priceInr, 2499);

    // Customer cannot edit or delete
    await request(app)
      .patch(`/api/products/${product.id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ stock: 999 })
      .expect(403);

    await request(app)
      .delete(`/api/products/${product.id}`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(403);

    // Duplicate SKU returns 409
    const dup = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload)
      .expect(409);
    assert.equal(dup.body.error.code, 'SKU_EXISTS');

    // Admin edits inventory and price
    const updated = await request(app)
      .patch(`/api/products/${product.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stock: 25, pricePaise: 239900 })
      .expect(200);
    assert.equal(updated.body.data.product.stock, 25);
    assert.equal(updated.body.data.product.priceInr, 2399);

    // Admin soft-deletes; public no longer sees it, admin with includeInactive sees it
    await request(app)
      .delete(`/api/products/${product.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    await request(app).get(`/api/products/${product.id}`).expect(404);

    const publicList = await request(app).get('/api/products').expect(200);
    assert.equal(publicList.body.data.length, 0);

    const adminList = await request(app)
      .get('/api/products?includeInactive=true')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(adminList.body.data.length, 1);
    assert.equal(adminList.body.data[0].isActive, false);
  });

  it('supports search, category filtering, stock filtering, sorting, and pagination', async () => {
    await Product.insertMany([
      { sku: 'P1', name: 'Whey Protein Cocoa', category: 'protein', pricePaise: 200000, stock: 10 },
      { sku: 'P2', name: 'Creatine Pure', category: 'supplements', pricePaise: 80000, stock: 50 },
      { sku: 'P3', name: 'Protein Bar Box', category: 'protein', pricePaise: 120000, stock: 0 },
      { sku: 'P4', name: 'Yoga Mat Pro', category: 'equipment', pricePaise: 150000, stock: 5 },
    ]);

    const search = await request(app).get('/api/products?q=protein').expect(200);
    assert.equal(search.body.data.length, 2);

    // Special regex characters must be escaped safely
    const safeRegex = await request(app).get('/api/products?q=(.*)+[').expect(200);
    assert.equal(safeRegex.body.data.length, 0);

    const byCat = await request(app).get('/api/products?category=protein&inStock=true').expect(200);
    assert.equal(byCat.body.data.length, 1);
    assert.equal(byCat.body.data[0].sku, 'P1');

    const sorted = await request(app).get('/api/products?sort=price_asc&limit=2&page=1').expect(200);
    assert.equal(sorted.body.data.length, 2);
    assert.equal(sorted.body.data[0].sku, 'P2');
    assert.equal(sorted.body.data[1].sku, 'P3');
    assert.equal(sorted.body.meta.total, 4);
    assert.equal(sorted.body.meta.totalPages, 2);
    assert.deepEqual(sorted.body.meta.categories, ['equipment', 'protein', 'supplements']);
  });

  it('validates invalid payloads and object IDs', async () => {
    await request(app).get('/api/products/not-an-id').expect(422);

    await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ sku: 'BAD', name: 'X', category: 'a', pricePaise: -100, stock: -1 })
      .expect(422);
  });
});
