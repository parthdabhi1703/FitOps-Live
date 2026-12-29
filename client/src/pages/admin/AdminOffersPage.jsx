import { Gift, Pencil, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { humanizeStatus } from '../../utils/format';

const EMPTY_FORM = {
  name: '',
  code: '',
  type: 'bogo',
  description: '',
  eligibleCategoriesText: '',
  buyQty: '1',
  freeQty: '1',
  minQty: '1',
  percentOff: '0',
  fixedOffInr: '0',
  priority: '10',
  perCustomerLimit: '',
  usageLimit: '',
  stackable: false,
  isActive: true,
};

export function AdminOffersPage() {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadOffers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest('/admin/offers');
      setOffers(res.data.offers || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(offer) {
    setEditing(offer);
    setForm({
      name: offer.name,
      code: offer.code,
      type: offer.type,
      description: offer.description || '',
      eligibleCategoriesText: (offer.eligibleCategories || []).join(', '),
      buyQty: String(offer.buyQty || 1),
      freeQty: String(offer.freeQty ?? 1),
      minQty: String(offer.minQty || 1),
      percentOff: String(offer.percentOff || 0),
      fixedOffInr: String((offer.fixedOffPaise || 0) / 100),
      priority: String(offer.priority || 10),
      perCustomerLimit: offer.perCustomerLimit ? String(offer.perCustomerLimit) : '',
      usageLimit: offer.usageLimit ? String(offer.usageLimit) : '',
      stackable: Boolean(offer.stackable),
      isActive: Boolean(offer.isActive),
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        name: form.name,
        code: form.code.toUpperCase(),
        type: form.type,
        description: form.description,
        eligibleCategories: form.eligibleCategoriesText
          .split(',')
          .map((c) => c.trim().toLowerCase())
          .filter(Boolean),
        buyQty: Number(form.buyQty || 1),
        freeQty: Number(form.freeQty || 0),
        minQty: Number(form.minQty || 1),
        percentOff: Number(form.percentOff || 0),
        fixedOffPaise: Math.round(Number(form.fixedOffInr || 0) * 100),
        priority: Number(form.priority || 10),
        perCustomerLimit: form.perCustomerLimit ? Number(form.perCustomerLimit) : null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        stackable: Boolean(form.stackable),
        isActive: Boolean(form.isActive),
      };

      if (editing) {
        await apiRequest(`/admin/offers/${editing.id}`, { method: 'PATCH', body: payload });
        setSuccess(`Updated offer ${payload.code}.`);
      } else {
        await apiRequest('/admin/offers', { method: 'POST', body: payload });
        setSuccess(`Created offer ${payload.code}.`);
      }
      setModalOpen(false);
      await loadOffers();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(offer) {
    try {
      await apiRequest(`/admin/offers/${offer.id}`, {
        method: 'PATCH',
        body: { isActive: !offer.isActive },
      });
      await loadOffers();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(offer) {
    try {
      await apiRequest(`/admin/offers/${offer.id}`, { method: 'DELETE' });
      setSuccess(`Deleted offer ${offer.code}.`);
      await loadOffers();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Promotional Offers (B1G1 &amp; Discounts)
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            All eligibility rules, limits, and discounts are enforced authoritatively on the Express backend.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-accent">
          <Plus className="h-4 w-4" />
          New Offer
        </button>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Offer</th>
                <th className="px-5 py-3 font-medium">Type</th>
                <th className="px-5 py-3 font-medium">Rule</th>
                <th className="px-5 py-3 font-medium">Usage</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-500">Loading offers...</td></tr>
              ) : offers.length === 0 ? (
                <tr><td colSpan={6} className="px-5 py-10 text-center text-slate-500">No offers configured yet.</td></tr>
              ) : (
                offers.map((offer) => (
                  <tr key={offer.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="flex items-center gap-1.5 font-medium text-slate-900">
                        <Gift className="h-3.5 w-3.5 text-orange-500" />
                        {offer.name}
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {offer.code} · Priority {offer.priority} {offer.stackable ? '· Stackable' : ''}
                      </p>
                    </td>
                    <td className="px-5 py-3 uppercase text-xs font-semibold text-slate-700">
                      {offer.type}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {offer.type === 'bogo'
                        ? 'Buy 1 Get 1 Free'
                        : offer.type === 'bxgy'
                          ? `Buy ${offer.buyQty} Get ${offer.freeQty} Free`
                          : offer.type === 'percent'
                            ? `${offer.percentOff}% OFF (min qty ${offer.minQty})`
                            : offer.type === 'fixed'
                              ? `₹${(offer.fixedOffPaise / 100).toFixed(2)} OFF`
                              : humanizeStatus(offer.type)}
                    </td>
                    <td className="px-5 py-3 text-xs tabular-nums text-slate-600">
                      {offer.usedCount}{offer.usageLimit ? ` / ${offer.usageLimit}` : ''}
                    </td>
                    <td className="px-5 py-3">
                      <button type="button" onClick={() => toggleActive(offer)}>
                        <Badge value={offer.isActive ? 'active' : 'inactive'} label={offer.isActive ? 'Active' : 'Inactive'} />
                      </button>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button type="button" onClick={() => openEdit(offer)} className="btn-secondary px-2.5 py-1.5">
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" onClick={() => handleDelete(offer)} className="btn-danger px-2.5 py-1.5">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? `Edit ${editing.code}` : 'Create Promotional Offer'}>
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Name</label><input className="input" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div><label className="label">Code</label><input className="input font-mono uppercase" required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} /></div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Offer Type</label>
              <select className="input" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
                <option value="bogo">Buy 1 Get 1 Free (BOGO)</option>
                <option value="bxgy">Buy X Get Y Free</option>
                <option value="percent">Percentage Off</option>
                <option value="fixed">Fixed INR Off</option>
                <option value="bundle">Bundle Discount</option>
                <option value="bonus_trial">Bonus FitTrack Trial</option>
              </select>
            </div>
            <div><label className="label">Eligible Categories (comma-sep)</label><input className="input" placeholder="protein, supplements" value={form.eligibleCategoriesText} onChange={(e) => setForm({ ...form, eligibleCategoriesText: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div><label className="label">Buy Qty</label><input className="input" type="number" min="1" value={form.buyQty} onChange={(e) => setForm({ ...form, buyQty: e.target.value })} /></div>
            <div><label className="label">Free Qty</label><input className="input" type="number" min="0" value={form.freeQty} onChange={(e) => setForm({ ...form, freeQty: e.target.value })} /></div>
            <div><label className="label">Min Qty</label><input className="input" type="number" min="1" value={form.minQty} onChange={(e) => setForm({ ...form, minQty: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div><label className="label">% Off</label><input className="input" type="number" min="0" max="90" value={form.percentOff} onChange={(e) => setForm({ ...form, percentOff: e.target.value })} /></div>
            <div><label className="label">Fixed ₹ Off</label><input className="input" type="number" min="0" step="0.01" value={form.fixedOffInr} onChange={(e) => setForm({ ...form, fixedOffInr: e.target.value })} /></div>
            <div><label className="label">Priority</label><input className="input" type="number" min="0" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="label">Global Usage Limit</label><input className="input" type="number" min="1" placeholder="Unlimited" value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value })} /></div>
            <div><label className="label">Per-Customer Limit</label><input className="input" type="number" min="1" placeholder="Unlimited" value={form.perCustomerLimit} onChange={(e) => setForm({ ...form, perCustomerLimit: e.target.value })} /></div>
          </div>
          <div className="flex flex-wrap gap-6 text-sm">
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} /> Active</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.stackable} onChange={(e) => setForm({ ...form, stackable: e.target.checked })} /> Stackable</label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-accent">{saving ? 'Saving...' : 'Save Offer'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
