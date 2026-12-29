import { Eye } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { apiRequest, buildQuery } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { Modal } from '../../components/Modal';
import {
  ORDER_STATUS_NEXT,
  formatDateTime,
  formatInr,
  humanizeStatus,
} from '../../utils/format';

export function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [activeOrder, setActiveOrder] = useState(null);
  const [note, setNote] = useState('');
  const [updating, setUpdating] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest(`/orders${buildQuery({ status: statusFilter, limit: 100 })}`);
      setOrders(res.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  async function handleTransition(orderId, nextStatus) {
    setError('');
    setSuccess('');
    setUpdating(true);
    try {
      const res = await apiRequest(`/orders/${orderId}/status`, {
        method: 'PATCH',
        body: { status: nextStatus, note },
      });
      setActiveOrder(res.data.order);
      setNote('');
      setSuccess(`Order ${res.data.order.orderNumber} moved to ${nextStatus}.`);
      await loadOrders();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Orders</h1>
          <p className="mt-1 text-sm text-slate-500">
            Track fulfillment, advance valid status transitions, and trigger notifications.
          </p>
        </div>
        <select
          className="input w-48"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">All statuses</option>
          {Object.keys(ORDER_STATUS_NEXT).map((s) => (
            <option key={s} value={s}>{humanizeStatus(s)}</option>
          ))}
        </select>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />
      <Alert type="success" message={success} onDismiss={() => setSuccess('')} />

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Order</th>
                <th className="px-5 py-3 font-medium">Customer</th>
                <th className="px-5 py-3 font-medium">Items</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 font-medium">Payment</th>
                <th className="px-5 py-3 text-right font-medium">Total</th>
                <th className="px-5 py-3 text-right font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-500">
                    No orders found.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3">
                      <p className="font-medium text-slate-900">{order.orderNumber}</p>
                      <p className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</p>
                    </td>
                    <td className="px-5 py-3">
                      <p className="text-slate-800">{order.customer?.name || 'Customer'}</p>
                      <p className="text-xs text-slate-500">{order.customer?.email}</p>
                    </td>
                    <td className="px-5 py-3 text-slate-600">{order.items.length} line(s)</td>
                    <td className="px-5 py-3">
                      <Badge value={order.status} />
                    </td>
                    <td className="px-5 py-3">
                      <Badge
                        value={
                          order.status === 'cancelled'
                            ? 'cancelled'
                            : order.paymentStatus === 'paid'
                              ? 'confirmed'
                              : order.paymentStatus === 'failed'
                                ? 'cancelled'
                                : 'pending'
                        }
                        label={
                          order.status === 'cancelled'
                            ? 'Voided'
                            : order.paymentMode === 'razorpay_live'
                              ? `Live · ${humanizeStatus(order.paymentStatus || 'pending')}`
                              : order.paymentMode === 'razorpay_test'
                                ? `Test · ${humanizeStatus(order.paymentStatus || 'pending')}`
                                : order.paymentMode === 'simulated'
                                  ? 'Simulated'
                                  : 'Demo / COD'
                        }
                      />
                    </td>
                    <td className="px-5 py-3 text-right font-semibold tabular-nums">
                      {formatInr(order.totalPaise)}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => setActiveOrder(order)}
                        className="btn-secondary px-2.5 py-1.5"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Manage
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
        open={Boolean(activeOrder)}
        onClose={() => setActiveOrder(null)}
        title={activeOrder?.orderNumber || ''}
        subtitle={activeOrder ? `Placed ${formatDateTime(activeOrder.createdAt)}` : ''}
      >
        {activeOrder && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Customer</p>
                <p className="font-medium text-slate-900">{activeOrder.customer?.name}</p>
                <p className="text-xs text-slate-600">
                  {activeOrder.shippingAddress.line1}, {activeOrder.shippingAddress.city},{' '}
                  {activeOrder.shippingAddress.state} {activeOrder.shippingAddress.postalCode}
                </p>
              </div>
              <Badge value={activeOrder.status} />
            </div>

            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {activeOrder.items.map((item) => (
                <div key={item.productId} className="flex justify-between px-4 py-2.5 text-sm">
                  <span>
                    {item.name} ({item.sku}) × {item.qty}
                  </span>
                  <span className="tabular-nums font-medium">{formatInr(item.lineTotalPaise)}</span>
                </div>
              ))}
              <div className="space-y-1 bg-slate-50 px-4 py-3 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="tabular-nums">{formatInr(activeOrder.subtotalPaise)}</span>
                </div>
                {activeOrder.productDiscountPaise > 0 && (
                  <div className="flex justify-between text-xs text-emerald-700">
                    <span>Product MRP Discount</span>
                    <span className="tabular-nums">- {formatInr(activeOrder.productDiscountPaise)}</span>
                  </div>
                )}
                {activeOrder.promoDiscountPaise > 0 && (
                  <div className="flex justify-between text-xs font-semibold text-orange-700">
                    <span>Promo ({(activeOrder.appliedOffers || []).map((o) => o.code).join(', ')})</span>
                    <span className="tabular-nums">- {formatInr(activeOrder.promoDiscountPaise)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>GST (18%)</span>
                  <span className="tabular-nums">{formatInr(activeOrder.taxPaise)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="tabular-nums">{formatInr(activeOrder.shippingPaise)}</span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>Total (server-calculated)</span>
                  <span className="tabular-nums">{formatInr(activeOrder.totalPaise)}</span>
                </div>
              </div>
            </div>

            {(ORDER_STATUS_NEXT[activeOrder.status] || []).length > 0 && (
              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <p className="text-sm font-semibold text-slate-900">Advance Status</p>
                <input
                  className="input"
                  placeholder="Optional internal note (e.g. Tracking ID or reason)"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="flex flex-wrap gap-2">
                  {ORDER_STATUS_NEXT[activeOrder.status].map((next) => (
                    <button
                      key={next}
                      type="button"
                      disabled={updating}
                      onClick={() => handleTransition(activeOrder.id, next)}
                      className={next === 'cancelled' ? 'btn-danger' : 'btn-accent'}
                    >
                      Mark {humanizeStatus(next)}
                      {next === 'cancelled' ? ' (restocks)' : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
                Status History
              </p>
              <div className="space-y-2">
                {activeOrder.statusHistory.map((h, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between rounded bg-slate-50 px-3 py-2 text-xs"
                  >
                    <span>
                      <strong>{humanizeStatus(h.status)}</strong>
                      {h.note ? ` — ${h.note}` : ''}
                    </span>
                    <span className="text-slate-500">{formatDateTime(h.at)}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
