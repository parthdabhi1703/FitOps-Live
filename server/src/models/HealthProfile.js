import mongoose from 'mongoose';
import { FITNESS_GOALS } from '../constants/index.js';

const healthProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    age: {
      type: Number,
      required: true,
      min: 5,
      max: 120,
    },
    heightCm: {
      type: Number,
      required: true,
      min: 80,
      max: 260,
    },
    weightKg: {
      type: Number,
      required: true,
      min: 15,
      max: 350,
    },
    sex: {
      type: String,
      enum: ['unspecified', 'female', 'male', 'other'],
      default: 'unspecified',
    },
    fitnessGoal: {
      type: String,
      enum: FITNESS_GOALS,
      default: 'general_fitness',
    },
    bmi: {
      type: Number,
      required: true,
    },
    isAdult: {
      type: Boolean,
      required: true,
    },
    bmiCategory: {
      type: String,
      enum: ['underweight', 'normal', 'overweight', 'obesity', 'minor_not_assessed'],
      required: true,
    },
    consentGiven: {
      type: Boolean,
      required: true,
    },
    consentAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

healthProfileSchema.methods.toDTO = function toDTO() {
  return {
    id: this._id.toString(),
    userId: this.userId.toString(),
    age: this.age,
    heightCm: this.heightCm,
    weightKg: this.weightKg,
    sex: this.sex,
    fitnessGoal: this.fitnessGoal,
    bmi: this.bmi,
    isAdult: this.isAdult,
    bmiCategory: this.bmiCategory,
    consentGiven: this.consentGiven,
    consentAt: this.consentAt,
    disclaimer:
      'BMI is a basic screening measure, not a medical diagnosis. Adult BMI ranges apply only to ages 18 and above.',
    updatedAt: this.updatedAt,
  };
};

// Minimal privacy-safe admin audit record (omits raw age/height/weight/BMI)
healthProfileSchema.methods.toConsentAuditDTO = function toConsentAuditDTO() {
  const populated =
    this.userId && typeof this.userId === 'object' && this.userId.email
      ? {
          id: this.userId._id.toString(),
          name: this.userId.name,
          email: this.userId.email,
        }
      : { id: this.userId.toString() };

  return {
    id: this._id.toString(),
    user: populated,
    consentGiven: this.consentGiven,
    consentAt: this.consentAt,
    isAdult: this.isAdult,
    fitnessGoal: this.fitnessGoal,
    updatedAt: this.updatedAt,
  };
};

export const HealthProfile = mongoose.model('HealthProfile', healthProfileSchema);
