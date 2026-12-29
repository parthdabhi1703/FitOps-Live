import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import { BCRYPT_SALT_ROUNDS, ONBOARDING_STATUSES, ROLES } from '../constants/index.js';
import { Offer } from '../models/Offer.js';
import { Product } from '../models/Product.js';
import { User } from '../models/User.js';

dotenv.config();

async function runSeed() {
  const mongoUri = process.env.MONGO_URI;
  const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@fitops.local').toLowerCase();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  const adminName = process.env.SEED_ADMIN_NAME || 'FitOps Admin';
  const customerPassword = process.env.SEED_DEMO_CUSTOMER_PASSWORD;

  if (!mongoUri) {
    throw new Error('MONGO_URI is required to run seed');
  }
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.ALLOW_PRODUCTION_SEED !== 'true'
  ) {
    throw new Error(
      'Refusing to run demo seed script in production. Set ALLOW_PRODUCTION_SEED=true only for initial empty database bootstrapping.'
    );
  }
  if (!adminPassword || adminPassword.length < 8) {
    throw new Error('SEED_ADMIN_PASSWORD (min 8 chars) is required to run seed');
  }
  if (!customerPassword || customerPassword.length < 8) {
    throw new Error('SEED_DEMO_CUSTOMER_PASSWORD (min 8 chars) is required to run seed');
  }

  await connectDB(mongoUri);

  const adminHash = await bcrypt.hash(adminPassword, BCRYPT_SALT_ROUNDS);
  await User.findOneAndUpdate(
    { email: adminEmail },
    {
      $setOnInsert: {
        name: adminName,
        email: adminEmail,
        passwordHash: adminHash,
        role: ROLES.ADMIN,
        phone: '+919800000001',
        onboardingStatus: ONBOARDING_STATUSES.ACTIVE,
        onboardingNotes: 'Seeded platform administrator',
      },
    },
    { upsert: true, new: true }
  );

  const demoCustomers = [
    {
      name: 'Aarav Mehta',
      email: 'aarav@demo.fitops.local',
      phone: '+919800000101',
      onboardingStatus: ONBOARDING_STATUSES.ACTIVE,
      onboardingNotes: 'Completed gym starter onboarding call',
    },
    {
      name: 'Priya Sharma',
      email: 'priya@demo.fitops.local',
      phone: '+919800000102',
      onboardingStatus: ONBOARDING_STATUSES.PROFILE_COMPLETE,
      onboardingNotes: 'Waiting on first protein bundle order',
    },
    {
      name: 'Rohan Patel',
      email: 'rohan@demo.fitops.local',
      phone: '+919800000103',
      onboardingStatus: ONBOARDING_STATUSES.PENDING,
      onboardingNotes: 'New signup — needs follow-up',
    },
  ];

  const customerHash = await bcrypt.hash(customerPassword, BCRYPT_SALT_ROUNDS);
  for (const customer of demoCustomers) {
    await User.findOneAndUpdate(
      { email: customer.email },
      {
        $setOnInsert: {
          ...customer,
          passwordHash: customerHash,
          role: ROLES.CUSTOMER,
        },
      },
      { upsert: true, new: true }
    );
  }

  const demoProducts = [
    {
      sku: 'FIT-WHEY-1KG',
      name: 'IsoPro Whey Protein 1kg (Chocolate)',
      category: 'protein',
      description: '25g fast-absorbing whey protein isolate per scoop with digestive enzymes. (Demo MRP pricing)',
      pricePaise: 199900,
      mrpPaise: 249900,
      stock: 45,
      imageUrl: '/images/cat-protein.svg',
    },
    {
      sku: 'FIT-CREAT-250',
      name: 'Micronized Creatine Monohydrate 250g',
      category: 'supplements',
      description: 'Unflavored pure creatine monohydrate for strength and power output. (Demo MRP pricing)',
      pricePaise: 79900,
      mrpPaise: 99900,
      stock: 80,
      imageUrl: '/images/cat-supplements.svg',
    },
    {
      sku: 'FIT-PRE-300',
      name: 'Ignite Pre-Workout 300g (Berry Blast)',
      category: 'supplements',
      description: 'Balanced caffeine, beta-alanine, and L-citrulline formula for focused training. (Demo MRP pricing)',
      pricePaise: 129900,
      mrpPaise: 159900,
      stock: 30,
      imageUrl: '/images/cat-supplements.svg',
    },
    {
      sku: 'FIT-BAND-SET',
      name: 'Heavy Resistance Band Set (5 Levels)',
      category: 'equipment',
      description: 'Natural latex loop bands from 10 lb to 50 lb with carry pouch. (Demo MRP pricing)',
      pricePaise: 99900,
      mrpPaise: 129900,
      stock: 60,
      imageUrl: '/images/cat-equipment.svg',
    },
    {
      sku: 'FIT-MAT-6MM',
      name: 'ProGrip TPE Yoga & Mobility Mat 6mm',
      category: 'equipment',
      description: 'Non-slip dual-layer exercise mat with alignment markers. (Demo MRP pricing)',
      pricePaise: 149900,
      mrpPaise: 189900,
      stock: 22,
      imageUrl: '/images/cat-equipment.svg',
    },
    {
      sku: 'FIT-SHAKER-700',
      name: 'LeakProof Steel Shaker 700ml',
      category: 'accessories',
      description: 'Stainless steel insulated shaker with silent mixing grid. (Demo MRP pricing)',
      pricePaise: 64900,
      mrpPaise: 79900,
      stock: 12,
      imageUrl: '/images/cat-accessories.svg',
    },
    {
      sku: 'FIT-BAR-BOX12',
      name: 'Zero Sugar Protein Bar Box (12 x 60g)',
      category: 'protein',
      description: '20g protein per bar, rich cocoa almond crunch. (Demo MRP pricing)',
      pricePaise: 119900,
      mrpPaise: 149900,
      stock: 0,
      imageUrl: '/images/cat-protein.svg',
    },
    {
      sku: 'FIT-WELL-8WK',
      name: '8-Week Strength & Mobility Program',
      category: 'wellness',
      description: 'Structured digital training schedule with progressive overload checklists and weekly recovery guidance.',
      pricePaise: 199900,
      mrpPaise: 249900,
      stock: 50,
      imageUrl: '/images/cat-wellness.svg',
    },
    {
      sku: 'FIT-WELL-START',
      name: 'Habit Reset Starter Wellness Kit',
      category: 'wellness',
      description: 'Beginner-friendly wellness onboarding guide paired with mobility band and daily hydration tracker.',
      pricePaise: 159900,
      mrpPaise: 199900,
      stock: 25,
      imageUrl: '/images/cat-wellness.svg',
    },
  ];

  for (const product of demoProducts) {
    await Product.findOneAndUpdate(
      { sku: product.sku },
      { $setOnInsert: product },
      { upsert: true, new: true }
    );
  }

  // Seed 3 configurable promotional offer templates (only B1G1 whey demo active by default)
  const wheyDoc = await Product.findOne({ sku: 'FIT-WHEY-1KG' }).select('_id');
  const creatDoc = await Product.findOne({ sku: 'FIT-CREAT-250' }).select('_id');

  const demoOffers = [
    {
      name: 'Buy 1 Get 1 Free — IsoPro Whey',
      code: 'BOGO-WHEY',
      type: 'bogo',
      description: 'Buy 2 units of IsoPro Whey 1kg and pay for 1 (demo promotional offer).',
      eligibleProductIds: wheyDoc ? [wheyDoc._id] : [],
      eligibleCategories: [],
      buyQty: 1,
      freeQty: 1,
      minQty: 2,
      isActive: true,
      priority: 100,
      stackable: false,
    },
    {
      name: 'Buy 2 Get 1 Free — Creatine',
      code: 'B2G1-CREAT',
      type: 'bxgy',
      description: 'Template: Buy 3 units of Creatine and pay for 2.',
      eligibleProductIds: creatDoc ? [creatDoc._id] : [],
      eligibleCategories: [],
      buyQty: 2,
      freeQty: 1,
      minQty: 3,
      isActive: false,
      priority: 50,
      stackable: false,
    },
    {
      name: '10% Off Equipment',
      code: 'EQUIP10',
      type: 'percent',
      description: 'Template: 10% promotional discount on fitness equipment.',
      eligibleProductIds: [],
      eligibleCategories: ['equipment'],
      percentOff: 10,
      minQty: 1,
      isActive: false,
      priority: 20,
      stackable: false,
    },
  ];

  for (const offer of demoOffers) {
    await Offer.findOneAndUpdate(
      { code: offer.code },
      { $setOnInsert: offer },
      { upsert: true, new: true }
    );
  }

  console.log(
    `Seed complete: admin=${adminEmail}, customers=${demoCustomers.length}, products=${demoProducts.length}, offers=${demoOffers.length}`
  );
  await disconnectDB();
}

runSeed().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await disconnectDB().catch(() => {});
  process.exit(1);
});
