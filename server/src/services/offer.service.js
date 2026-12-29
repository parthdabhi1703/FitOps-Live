import { ORDER_STATUSES } from '../constants/index.js';
import { Offer } from '../models/Offer.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { ApiError } from '../utils/ApiError.js';

function isOfferWithinDates(offer, now) {
  if (offer.startsAt && new Date(offer.startsAt) > now) return false;
  if (offer.endsAt && new Date(offer.endsAt) < now) return false;
  return true;
}

function isProductEligible(offer, item) {
  const hasProdList = (offer.eligibleProductIds || []).length > 0;
  const hasCatList = (offer.eligibleCategories || []).length > 0;
  if (!hasProdList && !hasCatList) return true;
  if (hasProdList && offer.eligibleProductIds.some((id) => id.toString() === item.productId)) {
    return true;
  }
  if (hasCatList && offer.eligibleCategories.includes(String(item.category || '').toLowerCase())) {
    return true;
  }
  return false;
}

/**
 * Pure, deterministic single-offer evaluation over enriched line items:
 *   item = { productId, sku, name, category, unitPricePaise, qty, lineTotalPaise }
 *
 * B1G1 / BXGY rule (explicit & documented):
 *   groupSize = buyQty + freeQty
 *   freeUnits = Math.floor(qty / groupSize) * freeQty
 *   discount  = freeUnits * unitPricePaise
 *   Example (B1G1, buyQty=1, freeQty=1):
 *     qty 1 -> 0 free, qty 2 -> 1 free, qty 3 -> 1 free, qty 4 -> 2 free.
 */
export function evaluateSingleOffer(offer, lineItems) {
  const eligible = lineItems.filter((item) => isProductEligible(offer, item));
  if (eligible.length === 0) return null;

  const eligibleQty = eligible.reduce((s, i) => s + i.qty, 0);
  const eligibleSubtotal = eligible.reduce((s, i) => s + i.lineTotalPaise, 0);

  if (offer.type === 'bonus_trial') {
    return null; // Informational perk; handled by FitTrack bonus claim flow
  }

  if (offer.type === 'bogo' || offer.type === 'bxgy') {
    const buyQty = offer.type === 'bogo' ? 1 : Math.max(1, offer.buyQty || 1);
    const freeQty = offer.type === 'bogo' ? 1 : Math.max(1, offer.freeQty || 1);
    const groupSize = buyQty + freeQty;

    let discountPaise = 0;
    const freeItems = [];

    for (const item of eligible) {
      const freeUnits = Math.floor(item.qty / groupSize) * freeQty;
      if (freeUnits > 0) {
        const lineDiscount = freeUnits * item.unitPricePaise;
        discountPaise += lineDiscount;
        freeItems.push({
          productId: item.productId,
          sku: item.sku,
          name: item.name,
          freeUnits,
          discountPaise: lineDiscount,
        });
      }
    }

    if (discountPaise <= 0) return null;
    return {
      offerId: offer._id.toString(),
      code: offer.code,
      name: offer.name,
      type: offer.type,
      discountPaise,
      freeItems,
    };
  }

  if (eligibleQty < Math.max(1, offer.minQty || 1)) return null;

  let discountPaise = 0;
  if (offer.type === 'percent') {
    discountPaise = Math.round((eligibleSubtotal * Math.min(90, Math.max(0, offer.percentOff || 0))) / 100);
  } else if (offer.type === 'fixed') {
    discountPaise = Math.min(eligibleSubtotal, Math.max(0, offer.fixedOffPaise || 0));
  } else if (offer.type === 'bundle') {
    if (offer.percentOff > 0) {
      discountPaise = Math.round((eligibleSubtotal * offer.percentOff) / 100);
    } else if (offer.fixedOffPaise > 0) {
      discountPaise = Math.min(eligibleSubtotal, offer.fixedOffPaise);
    }
  }

  if (discountPaise <= 0) return null;
  return {
    offerId: offer._id.toString(),
    code: offer.code,
    name: offer.name,
    type: offer.type,
    discountPaise,
    freeItems: [],
  };
}

export function createOfferService() {
  async function listActiveOffers() {
    const now = new Date();
    const docs = await Offer.find({ isActive: true }).sort({ priority: -1, createdAt: -1 });
    return docs.filter((o) => isOfferWithinDates(o, now)).map((o) => o.toDTO());
  }

  async function listAllOffers() {
    const docs = await Offer.find({}).sort({ priority: -1, createdAt: -1 });
    return docs.map((o) => o.toDTO());
  }

  async function createOffer(payload) {
    const exists = await Offer.findOne({ code: payload.code });
    if (exists) {
      throw ApiError.conflict(`Offer code ${payload.code} already exists`, undefined, 'OFFER_CODE_EXISTS');
    }
    const doc = await Offer.create(payload);
    return doc.toDTO();
  }

  async function updateOffer(id, payload) {
    const doc = await Offer.findByIdAndUpdate(
      id,
      { $set: payload },
      { new: true, runValidators: true }
    );
    if (!doc) throw ApiError.notFound('Offer not found', 'OFFER_NOT_FOUND');
    return doc.toDTO();
  }

  async function deleteOffer(id) {
    const doc = await Offer.findByIdAndDelete(id);
    if (!doc) throw ApiError.notFound('Offer not found', 'OFFER_NOT_FOUND');
    return { deleted: true, id };
  }

  async function evaluateForLineItems(lineItems, userId = null) {
    const now = new Date();
    const activeDocs = await Offer.find({ isActive: true }).sort({ priority: -1, createdAt: -1 });

    let customerUsageMap = new Map();
    if (userId && activeDocs.some((o) => o.perCustomerLimit)) {
      const counts = await Order.aggregate([
        {
          $match: {
            customerId: userId,
            status: { $ne: ORDER_STATUSES.CANCELLED },
            'appliedOffers.offerId': { $exists: true },
          },
        },
        { $unwind: '$appliedOffers' },
        { $group: { _id: '$appliedOffers.offerId', count: { $sum: 1 } } },
      ]);
      customerUsageMap = new Map(counts.map((c) => [String(c._id), c.count]));
    }

    const appliedOffers = [];
    let promoDiscountPaise = 0;
    let nonStackableApplied = false;

    for (const offer of activeDocs) {
      if (!isOfferWithinDates(offer, now)) continue;
      if (offer.usageLimit !== null && offer.usedCount >= offer.usageLimit) continue;
      if (offer.perCustomerLimit !== null && userId) {
        const usedByCust = customerUsageMap.get(offer._id.toString()) || 0;
        if (usedByCust >= offer.perCustomerLimit) continue;
      }

      if (nonStackableApplied && !offer.stackable) continue;

      const match = evaluateSingleOffer(offer, lineItems);
      if (!match) continue;

      appliedOffers.push(match);
      promoDiscountPaise += match.discountPaise;
      if (!offer.stackable) {
        nonStackableApplied = true;
      }
    }

    const subtotalPaise = lineItems.reduce((s, i) => s + i.lineTotalPaise, 0);
    promoDiscountPaise = Math.min(promoDiscountPaise, subtotalPaise);

    return {
      promoDiscountPaise,
      appliedOffers,
    };
  }

  async function evaluatePublicCart(items, user = null) {
    const merged = new Map();
    for (const item of items) {
      merged.set(item.productId, (merged.get(item.productId) || 0) + item.qty);
    }
    const ids = Array.from(merged.keys());
    const products = await Product.find({ _id: { $in: ids }, isActive: true }).lean();
    const productMap = new Map(products.map((p) => [p._id.toString(), p]));

    const lineItems = [];
    for (const [productId, qty] of merged.entries()) {
      const p = productMap.get(productId);
      if (!p) continue;
      lineItems.push({
        productId,
        sku: p.sku,
        name: p.name,
        category: p.category,
        unitPricePaise: p.pricePaise,
        qty,
        lineTotalPaise: p.pricePaise * qty,
      });
    }

    return evaluateForLineItems(lineItems, user ? user._id : null);
  }

  return {
    listActiveOffers,
    listAllOffers,
    createOffer,
    updateOffer,
    deleteOffer,
    evaluateForLineItems,
    evaluatePublicCart,
  };
}
