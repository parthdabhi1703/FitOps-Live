import { ORDER_STATUSES } from '../constants/index.js';
import { FitnessActivity } from '../models/FitnessActivity.js';
import { Order } from '../models/Order.js';
import { Product } from '../models/Product.js';
import { Subscription } from '../models/Subscription.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHLY_BASE_PAISE = 9900; // ₹99/month reference comparison price

function toDateKey(dateValue) {
  const d = new Date(dateValue);
  return d.toISOString().slice(0, 10);
}

/**
 * Computes deduplicated daily streaks, weekly active days, calendar map,
 * weekly frequency/duration buckets, and real achievements strictly from DB logs.
 */
export function computeGamificationStats(dtos, nowDate = new Date()) {
  const todayKey = toDateKey(nowDate);
  const yesterdayKey = toDateKey(new Date(nowDate.getTime() - DAY_MS));
  const activeDaySet = new Set();
  const dailyMap = {};

  for (const a of dtos) {
    // Goals do not count as daily workout/activity streak days
    if (a.type === 'goal') continue;
    const key = toDateKey(a.recordedAt);
    activeDaySet.add(key);

    if (!dailyMap[key]) {
      dailyMap[key] = {
        date: key,
        count: 0,
        workoutCount: 0,
        weightCount: 0,
        durationMinutes: 0,
      };
    }
    dailyMap[key].count += 1;
    if (a.type === 'workout' || a.type === 'activity') {
      dailyMap[key].workoutCount += 1;
      dailyMap[key].durationMinutes += a.durationMinutes || 0;
    }
    if (a.type === 'weight') {
      dailyMap[key].weightCount += 1;
    }
  }

  const sortedDays = Array.from(activeDaySet).sort();

  // Longest streak across all deduplicated active days
  let longestStreak = 0;
  let running = 0;
  let prevMs = null;
  for (const dayKey of sortedDays) {
    const ms = Date.parse(`${dayKey}T00:00:00Z`);
    if (prevMs !== null && ms - prevMs === DAY_MS) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
    prevMs = ms;
  }

  // Current streak (active today or yesterday keeps streak alive)
  let currentStreak = 0;
  if (activeDaySet.has(todayKey) || activeDaySet.has(yesterdayKey)) {
    let cursorMs = Date.parse(
      `${activeDaySet.has(todayKey) ? todayKey : yesterdayKey}T00:00:00Z`
    );
    while (activeDaySet.has(toDateKey(cursorMs))) {
      currentStreak += 1;
      cursorMs -= DAY_MS;
    }
  }

  // Weekly active days (last 7 calendar days including today)
  let weeklyActiveDays = 0;
  for (let i = 0; i < 7; i += 1) {
    if (activeDaySet.has(toDateKey(nowDate.getTime() - i * DAY_MS))) {
      weeklyActiveDays += 1;
    }
  }

  const totalWorkouts = dtos.filter(
    (a) => a.type === 'workout' || a.type === 'activity'
  ).length;

  // Weekly frequency & duration for last 4 rolling weeks
  const weeklyChart = [];
  for (let w = 3; w >= 0; w -= 1) {
    const endMs = nowDate.getTime() - w * 7 * DAY_MS;
    const startMs = endMs - 6 * DAY_MS;
    const bucket = dtos.filter((a) => {
      if (a.type !== 'workout' && a.type !== 'activity') return false;
      const t = new Date(a.recordedAt).getTime();
      return t >= startMs - DAY_MS * 0.5 && t <= endMs + DAY_MS * 0.5;
    });
    weeklyChart.push({
      label: w === 0 ? 'This wk' : `${w}w ago`,
      workouts: bucket.length,
      durationMinutes: bucket.reduce((sum, a) => sum + (a.durationMinutes || 0), 0),
    });
  }

  // Real earned achievements based strictly on actual qualifying logs
  const achievements = [
    {
      id: 'first_workout',
      title: 'First Workout',
      description: 'Log your first workout or activity',
      unlocked: totalWorkouts >= 1,
      progress: `${Math.min(totalWorkouts, 1)}/1`,
    },
    {
      id: 'streak_3',
      title: '3-Day Streak',
      description: 'Stay active for 3 consecutive days',
      unlocked: longestStreak >= 3,
      progress: `${Math.min(longestStreak, 3)}/3`,
    },
    {
      id: 'streak_7',
      title: '7-Day Streak',
      description: 'Stay active for 7 consecutive days',
      unlocked: longestStreak >= 7,
      progress: `${Math.min(longestStreak, 7)}/7`,
    },
    {
      id: 'streak_30',
      title: '30-Day Streak',
      description: 'Stay active for 30 consecutive days',
      unlocked: longestStreak >= 30,
      progress: `${Math.min(longestStreak, 30)}/30`,
    },
    {
      id: 'workouts_10',
      title: '10 Workouts',
      description: 'Complete 10 logged workout sessions',
      unlocked: totalWorkouts >= 10,
      progress: `${Math.min(totalWorkouts, 10)}/10`,
    },
    {
      id: 'workouts_25',
      title: '25 Workouts',
      description: 'Complete 25 logged workout sessions',
      unlocked: totalWorkouts >= 25,
      progress: `${Math.min(totalWorkouts, 25)}/25`,
    },
  ];

  return {
    streaks: {
      currentStreak,
      longestStreak,
      weeklyActiveDays,
      totalActiveDays: activeDaySet.size,
      totalWorkouts,
    },
    dailyActivityMap: dailyMap,
    weeklyChart,
    achievements,
  };
}

function computeSavings(pricePaise, months) {
  const regularPricePaise = MONTHLY_BASE_PAISE * months;
  const savingsPaise = Math.max(0, regularPricePaise - pricePaise);
  const savingsPercent =
    regularPricePaise > 0
      ? Number(((savingsPaise / regularPricePaise) * 100).toFixed(1))
      : 0;
  const effectiveMonthlyPaise = Math.round(pricePaise / months);
  return { regularPricePaise, savingsPaise, savingsPercent, effectiveMonthlyPaise };
}

export function buildFitnessPlans() {
  const sixM = computeSavings(39900, 6); // ₹399 vs ₹594 = ₹195 saved (32.8%)
  const twelveM = computeSavings(89900, 12); // ₹899 vs ₹1,188 = ₹289 saved (24.3%)

  return [
    {
      code: 'trial_7d',
      name: '7-Day Free Trial',
      durationDays: 7,
      months: 0,
      pricePaise: 0,
      regularPricePaise: 0,
      savingsPaise: 0,
      savingsPercent: 0,
      effectiveMonthlyPaise: 0,
      badge: 'New Users · Once Only',
      autoRenew: false,
      simulatedCheckout: false,
    },
    {
      code: 'monthly',
      name: 'Monthly',
      durationDays: 30,
      months: 1,
      pricePaise: MONTHLY_BASE_PAISE,
      regularPricePaise: MONTHLY_BASE_PAISE,
      savingsPaise: 0,
      savingsPercent: 0,
      effectiveMonthlyPaise: MONTHLY_BASE_PAISE,
      badge: 'Flexible',
      autoRenew: false,
      simulatedCheckout: true,
    },
    {
      code: 'six_months',
      name: '6 Months',
      durationDays: 180,
      months: 6,
      pricePaise: 39900,
      ...sixM,
      badge: 'Popular',
      autoRenew: false,
      simulatedCheckout: true,
    },
    {
      code: 'twelve_months',
      name: '12 Months',
      durationDays: 365,
      months: 12,
      pricePaise: 89900,
      ...twelveM,
      badge: 'Best Value',
      autoRenew: false,
      simulatedCheckout: true,
    },
  ];
}

const PLAN_MAP = Object.fromEntries(buildFitnessPlans().map((p) => [p.code, p]));

export function createFitnessService() {
  async function findQualifyingSupplementOrder(userId) {
    const supplementProducts = await Product.find({
      category: { $in: ['protein', 'supplements'] },
    })
      .select('_id')
      .lean();
    const productIds = supplementProducts.map((p) => p._id);
    if (productIds.length === 0) return null;

    return Order.findOne({
      customerId: userId,
      status: { $ne: ORDER_STATUSES.CANCELLED },
      'items.productId': { $in: productIds },
    })
      .sort({ createdAt: -1 })
      .select('_id orderNumber status createdAt');
  }

  async function getActiveSubscription(userId) {
    const now = new Date();
    return Subscription.findOne({
      userId,
      status: { $in: ['trial', 'active'] },
      expiresAt: { $gt: now },
    }).sort({ expiresAt: -1 });
  }

  async function getSubscriptionState(user) {
    const [activeDoc, historyDocs, qualifyingOrder] = await Promise.all([
      getActiveSubscription(user._id),
      Subscription.find({ userId: user._id }).sort({ createdAt: -1 }).limit(20),
      findQualifyingSupplementOrder(user._id),
    ]);

    return {
      hasActiveAccess: Boolean(activeDoc),
      activeSubscription: activeDoc ? activeDoc.toDTO() : null,
      freeTrialUsed: Boolean(user.freeTrialUsed),
      bonusSupplementTrialUsed: Boolean(user.bonusSupplementTrialUsed),
      supplementBonusEligible: Boolean(qualifyingOrder && !user.bonusSupplementTrialUsed),
      qualifyingOrderNumber: qualifyingOrder ? qualifyingOrder.orderNumber : null,
      history: historyDocs.map((d) => d.toDTO()),
    };
  }

  async function startFreeTrial(user) {
    const claimed = await User.findOneAndUpdate(
      { _id: user._id, freeTrialUsed: { $ne: true } },
      { $set: { freeTrialUsed: true } },
      { new: true }
    );
    if (!claimed) {
      throw ApiError.conflict(
        'You have already used your one-time 7-day free trial.',
        undefined,
        'TRIAL_ALREADY_USED'
      );
    }

    const active = await getActiveSubscription(user._id);
    const startBase = active ? new Date(active.expiresAt) : new Date();
    const expiresAt = new Date(startBase.getTime() + 7 * DAY_MS);

    const sub = await Subscription.create({
      userId: user._id,
      planCode: 'trial_7d',
      status: 'trial',
      pricePaise: 0,
      regularPricePaise: 0,
      savingsPaise: 0,
      paymentMode: 'free_trial',
      paymentStatus: 'free',
      autoRenew: false,
      startedAt: new Date(),
      expiresAt,
    });

    return { subscription: sub.toDTO() };
  }

  async function claimSupplementBonusTrial(user) {
    const qualifyingOrder = await findQualifyingSupplementOrder(user._id);
    if (!qualifyingOrder) {
      throw ApiError.badRequest(
        'No qualifying protein or supplement order found on your account.',
        undefined,
        'NO_QUALIFYING_ORDER'
      );
    }

    const claimed = await User.findOneAndUpdate(
      { _id: user._id, bonusSupplementTrialUsed: { $ne: true } },
      { $set: { bonusSupplementTrialUsed: true } },
      { new: true }
    );
    if (!claimed) {
      throw ApiError.conflict(
        'Your one-time 30-day supplement bonus trial has already been claimed.',
        undefined,
        'BONUS_TRIAL_ALREADY_USED'
      );
    }

    const active = await getActiveSubscription(user._id);
    const startBase = active ? new Date(active.expiresAt) : new Date();
    const expiresAt = new Date(startBase.getTime() + 30 * DAY_MS);

    const sub = await Subscription.create({
      userId: user._id,
      planCode: 'supplement_bonus_30d',
      status: 'trial',
      pricePaise: 0,
      regularPricePaise: MONTHLY_BASE_PAISE,
      savingsPaise: MONTHLY_BASE_PAISE,
      paymentMode: 'bonus_supplement_trial',
      paymentStatus: 'free',
      autoRenew: false,
      qualifyingOrderId: qualifyingOrder._id,
      startedAt: new Date(),
      expiresAt,
    });

    return {
      subscription: sub.toDTO(),
      qualifyingOrderNumber: qualifyingOrder.orderNumber,
    };
  }

  async function subscribeSimulated(user, { planCode }) {
    const plan = PLAN_MAP[planCode];
    if (!plan || plan.code === 'trial_7d') {
      throw ApiError.badRequest('Invalid paid plan selected', undefined, 'INVALID_PLAN');
    }

    const active = await getActiveSubscription(user._id);
    const startBase = active ? new Date(active.expiresAt) : new Date();
    const expiresAt = new Date(startBase.getTime() + plan.durationDays * DAY_MS);

    const sub = await Subscription.create({
      userId: user._id,
      planCode: plan.code,
      status: 'active',
      pricePaise: plan.pricePaise,
      regularPricePaise: plan.regularPricePaise,
      savingsPaise: plan.savingsPaise,
      paymentMode: 'simulated_test',
      paymentStatus: 'simulated_paid',
      autoRenew: false,
      startedAt: new Date(),
      expiresAt,
    });

    return {
      subscription: sub.toDTO(),
      notice:
        'Simulated/test checkout completed. No real payment was processed and auto-renewal is disabled.',
    };
  }

  async function cancelActive(user) {
    const active = await getActiveSubscription(user._id);
    if (!active) {
      throw ApiError.notFound('No active subscription found to cancel', 'NO_ACTIVE_SUBSCRIPTION');
    }
    active.status = 'cancelled';
    active.cancelledAt = new Date();
    active.autoRenew = false;
    await active.save();
    return { subscription: active.toDTO() };
  }

  async function logActivity(user, payload) {
    const active = await getActiveSubscription(user._id);
    if (!active) {
      throw ApiError.forbidden(
        'An active FitTrack Pro trial or membership is required to log fitness activities.',
        'SUBSCRIPTION_REQUIRED'
      );
    }

    let bmi = null;
    if (payload.weightKg && payload.heightCm) {
      const hm = payload.heightCm / 100;
      bmi = Number((payload.weightKg / (hm * hm)).toFixed(1));
    }

    const doc = await FitnessActivity.create({
      userId: user._id,
      type: payload.type,
      recordedAt: payload.recordedAt || new Date(),
      weightKg: payload.weightKg ?? null,
      heightCm: payload.heightCm ?? null,
      bmi,
      exercise: payload.exercise || '',
      sets: payload.sets ?? null,
      reps: payload.reps ?? null,
      durationMinutes: payload.durationMinutes ?? null,
      targetWeightKg: payload.targetWeightKg ?? null,
      weeklyWorkoutTarget: payload.weeklyWorkoutTarget ?? null,
      notes: payload.notes || '',
    });

    return { activity: doc.toDTO() };
  }

  async function updateActivity(user, activityId, payload) {
    const existing = await FitnessActivity.findById(activityId);
    if (!existing) {
      throw ApiError.notFound('Fitness activity log not found', 'ACTIVITY_NOT_FOUND');
    }
    if (existing.userId.toString() !== user._id.toString()) {
      throw ApiError.forbidden('You can only edit your own fitness activity logs');
    }

    const nextWeight =
      payload.weightKg !== undefined ? payload.weightKg : existing.weightKg;
    const nextHeight =
      payload.heightCm !== undefined ? payload.heightCm : existing.heightCm;
    let nextBmi = existing.bmi;
    if (nextWeight && nextHeight) {
      const hm = nextHeight / 100;
      nextBmi = Number((nextWeight / (hm * hm)).toFixed(1));
    } else if (payload.weightKg === null || payload.heightCm === null) {
      nextBmi = null;
    }

    const updated = await FitnessActivity.findOneAndUpdate(
      { _id: activityId, userId: user._id },
      { $set: { ...payload, bmi: nextBmi } },
      { new: true, runValidators: true }
    );

    return { activity: updated.toDTO() };
  }

  async function deleteActivity(user, activityId) {
    const existing = await FitnessActivity.findById(activityId);
    if (!existing) {
      throw ApiError.notFound('Fitness activity log not found', 'ACTIVITY_NOT_FOUND');
    }
    if (existing.userId.toString() !== user._id.toString()) {
      throw ApiError.forbidden('You can only delete your own fitness activity logs');
    }

    await FitnessActivity.deleteOne({ _id: activityId, userId: user._id });
    return { deleted: true, id: activityId };
  }

  async function getProgress(user) {
    const now = new Date();
    const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
    const monthAgo = new Date(now.getTime() - 30 * DAY_MS);

    const [activities, subscriptionState] = await Promise.all([
      FitnessActivity.find({ userId: user._id }).sort({ recordedAt: -1 }).limit(365),
      getSubscriptionState(user),
    ]);

    const dtos = activities.map((a) => a.toDTO());
    const weights = dtos.filter((a) => typeof a.weightKg === 'number');
    const bmiEntries = dtos.filter((a) => typeof a.bmi === 'number');
    const goals = dtos.filter((a) => a.type === 'goal');
    const weeklyWorkouts = dtos.filter(
      (a) => (a.type === 'workout' || a.type === 'activity') && new Date(a.recordedAt) >= weekAgo
    );
    const monthlyWorkouts = dtos.filter(
      (a) => (a.type === 'workout' || a.type === 'activity') && new Date(a.recordedAt) >= monthAgo
    );

    const gamification = computeGamificationStats(dtos, now);

    return {
      ...subscriptionState,
      ...gamification,
      latestWeightKg: weights[0]?.weightKg ?? null,
      latestBmi: bmiEntries[0]?.bmi ?? null,
      latestGoal: goals[0] ?? null,
      weeklySummary: {
        sessions: weeklyWorkouts.length,
        totalMinutes: weeklyWorkouts.reduce((s, a) => s + (a.durationMinutes || 0), 0),
      },
      monthlySummary: {
        sessions: monthlyWorkouts.length,
        totalMinutes: monthlyWorkouts.reduce((s, a) => s + (a.durationMinutes || 0), 0),
      },
      weightHistory: weights.slice(0, 14).reverse(),
      bmiHistory: bmiEntries.slice(0, 14).reverse(),
      activities: dtos.slice(0, 60),
    };
  }

  async function getAdminOverview() {
    const now = new Date();
    const [activePaid, activeTrials, expiredCount, cancelledCount, totalUsers, bonusUsedCount] =
      await Promise.all([
        Subscription.countDocuments({ status: 'active', expiresAt: { $gt: now } }),
        Subscription.countDocuments({ status: 'trial', expiresAt: { $gt: now } }),
        Subscription.countDocuments({
          $or: [
            { status: 'expired' },
            { status: { $in: ['active', 'trial'] }, expiresAt: { $lte: now } },
          ],
        }),
        Subscription.countDocuments({ status: 'cancelled' }),
        User.countDocuments({ role: 'customer' }),
        User.countDocuments({ role: 'customer', bonusSupplementTrialUsed: true }),
      ]);

    const supplementProducts = await Product.find({
      category: { $in: ['protein', 'supplements'] },
    })
      .select('_id')
      .lean();
    const productIds = supplementProducts.map((p) => p._id);
    const eligibleUsersAgg =
      productIds.length > 0
        ? await Order.distinct('customerId', {
            status: { $ne: ORDER_STATUSES.CANCELLED },
            'items.productId': { $in: productIds },
          })
        : [];

    const bonusEligibleNotClaimed = await User.countDocuments({
      _id: { $in: eligibleUsersAgg },
      role: 'customer',
      bonusSupplementTrialUsed: { $ne: true },
    });

    return {
      activeSubscriptions: activePaid,
      trialUsers: activeTrials,
      expiredMemberships: expiredCount,
      cancelledMemberships: cancelledCount,
      totalCustomers: totalUsers,
      bonusTrialClaimed: bonusUsedCount,
      bonusTrialEligible: bonusEligibleNotClaimed,
    };
  }

  async function listAdminSubscriptions() {
    const docs = await Subscription.find({})
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);
    return docs.map((d) => d.toDTO());
  }

  return {
    getPlans: buildFitnessPlans,
    getSubscriptionState,
    startFreeTrial,
    claimSupplementBonusTrial,
    subscribeSimulated,
    cancelActive,
    logActivity,
    updateActivity,
    deleteActivity,
    getProgress,
    getAdminOverview,
    listAdminSubscriptions,
  };
}
