import { Package, Search, SlidersHorizontal, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { apiRequest, buildQuery } from '../../api/client';
import { Alert } from '../../components/Alert';
import { EmptyState } from '../../components/EmptyState';
import { ProductCard } from '../../components/ProductCard';
import { useCart } from '../../context/CartContext';

export function StorePage() {
  const { addItem } = useCart();
  const [searchParams, setSearchParams] = useSearchParams();

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({ total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const filters = {
    q: searchParams.get('q') || '',
    category: searchParams.get('category') || '',
    inStock: searchParams.get('inStock') || '',
    sort: searchParams.get('sort') || 'newest',
    minPriceInr: searchParams.get('minPriceInr') || '',
    maxPriceInr: searchParams.get('maxPriceInr') || '',
  };

  function updateFilter(patch) {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([k, v]) => {
      if (v === '' || v === null || v === undefined) next.delete(k);
      else next.set(k, String(v));
    });
    setSearchParams(next, { replace: true });
  }

  function clearFilters() {
    setSearchParams({}, { replace: true });
  }

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const apiParams = {
        q: filters.q,
        category: filters.category,
        inStock: filters.inStock,
        sort: filters.sort,
        limit: 50,
      };
      if (filters.minPriceInr && Number(filters.minPriceInr) >= 0) {
        apiParams.minPricePaise = Math.round(Number(filters.minPriceInr) * 100);
      }
      if (filters.maxPriceInr && Number(filters.maxPriceInr) > 0) {
        apiParams.maxPricePaise = Math.round(Number(filters.maxPriceInr) * 100);
      }

      const res = await apiRequest(`/products${buildQuery(apiParams)}`, { auth: false });
      setProducts(res.data || []);
      setCategories(res.meta?.categories || []);
      setMeta({ total: res.meta?.total ?? (res.data?.length || 0) });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [
    filters.q,
    filters.category,
    filters.inStock,
    filters.sort,
    filters.minPriceInr,
    filters.maxPriceInr,
  ]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 180);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  function handleAdd(product) {
    // Opens the shared right-side CartDrawer automatically
    addItem(product, 1);
  }

  const hasFilters = Boolean(
    filters.q || filters.category || filters.inStock || filters.minPriceInr || filters.maxPriceInr
  );
  const activeFilterCount = [
    filters.q,
    filters.minPriceInr,
    filters.maxPriceInr,
    filters.inStock,
    filters.sort !== 'newest' ? filters.sort : '',
  ].filter(Boolean).length;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:space-y-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4 sm:gap-4 sm:pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Live Backend Catalogue
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {filters.category
              ? filters.category.charAt(0).toUpperCase() + filters.category.slice(1)
              : 'Shop All Products'}
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            {meta.total} active item(s) · Real-time stock synced from MongoDB.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterSheetOpen(true)}
            className="btn-secondary text-xs lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </button>
          {hasFilters && (
            <button type="button" onClick={clearFilters} className="btn-secondary text-xs">
              <X className="h-3.5 w-3.5" />
              Clear
            </button>
          )}
        </div>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={notice} onDismiss={() => setNotice('')} />

      {/* Category quick chips (Blinkit-style horizontal scroll on mobile) */}
      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1 sm:flex-wrap">
        <button
          type="button"
          onClick={() => updateFilter({ category: '' })}
          className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold transition ${
            !filters.category
              ? 'bg-slate-900 text-white'
              : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => updateFilter({ category: cat })}
            className={`shrink-0 rounded-full px-4 py-1.5 text-xs font-semibold capitalize transition ${
              filters.category === cat
                ? 'bg-emerald-600 text-white'
                : 'border border-slate-200 bg-white text-slate-700 hover:border-emerald-300'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Desktop Filter Toolbar */}
      <div className="hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:block">
        <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Search &amp; Filter
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              className="input pl-9"
              placeholder="Search name, description, or SKU..."
              value={filters.q}
              onChange={(e) => updateFilter({ q: e.target.value })}
            />
          </div>
          <input
            type="number"
            min="0"
            className="input"
            placeholder="Min ₹"
            value={filters.minPriceInr}
            onChange={(e) => updateFilter({ minPriceInr: e.target.value })}
          />
          <input
            type="number"
            min="0"
            className="input"
            placeholder="Max ₹"
            value={filters.maxPriceInr}
            onChange={(e) => updateFilter({ maxPriceInr: e.target.value })}
          />
          <select
            className="input"
            value={filters.inStock}
            onChange={(e) => updateFilter({ inStock: e.target.value })}
          >
            <option value="">All availability</option>
            <option value="true">In stock only</option>
            <option value="false">Out of stock</option>
          </select>
          <select
            className="input"
            value={filters.sort}
            onChange={(e) => updateFilter({ sort: e.target.value })}
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A–Z</option>
          </select>
        </div>
      </div>

      {/* Mobile Bottom-Sheet Filters */}
      {filterSheetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end bg-slate-900/50 lg:hidden"
          onClick={() => setFilterSheetOpen(false)}
        >
          <div
            className="pb-safe max-h-[85dvh] w-full space-y-4 overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <SlidersHorizontal className="h-4 w-4 text-emerald-600" />
                Search &amp; Filter
              </h2>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  className="input pl-9"
                  placeholder="Search name, description, or SKU..."
                  value={filters.q}
                  onChange={(e) => updateFilter({ q: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Min Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    placeholder="0"
                    value={filters.minPriceInr}
                    onChange={(e) => updateFilter({ minPriceInr: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">Max Price (₹)</label>
                  <input
                    type="number"
                    min="0"
                    className="input"
                    placeholder="Any"
                    value={filters.maxPriceInr}
                    onChange={(e) => updateFilter({ maxPriceInr: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className="label">Availability</label>
                <select
                  className="input"
                  value={filters.inStock}
                  onChange={(e) => updateFilter({ inStock: e.target.value })}
                >
                  <option value="">All availability</option>
                  <option value="true">In stock only</option>
                  <option value="false">Out of stock</option>
                </select>
              </div>
              <div>
                <label className="label">Sort by</label>
                <select
                  className="input"
                  value={filters.sort}
                  onChange={(e) => updateFilter({ sort: e.target.value })}
                >
                  <option value="newest">Newest</option>
                  <option value="price_asc">Price: Low to High</option>
                  <option value="price_desc">Price: High to Low</option>
                  <option value="name_asc">Name: A–Z</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  clearFilters();
                  setFilterSheetOpen(false);
                }}
                className="btn-secondary"
              >
                Reset
              </button>
              <button
                type="button"
                onClick={() => setFilterSheetOpen(false)}
                className="btn-accent"
              >
                Show {meta.total} item(s)
              </button>
            </div>
          </div>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-64 animate-pulse rounded-2xl bg-slate-200/70 sm:h-96" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No matching products"
          description="Try clearing your search, category, or price range filter."
          action={
            hasFilters ? (
              <button type="button" onClick={clearFilters} className="btn-accent">
                Reset filters
              </button>
            ) : null
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} onAdd={handleAdd} />
          ))}
        </div>
      )}
    </div>
  );
}
