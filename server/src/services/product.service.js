import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';
import { escapeRegex } from '../utils/regex.js';

const SORT_MAP = {
  newest: { createdAt: -1 },
  price_asc: { pricePaise: 1, createdAt: -1 },
  price_desc: { pricePaise: -1, createdAt: -1 },
  name_asc: { name: 1 },
  stock_asc: { stock: 1, name: 1 },
};

export function createProductService() {
  async function listProducts(query, { allowInactive = false } = {}) {
    const filter = {};

    if (!allowInactive || query.includeInactive !== 'true') {
      filter.isActive = true;
    }

    if (query.category) {
      const cat = query.category.toLowerCase();
      // Sensible mega-menu category mapping for "Health & Fitness"
      if (cat === 'health-fitness' || cat === 'health_fitness') {
        filter.category = { $in: ['wellness', 'protein', 'supplements', 'equipment'] };
      } else {
        filter.category = cat;
      }
    }

    if (query.inStock === 'true') {
      filter.stock = { $gt: 0 };
    } else if (query.inStock === 'false') {
      filter.stock = 0;
    }

    if (query.minPricePaise !== undefined || query.maxPricePaise !== undefined) {
      filter.pricePaise = {};
      if (query.minPricePaise !== undefined) {
        filter.pricePaise.$gte = query.minPricePaise;
      }
      if (query.maxPricePaise !== undefined) {
        filter.pricePaise.$lte = query.maxPricePaise;
      }
    }

    if (query.q) {
      const pattern = new RegExp(escapeRegex(query.q), 'i');
      filter.$or = [{ name: pattern }, { sku: pattern }, { description: pattern }];
    }

    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;
    const sort = SORT_MAP[query.sort] || SORT_MAP.newest;

    const [items, total, categories] = await Promise.all([
      Product.find(filter).sort(sort).skip(skip).limit(limit),
      Product.countDocuments(filter),
      Product.distinct('category', allowInactive && query.includeInactive === 'true' ? {} : { isActive: true }),
    ]);

    return {
      items: items.map((doc) => doc.toDTO()),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        categories: categories.sort(),
      },
    };
  }

  async function getProductById(id, { allowInactive = false } = {}) {
    const filter = { _id: id };
    if (!allowInactive) {
      filter.isActive = true;
    }
    const product = await Product.findOne(filter);
    if (!product) {
      throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
    }
    return product.toDTO();
  }

  async function createProduct(payload) {
    const existing = await Product.findOne({ sku: payload.sku });
    if (existing) {
      throw ApiError.conflict(`Product with SKU ${payload.sku} already exists`, undefined, 'SKU_EXISTS');
    }
    const mrpPaise = payload.mrpPaise ?? payload.pricePaise;
    if (mrpPaise < payload.pricePaise) {
      throw ApiError.unprocessable('MRP must be greater than or equal to selling price');
    }
    const product = await Product.create({ ...payload, mrpPaise });
    return product.toDTO();
  }

  async function updateProduct(id, payload) {
    const existing = await Product.findById(id);
    if (!existing) {
      throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
    }
    const nextPrice = payload.pricePaise ?? existing.pricePaise;
    const nextMrp =
      payload.mrpPaise ??
      (typeof existing.mrpPaise === 'number' && existing.mrpPaise >= nextPrice
        ? existing.mrpPaise
        : nextPrice);
    if (nextMrp < nextPrice) {
      throw ApiError.unprocessable('MRP must be greater than or equal to selling price');
    }

    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { ...payload, mrpPaise: nextMrp } },
      { new: true, runValidators: true }
    );
    return product.toDTO();
  }

  async function softDeleteProduct(id) {
    const product = await Product.findByIdAndUpdate(
      id,
      { $set: { isActive: false } },
      { new: true }
    );
    if (!product) {
      throw ApiError.notFound('Product not found', 'PRODUCT_NOT_FOUND');
    }
    return product.toDTO();
  }

  return {
    listProducts,
    getProductById,
    createProduct,
    updateProduct,
    softDeleteProduct,
  };
}
