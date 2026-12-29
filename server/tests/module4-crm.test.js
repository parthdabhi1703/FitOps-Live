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
import { SupportTicket } from '../src/models/SupportTicket.js';
import { User } from '../src/models/User.js';

let mongod;
let app;
let adminToken;
let customerAToken;
let customerBToken;
let customerA;
let customerB;
let product;

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  const env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-m4',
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
    SupportTicket.deleteMany({}),
    Order.deleteMany({}),
    Product.deleteMany({}),
    User.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);

  const hash = await bcrypt.hash('Password123', 4);
  await User.create({ name: 'Admin', email: 'admin@test.local', passwordHash: hash, role: ROLES.ADMIN });
  customerA = await User.create({ name: 'Aarav', email: 'aarav@test.local', passwordHash: hash, role: ROLES.CUSTOMER });
  customerB = await User.create({ name: 'Priya', email: 'priya@test.local', passwordHash: hash, role: ROLES.CUSTOMER });
  product = await Product.create({
    sku: 'WHEY-M4',
    name: 'Whey Isolate',
    category: 'protein',
    pricePaise: 200000,
    stock: 20,
  });

  adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@test.local', password: 'Password123' })).body.data.accessToken;
  customerAToken = (await request(app).post('/api/auth/login').send({ email: 'aarav@test.local', password: 'Password123' })).body.data.accessToken;
  customerBToken = (await request(app).post('/api/auth/login').send({ email: 'priya@test.local', password: 'Password123' })).body.data.accessToken;
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('Module 4: Customer Management, Onboarding & Support Tickets', () => {
  it('enforces admin CRM access and returns enriched customer metrics + overview', async () => {
    // Customer A places an order
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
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

    // Customers cannot list all customers or view admin overview
    await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${customerAToken}`)
      .expect(403);
    await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${customerAToken}`)
      .expect(403);

    // Customer B cannot read Customer A's profile or orders
    await request(app)
      .get(`/api/customers/${customerA._id}`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(403);
    await request(app)
      .get(`/api/customers/${customerA._id}/orders`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(403);

    // Customer A can read own profile and order history
    const ownProfile = await request(app)
      .get(`/api/customers/${customerA._id}`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .expect(200);
    assert.equal(ownProfile.body.data.customer.orderCount, 1);
    assert.equal(ownProfile.body.data.recentOrders.length, 1);

    // Admin updates onboarding status
    const onboard = await request(app)
      .patch(`/api/customers/${customerA._id}/onboarding`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ onboardingStatus: ONBOARDING_STATUSES.ACTIVE, onboardingNotes: 'Completed check-in call' })
      .expect(200);
    assert.equal(onboard.body.data.customer.onboardingStatus, ONBOARDING_STATUSES.ACTIVE);

    // Admin lists customers filtered by onboardingStatus
    const filtered = await request(app)
      .get('/api/customers?onboardingStatus=active')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(filtered.body.data.length, 1);
    assert.equal(filtered.body.data[0].email, 'aarav@test.local');
    assert.equal(filtered.body.data[0].totalSpentPaise, orderRes.body.data.order.totalPaise);

    // Admin overview aggregates accurately
    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(overview.body.data.totalCustomers, 2);
    assert.equal(overview.body.data.activeOrders, 1);
    assert.equal(overview.body.data.revenuePaise, orderRes.body.data.order.totalPaise);
  });

  it('supports ticket creation, isolation, messaging, and admin status transitions', async () => {
    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerAToken}`)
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

    // Customer B cannot link a ticket to Customer A's order
    await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerBToken}`)
      .send({
        subject: 'Sneaky ticket',
        orderId: order.body.data.order.id,
        message: 'Trying to access someone else order',
      })
      .expect(403);

    // Customer A creates ticket
    const created = await request(app)
      .post('/api/tickets')
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({
        subject: 'Delay in shipping update',
        category: 'order',
        priority: 'high',
        orderId: order.body.data.order.id,
        message: 'Please share tracking details for my order.',
      })
      .expect(201);

    const ticketId = created.body.data.ticket.id;
    assert.equal(created.body.data.ticket.status, 'open');

    // Customer B cannot view or reply
    await request(app)
      .get(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(403);
    await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${customerBToken}`)
      .send({ body: 'Unauthorized reply' })
      .expect(403);

    // Admin reply auto-moves open -> in_progress
    const replied = await request(app)
      .post(`/api/tickets/${ticketId}/messages`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ body: 'Dispatch scheduled for tomorrow morning.' })
      .expect(200);
    assert.equal(replied.body.data.ticket.messages.length, 2);
    assert.equal(replied.body.data.ticket.status, 'in_progress');

    // Customer cannot resolve ticket status directly
    await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${customerAToken}`)
      .send({ status: 'resolved' })
      .expect(403);

    // Admin resolves ticket
    const resolved = await request(app)
      .patch(`/api/tickets/${ticketId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'resolved' })
      .expect(200);
    assert.equal(resolved.body.data.ticket.status, 'resolved');

    // Admin sees customer B still has no tickets; customer A sees 1
    const listA = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${customerAToken}`)
      .expect(200);
    const listB = await request(app)
      .get('/api/tickets')
      .set('Authorization', `Bearer ${customerBToken}`)
      .expect(200);
    assert.equal(listA.body.data.length, 1);
    assert.equal(listB.body.data.length, 0);
  });
});
