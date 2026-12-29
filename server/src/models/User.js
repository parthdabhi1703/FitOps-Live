import mongoose from 'mongoose';
import {
  HEALTH_CHECKUP_STATUSES,
  LANGUAGES,
  ONBOARDING_STATUSES,
  ROLES,
} from '../constants/index.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      default: ROLES.CUSTOMER,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: 20,
      default: '',
    },
    onboardingStatus: {
      type: String,
      enum: Object.values(ONBOARDING_STATUSES),
      default: ONBOARDING_STATUSES.PENDING,
      index: true,
    },
    onboardingNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    preferredLanguage: {
      type: String,
      enum: LANGUAGES,
      default: 'en',
    },
    healthCheckupStatus: {
      type: String,
      enum: Object.values(HEALTH_CHECKUP_STATUSES),
      default: HEALTH_CHECKUP_STATUSES.PENDING,
    },
    freeTrialUsed: {
      type: Boolean,
      default: false,
    },
    bonusSupplementTrialUsed: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

userSchema.methods.toSafeJSON = function toSafeJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    email: this.email,
    role: this.role,
    phone: this.phone,
    onboardingStatus: this.onboardingStatus,
    onboardingNotes: this.onboardingNotes,
    preferredLanguage: this.preferredLanguage || 'en',
    healthCheckupStatus: this.healthCheckupStatus || HEALTH_CHECKUP_STATUSES.PENDING,
    freeTrialUsed: Boolean(this.freeTrialUsed),
    bonusSupplementTrialUsed: Boolean(this.bonusSupplementTrialUsed),
    isActive: this.isActive,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

export const User = mongoose.model('User', userSchema);
