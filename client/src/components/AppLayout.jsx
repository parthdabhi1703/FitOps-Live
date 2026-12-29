import {
  Activity,
  Bell,
  Bot,
  Dumbbell,
  Gift,
  HeartPulse,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Server,
  ShoppingBag,
  ShoppingCart,
  Store,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { subscribeInstanceId } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { Badge } from './Badge';

export function AppLayout({ mode }) {
  const { user, logout } = useAuth();
  const { count: cartCount } = useCart();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [instanceId, setInstanceId] = useState('');

  useEffect(() => subscribeInstanceId(setInstanceId), []);

  const navItems =
    mode === 'admin'
      ? [
          { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
          { to: '/admin/products', label: 'Products', icon: Package },
          { to: '/admin/offers', label: 'Offers / B1G1', icon: Gift },
          { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
          { to: '/admin/customers', label: 'Customers', icon: Users },
          { to: '/admin/tickets', label: 'Support Tickets', icon: LifeBuoy },
          { to: '/admin/fitness', label: 'Memberships', icon: HeartPulse },
          { to: '/admin/promotions', label: 'Promo Banner', icon: Megaphone },
          { to: '/admin/notifications', label: 'Notifications', icon: Bell },
          { to: '/admin/chatbot', label: 'FitBuddy AI', icon: Bot },
          { to: '/admin/system', label: 'System Health', icon: Activity },
        ]
      : [
          { to: '/store', label: 'Catalogue', icon: Store, end: true },
          { to: '/store/cart', label: 'Cart', icon: ShoppingCart, badge: cartCount },
          { to: '/store/orders', label: 'My Orders', icon: ShoppingBag },
          { to: '/store/tickets', label: 'Support', icon: LifeBuoy },
        ];

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen bg-slate-50 lg:flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-950 text-slate-200 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-white">FitOps Lite</p>
              <p className="text-[11px] text-slate-400">
                {mode === 'admin' ? 'Operations Console' : 'Athlete Store'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-slate-400 hover:bg-slate-800 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'bg-emerald-500/15 text-emerald-300'
                      : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                  }`
                }
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="h-4 w-4" />
                  {item.label}
                </span>
                {item.badge > 0 && (
                  <span className="rounded-full bg-emerald-500 px-2 py-0.5 text-[11px] font-semibold text-slate-950">
                    {item.badge}
                  </span>
                )}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4">
          {instanceId && (
            <div className="mb-3 flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-xs text-slate-400">
              <Server className="h-3.5 w-3.5 text-emerald-400" />
              <span className="truncate">API: {instanceId}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-white">{user?.name}</p>
              <p className="truncate text-xs text-slate-400">{user?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-800 hover:text-white"
              title="Sign out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 sm:h-16 sm:px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="shrink-0 rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-medium text-slate-600">
              {mode === 'admin' ? 'Admin Operations' : 'FitOps Storefront'}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {mode === 'admin' && (
              <NavLink
                to="/"
                className="whitespace-nowrap text-xs font-medium text-slate-600 hover:text-emerald-700"
              >
                <span className="hidden sm:inline">View </span>Storefront
              </NavLink>
            )}
            <Badge value={user?.role} />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
