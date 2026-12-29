import { Activity, Clock, Gift, RefreshCw, ShieldCheck, Trash2, Users } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { StatCard } from '../../components/StatCard';
import { formatDateTime, formatInr, humanizeStatus } from '../../utils/format';

export function AdminFitnessPage() {
  const [overview, setOverview] = useState(null);
  const [subs, setSubs] = useState([]);
  const [audits, setAudits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, subRes, audRes] = await Promise.all([
        apiRequest('/admin/fitness/overview'),
        apiRequest('/admin/subscriptions'),
        apiRequest('/admin/health-profiles'),
      ]);
      setOverview(ovRes.data);
      setSubs(subRes.data || []);
      setAudits(audRes.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleDeleteHealthProfile(userId, email) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/admin/health-profiles/${userId}`, { method: 'DELETE' });
      setSuccess(`Deleted health profile record for ${email}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            FitTrack Pro Memberships &amp; Privacy Audits
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track active plans, trials, supplement bonus eligibility, and consent records without exposing raw health measurements.
          </p>
        </div>
        <button type="button" onClick={loadAll} className="btn-secondary">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      {overview && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Active Paid (Test)"
            value={overview.activeSubscriptions}
            subtitle="Simulated checkout active"
            icon={Activity}
            tone="emerald"
          />
          <StatCard
            title="Trial Users"
            value={overview.trialUsers}
            subtitle="7-day + 30-day bonus"
            icon={Clock}
            tone="sky"
          />
          <StatCard
            title="Expired / Cancelled"
            value={overview.expiredMemberships + overview.cancelledMemberships}
            subtitle={`${overview.expiredMemberships} expired · ${overview.cancelledMemberships} cancelled`}
            icon={Users}
            tone="slate"
          />
          <StatCard
            title="Bonus Eligible"
            value={overview.bonusTrialEligible}
            subtitle={`${overview.bonusTrialClaimed} already claimed`}
            icon={Gift}
            tone="amber"
          />
        </div>
      )}

      {/* Subscriptions Table */}
      <div className="card overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Subscription History</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Member</th>
                <th className="px-5 py-3 font-medium">Plan</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Mode</th>
                <th className="px-5 py-3 text-right font-medium">Price</th>
                <th className="px-5 py-3 font-medium">Expiry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {subs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No FitTrack Pro subscriptions yet.
                  </td>
                </tr>
              ) : (
                subs.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{s.user?.name || 'Customer'}</p>
                      <p className="text-xs text-slate-500">{s.user?.email}</p>
                    </td>
                    <td className="px-5 py-3">{humanizeStatus(s.planCode)}</td>
                    <td className="px-5 py-3"><Badge value={s.status} /></td>
                    <td className="px-5 py-3 text-xs text-slate-600">{humanizeStatus(s.paymentMode)}</td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatInr(s.pricePaise)}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatDateTime(s.expiresAt)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Privacy-Safe Health Profile Consent Audit */}
      <div className="card overflow-hidden">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-4">
          <ShieldCheck className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Health Profile Consent Audit (Raw BMI / Measurements Hidden)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Consent</th>
                <th className="px-5 py-3 font-medium">Age Group</th>
                <th className="px-5 py-3 font-medium">Goal</th>
                <th className="px-5 py-3 font-medium">Updated</th>
                <th className="px-5 py-3 text-right font-medium">Delete</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {audits.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-8 text-center text-slate-500">
                    No consented health checkup records stored.
                  </td>
                </tr>
              ) : (
                audits.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{a.user?.name || 'Customer'}</p>
                      <p className="text-xs text-slate-500">{a.user?.email}</p>
                    </td>
                    <td className="px-5 py-3">
                      <Badge value={a.consentGiven ? 'active' : 'cancelled'} label={a.consentGiven ? 'Consented' : 'No'} />
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {a.isAdult ? 'Adult (18+)' : 'Minor (<18)'}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">{humanizeStatus(a.fitnessGoal)}</td>
                    <td className="px-5 py-3 text-xs text-slate-500">{formatDateTime(a.updatedAt)}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDeleteHealthProfile(a.user.id, a.user.email)}
                        className="btn-danger px-2.5 py-1.5"
                        title="Delete health profile"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
