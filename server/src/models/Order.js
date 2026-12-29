import mongoose from 'mongoose';
import { ORDER_STATUSES } from '../constants/index.js';

const orderItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    sku: { type: String, required: true },
    name: { type: String, required: true },
    unitPricePaise: { type: Number, required: true, min: 0 },
    qty: { type: Number, required: true, min: 1 },
    lineTotalPaise: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(ORDER_STATUSES),
      required: true,
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    note: { type: String, trim: true, maxlength: 300, default: '' },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const shippingAddressSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    line1: { type: String, required: true, trim: true, maxlength: 200 },
    line2: { type: String, trim: true, maxlength: 200, default: '' },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    state: { type: String, required: true, trim: true, maxlength: 80 },
    postalCode: { type: String, required: true, trim: true, maxlength: 16 },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (items) => Array.isArray(items) && items.length > 0,
        message: 'Order must contain at least one item',
      },
    },
    subtotalPaise: { type: Number, required: true, min: 0 },
    mrpSubtotalPaise: { type: Number, default: 0, min: 0 },
    productDiscountPaise: { type: Number, default: 0, min: 0 },
    promoDiscountPaise: { type: Number, default: 0, min: 0 },
    appliedOffers: {
      type: [
        new mongoose.Schema(
          {
            offerId: { type: String, required: true },
            code: { type: String, required: true },
            name: { type: String, required: true },
            type: { type: String, required: true },
            discountPaise: { type: Number, required: true, min: 0 },
            freeItems: {
              type: [
                new mongoose.Schema(
                  {
                    productId: { type: String },
                    sku: { type: String },
                    name: { type: String },
                    freeUnits: { type: Number },
                    discountPaise: { type: Number },
                  },
                  { _id: false }
                ),
              ],
              default: [],
            },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    taxPaise: { type: Number, required: true, min: 0 },
    shippingPaise: { type: Number, required: true, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: Object.values(ORDER_STATUSES),
      default: ORDER_STATUSES.PENDING,
      index: true,
    },
    paymentMode: {
      type: String,
      enum: ['demo_cod', 'simulated', 'razorpay_test', 'razorpay_live'],
      default: 'demo_cod',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'failed', 'refunded'],
      default: 'pending',
    },
    razorpayOrderId: {
      type: String,
      default: null,
      index: true,
    },
    razorpayPaymentId: {
      type: String,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    paymentWebhookEvents: {
      type: [String],
      default: [],
      select: false,
    },
    shippingAddress: {
      type: shippingAddressSchema,
      required: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

orderSchema.index({ customerId: 1, createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

orderSchema.methods.toDTO = function toDTO() {
  const populatedCustomer =
    this.customerId && typeof this.customerId === 'object' && this.customerId.email
      ? {
          id: this.customerId._id.toString(),
          name: this.customerId.name,
          email: this.customerId.email,
          phone: this.customerId.phone,
        }
      : undefined;

  return {
    id: this._id.toString(),
    orderNumber: this.orderNumber,
    customerId: populatedCustomer ? populatedCustomer.id : this.customerId.toString(),
    ...(populatedCustomer ? { customer: populatedCustomer } : {}),
    items: this.items.map((item) => ({
      productId: item.productId.toString(),
      sku: item.sku,
      name: item.name,
      unitPricePaise: item.unitPricePaise,
      qty: item.qty,
      lineTotalPaise: item.lineTotalPaise,
    })),
    subtotalPaise: this.subtotalPaise,
    mrpSubtotalPaise: this.mrpSubtotalPaise || this.subtotalPaise,
    productDiscountPaise: this.productDiscountPaise || 0,
    promoDiscountPaise: this.promoDiscountPaise || 0,
    appliedOffers: this.appliedOffers || [],
    taxPaise: this.taxPaise,
    shippingPaise: this.shippingPaise,
    totalPaise: this.totalPaise,
    totalInr: Number((this.totalPaise / 100).toFixed(2)),
    status: this.status,
    paymentMode: this.paymentMode || 'demo_cod',
    paymentStatus: this.paymentStatus || 'pending',
    razorpayOrderId: this.razorpayOrderId || null,
    razorpayPaymentId: this.razorpayPaymentId || null,
    paidAt: this.paidAt || null,
    shippingAddress: this.shippingAddress,
    statusHistory: this.statusHistory.map((entry) => ({
      status: entry.status,
      changedBy: entry.changedBy?.toString(),
      note: entry.note,
      at: entry.at,
    })),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Order = mongoose.model('Order', orderSchema);
