import {
  Activity,
  Award,
  Calendar as CalendarIcon,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Flame,
  Gift,
  HeartPulse,
  Lock,
  Pencil,
  Scale,
  Target,
  Trash2,
  Trophy,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Modal } from '../../components/Modal';
import { formatInrExact } from '../../components/PriceDisplay';
import { PWAInstallPrompt } from '../../components/PWAInstallPrompt';
import { useAuth } from '../../context/AuthContext';
import { formatDateTime, humanizeStatus } from '../../utils/format';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function LightLineChart({ title, data, valueKey, unit = '', color = '#F97316' }) {
  if (!data || data.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{title}</p>
        <p className="mt-6 text-center text-xs text-[#64748B]">
          No entries yet — log your first record to see your trend.
        </p>
      </div>
    );
  }
  const values = data.map((d) => Number(d[valueKey]));
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const w = 280;
  const h = 88;
  const points = values.map((v, i) => {
    const x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * (w - 24) + 12;
    const y = h - 14 - ((v - min) / range) * (h - 28);
    return { x, y };
  });
  const path = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x},${p.y}`).join(' ');

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{title}</p>
        <p className="text-sm font-bold tabular-nums text-[#1E293B]">
          {values[values.length - 1]}{unit}
        </p>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="mt-3 h-24 w-full overflow-visible">
        <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="#FFFFFF" stroke={color} strokeWidth="2" />
        ))}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-[#64748B]">
        <span>Min {min}{unit}</span>
        <span>{data.length} record(s)</span>
        <span>Max {max}{unit}</span>
      </div>
    </div>
  );
}

function LightBarChart({ title, data, valueKey, unit = '', color = '#F97316' }) {
  const max = Math.max(1, ...(data || []).map((d) => Number(d[valueKey] || 0)));
  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{title}</p>
      <div className="mt-4 flex h-24 items-end justify-between gap-2">
        {(data || []).map((d) => {
          const val = Number(d[valueKey] || 0);
          const pct = val > 0 ? Math.max(14, Math.round((val / max) * 100)) : 4;
          return (
            <div key={d.label} className="flex flex-1 flex-col items-center gap-1.5">
              <span className="text-[11px] font-semibold tabular-nums text-[#1E293B]">
                {val}{unit}
              </span>
              <div className="flex h-16 w-full items-end rounded-lg bg-[#FFF7ED] p-0.5">
                <div
                  className="w-full rounded-md transition-all"
                  style={{ height: `${pct}%`, backgroundColor: val > 0 ? color : '#E2E8F0' }}
                />
              </div>
              <span className="text-[11px] text-[#64748B]">{d.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ActivityCalendar({ dailyMap }) {
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const monthLabel = cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const startDay = (new Date(year, month, 1).getDay() + 6) % 7;

  const cells = useMemo(() => {
    const out = [];
    for (let i = 0; i < startDay; i += 1) out.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      out.push({ day: d, key, info: dailyMap?.[key] || null });
    }
    return out;
  }, [year, month, startDay, daysInMonth, dailyMap]);

  return (
    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarIcon className="h-4 w-4 text-[#F97316]" />
          <h2 className="text-sm font-semibold text-[#1E293B]">{monthLabel}</h2>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#FFF7ED] hover:text-[#F97316]"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month + 1, 1))}
            className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#FFF7ED] hover:text-[#F97316]"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium text-[#64748B] sm:gap-1.5">
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <div key={i}>{d}</div>
        ))}
      </div>

      <div className="mt-2 grid grid-cols-7 gap-1 sm:gap-1.5">
        {cells.map((cell, idx) => {
          if (!cell) return <div key={`e-${idx}`} />;
          const info = cell.info;
          const isWorkout = info && info.workoutCount > 0;
          const isWeightOnly = info && !isWorkout && info.weightCount > 0;
          const cls = !info
            ? 'bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]/70'
            : isWorkout
              ? 'bg-[#F97316] text-white font-semibold'
              : isWeightOnly
                ? 'bg-[#FED7AA] text-[#9A3412] font-semibold'
                : 'bg-[#DCFCE7] text-[#166534] font-semibold';
          return (
            <div
              key={cell.key}
              aria-label={
                info
                  ? `${cell.key}: ${info.workoutCount} workouts, ${info.weightCount} weight logs`
                  : `${cell.key}: Rest day`
              }
              title={
                info
                  ? `${cell.key}: ${info.workoutCount} workout(s), ${info.weightCount} weight log(s), ${info.durationMinutes} min`
                  : `${cell.key}: Rest day`
              }
              className={`flex aspect-square items-center justify-center rounded-lg text-[11px] tabular-nums sm:text-xs ${cls}`}
            >
              {cell.day}
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-[11px] text-[#64748B]">
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded border border-[#E2E8F0] bg-[#F8FAFC]" /> Rest</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-[#FED7AA]" /> Weight log</span>
        <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded bg-[#F97316]" /> Workout</span>
      </div>
    </div>
  );
}

const EMPTY_LOG = {
  type: 'workout',
  weightKg: '',
  heightCm: '',
  exercise: '',
  sets: '',
  reps: '',
  durationMinutes: '',
  targetWeightKg: '',
  weeklyWorkoutTarget: '',
  notes: '',
};

export function FitnessTrackerPage() {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const formRef = useRef(null);

  const [plans, setPlans] = useState([]);
  const [progress, setProgress] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [busy, setBusy] = useState('');
  const [form, setForm] = useState(EMPTY_LOG);
  const [editingLog, setEditingLog] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_LOG);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const planRes = await apiRequest('/fitness/plans', { auth: false });
      setPlans(planRes.data.plans || []);
      if (user) {
        const progRes = await apiRequest('/fitness/progress');
        setProgress(progRes.data);
      } else {
        setProgress(null);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function requireLoginOrRun(label, fn) {
    if (!user) {
      navigate('/login', { state: { from: '/fitness-tracker' } });
      return;
    }
    setBusy(label);
    setError('');
    setSuccess('');
    try {
      await fn();
      await loadData();
      refreshUser?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy('');
    }
  }

  function buildPayload(src) {
    const body = { type: src.type, notes: src.notes || '' };
    if (src.weightKg !== '') body.weightKg = Number(src.weightKg);
    if (src.heightCm !== '') body.heightCm = Number(src.heightCm);
    if (src.exercise !== '') body.exercise = src.exercise;
    if (src.sets !== '') body.sets = Number(src.sets);
    if (src.reps !== '') body.reps = Number(src.reps);
    if (src.durationMinutes !== '') body.durationMinutes = Number(src.durationMinutes);
    if (src.targetWeightKg !== '') body.targetWeightKg = Number(src.targetWeightKg);
    if (src.weeklyWorkoutTarget !== '') body.weeklyWorkoutTarget = Number(src.weeklyWorkoutTarget);
    return body;
  }

  function jumpToLog(type) {
    setForm((prev) => ({ ...prev, type }));
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  async function handleLogActivity(e) {
    e.preventDefault();
    await requireLoginOrRun('activity', async () => {
      await apiRequest('/fitness/activity', { method: 'POST', body: buildPayload(form) });
      setForm({ ...EMPTY_LOG, type: form.type });
      setSuccess('Entry saved! Your streaks and charts have been updated.');
    });
  }

  function openEditModal(entry) {
    setEditingLog(entry);
    setEditForm({
      type: entry.type,
      weightKg: entry.weightKg ?? '',
      heightCm: entry.heightCm ?? '',
      exercise: entry.exercise || '',
      sets: entry.sets ?? '',
      reps: entry.reps ?? '',
      durationMinutes: entry.durationMinutes ?? '',
      targetWeightKg: entry.targetWeightKg ?? '',
      weeklyWorkoutTarget: entry.weeklyWorkoutTarget ?? '',
      notes: entry.notes || '',
    });
  }

  async function handleSaveEdit(e) {
    e.preventDefault();
    if (!editingLog) return;
    await requireLoginOrRun('edit', async () => {
      await apiRequest(`/fitness/activity/${editingLog.id}`, {
        method: 'PATCH',
        body: buildPayload(editForm),
      });
      setEditingLog(null);
      setSuccess('Activity updated and stats recalculated.');
    });
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    await requireLoginOrRun('delete', async () => {
      await apiRequest(`/fitness/activity/${deleteTarget.id}`, { method: 'DELETE' });
      setDeleteTarget(null);
      setSuccess('Activity deleted and stats recalculated.');
    });
  }

  const activeSub = progress?.activeSubscription;
  const streaks = progress?.streaks || {
    currentStreak: 0,
    longestStreak: 0,
    weeklyActiveDays: 0,
    totalWorkouts: 0,
  };
  const firstName = user?.name ? user.name.split(' ')[0] : 'Athlete';

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-16 text-[#1E293B]">
      {/* Warm Light Welcome Header */}
      <section className="border-b border-[#E2E8F0] bg-gradient-to-b from-[#FFF7ED] to-[#F8FAFC] px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-5 lg:flex-row lg:items-center lg:gap-6">
          <div className="max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#F97316] ring-1 ring-[#FED7AA]">
              <Flame className="h-3.5 w-3.5" />
              FitTrack Pro
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B] sm:text-4xl">
              {user ? `${getGreeting()}, ${firstName}` : 'Simple, encouraging fitness tracking.'}
            </h1>
            <p className="text-sm leading-relaxed text-[#64748B] sm:text-base">
              {t('tracker.subtitle')}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {!activeSub && (
                <button
                  type="button"
                  disabled={busy === 'trial'}
                  onClick={() =>
                    requireLoginOrRun('trial', async () => {
                      await apiRequest('/fitness/start-trial', { method: 'POST' });
                      setSuccess('Your 7-day free trial is now active. No auto-charge.');
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-xl bg-[#F97316] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#ea580c] disabled:opacity-60"
                >
                  <Flame className="h-4 w-4" />
                  {busy === 'trial' ? t('common.loading') : t('tracker.freeTrialCta')}
                </button>
              )}

              <PWAInstallPrompt variant="fittrack" label="Install FitTrack Pro App" />

              <Link
                to="/bmi-calculator"
                className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-medium text-[#1E293B] transition hover:border-[#FB923C] hover:text-[#F97316]"
              >
                <HeartPulse className="h-4 w-4 text-[#F97316]" />
                {t('nav.bmi')}
              </Link>
            </div>
          </div>

          {/* Friendly Supplement Bonus Card */}
          <div className="w-full max-w-sm rounded-2xl border border-[#FED7AA] bg-white p-5 shadow-sm">
            <div className="flex items-start gap-3">
              <div className="rounded-xl bg-[#FFF7ED] p-2.5 text-[#F97316]">
                <Gift className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <h2 className="text-sm font-bold text-[#1E293B]">{t('tracker.bonusOfferTitle')}</h2>
                <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                  {t('tracker.bonusOfferDesc')}
                </p>
              </div>
            </div>
            {progress?.bonusSupplementTrialUsed ? (
              <p className="mt-4 text-xs font-semibold text-[#16A34A]">
                ✓ One-time bonus trial already claimed
              </p>
            ) : progress?.supplementBonusEligible ? (
              <button
                type="button"
                disabled={busy === 'bonus'}
                onClick={() =>
                  requireLoginOrRun('bonus', async () => {
                    const res = await apiRequest('/fitness/claim-bonus-trial', { method: 'POST' });
                    setSuccess(
                      `Unlocked 30-day bonus trial from order ${res.data.qualifyingOrderNumber}!`
                    );
                  })
                }
                className="mt-4 w-full rounded-xl bg-[#F97316] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#ea580c]"
              >
                {t('tracker.claimBonus')} ({progress.qualifyingOrderNumber})
              </button>
            ) : (
              <Link
                to="/store?category=supplements"
                className="mt-4 inline-flex w-full items-center justify-center rounded-xl border border-[#FED7AA] bg-[#FFF7ED] px-4 py-2 text-xs font-semibold text-[#c2410c] hover:bg-orange-100"
              >
                Shop Qualifying Supplements →
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-8 px-4 pt-8 sm:px-6 lg:px-8">
        <Alert type="error" message={error} onDismiss={() => setError('')} />
        <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

        {/* Active Membership Strip */}
        {activeSub && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#BBF7D0] bg-white p-5 shadow-sm">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-[#16A34A]" />
                <span className="font-semibold text-[#1E293B]">
                  {humanizeStatus(activeSub.planCode)}
                </span>
                <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#16A34A]">
                  {activeSub.status.toUpperCase()}
                </span>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-[#64748B]">
                  {humanizeStatus(activeSub.paymentMode)}
                </span>
              </div>
              <p className="text-xs text-[#64748B]">
                Active until <strong className="text-[#1E293B]">{formatDateTime(activeSub.expiresAt)}</strong> · Auto-renewal: Off
              </p>
            </div>
            <button
              type="button"
              disabled={busy === 'cancel'}
              onClick={() =>
                requireLoginOrRun('cancel', async () => {
                  await apiRequest('/fitness/cancel', { method: 'POST' });
                  setSuccess('Membership cancelled.');
                })
              }
              className="btn-danger"
            >
              {t('tracker.cancelMembership')}
            </button>
          </div>
        )}

        {/* Friendly Authenticated Dashboard */}
        {progress?.hasActiveAccess && (
          <section className="space-y-6">
            {/* Quick Actions */}
            <div className="flex flex-wrap gap-2.5">
              {[
                { label: 'Log Workout', type: 'workout', icon: Dumbbell },
                { label: 'Update Weight', type: 'weight', icon: Scale },
                { label: 'Record Activity', type: 'activity', icon: Activity },
                { label: 'Update Goal', type: 'goal', icon: Target },
              ].map(({ label, type, icon: Icon }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => jumpToLog(type)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2 text-xs font-semibold text-[#1E293B] shadow-sm transition hover:border-[#FB923C] hover:bg-[#FFF7ED] hover:text-[#F97316]"
                >
                  <Icon className="h-4 w-4 text-[#F97316]" />
                  {label}
                </button>
              ))}
            </div>

            {/* 4 Clean Summary Cards */}
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#FED7AA] bg-[#FFF7ED] p-3.5 sm:p-5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#c2410c] sm:gap-2 sm:text-xs">
                  <Flame className="h-4 w-4 shrink-0 text-[#F97316]" />
                  Current Streak
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E293B] sm:text-3xl">
                  {streaks.currentStreak} <span className="text-xs font-normal text-[#64748B] sm:text-sm">days</span>
                </p>
                <p className="mt-1 text-[11px] text-[#64748B] sm:text-xs">Longest: {streaks.longestStreak} days</p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm sm:p-5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] sm:gap-2 sm:text-xs">
                  <Dumbbell className="h-4 w-4 shrink-0 text-[#F97316]" />
                  Weekly Workouts
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E293B] sm:text-3xl">
                  {progress.weeklySummary.sessions}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B] sm:text-xs">
                  {streaks.weeklyActiveDays}/7 active · {progress.weeklySummary.totalMinutes} min
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm sm:p-5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] sm:gap-2 sm:text-xs">
                  <Scale className="h-4 w-4 shrink-0 text-[#F97316]" />
                  Weight Progress
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-[#1E293B] sm:text-3xl">
                  {progress.latestWeightKg ? `${progress.latestWeightKg}` : '—'}
                  {progress.latestWeightKg && <span className="text-xs font-normal text-[#64748B] sm:text-sm"> kg</span>}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B] sm:text-xs">
                  {progress.latestBmi ? `Latest BMI: ${progress.latestBmi}` : 'Add weight & height'}
                </p>
              </div>
              <div className="rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-sm sm:p-5">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#64748B] sm:gap-2 sm:text-xs">
                  <Target className="h-4 w-4 shrink-0 text-[#16A34A]" />
                  Fitness Goal
                </div>
                <p className="mt-2 text-xl font-bold tabular-nums text-[#1E293B] sm:text-2xl">
                  {progress.latestGoal?.targetWeightKg
                    ? `${progress.latestGoal.targetWeightKg} kg`
                    : 'Not set'}
                </p>
                <p className="mt-1 text-[11px] text-[#64748B] sm:text-xs">
                  {progress.latestGoal?.weeklyWorkoutTarget
                    ? `${progress.latestGoal.weeklyWorkoutTarget} workouts / wk`
                    : 'Set a gentle target'}
                </p>
              </div>
            </div>

            {/* Balanced 2-column Calendar & Charts */}
            <div className="grid gap-6 lg:grid-cols-3">
              <ActivityCalendar dailyMap={progress.dailyActivityMap} />
              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
                <LightLineChart
                  title="Weight Trend"
                  data={progress.weightHistory}
                  valueKey="weightKg"
                  unit=" kg"
                  color="#F97316"
                />
                <LightLineChart
                  title="BMI History"
                  data={progress.bmiHistory}
                  valueKey="bmi"
                  color="#16A34A"
                />
                <LightBarChart
                  title="Weekly Workouts"
                  data={progress.weeklyChart}
                  valueKey="workouts"
                  color="#F97316"
                />
                <LightBarChart
                  title="Workout Duration"
                  data={progress.weeklyChart}
                  valueKey="durationMinutes"
                  unit="m"
                  color="#FB923C"
                />
              </div>
            </div>

            {/* Achievements */}
            <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Award className="h-4 w-4 text-[#F97316]" />
                <h2 className="text-sm font-semibold text-[#1E293B]">Consistency Milestones</h2>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {(progress.achievements || []).map((badge) => (
                  <div
                    key={badge.id}
                    className={`rounded-xl border p-3.5 text-center ${
                      badge.unlocked
                        ? 'border-[#FED7AA] bg-[#FFF7ED]'
                        : 'border-[#E2E8F0] bg-[#F8FAFC]'
                    }`}
                  >
                    <div className="mx-auto mb-2 flex h-9 w-9 items-center justify-center rounded-full bg-white shadow-sm">
                      {badge.unlocked ? (
                        <Trophy className="h-4 w-4 text-[#F97316]" />
                      ) : (
                        <Lock className="h-4 w-4 text-slate-400" />
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#1E293B]">{badge.title}</p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">{badge.progress}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Activity Logger + Recent Activities */}
            <div className="grid gap-6 lg:grid-cols-3">
              <form
                ref={formRef}
                onSubmit={handleLogActivity}
                className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-sm"
              >
                <h2 className="text-sm font-semibold text-[#1E293B]">{t('tracker.logActivity')}</h2>
                <select
                  className="input focus:border-[#F97316] focus:ring-[#F97316]/20"
                  value={form.type}
                  onChange={(e) => setForm({ ...form, type: e.target.value })}
                >
                  <option value="workout">Workout Log</option>
                  <option value="weight">Weight &amp; BMI Entry</option>
                  <option value="activity">Daily Activity</option>
                  <option value="goal">Fitness Goal</option>
                </select>

                {(form.type === 'workout' || form.type === 'activity') && (
                  <>
                    <input
                      className="input focus:border-[#F97316]"
                      placeholder="Exercise (e.g. Walking, Squats)"
                      value={form.exercise}
                      onChange={(e) => setForm({ ...form, exercise: e.target.value })}
                    />
                    <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                      <input className="input min-w-0 px-2 sm:px-3" type="number" min="0" placeholder="Sets" value={form.sets} onChange={(e) => setForm({ ...form, sets: e.target.value })} />
                      <input className="input min-w-0 px-2 sm:px-3" type="number" min="0" placeholder="Reps" value={form.reps} onChange={(e) => setForm({ ...form, reps: e.target.value })} />
                      <input className="input min-w-0 px-2 sm:px-3" type="number" min="0" placeholder="Mins" value={form.durationMinutes} onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })} />
                    </div>
                  </>
                )}

                {form.type === 'weight' && (
                  <div className="grid grid-cols-2 gap-2">
                    <input className="input" type="number" step="0.1" placeholder="Weight (kg)" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />
                    <input className="input" type="number" placeholder="Height (cm)" value={form.heightCm} onChange={(e) => setForm({ ...form, heightCm: e.target.value })} />
                  </div>
                )}

                {form.type === 'goal' && (
                  <div className="grid grid-cols-2 gap-2">
                    <input className="input" type="number" step="0.1" placeholder="Target kg" value={form.targetWeightKg} onChange={(e) => setForm({ ...form, targetWeightKg: e.target.value })} />
                    <input className="input" type="number" placeholder="Workouts/wk" value={form.weeklyWorkoutTarget} onChange={(e) => setForm({ ...form, weeklyWorkoutTarget: e.target.value })} />
                  </div>
                )}

                <input
                  className="input"
                  placeholder="Notes (optional)"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                />
                <button
                  type="submit"
                  disabled={busy === 'activity'}
                  className="w-full rounded-xl bg-[#F97316] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#ea580c]"
                >
                  {busy === 'activity' ? t('common.loading') : 'Save Activity'}
                </button>
              </form>

              <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-sm lg:col-span-2">
                <div className="flex items-center justify-between border-b border-[#E2E8F0] px-5 py-4">
                  <h2 className="text-sm font-semibold text-[#1E293B]">Recent Activities</h2>
                  <span className="text-xs text-[#64748B]">{progress.activities.length} entry(s)</span>
                </div>
                <div className="max-h-96 divide-y divide-[#E2E8F0]/70 overflow-y-auto">
                  {progress.activities.length === 0 ? (
                    <p className="p-8 text-center text-sm text-[#64748B]">
                      No activities yet. Log a short walk, workout, or weight check-in to get started!
                    </p>
                  ) : (
                    progress.activities.map((a) => (
                      <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 text-sm">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-full bg-[#FFF7ED] px-2.5 py-0.5 text-[11px] font-semibold text-[#c2410c]">
                              {humanizeStatus(a.type)}
                            </span>
                            <span className="font-medium text-[#1E293B]">
                              {a.exercise ||
                                (a.weightKg ? `${a.weightKg} kg` : a.targetWeightKg ? `Goal ${a.targetWeightKg} kg` : 'Entry')}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#64748B]">
                            {a.sets ? `${a.sets}×${a.reps || 0} reps · ` : ''}
                            {a.durationMinutes ? `${a.durationMinutes} min · ` : ''}
                            {a.bmi ? `BMI ${a.bmi} · ` : ''}
                            {a.notes ? `${a.notes} · ` : ''}
                            {formatDateTime(a.recordedAt)}
                          </p>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(a)}
                            className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#64748B] hover:bg-[#FFF7ED] hover:text-[#F97316]"
                            aria-label="Edit log"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(a)}
                            className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                            aria-label="Delete log"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Friendly Membership Plans */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#1E293B]">
                {t('tracker.activeMemberships')}
              </h2>
              <p className="mt-1 text-xs text-[#64748B]">{t('tracker.simulatedNote')}</p>
            </div>
            <span className="rounded-full bg-[#FFF7ED] px-3 py-1 text-xs font-semibold text-[#c2410c] ring-1 ring-[#FED7AA]">
              Simulated / Test Checkout
            </span>
          </div>

          {loading ? (
            <div className="py-8 text-center text-sm text-[#64748B]">{t('common.loading')}</div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {plans.map((plan) => {
                const isTrial = plan.code === 'trial_7d';
                const disabled = isTrial && progress?.freeTrialUsed;
                return (
                  <div
                    key={plan.code}
                    className={`flex flex-col rounded-2xl border bg-white p-6 shadow-sm ${
                      plan.code === 'six_months'
                        ? 'border-[#F97316] ring-2 ring-[#FFF7ED]'
                        : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wide text-[#F97316]">
                        {plan.badge}
                      </span>
                      {plan.savingsPercent > 0 && (
                        <span className="rounded-full bg-[#FFF7ED] px-2 py-0.5 text-[10px] font-bold text-[#c2410c]">
                          Save {plan.savingsPercent}%
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-[#1E293B]">{plan.name}</h3>
                    <div className="mt-3 flex items-baseline gap-2">
                      <span className="text-3xl font-bold tabular-nums text-[#1E293B]">
                        {formatInrExact(plan.pricePaise)}
                      </span>
                      {plan.regularPricePaise > plan.pricePaise && (
                        <span className="text-xs text-[#64748B] line-through tabular-nums">
                          {formatInrExact(plan.regularPricePaise)}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#64748B]">
                      {isTrial
                        ? '7 days full access (once per customer)'
                        : `${formatInrExact(plan.effectiveMonthlyPaise)}/mo · ${plan.durationDays} days`}
                    </p>
                    {plan.savingsPaise > 0 && (
                      <p className="mt-1 text-xs font-semibold text-[#16A34A]">
                        You save {formatInrExact(plan.savingsPaise)} vs monthly
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={disabled || busy === plan.code}
                      onClick={() =>
                        requireLoginOrRun(plan.code, async () => {
                          if (isTrial) {
                            await apiRequest('/fitness/start-trial', { method: 'POST' });
                            setSuccess('7-day free trial activated!');
                          } else {
                            const res = await apiRequest('/fitness/subscribe', {
                              method: 'POST',
                              body: { planCode: plan.code },
                            });
                            setSuccess(res.data.notice);
                          }
                        })
                      }
                      className={`mt-6 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition disabled:opacity-50 ${
                        isTrial || plan.code === 'six_months'
                          ? 'bg-[#F97316] text-white hover:bg-[#ea580c]'
                          : 'border border-[#E2E8F0] bg-[#F8FAFC] text-[#1E293B] hover:bg-[#FFF7ED] hover:text-[#F97316]'
                      }`}
                    >
                      {disabled
                        ? 'Trial Used'
                        : busy === plan.code
                          ? t('common.loading')
                          : isTrial
                            ? t('tracker.freeTrialCta')
                            : 'Activate (Test Mode)'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Edit Activity Modal */}
      <Modal open={Boolean(editingLog)} onClose={() => setEditingLog(null)} title="Edit Fitness Activity">
        <form onSubmit={handleSaveEdit} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="label">Exercise</label><input className="input" value={editForm.exercise} onChange={(e) => setEditForm({ ...editForm, exercise: e.target.value })} /></div>
            <div><label className="label">Duration (min)</label><input className="input" type="number" min="0" value={editForm.durationMinutes} onChange={(e) => setEditForm({ ...editForm, durationMinutes: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Sets</label><input className="input" type="number" min="0" value={editForm.sets} onChange={(e) => setEditForm({ ...editForm, sets: e.target.value })} /></div>
            <div><label className="label">Reps</label><input className="input" type="number" min="0" value={editForm.reps} onChange={(e) => setEditForm({ ...editForm, reps: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="label">Weight (kg)</label><input className="input" type="number" step="0.1" value={editForm.weightKg} onChange={(e) => setEditForm({ ...editForm, weightKg: e.target.value })} /></div>
            <div><label className="label">Height (cm)</label><input className="input" type="number" value={editForm.heightCm} onChange={(e) => setEditForm({ ...editForm, heightCm: e.target.value })} /></div>
          </div>
          <div><label className="label">Notes</label><input className="input" value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setEditingLog(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={busy === 'edit'} className="rounded-xl bg-[#F97316] px-4 py-2 text-sm font-semibold text-white hover:bg-[#ea580c]">Save Changes</button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} title="Delete Activity Log?" size="sm">
        <p className="text-sm text-[#64748B]">
          This permanently removes the log entry and recalculates your streaks, calendar, charts, and milestones.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={() => setDeleteTarget(null)} className="btn-secondary">Cancel</button>
          <button type="button" disabled={busy === 'delete'} onClick={handleConfirmDelete} className="btn-danger">Confirm Delete</button>
        </div>
      </Modal>
    </div>
  );
}
