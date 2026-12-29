import { Gift, Minus, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { EmptyState } from '../../components/EmptyState';
import { formatInrExact, PriceDisplay } from '../../components/PriceDisplay';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';

export function CartPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const {
    items,
    subtotalPaise,
    totalMrpPaise,
    totalSavingsPaise,
    updateQty,
    removeItem,
    clearCart,
  } = useCart();

  const [promo, setPromo] = useState({ promoDiscountPaise: 0, appliedOffers: [], itemFreeUnits: {} });

  useEffect(() => {
    if (items.length === 0) {
      setPromo({ promoDiscountPaise: 0, appliedOffers: [], itemFreeUnits: {} });
      return undefined;
    }
    let active = true;
    apiRequest('/offers/evaluate', {
      method: 'POST',
      body: { items: items.map((i) => ({ productId: i.product.id, qty: i.qty })) },
    })
      .then((res) => {
        if (!active || !res?.data) return;
        const freeMap = {};
        for (const applied of res.data.appliedOffers || []) {
          for (const entry of applied.freeItems || []) {
            freeMap[entry.productId] = (freeMap[entry.productId] || 0) + entry.freeUnits;
          }
        }
        setPromo({
          promoDiscountPaise: res.data.promoDiscountPaise || 0,
          appliedOffers: res.data.appliedOffers || [],
          itemFreeUnits: freeMap,
        });
      })
      .catch(() => {
        if (active) setPromo({ promoDiscountPaise: 0, appliedOffers: [], itemFreeUnits: {} });
      });
    return () => {
      active = false;
    };
  }, [items]);

  const taxableSubtotalPaise = Math.max(0, subtotalPaise - promo.promoDiscountPaise);
  const taxPaise = Math.round(taxableSubtotalPaise * 0.18);
  const shippingPaise = taxableSubtotalPaise === 0 || taxableSubtotalPaise >= 199900 ? 0 : 9900;
  const totalPaise = taxableSubtotalPaise + taxPaise + shippingPaise;

  const [address, setAddress] = useState({
    fullName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleCheckout(e) {
    e.preventDefault();
    if (!user) {
      navigate('/login', { state: { from: '/store/cart' } });
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        items: items.map((i) => ({ productId: i.product.id, qty: i.qty })),
        shippingAddress: address,
      };
      const res = await apiRequest('/orders', { method: 'POST', body: payload });
      clearCart();
      navigate('/store/orders', {
        state: {
          successMessage: `Order ${res.data.order.orderNumber} placed (${formatInrExact(res.data.order.totalPaise)}).`,
        },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Your Cart</h1>
        <EmptyState
          icon={ShoppingCart}
          title="Your cart is empty"
          description="Browse the fitness catalogue to add protein, supplements, or gear."
          action={
            <Link to="/store" className="btn-accent">
              Browse Catalogue
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Checkout</h1>
        <p className="mt-1 text-sm text-slate-500">
          Prices shown below are estimates — final GST, shipping, and stock validation run authoritatively on the backend.
        </p>
      </div>

      {!user && (
        <Alert
          type="info"
          message={
            <span>
              You are browsing as a guest. Please{' '}
              <Link to="/login" className="font-semibold underline">
                sign in
              </Link>{' '}
              or{' '}
              <Link to="/register" className="font-semibold underline">
                create an account
              </Link>{' '}
              to place your order.
            </span>
          }
        />
      )}

      <Alert type="error" message={error} onDismiss={() => setError('')} />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Cart items */}
        <div className="card divide-y divide-slate-200 lg:col-span-2">
          {items.map(({ product, qty }) => (
            <div key={product.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
              <div className="flex items-start justify-between gap-2 sm:min-w-0 sm:flex-1">
                <div className="min-w-0 flex-1">
                  <p className="font-medium leading-snug text-slate-900">{product.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {product.sku} · {formatInrExact(product.pricePaise)} each · Max {product.stock}
                  </p>
                  {(promo.itemFreeUnits[product.id] || 0) > 0 && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                      <Gift className="h-3 w-3" />
                      {promo.itemFreeUnits[product.id]} unit(s) FREE (offer applied)
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(product.id)}
                  className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:hidden"
                  aria-label={`Remove ${product.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 sm:justify-end sm:gap-4">
                <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                  <button
                    type="button"
                    onClick={() => updateQty(product.id, qty - 1)}
                    className="flex h-9 w-9 items-center justify-center text-slate-600 hover:text-slate-900"
                    aria-label="Decrease quantity"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-8 text-center text-sm font-medium tabular-nums">{qty}</span>
                  <button
                    type="button"
                    onClick={() => updateQty(product.id, qty + 1)}
                    disabled={qty >= product.stock}
                    className="flex h-9 w-9 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-40"
                    aria-label="Increase quantity"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="min-w-0 text-right sm:w-32">
                  <PriceDisplay product={product} size="sm" qty={qty} compact />
                </div>
                <button
                  type="button"
                  onClick={() => removeItem(product.id)}
                  className="hidden rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:inline-flex"
                  aria-label={`Remove ${product.name}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Summary & address */}
        <form onSubmit={handleCheckout} className="card space-y-4 p-5">
          <h2 className="text-base font-semibold text-slate-900">Shipping & Order Summary</h2>

          <div className="space-y-3">
            <div>
              <label className="label">Full name</label>
              <input
                className="input"
                required
                value={address.fullName}
                onChange={(e) => setAddress({ ...address, fullName: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Phone (WhatsApp updates)</label>
              <input
                className="input"
                required
                placeholder="+919876543210"
                value={address.phone}
                onChange={(e) => setAddress({ ...address, phone: e.target.value })}
              />
            </div>
            <div>
              <label className="label">Address line 1</label>
              <input
                className="input"
                required
                placeholder="12 MG Road"
                value={address.line1}
                onChange={(e) => setAddress({ ...address, line1: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="label">City</label>
                <input
                  className="input"
                  required
                  value={address.city}
                  onChange={(e) => setAddress({ ...address, city: e.target.value })}
                />
              </div>
              <div>
                <label className="label">State</label>
                <input
                  className="input"
                  required
                  value={address.state}
                  onChange={(e) => setAddress({ ...address, state: e.target.value })}
                />
              </div>
            </div>
            <div>
              <label className="label">Postal code</label>
              <input
                className="input"
                required
                value={address.postalCode}
                onChange={(e) => setAddress({ ...address, postalCode: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2 border-t border-slate-200 pt-4 text-sm">
            {totalMrpPaise > subtotalPaise && (
              <div className="flex justify-between text-xs text-slate-500">
                <span>Total MRP</span>
                <span className="tabular-nums line-through">{formatInrExact(totalMrpPaise)}</span>
              </div>
            )}
            {totalSavingsPaise > 0 && (
              <div className="flex justify-between text-xs font-semibold text-emerald-700">
                <span>Product Discounts</span>
                <span className="tabular-nums">- {formatInrExact(totalSavingsPaise)}</span>
              </div>
            )}
            {promo.promoDiscountPaise > 0 && (
              <div className="flex justify-between rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800 ring-1 ring-orange-200">
                <span>Promo ({promo.appliedOffers.map((o) => o.code).join(', ')})</span>
                <span className="tabular-nums">- {formatInrExact(promo.promoDiscountPaise)}</span>
              </div>
            )}
            <div className="flex justify-between text-slate-600">
              <span>Net Subtotal (est.)</span>
              <span className="tabular-nums">{formatInrExact(taxableSubtotalPaise)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST (18%)</span>
              <span className="tabular-nums">{formatInrExact(taxPaise)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Shipping</span>
              <span className="tabular-nums">
                {shippingPaise === 0 ? 'Free' : formatInrExact(shippingPaise)}
              </span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-bold text-slate-900">
              <span>Payable Total (est.)</span>
              <span className="tabular-nums">{formatInrExact(totalPaise)}</span>
            </div>
          </div>

          <button type="submit" disabled={submitting} className="btn-accent w-full py-2.5">
            {!user ? 'Sign in to Place Order' : submitting ? 'Placing order...' : 'Place Order'}
          </button>
        </form>
      </div>
    </div>
  );
}
