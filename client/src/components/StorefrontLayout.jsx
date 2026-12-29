import {
  Activity,
  ChevronDown,
  Dumbbell,
  Grid2X2,
  Home,
  LayoutDashboard,
  LogOut,
  Package,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { CartDrawer } from './CartDrawer';
import { HealthCheckupModal } from './HealthCheckupModal';
import { LanguageSelector } from './LanguageSelector';
import { PWAInstallPrompt, SWUpdateToast } from './PWAInstallPrompt';
import { PromoBanner } from './PromoBanner';

const MEGA_CATEGORIES = [
  { key: '', labelKey: 'categories.all', to: '/store', desc: 'Browse full live catalogue' },
  { key: 'protein', labelKey: 'categories.protein', to: '/store?category=protein', desc: 'Whey isolates & protein bars' },
  { key: 'supplements', labelKey: 'categories.supplements', to: '/store?category=supplements', desc: 'Creatine & pre-workout fuel' },
  { key: 'equipment', labelKey: 'categories.equipment', to: '/store?category=equipment', desc: 'Resistance bands & mats' },
  { key: 'accessories', labelKey: 'categories.accessories', to: '/store?category=accessories', desc: 'Shakers & daily essentials' },
  { key: 'wellness', labelKey: 'categories.wellness', to: '/store?category=wellness', desc: 'Guided programs & kits' },
  { key: 'health-fitness', labelKey: 'categories.healthFitness', to: '/store?category=health-fitness', desc: 'Complete training & wellness' },
];

export function StorefrontLayout({ floatingAssistant = null }) {
  const { t } = useTranslation();
  const { user, isAdmin, logout } = useAuth();
  const { count: cartCount, openDrawer } = useCart();
  const navigate = useNavigate();

  const [megaOpen, setMegaOpen] = useState(false);
  const [mobileCatOpen, setMobileCatOpen] = useState(false);
  const [accountSheetOpen, setAccountSheetOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const megaRef = useRef(null);
  const hoverCloseTimer = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setMegaOpen(false);
        setMobileCatOpen(false);
        setAccountSheetOpen(false);
      }
    };
    const onClickOutside = (e) => {
      if (megaRef.current && !megaRef.current.contains(e.target)) {
        setMegaOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onClickOutside);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onClickOutside);
    };
  }, []);

  function openMegaHover() {
    if (hoverCloseTimer.current) clearTimeout(hoverCloseTimer.current);
    setMegaOpen(true);
  }

  function closeMegaHover() {
    hoverCloseTimer.current = setTimeout(() => setMegaOpen(false), 160);
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/store?q=${encodeURIComponent(q)}` : '/store');
  }

  async function handleLogout() {
    setAccountSheetOpen(false);
    await logout();
    navigate('/');
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#fafaf9] pb-16 text-slate-900 lg:pb-0">
      {/* Thin animated promotional banner */}
      <PromoBanner />

      {/* Sticky main navbar ONLY — PromoBanner above scrolls away naturally */}
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-1.5 px-2.5 sm:h-16 sm:gap-2 sm:px-6 lg:gap-4 lg:px-8">
          {/* Extreme left: [EN | हि | ગુ] immediately followed by [FITOPS LOGO] */}
          <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-3">
            <div className="hidden lg:block">
              <LanguageSelector compact />
            </div>
            <Link to="/" className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm sm:h-9 sm:w-9">
                <Dumbbell className="h-4 w-4 sm:h-5 sm:w-5" />
              </span>
              <span className="whitespace-nowrap text-[15px] font-bold tracking-tight text-slate-950 sm:text-lg">
                FitOps <span className="hidden text-emerald-600 min-[390px]:inline">Lite</span>
              </span>
            </Link>
          </div>

          {/* Desktop Navigation: HOME | SHOP ALL ▼ | FITNESS TRACKER | ABOUT | CONTACT */}
          <nav className="hidden items-center gap-6 lg:flex" aria-label="Main navigation">
            <NavLink to="/" end className="text-sm font-medium text-slate-700 transition hover:text-emerald-700">
              {t('nav.home')}
            </NavLink>

            <div
              ref={megaRef}
              className="relative"
              onMouseEnter={openMegaHover}
              onMouseLeave={closeMegaHover}
            >
              <button
                type="button"
                aria-expanded={megaOpen}
                aria-haspopup="menu"
                onClick={() => setMegaOpen((v) => !v)}
                className="inline-flex items-center gap-1 text-sm font-medium text-slate-700 transition hover:text-emerald-700"
              >
                {t('nav.shopAll')}
                <ChevronDown
                  className={`h-4 w-4 transition ${megaOpen ? 'rotate-180 text-emerald-600' : ''}`}
                />
              </button>

              {megaOpen && (
                <div
                  role="menu"
                  className="absolute left-0 top-full z-40 mt-2 w-[540px] rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
                >
                  <div className="mb-3 flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                      {t('nav.categories')}
                    </span>
                    <Link
                      to="/store"
                      onClick={() => setMegaOpen(false)}
                      className="text-xs font-semibold text-slate-600 hover:text-emerald-700"
                    >
                      {t('home.viewCatalogue')} →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {MEGA_CATEGORIES.map((cat) => (
                      <Link
                        key={cat.key || 'all'}
                        role="menuitem"
                        to={cat.to}
                        onClick={() => setMegaOpen(false)}
                        className="rounded-xl p-2.5 transition hover:bg-emerald-50"
                      >
                        <p className="text-sm font-semibold text-slate-900">
                          {t(cat.labelKey)}
                        </p>
                        <p className="text-xs text-slate-500">{cat.desc}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <NavLink
              to="/fitness-tracker"
              className={({ isActive }) =>
                `inline-flex items-center border-b-2 py-1 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F97316]/50 ${
                  isActive
                    ? 'border-[#F97316] text-[#F97316]'
                    : 'border-transparent text-slate-700 hover:border-[#F97316]/60 hover:text-[#F97316]'
                }`
              }
            >
              FitTrack Pro
            </NavLink>
            <NavLink to="/about" className="text-sm font-medium text-slate-700 transition hover:text-emerald-700">
              {t('nav.about')}
            </NavLink>
            <NavLink to="/contact" className="text-sm font-medium text-slate-700 transition hover:text-emerald-700">
              {t('nav.contact')}
            </NavLink>
          </nav>

          {/* Desktop & mobile right controls: [ACCOUNT] then [CART] at extreme right */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="lg:hidden">
              <LanguageSelector compact />
            </div>

            {isAdmin && (
              <Link
                to="/admin"
                className="hidden items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-800 sm:inline-flex"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                {t('nav.admin')}
              </Link>
            )}

            {user ? (
              <div className="hidden items-center gap-1 lg:flex">
                <Link
                  to="/store/orders"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <User className="h-3.5 w-3.5 text-emerald-600" />
                  <span className="max-w-[78px] truncate">{user.name.split(' ')[0]}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="rounded-xl p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                  title={t('nav.signOut')}
                  aria-label={t('nav.signOut')}
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="hidden items-center gap-1 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 lg:inline-flex"
              >
                <User className="h-3.5 w-3.5" />
                {t('nav.signIn')}
              </Link>
            )}

            <button
              type="button"
              onClick={openDrawer}
              className="relative inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 sm:px-3"
              aria-label={t('nav.cart')}
            >
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden sm:inline">{t('nav.cart')}</span>
              <span className="flex h-5 min-w-[18px] items-center justify-center rounded-full bg-white px-1 text-[11px] font-bold text-emerald-700">
                {cartCount}
              </span>
            </button>
          </div>
        </div>

        {/* Sticky mobile Blinkit-style search bar */}
        <div className="border-t border-slate-100 bg-white px-3 py-2 lg:hidden">
          <form onSubmit={handleSearchSubmit} className="relative">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              className="input rounded-xl bg-slate-50 py-2 pl-9 text-xs"
              placeholder={t('nav.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </form>
        </div>
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Footer */}
      <footer className="mt-16 bg-slate-950 text-slate-300">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500 text-slate-950">
                <Dumbbell className="h-4 w-4" />
              </span>
              <span className="text-base font-bold text-white">FitOps Lite</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-400">
              Mobile-first fitness nutrition, equipment, and FitTrack Pro wellness platform — powered by MERN, PWA, i18next, and Gemini AI.
            </p>
            <div className="pt-1">
              <LanguageSelector compact />
            </div>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
              {t('nav.shopAll')}
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-400">
              {MEGA_CATEGORIES.slice(0, 6).map((cat) => (
                <li key={cat.key || 'all'}>
                  <Link to={cat.to} className="hover:text-emerald-400">
                    {t(cat.labelKey)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
              Platform
            </h3>
            <ul className="space-y-1.5 text-xs text-slate-400">
              <li><Link to="/fitness-tracker" className="hover:text-emerald-400">{t('nav.fitnessTracker')}</Link></li>
              <li><Link to="/bmi-calculator" className="hover:text-emerald-400">{t('nav.bmi')}</Link></li>
              <li><Link to="/about" className="hover:text-emerald-400">{t('nav.about')}</Link></li>
              <li><Link to="/contact" className="hover:text-emerald-400">{t('nav.contact')}</Link></li>
              <li><Link to="/store/tickets" className="hover:text-emerald-400">{t('nav.support')}</Link></li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
              {t('pwa.installTitle')}
            </h3>
            <p className="text-xs text-slate-400">{t('pwa.installDesc')}</p>
            <PWAInstallPrompt variant="banner" />
          </div>
        </div>
        <div className="border-t border-slate-800 px-4 py-4 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} FitOps Lite · Demo pricing &amp; testimonials are clearly labeled. Subscription checkout uses simulated/test mode.
        </div>
      </footer>

      {/* Fixed Mobile Bottom Navigation (Blinkit-style app bar) */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur lg:hidden"
      >
        <div className="grid h-16 grid-cols-5 px-0.5">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold leading-tight ${
                isActive ? 'text-emerald-700' : 'text-slate-500'
              }`
            }
          >
            <Home className="h-5 w-5 shrink-0" />
            <span className="max-w-full truncate">{t('nav.home')}</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setMobileCatOpen(true)}
            className="flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold leading-tight text-slate-500 active:text-emerald-700"
          >
            <Grid2X2 className="h-5 w-5 shrink-0" />
            <span className="max-w-full truncate">{t('nav.categories')}</span>
          </button>

          <NavLink
            to="/fitness-tracker"
            className={({ isActive }) =>
              `flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold leading-tight ${
                isActive ? 'text-[#F97316]' : 'text-slate-500'
              }`
            }
          >
            <Activity className="h-5 w-5 shrink-0" />
            <span className="max-w-full truncate">Tracker</span>
          </NavLink>

          <NavLink
            to="/store/orders"
            className={({ isActive }) =>
              `flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold leading-tight ${
                isActive ? 'text-emerald-700' : 'text-slate-500'
              }`
            }
          >
            <Package className="h-5 w-5 shrink-0" />
            <span className="max-w-full truncate">{t('nav.orders')}</span>
          </NavLink>

          <button
            type="button"
            onClick={() => setAccountSheetOpen(true)}
            className="flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-[10px] font-semibold leading-tight text-slate-500 active:text-emerald-700"
          >
            <User className="h-5 w-5 shrink-0" />
            <span className="max-w-full truncate">{t('nav.account')}</span>
          </button>
        </div>
      </nav>

      {/* Mobile Categories Bottom Sheet */}
      {mobileCatOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-900/50 lg:hidden" onClick={() => setMobileCatOpen(false)}>
          <div
            className="pb-safe max-h-[85dvh] w-full overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{t('nav.shopAll')}</h2>
              <button
                type="button"
                onClick={() => setMobileCatOpen(false)}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {MEGA_CATEGORIES.map((cat) => (
                <Link
                  key={cat.key || 'all'}
                  to={cat.to}
                  onClick={() => setMobileCatOpen(false)}
                  className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5 text-left active:border-emerald-400 active:bg-emerald-50"
                >
                  <p className="text-sm font-semibold text-slate-900">{t(cat.labelKey)}</p>
                  <p className="mt-0.5 text-[11px] text-slate-500">{cat.desc}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Account Sheet (includes Language Selector & PWA Install) */}
      {accountSheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-slate-900/50 lg:hidden" onClick={() => setAccountSheetOpen(false)}>
          <div
            className="pb-safe max-h-[85dvh] w-full space-y-4 overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-base font-bold text-slate-900">
                  {user ? user.name : t('nav.account')}
                </p>
                {user && <p className="text-xs text-slate-500">{user.email}</p>}
              </div>
              <button
                type="button"
                onClick={() => setAccountSheetOpen(false)}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Language
              </span>
              <LanguageSelector />
            </div>

            <PWAInstallPrompt variant="banner" />

            <div className="grid grid-cols-2 gap-2 text-sm">
              <Link to="/bmi-calculator" onClick={() => setAccountSheetOpen(false)} className="btn-secondary">
                {t('nav.bmi')}
              </Link>
              <Link to="/store/tickets" onClick={() => setAccountSheetOpen(false)} className="btn-secondary">
                {t('nav.support')}
              </Link>
              <Link to="/about" onClick={() => setAccountSheetOpen(false)} className="btn-secondary">
                {t('nav.about')}
              </Link>
              <Link to="/contact" onClick={() => setAccountSheetOpen(false)} className="btn-secondary">
                {t('nav.contact')}
              </Link>
            </div>

            {isAdmin && (
              <Link
                to="/admin"
                onClick={() => setAccountSheetOpen(false)}
                className="btn-primary w-full"
              >
                <LayoutDashboard className="h-4 w-4" />
                {t('nav.admin')}
              </Link>
            )}

            {user ? (
              <button type="button" onClick={handleLogout} className="btn-danger w-full py-2.5">
                <LogOut className="h-4 w-4" />
                {t('nav.signOut')}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link to="/login" onClick={() => setAccountSheetOpen(false)} className="btn-accent">
                  {t('nav.signIn')}
                </Link>
                <Link to="/register" onClick={() => setAccountSheetOpen(false)} className="btn-secondary">
                  Register
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Right-side sliding cart drawer (shared CartContext) */}
      <CartDrawer />
      {/* Non-blocking first-login Health Checkup modal */}
      <HealthCheckupModal />
      <SWUpdateToast />
      {floatingAssistant}
    </div>
  );
}
