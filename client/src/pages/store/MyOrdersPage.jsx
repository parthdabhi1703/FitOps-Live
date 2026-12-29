import { Check, LifeBuoy, ShoppingBag } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';
import { formatDateTime, formatInr, humanizeStatus } from '../../utils/format';

const STEPS = ['pending', 'confirmed', 'packed', 'shipped', 'delivered'];

export function MyOrdersPage() {
  const location = useLocation();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.successMessage || '');

  useEffect(() => {
    apiRequest('/orders?limit=50')
      .then((res) => setOrders(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:space-y-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4 sm:gap-4 sm:pb-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Order Tracking
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">My Orders</h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            Live fulfillment status synced with the FitOps operations dashboard.
          </p>
        </div>
        <Link to="/store" className="btn-secondary">
          Shop again
        </Link>
      </div>

      <Alert type="success" message={notice} onDismiss={() => setNotice('')} />
      <Alert type="error" message={error} onDismiss={() => setError('')} />

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading orders...</div>
      ) : orders.length === 0 ? (
        <EmptyState
          icon={ShoppingBag}
          title="No orders yet"
          description="Place your first order from the catalogue to see tracking updates here."
          action={
            <Link to="/store" className="btn-accent">
              Browse Catalogue
            </Link>
          }
        />
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const currentStepIdx = STEPS.indexOf(order.status);
            const isCancelled = order.status === 'cancelled';

            return (
              <div key={order.id} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900">{order.orderNumber}</p>
                    <p className="text-xs text-slate-500">Placed {formatDateTime(order.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-2 sm:gap-3">
                    <Badge value={order.status} />
                    <span className="text-base font-bold tabular-nums text-slate-900 sm:text-lg">
                      {formatInr(order.totalPaise)}
                    </span>
                  </div>
                </div>

                {/* Progress tracker */}
                {!isCancelled && (
                  <div className="my-4 grid grid-cols-5 gap-1 sm:my-5 sm:gap-2">
                    {STEPS.map((step, idx) => {
                      const done = idx <= currentStepIdx;
                      return (
                        <div key={step} className="flex min-w-0 flex-col items-center gap-1 text-center sm:gap-1.5">
                          <div
                            className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-semibold sm:h-7 sm:w-7 sm:text-xs ${
                              done
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-100 text-slate-400'
                            }`}
                          >
                            {done ? <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : idx + 1}
                          </div>
                          <span
                            className={`max-w-full truncate text-[9.5px] font-medium leading-tight sm:text-[11px] ${
                              done ? 'text-slate-900' : 'text-slate-400'
                            }`}
                          >
                            {humanizeStatus(step)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="divide-y divide-slate-100 rounded-xl bg-slate-50 px-3 sm:px-4">
                  {order.items.map((item) => (
                    <div key={item.productId} className="flex justify-between gap-3 py-2.5 text-xs sm:text-sm">
                      <span className="min-w-0 flex-1 text-slate-700">
                        <Link
                          to={`/store/products/${item.productId}`}
                          className="font-medium hover:text-emerald-700 hover:underline"
                        >
                          {item.name}
                        </Link>{' '}
                        × {item.qty}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums text-slate-900">
                        {formatInr(item.lineTotalPaise)}
                      </span>
                    </div>
                  ))}
                  {(order.promoDiscountPaise > 0 || order.productDiscountPaise > 0) && (
                    <div className="flex flex-wrap justify-between gap-2 py-2 text-xs text-emerald-700">
                      <span>
                        Saved {formatInr(order.productDiscountPaise || 0)} on MRP
                        {order.promoDiscountPaise > 0
                          ? ` + ${formatInr(order.promoDiscountPaise)} promo (${(order.appliedOffers || []).map((o) => o.code).join(', ')})`
                          : ''}
                      </span>
                      <span className="font-semibold">GST {formatInr(order.taxPaise)} · Ship {order.shippingPaise === 0 ? 'Free' : formatInr(order.shippingPaise)}</span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap gap-2">
                    {order.statusHistory.map((h, idx) => (
                      <span
                        key={`${h.status}-${idx}`}
                        className="rounded-md bg-slate-100 px-2.5 py-1 text-xs text-slate-600"
                      >
                        <strong>{humanizeStatus(h.status)}</strong> · {formatDateTime(h.at)}
                      </span>
                    ))}
                  </div>
                  <Link
                    to={`/store/tickets?orderId=${order.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
                  >
                    <LifeBuoy className="h-3.5 w-3.5" />
                    Need help with this order?
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
