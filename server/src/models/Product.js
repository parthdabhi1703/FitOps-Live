import mongoose from 'mongoose';

const productSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      maxlength: 40,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 140,
      index: true,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 60,
      index: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    pricePaise: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'pricePaise must be an integer',
      },
    },
    mrpPaise: {
      type: Number,
      min: 0,
      default: null,
      validate: {
        validator: (val) => val === null || val === undefined || Number.isInteger(val),
        message: 'mrpPaise must be an integer',
      },
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
      validate: {
        validator: Number.isInteger,
        message: 'stock must be an integer',
      },
    },
    imageUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({ isActive: 1, category: 1, pricePaise: 1 });

productSchema.methods.toDTO = function toDTO() {
  const effectiveMrpPaise =
    typeof this.mrpPaise === 'number' && this.mrpPaise >= this.pricePaise
      ? this.mrpPaise
      : this.pricePaise;
  const savingsPaise = Math.max(0, effectiveMrpPaise - this.pricePaise);
  const discountPercent =
    effectiveMrpPaise > 0 && savingsPaise > 0
      ? Math.round((savingsPaise / effectiveMrpPaise) * 100)
      : 0;

  return {
    id: this._id.toString(),
    sku: this.sku,
    name: this.name,
    category: this.category,
    description: this.description,
    pricePaise: this.pricePaise,
    priceInr: Number((this.pricePaise / 100).toFixed(2)),
    mrpPaise: effectiveMrpPaise,
    mrpInr: Number((effectiveMrpPaise / 100).toFixed(2)),
    savingsPaise,
    savingsInr: Number((savingsPaise / 100).toFixed(2)),
    discountPercent,
    stock: this.stock,
    imageUrl: this.imageUrl,
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const Product = mongoose.model('Product', productSchema);
