import { Search, UserCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, buildQuery } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import {
  ONBOARDING_OPTIONS,
  formatDateTime,
  formatInr,
  humanizeStatus,
} from '../../utils/format';

export function AdminCustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [filters, setFilters] = useState({ q: '', onboardingStatus: '' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [profile, setProfile] = useState(null);
  const [onboardForm, setOnboardForm] = useState({
    onboardingStatus: 'pending',
    onboardingNotes: '',
  });
  const [saving, setSaving] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/customers${buildQuery({ ...filters, limit: 100 })}`);
      setCustomers(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(loadCustomers, 200);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  async function openProfile(customerId) {
    setError('');
    try {
      const res = await apiRequest(`/customers/${customerId}`);
      setProfile(res.data);
      setOnboardForm({
        onboardingStatus: res.data.customer.onboardingStatus,
        onboardingNotes: res.data.customer.onboardingNotes || '',
      });
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveOnboarding(e) {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError('');
    try {
      const res = await apiRequest(`/customers/${profile.customer.id}/onboarding`, {
        method: 'PATCH',
        body: onboardForm,
      });
      setProfile({
        ...profile,
        customer: { ...profile.customer, ...res.data.customer },
      });
      setSuccess(`Updated onboarding status for ${res.data.customer.name}.`);
      await loadCustomers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Customers</h1>
        <p className="mt-1 text-sm text-slate-500">
          CRM profiles, onboarding pipeline, order history, and open support tickets.
        </p>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      <div className="card grid gap-3 p-4 sm:grid-cols-3">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search name, email, or phone..."
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
        </div>
        <select
          className="input"
          value={filters.onboardingStatus}
          onChange={(e) => setFilters({ ...filters, onboardingStatus: e.target.value })}
        >
          <option value="">All onboarding stages</option>
          {ONBOARDING_OPTIONS.map((s) => (
            <option key={s} value={s}>{humanizeStatus(s)}</option>
          ))}
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Onboarding</th>
                <th className="px-5 py-3 text-right font-medium">Orders</th>
                <th className="px-5 py-3 text-right font-medium">Spent</th>
                <th className="px-5 py-3 text-right font-medium">Open Tickets</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    Loading customers...
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No customers found.
                  </td>
                </tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{c.name}</p>
                      <p className="text-xs text-slate-500">
                        {c.email} {c.phone ? `· ${c.phone}` : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3">
                      <Badge value={c.onboardingStatus} />
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">{c.orderCount}</td>
                    <td className="px-5 py-3 text-right font-medium tabular-nums">
                      {formatInr(c.totalSpentPaise)}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">{c.openTickets}</td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => openProfile(c.id)}
                        className="btn-secondary px-2.5 py-1.5"
                      >
                        <UserCheck className="h-3.5 w-3.5" />
                        Profile
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={Boolean(profile)}
        onClose={() => setProfile(null)}
        title={profile?.customer.name || ''}
        subtitle={profile?.customer.email || ''}
        size="xl"
      >
        {profile && (
          <div className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Orders</p>
                <p className="text-lg font-semibold tabular-nums">{profile.customer.orderCount}</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Lifetime Spend</p>
                <p className="text-lg font-semibold tabular-nums">
                  {formatInr(profile.customer.totalSpentPaise)}
                </p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <p className="text-xs text-slate-500">Open Tickets</p>
                <p className="text-lg font-semibold tabular-nums">{profile.customer.openTickets}</p>
              </div>
            </div>

            <form onSubmit={saveOnboarding} className="space-y-3 rounded-lg border border-slate-200 p-4">
              <p className="text-sm font-semibold text-slate-900">Onboarding Status</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="label">Stage</label>
                  <select
                    className="input"
                    value={onboardForm.onboardingStatus}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, onboardingStatus: e.target.value })
                    }
                  >
                    {ONBOARDING_OPTIONS.map((s) => (
                      <option key={s} value={s}>{humanizeStatus(s)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">Notes</label>
                  <input
                    className="input"
                    placeholder="Onboarding call notes..."
                    value={onboardForm.onboardingNotes}
                    onChange={(e) =>
                      setOnboardForm({ ...onboardForm, onboardingNotes: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button type="submit" disabled={saving} className="btn-accent">
                  {saving ? 'Updating...' : 'Save Onboarding'}
                </button>
              </div>
            </form>

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                Recent Orders
              </p>
              {profile.recentOrders.length === 0 ? (
                <p className="text-sm text-slate-500">No orders placed yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                  {profile.recentOrders.map((o) => (
                    <div key={o.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div>
                        <span className="font-medium text-slate-900">{o.orderNumber}</span>
                        <span className="ml-2 text-xs text-slate-500">
                          {formatDateTime(o.createdAt)}
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <Badge value={o.status} />
                        <span className="font-semibold tabular-nums">{formatInr(o.totalPaise)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
