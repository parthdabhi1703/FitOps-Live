import mongoose from 'mongoose';

export const OFFER_TYPES = Object.freeze([
  'bogo',
  'bxgy',
  'percent',
  'fixed',
  'bundle',
  'bonus_trial',
]);

const offerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    type: {
      type: String,
      enum: OFFER_TYPES,
      required: true,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    eligibleProductIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }],
      default: [],
    },
    eligibleCategories: {
      type: [{ type: String, lowercase: true, trim: true }],
      default: [],
    },
    minQty: {
      type: Number,
      default: 1,
      min: 1,
    },
    buyQty: {
      type: Number,
      default: 1,
      min: 1,
    },
    freeQty: {
      type: Number,
      default: 1,
      min: 0,
    },
    percentOff: {
      type: Number,
      default: 0,
      min: 0,
      max: 90,
    },
    fixedOffPaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    startsAt: {
      type: Date,
      default: null,
    },
    endsAt: {
      type: Date,
      default: null,
    },
    usageLimit: {
      type: Number,
      default: null,
      min: 1,
    },
    usedCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    perCustomerLimit: {
      type: Number,
      default: null,
      min: 1,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    priority: {
      type: Number,
      default: 10,
    },
    stackable: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

offerSchema.index({ isActive: 1, priority: -1 });

offerSchema.methods.toDTO = function toDTO() {
  return {
    id: this._id.toString(),
    name: this.name,
    code: this.code,
    type: this.type,
    description: this.description,
    eligibleProductIds: (this.eligibleProductIds || []).map((id) => id.toString()),
    eligibleCategories: this.eligibleCategories || [],
    minQty: this.minQty,
    buyQty: this.buyQty,
    freeQty: this.freeQty,
    percentOff: this.percentOff,
    fixedOffPaise: this.fixedOffPaise,
    startsAt: this.startsAt,
    endsAt: this.endsAt,
    usageLimit: this.usageLimit,
    usedCount: this.usedCount,
    perCustomerLimit: this.perCustomerLimit,
    isActive: this.isActive,
    priority: this.priority,
    stackable: this.stackable,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Offer = mongoose.model('Offer', offerSchema);
