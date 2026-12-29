import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import bcrypt from 'bcryptjs';
import { MongoMemoryServer } from 'mongodb-memory-server';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { loadEnv } from '../src/config/env.js';
import { ROLES } from '../src/constants/index.js';
import { FitnessActivity } from '../src/models/FitnessActivity.js';
import { HealthProfile } from '../src/models/HealthProfile.js';
import { Order } from '../src/models/Order.js';
import { Product } from '../src/models/Product.js';
import { Promotion } from '../src/models/Promotion.js';
import { RefreshToken } from '../src/models/RefreshToken.js';
import { Subscription } from '../src/models/Subscription.js';
import { User } from '../src/models/User.js';

let mongod;
let app;
let adminToken;
let custToken;
let custUser;
let wheyProduct;

before(async () => {
  process.env.NODE_ENV = 'test';
  mongod = await MongoMemoryServer.create();
  const env = loadEnv({
    NODE_ENV: 'test',
    PORT: '5000',
    INSTANCE_ID: 'api-test-v3',
    MONGO_URI: mongod.getUri(),
    JWT_ACCESS_SECRET: 'test-access-secret-key-with-at-least-32-chars',
    JWT_REFRESH_SECRET: 'test-refresh-secret-key-with-at-least-32-chars',
    RATE_LIMIT_MAX: '500',
    AUTH_RATE_LIMIT_MAX: '100',
    CHAT_RATE_LIMIT_MAX: '50',
  });
  await connectDB(env.MONGO_URI);
  app = createApp(env);
});

beforeEach(async () => {
  await Promise.all([
    Product.deleteMany({}),
    Order.deleteMany({}),
    HealthProfile.deleteMany({}),
    Subscription.deleteMany({}),
    FitnessActivity.deleteMany({}),
    Promotion.deleteMany({}),
    User.deleteMany({}),
    RefreshToken.deleteMany({}),
  ]);

  const hash = await bcrypt.hash('Password123', 4);
  await User.create({ name: 'Admin', email: 'admin@v3.local', passwordHash: hash, role: ROLES.ADMIN });
  custUser = await User.create({ name: 'Aarav', email: 'aarav@v3.local', passwordHash: hash, role: ROLES.CUSTOMER });

  wheyProduct = await Product.create({
    sku: 'WHEY-DISC',
    name: 'IsoPro Whey 1kg',
    category: 'protein',
    pricePaise: 199900,
    mrpPaise: 249900,
    stock: 10,
  });

  adminToken = (await request(app).post('/api/auth/login').send({ email: 'admin@v3.local', password: 'Password123' })).body.data.accessToken;
  custToken = (await request(app).post('/api/auth/login').send({ email: 'aarav@v3.local', password: 'Password123' })).body.data.accessToken;
});

after(async () => {
  await disconnectDB();
  await mongod.stop();
});

describe('FitOps Lite 3.0 Backend Features', () => {
  it('validates MRP >= selling price and computes discount percentages + savings', async () => {
    // Reject MRP < pricePaise on create
    await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        sku: 'BAD-MRP',
        name: 'Bad Discount',
        category: 'protein',
        pricePaise: 200000,
        mrpPaise: 150000,
        stock: 5,
      })
      .expect(422);

    const fetched = await request(app).get(`/api/products/${wheyProduct._id}`).expect(200);
    assert.equal(fetched.body.data.product.mrpPaise, 249900);
    assert.equal(fetched.body.data.product.savingsPaise, 50000);
    assert.equal(fetched.body.data.product.discountPercent, 20);

    // Order total uses selling pricePaise (199900), NOT MRP (249900)
    const order = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        items: [{ productId: wheyProduct._id.toString(), qty: 1 }],
        shippingAddress: {
          fullName: 'Aarav',
          phone: '+919876543210',
          line1: '10 MG Road',
          city: 'Ahmedabad',
          state: 'GJ',
          postalCode: '380001',
        },
      })
      .expect(201);
    assert.equal(order.body.data.order.subtotalPaise, 199900);

    // Admin alias PATCH /api/admin/products/:id rejects mrpPaise < existing pricePaise
    await request(app)
      .patch(`/api/admin/products/${wheyProduct._id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ mrpPaise: 100000 })
      .expect(422);
  });

  it('computes adult BMI only for >= 18, requires consent, masks raw data from admin, and deletes cleanly', async () => {
    // Reject without consent
    await request(app)
      .post('/api/health-profile')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ age: 25, heightCm: 175, weightKg: 70, fitnessGoal: 'maintain', consentGiven: false })
      .expect(422);

    // Minor (< 18): adult cutoffs must NOT apply
    const minor = await request(app)
      .post('/api/health-profile')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ age: 15, heightCm: 165, weightKg: 55, fitnessGoal: 'general_fitness', consentGiven: true })
      .expect(201);
    assert.equal(minor.body.data.profile.isAdult, false);
    assert.equal(minor.body.data.profile.bmiCategory, 'minor_not_assessed');

    // Adult: BMI = 70 / (1.75^2) = 22.9 -> normal
    const adult = await request(app)
      .post('/api/health-profile')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ age: 26, heightCm: 175, weightKg: 70, fitnessGoal: 'weight_loss', consentGiven: true })
      .expect(201);
    assert.equal(adult.body.data.profile.isAdult, true);
    assert.equal(adult.body.data.profile.bmi, 22.9);
    assert.equal(adult.body.data.profile.bmiCategory, 'normal');

    // Admin audit hides raw age/height/weight/BMI
    const audit = await request(app)
      .get('/api/admin/health-profiles')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(audit.body.data.length, 1);
    assert.equal('bmi' in audit.body.data[0], false);
    assert.equal('weightKg' in audit.body.data[0], false);
    assert.equal('heightCm' in audit.body.data[0], false);
    assert.equal(audit.body.data[0].consentGiven, true);

    // Delete works
    await request(app)
      .delete('/api/health-profile')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(200);
    const afterDel = await request(app)
      .get('/api/health-profile')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(200);
    assert.equal(afterDel.body.data.profile, null);
  });

  it('enforces FitTrack Pro plans, one-time free trial, bonus supplement trial, activity gating & simulated checkout', async () => {
    const plansRes = await request(app).get('/api/fitness/plans').expect(200);
    const sixM = plansRes.body.data.plans.find((p) => p.code === 'six_months');
    const twelveM = plansRes.body.data.plans.find((p) => p.code === 'twelve_months');
    assert.equal(sixM.savingsPercent, 32.8);
    // Exact math: (1188 - 899) / 1188 * 100 = 24.326... -> 24.3%
    assert.equal(twelveM.savingsPercent, 24.3);

    // Activity rejected without active entitlement
    await request(app)
      .post('/api/fitness/activity')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ type: 'weight', weightKg: 72 })
      .expect(403);

    // Bonus trial rejected before qualifying order
    await request(app)
      .post('/api/fitness/claim-bonus-trial')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(400);

    // 7-day free trial allowed once
    await request(app)
      .post('/api/fitness/start-trial')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(201);
    const dupTrial = await request(app)
      .post('/api/fitness/start-trial')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(409);
    assert.equal(dupTrial.body.error.code, 'TRIAL_ALREADY_USED');

    // Now activity logging works
    await request(app)
      .post('/api/fitness/activity')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ type: 'workout', exercise: 'Squats', sets: 4, reps: 8, durationMinutes: 45 })
      .expect(201);

    // Place qualifying protein order -> bonus 30-day trial unlocked ONCE
    await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${custToken}`)
      .send({
        items: [{ productId: wheyProduct._id.toString(), qty: 1 }],
        shippingAddress: {
          fullName: 'Aarav',
          phone: '+919876543210',
          line1: '10 MG Road',
          city: 'Ahmedabad',
          state: 'GJ',
          postalCode: '380001',
        },
      })
      .expect(201);

    await request(app)
      .post('/api/fitness/claim-bonus-trial')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(201);
    const dupBonus = await request(app)
      .post('/api/fitness/claim-bonus-trial')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(409);
    assert.equal(dupBonus.body.error.code, 'BONUS_TRIAL_ALREADY_USED');

    // Simulated checkout marks paymentMode = simulated_test, autoRenew = false
    const subRes = await request(app)
      .post('/api/fitness/subscribe')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ planCode: 'six_months' })
      .expect(201);
    assert.equal(subRes.body.data.subscription.paymentMode, 'simulated_test');
    assert.equal(subRes.body.data.subscription.autoRenew, false);

    // Admin overview & subscriptions
    const adminOv = await request(app)
      .get('/api/admin/fitness/overview')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    assert.equal(adminOv.body.data.activeSubscriptions, 1);
    assert.equal(adminOv.body.data.bonusTrialClaimed, 1);
  });

  it('supports promo banner settings, user language preference, and language parameter in /api/chat', async () => {
    const pub = await request(app).get('/api/promotions/banner').expect(200);
    assert.equal(pub.body.data.enabled, true);

    await request(app)
      .patch('/api/admin/promotions/banner')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ enabled: false })
      .expect(403);

    const updated = await request(app)
      .patch('/api/admin/promotions/banner')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ messages: ['Promo A', 'Promo B'], speedSeconds: 18 })
      .expect(200);
    assert.deepEqual(updated.body.data.messages, ['Promo A', 'Promo B']);

    const pref = await request(app)
      .patch('/api/auth/preferences')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ preferredLanguage: 'gu' })
      .expect(200);
    assert.equal(pref.body.data.user.preferredLanguage, 'gu');

    const chat = await request(app)
      .post('/api/chat')
      .send({ message: 'Show protein', language: 'hi' })
      .expect(200);
    assert.equal(chat.body.data.language, 'hi');
  });

  it('deduplicates streaks, calculates achievements, and enforces ownership on activity edit/delete', async () => {
    // Activate free trial for customer
    await request(app)
      .post('/api/fitness/start-trial')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(201);

    const today = new Date();
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
    const twoDaysAgo = new Date(today.getTime() - 2 * 24 * 60 * 60 * 1000);

    // Two workouts on the SAME day must count as ONE streak day
    const log1 = await request(app)
      .post('/api/fitness/activity')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ type: 'workout', exercise: 'Pushups', sets: 3, reps: 20, durationMinutes: 20, recordedAt: today })
      .expect(201);
    await request(app)
      .post('/api/fitness/activity')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ type: 'workout', exercise: 'Plank', durationMinutes: 10, recordedAt: today })
      .expect(201);
    await request(app)
      .post('/api/fitness/activity')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ type: 'workout', exercise: 'Squats', sets: 4, reps: 10, durationMinutes: 30, recordedAt: yesterday })
      .expect(201);
    await request(app)
      .post('/api/fitness/activity')
      .set('Authorization', `Bearer ${custToken}`)
      .send({ type: 'workout', exercise: 'Run', durationMinutes: 25, recordedAt: twoDaysAgo })
      .expect(201);

    const prog = await request(app)
      .get('/api/fitness/progress')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(200);
    assert.equal(prog.body.data.streaks.currentStreak, 3);
    assert.equal(prog.body.data.streaks.longestStreak, 3);
    assert.equal(prog.body.data.streaks.totalWorkouts, 4);
    assert.equal(prog.body.data.achievements.find((b) => b.id === 'streak_3').unlocked, true);
    assert.equal(prog.body.data.achievements.find((b) => b.id === 'streak_7').unlocked, false);

    // Another user (adminToken here) cannot edit or delete customer's log
    const id = log1.body.data.activity.id;
    await request(app)
      .patch(`/api/fitness/activity/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ durationMinutes: 99 })
      .expect(403);
    await request(app)
      .delete(`/api/fitness/activity/${id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(403);

    // Owner edits log
    const edited = await request(app)
      .patch(`/api/fitness/activity/${id}`)
      .set('Authorization', `Bearer ${custToken}`)
      .send({ durationMinutes: 40, notes: 'Updated session' })
      .expect(200);
    assert.equal(edited.body.data.activity.durationMinutes, 40);

    // Owner deletes log -> totalWorkouts drops 4 -> 3, streak still 3 (second log today remains)
    await request(app)
      .delete(`/api/fitness/activity/${id}`)
      .set('Authorization', `Bearer ${custToken}`)
      .expect(200);

    const afterDel = await request(app)
      .get('/api/fitness/progress')
      .set('Authorization', `Bearer ${custToken}`)
      .expect(200);
    assert.equal(afterDel.body.data.streaks.totalWorkouts, 3);
    assert.equal(afterDel.body.data.streaks.currentStreak, 3);
  });
});
