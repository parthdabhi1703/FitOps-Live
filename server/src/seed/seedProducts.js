import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import { Product } from '../models/Product.js';

dotenv.config();

/**
 * Canonical FitOps Lite storefront product catalog (exact match with seed.js).
 * Stable unique identifier: `sku` (unique uppercase index on Product model).
 * Images resolve relative to the deployed Vercel storefront origin.
 */
export const STOREFRONT_PRODUCTS = [
  {
    sku: 'FIT-WHEY-1KG',
    name: 'IsoPro Whey Protein 1kg (Chocolate)',
    category: 'protein',
    description:
      '25g fast-absorbing whey protein isolate per scoop with digestive enzymes. (Demo MRP pricing)',
    pricePaise: 199900,
    mrpPaise: 249900,
    stock: 45,
    imageUrl: '/images/cat-protein.svg',
    isActive: true,
  },
  {
    sku: 'FIT-CREAT-250',
    name: 'Micronized Creatine Monohydrate 250g',
    category: 'supplements',
    description:
      'Unflavored pure creatine monohydrate for strength and power output. (Demo MRP pricing)',
    pricePaise: 79900,
    mrpPaise: 99900,
    stock: 80,
    imageUrl: '/images/cat-supplements.svg',
    isActive: true,
  },
  {
    sku: 'FIT-PRE-300',
    name: 'Ignite Pre-Workout 300g (Berry Blast)',
    category: 'supplements',
    description:
      'Balanced caffeine, beta-alanine, and L-citrulline formula for focused training. (Demo MRP pricing)',
    pricePaise: 129900,
    mrpPaise: 159900,
    stock: 30,
    imageUrl: '/images/cat-supplements.svg',
    isActive: true,
  },
  {
    sku: 'FIT-BAND-SET',
    name: 'Heavy Resistance Band Set (5 Levels)',
    category: 'equipment',
    description:
      'Natural latex loop bands from 10 lb to 50 lb with carry pouch. (Demo MRP pricing)',
    pricePaise: 99900,
    mrpPaise: 129900,
    stock: 60,
    imageUrl: '/images/cat-equipment.svg',
    isActive: true,
  },
  {
    sku: 'FIT-MAT-6MM',
    name: 'ProGrip TPE Yoga & Mobility Mat 6mm',
    category: 'equipment',
    description:
      'Non-slip dual-layer exercise mat with alignment markers. (Demo MRP pricing)',
    pricePaise: 149900,
    mrpPaise: 189900,
    stock: 22,
    imageUrl: '/images/cat-equipment.svg',
    isActive: true,
  },
  {
    sku: 'FIT-SHAKER-700',
    name: 'LeakProof Steel Shaker 700ml',
    category: 'accessories',
    description:
      'Stainless steel insulated shaker with silent mixing grid. (Demo MRP pricing)',
    pricePaise: 64900,
    mrpPaise: 79900,
    stock: 12,
    imageUrl: '/images/cat-accessories.svg',
    isActive: true,
  },
  {
    sku: 'FIT-BAR-BOX12',
    name: 'Zero Sugar Protein Bar Box (12 x 60g)',
    category: 'protein',
    description:
      '20g protein per bar, rich cocoa almond crunch. (Demo MRP pricing)',
    pricePaise: 119900,
    mrpPaise: 149900,
    stock: 0,
    imageUrl: '/images/cat-protein.svg',
    isActive: true,
  },
  {
    sku: 'FIT-WELL-8WK',
    name: '8-Week Strength & Mobility Program',
    category: 'wellness',
    description:
      'Structured digital training schedule with progressive overload checklists and weekly recovery guidance.',
    pricePaise: 199900,
    mrpPaise: 249900,
    stock: 50,
    imageUrl: '/images/cat-wellness.svg',
    isActive: true,
  },
  {
    sku: 'FIT-WELL-START',
    name: 'Habit Reset Starter Wellness Kit',
    category: 'wellness',
    description:
      'Beginner-friendly wellness onboarding guide paired with mobility band and daily hydration tracker.',
    pricePaise: 159900,
    mrpPaise: 199900,
    stock: 25,
    imageUrl: '/images/cat-wellness.svg',
    isActive: true,
  },
];

function validateCatalog(products) {
  const skus = new Set();
  for (const p of products) {
    if (!p.sku || skus.has(p.sku)) {
      throw new Error(`Duplicate or missing SKU detected: ${p.sku}`);
    }
    skus.add(p.sku);
    if (!Number.isInteger(p.pricePaise) || !Number.isInteger(p.mrpPaise) || p.mrpPaise < p.pricePaise) {
      throw new Error(`Invalid pricing for ${p.sku}: mrpPaise must be >= pricePaise integer`);
    }
    if (!Number.isInteger(p.stock) || p.stock < 0) {
      throw new Error(`Invalid stock for ${p.sku}`);
    }
  }
}

function summarize(products) {
  return products.map((p) => {
    const savingsPaise = Math.max(0, p.mrpPaise - p.pricePaise);
    const discountPercent = p.mrpPaise > 0 ? Math.round((savingsPaise / p.mrpPaise) * 100) : 0;
    return {
      sku: p.sku,
      name: p.name,
      category: p.category,
      mrpInr: (p.mrpPaise / 100).toFixed(2),
      priceInr: (p.pricePaise / 100).toFixed(2),
      savingsInr: (savingsPaise / 100).toFixed(2),
      discountPercent: `${discountPercent}%`,
      stock: p.stock,
      imageUrl: p.imageUrl,
    };
  });
}

async function run() {
  const dryRun = process.argv.includes('--dry-run');
  const confirmed =
    process.argv.includes('--confirm-production') ||
    process.env.ALLOW_PRODUCTION_SEED === 'true';

  validateCatalog(STOREFRONT_PRODUCTS);

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          mode: 'dry-run',
          totalToInsert: STOREFRONT_PRODUCTS.length,
          categories: [...new Set(STOREFRONT_PRODUCTS.map((p) => p.category))].sort(),
          products: summarize(STOREFRONT_PRODUCTS),
        },
        null,
        2
      )
    );
    return;
  }

  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is required');
  }

  if (process.env.NODE_ENV === 'production' && !confirmed) {
    throw new Error(
      'Refusing to mutate production DB without --confirm-production or ALLOW_PRODUCTION_SEED=true'
    );
  }

  const conn = await connectDB(mongoUri);
  let inserted = 0;
  let skippedExisting = 0;

  for (const product of STOREFRONT_PRODUCTS) {
    const result = await Product.updateOne(
      { sku: product.sku },
      { $setOnInsert: product },
      { upsert: true, runValidators: true }
    );
    if (result.upsertedCount > 0) inserted += 1;
    else skippedExisting += 1;
  }

  const totalProducts = await Product.countDocuments({});
  const activeProducts = await Product.countDocuments({ isActive: true });
  const categories = (await Product.distinct('category', { isActive: true })).sort();

  console.log(
    JSON.stringify(
      {
        mode: 'execute',
        database: conn.name,
        inserted,
        skippedExisting,
        totalProducts,
        activeProducts,
        categories,
      },
      null,
      2
    )
  );

  await disconnectDB();
}

run().catch(async (err) => {
  console.error(
    'Product seed failed:',
    String(err?.message || err).replace(/mongodb(\+srv)?:\/\/\S+/g, '<REDACTED>')
  );
  await disconnectDB().catch(() => {});
  process.exit(1);
});
