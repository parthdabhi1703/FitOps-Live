import {
  AlertTriangle,
  Clock,
  IndianRupee,
  LifeBuoy,
  RefreshCw,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { Badge } from '../../components/Badge';
import { StatCard } from '../../components/StatCard';
import { formatDateTime, formatInr, humanizeStatus } from '../../utils/format';

export function AdminDashboardPage() {
  const [overview, setOverview] = useState(null);
  const [notifyStatus, setNotifyStatus] = useState(null);
  const [chatStatus, setChatStatus] = useState(null);
  const [instance, setInstance] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [ovRes, nsRes, csRes, instRes] = await Promise.all([
        apiRequest('/admin/overview'),
        apiRequest('/notifications/status'),
        apiRequest('/admin/chatbot'),
        apiRequest('/instance', { auth: false }),
      ]);
      setOverview(ovRes.data);
      setNotifyStatus(nsRes.data);
      setChatStatus(csRes.data);
      setInstance(instRes.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const totalOrdersAll = overview
    ? Object.values(overview.ordersByStatus).reduce((sum, n) => sum + n, 0)
    : 0;
  const pendingOrders = overview ? overview.ordersByStatus.pending || 0 : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Operations Overview
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Connected metrics aggregated directly from MongoDB.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {chatStatus && (
            <Link to="/admin/chatbot">
              <Badge
                value={
                  chatStatus.status === 'configured'
                    ? 'active'
                    : chatStatus.status === 'disabled'
                      ? 'cancelled'
                      : 'pending'
                }
                label={
                  chatStatus.status === 'configured'
                    ? 'FitBuddy: Gemini'
                    : chatStatus.status === 'disabled'
                      ? 'FitBuddy: Off'
                      : 'FitBuddy: Fallback'
                }
              />
            </Link>
          )}
          {notifyStatus && (
            <Link to="/admin/notifications">
              <Badge
                value={notifyStatus.activeProvider}
                label={
                  notifyStatus.isMockMode
                    ? 'WhatsApp: MOCK MODE'
                    : 'WhatsApp: CLOUD API'
                }
              />
            </Link>
          )}
          <button type="button" onClick={loadAll} className="btn-secondary">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
        </div>
      </div>

      <Alert type="error" message={error} onDismiss={() => setError('')} />

      {loading && !overview ? (
        <div className="py-16 text-center text-sm text-slate-500">Loading dashboard metrics...</div>
      ) : overview ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <StatCard
              title="Total Revenue"
              value={formatInr(overview.revenuePaise)}
              subtitle="Excl. cancelled"
              icon={IndianRupee}
              tone="emerald"
            />
            <StatCard
              title="Total Orders"
              value={totalOrdersAll}
              subtitle={`${overview.activeOrders} active/done`}
              icon={ShoppingBag}
              tone="sky"
            />
            <StatCard
              title="Pending Orders"
              value={pendingOrders}
              subtitle="Awaiting confirm"
              icon={Clock}
              tone={pendingOrders > 0 ? 'amber' : 'slate'}
            />
            <StatCard
              title="Customers"
              value={overview.totalCustomers}
              subtitle={`${overview.onboardingBreakdown.active || 0} active`}
              icon={Users}
              tone="sky"
            />
            <StatCard
              title="Low Stock"
              value={overview.products.lowStockCount + overview.products.outOfStockCount}
              subtitle={`${overview.products.outOfStockCount} out of stock`}
              icon={AlertTriangle}
              tone={overview.products.outOfStockCount > 0 ? 'amber' : 'slate'}
            />
            <StatCard
              title="Open Tickets"
              value={overview.openTickets}
              subtitle="Open + In Progress"
              icon={LifeBuoy}
              tone={overview.openTickets > 0 ? 'rose' : 'slate'}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Recent Orders */}
            <div className="card lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <ShoppingBag className="h-4 w-4 text-slate-500" />
                  Recent Orders
                </h2>
                <Link to="/admin/orders" className="text-xs font-medium text-emerald-700 hover:underline">
                  View all
                </Link>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-5 py-3 font-medium">Order</th>
                      <th className="px-5 py-3 font-medium">Customer</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 text-right font-medium">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {overview.recentOrders.length === 0 ? (
                      <tr>
                        <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                          No orders placed yet.
                        </td>
                      </tr>
                    ) : (
                      overview.recentOrders.map((order) => (
                        <tr key={order.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{order.orderNumber}</p>
                            <p className="text-xs text-slate-500">{formatDateTime(order.createdAt)}</p>
                          </td>
                          <td className="px-5 py-3 text-slate-700">
                            {order.customer?.name || 'Customer'}
                          </td>
                          <td className="px-5 py-3">
                            <Badge value={order.status} />
                          </td>
                          <td className="px-5 py-3 text-right font-medium tabular-nums text-slate-900">
                            {formatInr(order.totalPaise)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sales / Fulfillment Overview */}
            <div className="space-y-4">
              <div className="card p-5">
                <h2 className="text-sm font-semibold text-slate-900">Sales &amp; Order Overview</h2>
                <div className="mt-4 space-y-3">
                  {totalOrdersAll === 0 ? (
                    <p className="text-xs text-slate-500">No orders yet.</p>
                  ) : (
                    Object.entries(overview.ordersByStatus).map(([status, count]) => (
                      <div key={status} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <Badge value={status} />
                          <span className="font-semibold tabular-nums text-slate-900">
                            {count} ({Math.round((count / totalOrdersAll) * 100)}%)
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${
                              status === 'cancelled' ? 'bg-rose-400' : 'bg-emerald-500'
                            }`}
                            style={{ width: `${Math.max(4, (count / totalOrdersAll) * 100)}%` }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="card p-5">
                <h2 className="text-sm font-semibold text-slate-900">Onboarding Funnel</h2>
                <div className="mt-4 space-y-2.5">
                  {['pending', 'profile_complete', 'first_order', 'active'].map((stage) => (
                    <div key={stage} className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{humanizeStatus(stage)}</span>
                      <span className="font-semibold tabular-nums text-slate-900">
                        {overview.onboardingBreakdown[stage] || 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {instance && (
                <Link to="/admin/system" className="card block bg-slate-950 p-5 text-slate-200 transition hover:bg-slate-900">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
                    Serving API Instance
                  </p>
                  <p className="mt-1 font-mono text-base font-semibold text-emerald-400">
                    {instance.instanceId}
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Host: {instance.hostname} · PID: {instance.pid} · Up {instance.uptimeSec}s
                  </p>
                </Link>
              )}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
