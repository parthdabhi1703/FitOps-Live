import mongoose from 'mongoose';

export const DEFAULT_PROMO_MESSAGES = [
  'Try FitTrack Pro - 7 Days Free Trial!',
  'Buy a qualifying supplement and unlock 30 Days of FitTrack Pro FREE!',
  'Track your fitness journey with FitTrack Pro.',
];

const promotionSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      required: true,
      unique: true,
      default: 'top_banner',
    },
    enabled: {
      type: Boolean,
      default: true,
    },
    messages: {
      type: [String],
      default: DEFAULT_PROMO_MESSAGES,
    },
    linkUrl: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '/fitness-tracker',
    },
    speedSeconds: {
      type: Number,
      min: 8,
      max: 90,
      default: 26,
    },
  },
  {
    timestamps: true,
  }
);

export const Promotion = mongoose.model('Promotion', promotionSchema);
