import { Download, HeartPulse } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { apiRequest } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { downloadHealthReportPdf } from '../utils/pdfReport';
import { Alert } from './Alert';
import { Modal } from './Modal';

export function HealthCheckupModal() {
  const { t } = useTranslation();
  const { user, refreshUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    age: '',
    heightCm: '',
    weightKg: '',
    sex: 'unspecified',
    fitnessGoal: 'general_fitness',
    consentGiven: false,
  });
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (
      user &&
      user.role === 'customer' &&
      user.healthCheckupStatus === 'pending'
    ) {
      setOpen(true);
    }
  }, [user]);

  if (!open || !user) return null;

  async function handleSkip() {
    setOpen(false);
    try {
      await apiRequest('/auth/preferences', {
        method: 'PATCH',
        body: { healthCheckupStatus: 'skipped' },
      });
      refreshUser?.();
    } catch {
      // Non-blocking
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!form.consentGiven) {
      setError('Please check the consent box before saving your report.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest('/health-profile', {
        method: 'POST',
        body: {
          age: Number(form.age),
          heightCm: Number(form.heightCm),
          weightKg: Number(form.weightKg),
          sex: form.sex,
          fitnessGoal: form.fitnessGoal,
          consentGiven: true,
        },
      });
      setResult(res.data.profile);
      refreshUser?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={handleSkip}
      title={t('bmi.modalTitle')}
      subtitle="Optional — you can skip and continue shopping anytime."
      size="md"
    >
      {result ? (
        <div className="space-y-4">
          <div className="rounded-2xl bg-emerald-50 p-5 text-center ring-1 ring-emerald-200">
            <HeartPulse className="mx-auto mb-2 h-8 w-8 text-emerald-600" />
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              BMI Screening
            </p>
            <p className="mt-1 text-4xl font-bold tabular-nums text-slate-900">{result.bmi}</p>
            <p className="mt-1 text-sm font-medium text-emerald-900">
              {result.isAdult ? result.bmiCategory.toUpperCase() : t('bmi.minorNote')}
            </p>
          </div>
          <p className="text-xs text-slate-500">{t('bmi.disclaimer')}</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => downloadHealthReportPdf(result, user.name)}
              className="btn-accent flex-1"
            >
              <Download className="h-4 w-4" />
              {t('bmi.downloadPdf')}
            </button>
            <button type="button" onClick={() => setResult(null)} className="btn-secondary">
              {t('bmi.editDetails')}
            </button>
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">
              {t('common.close')}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Alert type="error" message={error} onDismiss={() => setError('')} />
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

          <p className="text-[11px] text-slate-500">{t('bmi.disclaimer')}</p>

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-between">
            <button type="button" onClick={handleSkip} className="btn-secondary w-full sm:w-auto">
              {t('common.skipForNow')}
            </button>
            <button type="submit" disabled={saving} className="btn-accent w-full sm:w-auto">
              {saving ? t('common.loading') : t('bmi.generateBtn')}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
