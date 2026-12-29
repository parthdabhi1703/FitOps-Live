import { Download, HeartPulse, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { useAuth } from '../../context/AuthContext';
import { downloadHealthReportPdf } from '../../utils/pdfReport';

export function BMICalculatorPage() {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({
    age: '',
    heightCm: '',
    weightKg: '',
    sex: 'unspecified',
    fitnessGoal: 'general_fitness',
    consentGiven: false,
  });
  const [savedProfile, setSavedProfile] = useState(null);
  const [localResult, setLocalResult] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!user) return;
    apiRequest('/health-profile')
      .then((res) => {
        const p = res.data.profile;
        if (p) {
          setSavedProfile(p);
          setForm({
            age: String(p.age),
            heightCm: String(p.heightCm),
            weightKg: String(p.weightKg),
            sex: p.sex || 'unspecified',
            fitnessGoal: p.fitnessGoal || 'general_fitness',
            consentGiven: true,
          });
        }
      })
      .catch(() => {});
  }, [user]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess('');

    const age = Number(form.age);
    const heightCm = Number(form.heightCm);
    const weightKg = Number(form.weightKg);
    const heightM = heightCm / 100;
    const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
    const isAdult = age >= 18;
    const bmiCategory = !isAdult
      ? 'minor_not_assessed'
      : bmi < 18.5
        ? 'underweight'
        : bmi < 25
          ? 'normal'
          : bmi < 30
            ? 'overweight'
            : 'obesity';

    const computed = {
      age,
      heightCm,
      weightKg,
      sex: form.sex,
      fitnessGoal: form.fitnessGoal,
      bmi,
      isAdult,
      bmiCategory,
    };

    if (!user || !form.consentGiven) {
      setLocalResult(computed);
      setSuccess(
        user
          ? 'Calculated locally without saving (no consent box checked).'
          : 'Calculated locally. Sign in and provide consent if you want to save it.'
      );
      return;
    }

    setSaving(true);
    try {
      const res = await apiRequest('/health-profile', {
        method: 'POST',
        body: { ...computed, consentGiven: true },
      });
      setSavedProfile(res.data.profile);
      setLocalResult(null);
      setSuccess('Health checkup report saved with your explicit consent.');
      refreshUser?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setError('');
    setSuccess('');
    try {
      await apiRequest('/health-profile', { method: 'DELETE' });
      setSavedProfile(null);
      setLocalResult(null);
      setForm({
        age: '',
        heightCm: '',
        weightKg: '',
        sex: 'unspecified',
        fitnessGoal: 'general_fitness',
        consentGiven: false,
      });
      setSuccess('Your saved health profile has been permanently deleted.');
      refreshUser?.();
    } catch (err) {
      setError(err.message);
    }
  }

  const activeReport = savedProfile || localResult;

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="border-b border-slate-200 pb-4 sm:pb-5">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          Non-Diagnostic Screening
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          {t('bmi.pageTitle')}
        </h1>
        <p className="mt-1 text-xs text-slate-500 sm:text-sm">{t('bmi.disclaimer')}</p>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      <div className="grid gap-5 sm:gap-6 lg:grid-cols-2">
        <form onSubmit={handleSubmit} className="card space-y-4 p-4 sm:p-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="label">{t('bmi.age')}</label>
              <input
                type="number"
                min="5"
                max="120"
                required
                className="input"
                value={form.age}
                onChange={(e) => setForm({ ...form, age: e.target.value })}
              />
            </div>
            <div>
              <label className="label">{t('bmi.heightCm')}</label>
              <input
                type="number"
                min="80"
                max="260"
                required
                className="input"
                value={form.heightCm}
                onChange={(e) => setForm({ ...form, heightCm: e.target.value })}
              />
            </div>
            <div>
              <label className="label">{t('bmi.weightKg')}</label>
              <input
                type="number"
                min="15"
                max="350"
                step="0.1"
                required
                className="input"
                value={form.weightKg}
                onChange={(e) => setForm({ ...form, weightKg: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">{t('bmi.sex')}</label>
              <select
                className="input"
                value={form.sex}
                onChange={(e) => setForm({ ...form, sex: e.target.value })}
              >
                <option value="unspecified">Prefer not to say</option>
                <option value="female">Female</option>
                <option value="male">Male</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="label">{t('bmi.goal')}</label>
              <select
                className="input"
                value={form.fitnessGoal}
                onChange={(e) => setForm({ ...form, fitnessGoal: e.target.value })}
              >
                <option value="general_fitness">General Fitness</option>
                <option value="weight_loss">Weight Loss</option>
                <option value="weight_gain">Weight Gain</option>
                <option value="maintain">Maintain</option>
              </select>
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-emerald-600"
              checked={form.consentGiven}
              onChange={(e) => setForm({ ...form, consentGiven: e.target.checked })}
            />
            <span>{t('bmi.consentLabel')}</span>
          </label>

          <button type="submit" disabled={saving} className="btn-accent w-full py-2.5">
            {saving ? t('common.loading') : t('bmi.generateBtn')}
          </button>

          {!user && (
            <p className="text-center text-xs text-slate-500">
              <Link to="/login" className="font-semibold text-emerald-700 hover:underline">
                Sign in
              </Link>{' '}
              to save your report securely across devices.
            </p>
          )}
        </form>

        <div className="space-y-4">
          {activeReport ? (
            <div className="card space-y-4 p-6">
              <div className="rounded-2xl bg-emerald-50 p-6 text-center ring-1 ring-emerald-200">
                <HeartPulse className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
                <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
                  Calculated BMI
                </p>
                <p className="mt-1 text-5xl font-bold tabular-nums text-slate-900">
                  {activeReport.bmi}
                </p>
                <p className="mt-2 text-sm font-semibold text-emerald-900">
                  {activeReport.isAdult
                    ? activeReport.bmiCategory.toUpperCase()
                    : 'Adult BMI cutoff not applicable (< 18)'}
                </p>
              </div>

              {!activeReport.isAdult && (
                <Alert type="info" message={t('bmi.minorNote')} />
              )}

              <div className="grid grid-cols-3 gap-2 text-center text-xs">
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Age</p>
                  <p className="font-bold text-slate-900">{activeReport.age}</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Height</p>
                  <p className="font-bold text-slate-900">{activeReport.heightCm} cm</p>
                </div>
                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-slate-500">Weight</p>
                  <p className="font-bold text-slate-900">{activeReport.weightKg} kg</p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadHealthReportPdf(activeReport, user?.name || 'Guest')}
                  className="btn-accent flex-1"
                >
                  <Download className="h-4 w-4" />
                  {t('bmi.downloadPdf')}
                </button>
                {savedProfile && (
                  <button type="button" onClick={handleDelete} className="btn-danger">
                    <Trash2 className="h-4 w-4" />
                    {t('bmi.deleteRecord')}
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="card space-y-3 p-6 text-sm text-slate-600">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                Privacy-First Screening
              </div>
              <p>Adult BMI screening ranges (18+ only):</p>
              <ul className="space-y-1.5 text-xs">
                <li>• Below 18.5 — Underweight</li>
                <li>• 18.5 – 24.9 — Normal range</li>
                <li>• 25.0 – 29.9 — Overweight</li>
                <li>• 30.0+ — Obesity range</li>
              </ul>
              <p className="pt-2 text-xs text-slate-500">
                Your health profile is never sent to FitBuddy AI / Gemini and never exposed in raw form to admin views.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
