import mongoose from 'mongoose';

const fitnessActivitySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['weight', 'workout', 'activity', 'goal'],
      required: true,
      index: true,
    },
    recordedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    weightKg: {
      type: Number,
      min: 15,
      max: 350,
      default: null,
    },
    heightCm: {
      type: Number,
      min: 80,
      max: 260,
      default: null,
    },
    bmi: {
      type: Number,
      default: null,
    },
    exercise: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    sets: {
      type: Number,
      min: 0,
      max: 50,
      default: null,
    },
    reps: {
      type: Number,
      min: 0,
      max: 500,
      default: null,
    },
    durationMinutes: {
      type: Number,
      min: 0,
      max: 600,
      default: null,
    },
    targetWeightKg: {
      type: Number,
      min: 15,
      max: 350,
      default: null,
    },
    weeklyWorkoutTarget: {
      type: Number,
      min: 1,
      max: 21,
      default: null,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

fitnessActivitySchema.index({ userId: 1, recordedAt: -1 });

fitnessActivitySchema.methods.toDTO = function toDTO() {
  return {
    id: this._id.toString(),
    type: this.type,
    recordedAt: this.recordedAt,
    weightKg: this.weightKg,
    heightCm: this.heightCm,
    bmi: this.bmi,
    exercise: this.exercise,
    sets: this.sets,
    reps: this.reps,
    durationMinutes: this.durationMinutes,
    targetWeightKg: this.targetWeightKg,
    weeklyWorkoutTarget: this.weeklyWorkoutTarget,
    notes: this.notes,
    updatedAt: this.updatedAt,
  };
};

export const FitnessActivity = mongoose.model('FitnessActivity', fitnessActivitySchema);
