import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, buildQuery } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import { formatInr } from '../../utils/format';

const EMPTY_FORM = {
  sku: '',
  name: '',
  category: 'protein',
  description: '',
  priceInr: '',
  mrpInr: '',
  stock: '0',
  imageUrl: '',
};

export function AdminProductsPage() {
  const [products, setProducts] = useState([]);
  const [filters, setFilters] = useState({ q: '', category: '', includeInactive: 'true' });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/products${buildQuery({ ...filters, limit: 100 })}`);
      setProducts(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 200);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  }

  function openEdit(product) {
    setEditing(product);
    setForm({
      sku: product.sku,
      name: product.name,
      category: product.category,
      description: product.description || '',
      priceInr: String((product.pricePaise / 100).toFixed(2)),
      mrpInr: String(((product.mrpPaise || product.pricePaise) / 100).toFixed(2)),
      stock: String(product.stock),
      imageUrl: product.imageUrl || '',
    });
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const pricePaise = Math.round(Number(form.priceInr) * 100);
      const mrpPaise = form.mrpInr ? Math.round(Number(form.mrpInr) * 100) : pricePaise;
      const stock = Number.parseInt(form.stock, 10);
      if (!Number.isFinite(pricePaise) || pricePaise <= 0) {
        throw new Error('Price must be greater than zero.');
      }
      if (mrpPaise < pricePaise) {
        throw new Error('MRP must be greater than or equal to selling price.');
      }

      if (editing) {
        await apiRequest(`/products/${editing.id}`, {
          method: 'PATCH',
          body: {
            name: form.name,
            category: form.category,
            description: form.description,
            pricePaise,
            mrpPaise,
            stock,
            imageUrl: form.imageUrl,
          },
        });
        setSuccess(`Updated ${editing.sku}.`);
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: {
            sku: form.sku,
            name: form.name,
            category: form.category,
            description: form.description,
            pricePaise,
            mrpPaise,
            stock,
            imageUrl: form.imageUrl,
          },
        });
        setSuccess('Product created.');
      }
      setModalOpen(false);
      await loadProducts();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeactivate(product) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/products/${product.id}`, { method: 'DELETE' });
      setSuccess(`Deactivated ${product.sku}.`);
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleReactivate(product) {
    setError('');
    setSuccess('');
    try {
      await apiRequest(`/products/${product.id}`, {
        method: 'PATCH',
        body: { isActive: true },
      });
      setSuccess(`Reactivated ${product.sku}.`);
      await loadProducts();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Products</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage catalogue SKUs, INR pricing, and inventory levels.
          </p>
        </div>
        <button type="button" onClick={openCreate} className="btn-accent">
          <Plus className="h-4 w-4" />
          New Product
        </button>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      <div className="card grid gap-3 p-4 sm:grid-cols-4">
        <div className="relative sm:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input pl-9"
            placeholder="Search by name or SKU..."
            value={filters.q}
            onChange={(e) => setFilters({ ...filters, q: e.target.value })}
          />
        </div>
        <select
          className="input"
          value={filters.category}
          onChange={(e) => setFilters({ ...filters, category: e.target.value })}
        >
          <option value="">All categories</option>
          <option value="protein">Protein</option>
          <option value="supplements">Supplements</option>
          <option value="equipment">Equipment</option>
          <option value="accessories">Accessories</option>
        </select>
        <select
          className="input"
          value={filters.includeInactive}
          onChange={(e) => setFilters({ ...filters, includeInactive: e.target.value })}
        >
          <option value="true">Active + Inactive</option>
          <option value="false">Active only</option>
        </select>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Product</th>
                <th className="px-5 py-3 font-medium">Category</th>
                <th className="px-5 py-3 text-right font-medium">Price</th>
                <th className="px-5 py-3 text-right font-medium">Stock</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    Loading products...
                  </td>
                </tr>
              ) : products.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No matching products.
                  </td>
                </tr>
              ) : (
                products.map((product) => (
                  <tr key={product.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{product.name}</p>
                      <p className="text-xs text-slate-500">{product.sku}</p>
                    </td>
                    <td className="px-5 py-3 capitalize text-slate-600">{product.category}</td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      <p className="font-medium text-slate-900">{formatInr(product.pricePaise)}</p>
                      {Number(product.discountPercent || 0) > 0 && (
                        <p className="text-[11px] text-emerald-700">
                          <span className="mr-1 text-slate-400 line-through">
                            {formatInr(product.mrpPaise)}
                          </span>
                          {product.discountPercent}% off
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right tabular-nums">
                      <span
                        className={
                          product.stock === 0
                            ? 'font-semibold text-rose-600'
                            : product.stock <= 10
                              ? 'font-semibold text-amber-600'
                              : 'text-slate-800'
                        }
                      >
                        {product.stock}
                      </span>
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        value={product.isActive ? 'active' : 'inactive'}
                        label={product.isActive ? 'Active' : 'Inactive'}
                      />
                    </td>
                    <td className="px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(product)}
                          className="btn-secondary px-2.5 py-1.5"
                          title="Edit"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        {product.isActive ? (
                          <button
                            type="button"
                            onClick={() => handleDeactivate(product)}
                            className="btn-danger px-2.5 py-1.5"
                            title="Soft delete"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReactivate(product)}
                            className="btn-secondary px-2.5 py-1.5 text-xs text-emerald-700"
                          >
                            Restore
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.sku}` : 'Create Product'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label">SKU</label>
              <input
                className="input"
                required
                disabled={Boolean(editing)}
                placeholder="FIT-WHEY-2KG"
                value={form.sku}
                onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="label">Category</label>
              <input
                className="input"
                required
                placeholder="protein"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Name</label>
            <input
              className="input"
              required
              minLength={2}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div>
            <label className="label">Description</label>
            <textarea
              className="input min-h-[80px]"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Selling Price (₹)</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min="1"
                required
                value={form.priceInr}
                onChange={(e) => setForm({ ...form, priceInr: e.target.value })}
              />
            </div>
            <div>
              <label className="label">MRP (₹, &gt;= price)</label>
              <input
                className="input"
                type="number"
                step="0.01"
                min="1"
                placeholder="Optional"
                value={form.mrpInr}
                onChange={(e) => setForm({ ...form, mrpInr: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Stock quantity</label>
              <input
                className="input"
                type="number"
                min="0"
                required
                value={form.stock}
                onChange={(e) => setForm({ ...form, stock: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="label">Image URL (optional — https:// or /images/...)</label>
            <input
              className="input"
              type="text"
              placeholder="/images/cat-protein.svg or https://..."
              value={form.imageUrl}
              onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-accent">
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
