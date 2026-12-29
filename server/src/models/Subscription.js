import mongoose from 'mongoose';

const subscriptionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    planCode: {
      type: String,
      enum: ['trial_7d', 'supplement_bonus_30d', 'monthly', 'six_months', 'twelve_months'],
      required: true,
    },
    status: {
      type: String,
      enum: ['trial', 'active', 'cancelled', 'expired'],
      required: true,
      index: true,
    },
    pricePaise: {
      type: Number,
      required: true,
      min: 0,
    },
    regularPricePaise: {
      type: Number,
      required: true,
      min: 0,
    },
    savingsPaise: {
      type: Number,
      default: 0,
      min: 0,
    },
    paymentMode: {
      type: String,
      enum: ['free_trial', 'bonus_supplement_trial', 'simulated_test'],
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['free', 'simulated_paid'],
      required: true,
    },
    autoRenew: {
      type: Boolean,
      default: false,
    },
    qualifyingOrderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },
    startedAt: {
      type: Date,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: true,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

subscriptionSchema.index({ userId: 1, expiresAt: -1 });

subscriptionSchema.methods.toDTO = function toDTO() {
  const populatedUser =
    this.userId && typeof this.userId === 'object' && this.userId.email
      ? {
          id: this.userId._id.toString(),
          name: this.userId.name,
          email: this.userId.email,
        }
      : undefined;

  const isExpired = this.expiresAt <= new Date() && (this.status === 'active' || this.status === 'trial');
  const effectiveStatus = isExpired ? 'expired' : this.status;

  return {
    id: this._id.toString(),
    userId: populatedUser ? populatedUser.id : this.userId.toString(),
    ...(populatedUser ? { user: populatedUser } : {}),
    planCode: this.planCode,
    status: effectiveStatus,
    pricePaise: this.pricePaise,
    regularPricePaise: this.regularPricePaise,
    savingsPaise: this.savingsPaise,
    paymentMode: this.paymentMode,
    paymentStatus: this.paymentStatus,
    autoRenew: this.autoRenew,
    qualifyingOrderId: this.qualifyingOrderId ? this.qualifyingOrderId.toString() : null,
    startedAt: this.startedAt,
    expiresAt: this.expiresAt,
    cancelledAt: this.cancelledAt,
    createdAt: this.createdAt,
  };
};

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
