import { HEALTH_CHECKUP_STATUSES } from '../constants/index.js';
import { HealthProfile } from '../models/HealthProfile.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

/**
 * Computes BMI and applies adult screening categories ONLY for ages >= 18.
 * Never applies adult cutoffs to minors.
 */
export function calculateBmiScreening({ age, heightCm, weightKg }) {
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  const isAdult = age >= 18;

  if (!isAdult) {
    return { bmi, isAdult: false, bmiCategory: 'minor_not_assessed' };
  }

  let bmiCategory = 'normal';
  if (bmi < 18.5) bmiCategory = 'underweight';
  else if (bmi < 25) bmiCategory = 'normal';
  else if (bmi < 30) bmiCategory = 'overweight';
  else bmiCategory = 'obesity';

  return { bmi, isAdult: true, bmiCategory };
}

export function createHealthProfileService() {
  async function getMine(user) {
    const profile = await HealthProfile.findOne({ userId: user._id });
    return profile ? profile.toDTO() : null;
  }

  async function upsertMine(user, payload) {
    if (payload.consentGiven !== true) {
      throw ApiError.unprocessable('Explicit consent is required to store health information');
    }
    const screening = calculateBmiScreening(payload);
    const profile = await HealthProfile.findOneAndUpdate(
      { userId: user._id },
      {
        $set: {
          age: payload.age,
          heightCm: payload.heightCm,
          weightKg: payload.weightKg,
          sex: payload.sex || 'unspecified',
          fitnessGoal: payload.fitnessGoal || 'general_fitness',
          bmi: screening.bmi,
          isAdult: screening.isAdult,
          bmiCategory: screening.bmiCategory,
          consentGiven: true,
          consentAt: new Date(),
        },
      },
      { upsert: true, new: true, runValidators: true }
    );

    await User.updateOne(
      { _id: user._id },
      { $set: { healthCheckupStatus: HEALTH_CHECKUP_STATUSES.COMPLETED } }
    );

    return profile.toDTO();
  }

  async function deleteMine(user) {
    await HealthProfile.deleteOne({ userId: user._id });
    await User.updateOne(
      { _id: user._id },
      { $set: { healthCheckupStatus: HEALTH_CHECKUP_STATUSES.SKIPPED } }
    );
    return { deleted: true };
  }

  // Admin privacy-safe consent audit listing (never returns raw measurements/BMI)
  async function listConsentAudits() {
    const docs = await HealthProfile.find({})
      .populate('userId', 'name email')
      .sort({ updatedAt: -1 })
      .limit(100);
    return docs.map((d) => d.toConsentAuditDTO());
  }

  async function deleteByAdmin(userId) {
    const res = await HealthProfile.deleteOne({ userId });
    await User.updateOne(
      { _id: userId },
      { $set: { healthCheckupStatus: HEALTH_CHECKUP_STATUSES.SKIPPED } }
    );
    return { deleted: res.deletedCount > 0 };
  }

  return {
    getMine,
    upsertMine,
    deleteMine,
    listConsentAudits,
    deleteByAdmin,
  };
}
