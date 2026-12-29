import { ArrowRight, Gift, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { apiRequest } from '../api/client';
import { useCart } from '../context/CartContext';
import { formatInrExact, getPricingMeta, PriceDisplay } from './PriceDisplay';
import { ProductArtwork } from './ProductArtwork';

export function CartDrawer() {
  const navigate = useNavigate();
  const {
    items,
    count,
    subtotalPaise,
    totalSavingsPaise,
    shippingPaise,
    isDrawerOpen,
    closeDrawer,
    updateQty,
    removeItem,
  } = useCart();

  const [offerPreview, setOfferPreview] = useState({
    promoDiscountPaise: 0,
    appliedOffers: [],
    itemFreeUnits: {},
  });

  // Evaluate promotional offers authoritatively on the backend
  useEffect(() => {
    if (!isDrawerOpen || items.length === 0) {
      setOfferPreview({ promoDiscountPaise: 0, appliedOffers: [], itemFreeUnits: {} });
      return undefined;
    }
    let active = true;
    const reqItems = items.map((i) => ({ productId: i.product.id, qty: i.qty }));
    apiRequest('/offers/evaluate', {
      method: 'POST',
      body: { items: reqItems },
    })
      .then((res) => {
        if (!active || !res?.data) return;
        const freeMap = {};
        for (const applied of res.data.appliedOffers || []) {
          for (const entry of applied.freeItems || []) {
            freeMap[entry.productId] = (freeMap[entry.productId] || 0) + entry.freeUnits;
          }
        }
        setOfferPreview({
          promoDiscountPaise: res.data.promoDiscountPaise || 0,
          appliedOffers: res.data.appliedOffers || [],
          itemFreeUnits: freeMap,
        });
      })
      .catch(() => {
        if (active) {
          setOfferPreview({ promoDiscountPaise: 0, appliedOffers: [], itemFreeUnits: {} });
        }
      });
    return () => {
      active = false;
    };
  }, [isDrawerOpen, items]);

  // Escape key & body scroll lock
  useEffect(() => {
    if (!isDrawerOpen) return undefined;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [isDrawerOpen, closeDrawer]);

  if (!isDrawerOpen) return null;

  const netSubtotalPaise = Math.max(0, subtotalPaise - offerPreview.promoDiscountPaise);
  const effectiveShippingPaise =
    netSubtotalPaise === 0 || netSubtotalPaise >= 199900 ? 0 : 9900;

  function goToCheckout() {
    closeDrawer();
    navigate('/store/cart');
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart drawer"
    >
      {/* Dimmed backdrop */}
      <div
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[1px]"
        onClick={closeDrawer}
      />

      {/* Full-dvh flex column drawer: fixed header + independently scrolling list + fixed footer */}
      <aside className="cart-drawer-slide relative z-10 flex h-[100dvh] max-h-[100dvh] w-full max-w-[100vw] flex-col overflow-hidden bg-white shadow-2xl sm:w-[440px] sm:max-w-[480px]">
        {/* Header (shrink-0) */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-5 w-5 text-emerald-600" />
            <h2 className="text-base font-bold text-slate-900">Your Cart ({count})</h2>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            className="rounded-xl p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close cart drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Free shipping strip (shrink-0) */}
        {subtotalPaise > 0 && (
          <div className="shrink-0 border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-900 sm:px-5">
            {effectiveShippingPaise === 0 ? (
              <span>Unlocked <strong>FREE shipping</strong> on this order!</span>
            ) : (
              <span>
                Add <strong>{formatInrExact(199900 - netSubtotalPaise)}</strong> more for free shipping.
              </span>
            )}
          </div>
        )}

        {/* Independently scrollable product list (flex-1 min-h-0 overflow-y-auto) */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-2 sm:px-5">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 rounded-full bg-slate-100 p-4 text-slate-400">
                <ShoppingBag className="h-8 w-8" />
              </div>
              <p className="text-sm font-semibold text-slate-900">Your cart is empty</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Add protein, supplements, equipment, or wellness essentials to get started.
              </p>
              <Link to="/store" onClick={closeDrawer} className="btn-accent mt-5">
                Browse Catalogue
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {items.map(({ product, qty }) => {
                const meta = getPricingMeta(product);
                const freeUnits = offerPreview.itemFreeUnits[product.id] || 0;
                return (
                  <div key={product.id} className="flex gap-2.5 py-3 sm:gap-3 sm:py-3.5">
                    <Link
                      to={`/store/products/${product.id}`}
                      onClick={closeDrawer}
                      className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100 sm:h-20 sm:w-20"
                    >
                      <ProductArtwork product={product} className="h-full w-full object-cover" />
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/store/products/${product.id}`}
                          onClick={closeDrawer}
                          className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 hover:text-emerald-700"
                        >
                          {product.name}
                        </Link>
                        <button
                          type="button"
                          onClick={() => removeItem(product.id)}
                          className="shrink-0 rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          aria-label={`Remove ${product.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] uppercase tracking-wide text-slate-500">
                          {product.category}
                        </span>
                        {meta.hasDiscount && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                            {meta.discountPercent}% OFF
                          </span>
                        )}
                        {freeUnits > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                            <Gift className="h-3 w-3" />
                            {freeUnits} FREE
                          </span>
                        )}
                      </div>

                      <div className="mt-2.5 flex items-end justify-between gap-2">
                        <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50">
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, qty - 1)}
                            className="flex h-8 w-8 items-center justify-center text-slate-600 hover:text-slate-900"
                            aria-label="Decrease quantity"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-7 text-center text-xs font-semibold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQty(product.id, qty + 1)}
                            disabled={qty >= product.stock}
                            className="flex h-8 w-8 items-center justify-center text-slate-600 hover:text-slate-900 disabled:opacity-40"
                            aria-label="Increase quantity"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <div className="min-w-0 flex-1 text-right">
                          <PriceDisplay product={product} size="sm" qty={qty} compact />
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Fixed footer (shrink-0, always visible with safe-area padding) */}
        {items.length > 0 && (
          <div className="pb-safe shrink-0 space-y-2 border-t border-slate-200 bg-slate-50 px-4 py-3.5 shadow-[0_-4px_12px_rgba(15,23,42,0.06)] sm:px-5">
            {totalSavingsPaise > 0 && (
              <div className="flex items-center justify-between text-xs font-medium text-emerald-700">
                <span>Product MRP savings</span>
                <span className="tabular-nums">- {formatInrExact(totalSavingsPaise)}</span>
              </div>
            )}
            {offerPreview.promoDiscountPaise > 0 && (
              <div className="flex items-center justify-between rounded-lg bg-orange-50 px-2.5 py-1.5 text-xs font-semibold text-orange-800 ring-1 ring-orange-200">
                <span className="truncate pr-2">
                  {offerPreview.appliedOffers.map((o) => o.name).join(' + ')}
                </span>
                <span className="shrink-0 tabular-nums">
                  - {formatInrExact(offerPreview.promoDiscountPaise)}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between pt-0.5 text-sm">
              <span className="font-medium text-slate-700">Subtotal (est.)</span>
              <span className="text-base font-bold tabular-nums text-slate-950">
                {formatInrExact(netSubtotalPaise)}
              </span>
            </div>
            <p className="text-[11px] leading-snug text-slate-500">
              Shipping: {effectiveShippingPaise === 0 ? 'Free' : formatInrExact(effectiveShippingPaise)} · 18% GST &amp; offers verified by backend at checkout.
            </p>
            <button
              type="button"
              onClick={goToCheckout}
              className="btn-accent w-full py-2.5"
            >
              Proceed to Checkout
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
