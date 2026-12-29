import {
  ArrowRight,
  ChevronDown,
  HeadphonesIcon,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { apiRequest } from '../../api/client';
import { Alert } from '../../components/Alert';
import { ProductCard } from '../../components/ProductCard';
import { useCart } from '../../context/CartContext';

const CATEGORIES = [
  { key: 'protein', title: 'Protein', subtitle: 'Isolates & bars', image: '/images/cat-protein.svg' },
  { key: 'supplements', title: 'Supplements', subtitle: 'Creatine & pre-workout', image: '/images/cat-supplements.svg' },
  { key: 'equipment', title: 'Fitness Equipment', subtitle: 'Bands, mats & gear', image: '/images/cat-equipment.svg' },
  { key: 'accessories', title: 'Accessories', subtitle: 'Shakers & essentials', image: '/images/cat-accessories.svg' },
  { key: 'wellness', title: 'Wellness Programs', subtitle: 'Guided plans & bundles', image: '/images/cat-wellness.svg' },
];

const BENEFITS = [
  {
    icon: ShieldCheck,
    title: 'Server-Verified Pricing',
    desc: 'Every order total, GST, and inventory check is validated directly on the backend.',
  },
  {
    icon: Truck,
    title: 'Transparent Shipping',
    desc: 'Free delivery above ₹1,999 across India, or flat ₹99 below the threshold.',
  },
  {
    icon: HeadphonesIcon,
    title: 'Connected Support Tickets',
    desc: 'Raise a ticket linked to your order and receive direct admin responses in real time.',
  },
  {
    icon: Sparkles,
    title: 'FitBuddy AI Assistant',
    desc: 'Ask about live catalogue availability, order status, policies, or support anytime.',
  },
];

// Clearly identified demo testimonials (no real customer claims)
const DEMO_TESTIMONIALS = [
  {
    name: 'Karan V.',
    role: 'Demo Review — Strength Athlete',
    quote:
      'Love how fast I can check stock, place an order, and track every status update from pending to delivered in one place.',
  },
  {
    name: 'Meera S.',
    role: 'Demo Review — Home Fitness',
    quote:
      'The resistance band set and guided mobility mat arrived cleanly packed, and support replied right inside my ticket thread.',
  },
  {
    name: 'Dev P.',
    role: 'Demo Review — Daily Wellness',
    quote:
      'FitBuddy AI immediately pointed me to in-stock protein options without having to dig through multiple menus.',
  },
];

const FAQS = [
  {
    q: 'How are shipping charges and GST calculated?',
    a: 'Orders of ₹1,999 or more qualify for free shipping. Orders below ₹1,999 have a flat ₹99 shipping fee. A transparent 18% GST is calculated authoritatively on the backend at checkout.',
  },
  {
    q: 'What is your return and cancellation policy?',
    a: 'Orders in pending, confirmed, or packed status can be cancelled by our operations team with automatic inventory restock. Unopened items can be requested for return review within 7 days of delivery by raising a support ticket.',
  },
  {
    q: 'How do I track an order I just placed?',
    a: 'Open "My Orders" in the navigation bar to view live status history (pending, confirmed, packed, shipped, delivered), or sign in and ask FitBuddy AI "Check my order".',
  },
  {
    q: 'Are product prices and stock levels live?',
    a: 'Yes. Every product card, detail page, and FitBuddy AI recommendation reads directly from the shared Express API and MongoDB catalogue.',
  },
  {
    q: 'How does FitBuddy AI handle my privacy?',
    a: 'FitBuddy AI only reads public active catalogue items and configured policies for guests. Order lookup is strictly restricted to authenticated customers viewing their own orders.',
  },
];

export function HomePage() {
  const { t } = useTranslation();
  const { addItem } = useCart();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    apiRequest('/products?limit=24&sort=newest', { auth: false })
      .then((res) => setProducts(res.data || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  function handleAdd(product) {
    // Opens the shared right-side CartDrawer automatically
    addItem(product, 1);
  }

  const featured = products.slice(0, 4);
  const bestSellers = [...products]
    .filter((p) => p.stock > 0)
    .sort((a, b) => b.stock - a.stock)
    .slice(0, 4);

  return (
    <div>
      {notice && (
        <div className="fixed left-1/2 top-20 z-40 w-full max-w-md -translate-x-1/2 px-4">
          <Alert type="success" message={notice} onDismiss={() => setNotice('')} />
        </div>
      )}

      {/* Hero Banner */}
      <section className="relative overflow-hidden bg-slate-950 text-white">
        <img
          src="/images/hero-fitness.svg"
          alt="FitOps Lite fitness nutrition and equipment"
          className="absolute inset-0 h-full w-full object-cover object-right opacity-90"
        />
        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8 lg:py-28">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold tracking-wide text-emerald-300 sm:text-xs">
              <Zap className="h-3.5 w-3.5" />
              Live Inventory · Transparent Pricing
            </span>
            <h1 className="mt-4 text-3xl font-bold leading-tight tracking-tight sm:mt-5 sm:text-5xl lg:text-6xl">
              {t('hero.title1')}
              <span className="block text-emerald-400">{t('hero.title2')}</span>
            </h1>
            <p className="mt-3.5 text-sm leading-relaxed text-slate-300 sm:mt-5 sm:text-lg">
              {t('hero.subtitle')}
            </p>
            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:mt-8 sm:flex sm:flex-wrap sm:gap-3">
              <Link
                to="/store"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:bg-emerald-400"
              >
                {t('hero.shopCta')}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/fitness-tracker"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur transition hover:bg-white/20"
              >
                {t('hero.trackerCta')}
              </Link>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-3 border-t border-white/10 pt-5 text-[11px] text-slate-300 sm:mt-10 sm:flex sm:flex-wrap sm:gap-8 sm:pt-6 sm:text-xs">
              <div>
                <p className="text-lg font-bold text-white sm:text-xl">100%</p>
                <p>Server-verified totals</p>
              </div>
              <div>
                <p className="text-lg font-bold text-white sm:text-xl">₹1,999+</p>
                <p>Free shipping threshold</p>
              </div>
              <div>
                <p className="text-lg font-bold text-white sm:text-xl">24/7</p>
                <p>FitBuddy AI + ticket support</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Shop by Category */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
              Curated Essentials
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Shop by Category
            </h2>
          </div>
          <Link
            to="/store"
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:text-emerald-800"
          >
            View full catalogue
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="no-scrollbar flex gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:overflow-visible lg:grid-cols-5">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.key}
              to={`/store?category=${cat.key}`}
              className="group w-[138px] shrink-0 overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:-translate-y-0.5 hover:border-emerald-300 hover:shadow-md sm:w-auto"
            >
              <div className="aspect-[5/4] overflow-hidden bg-slate-100">
                <img
                  src={cat.image}
                  alt={cat.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                />
              </div>
              <div className="p-3 sm:p-4">
                <h3 className="text-xs font-semibold text-slate-900 group-hover:text-emerald-700 sm:text-sm">
                  {cat.title}
                </h3>
                <p className="mt-0.5 hidden text-xs text-slate-500 sm:block">{cat.subtitle}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Featured Products (live from backend) */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
              Live Catalogue
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Featured Products
            </h2>
          </div>
          <Link to="/store" className="text-sm font-semibold text-emerald-700 hover:underline">
            Explore all ({products.length})
          </Link>
        </div>

        <Alert type="error" message={error} onDismiss={() => setError('')} />

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-64 animate-pulse rounded-2xl bg-slate-200/70 sm:h-80" />
            ))}
          </div>
        ) : featured.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No active products found yet. Run the database seed script or add products from the Admin Panel.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {featured.map((product) => (
              <ProductCard key={product.id} product={product} onAdd={handleAdd} />
            ))}
          </div>
        )}
      </section>

      {/* Dual Promotional Banners */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-700 to-emerald-950 p-6 text-white sm:p-10">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
              Free Shipping Perk
            </span>
            <h3 className="mt-2 text-xl font-bold sm:text-3xl">
              Build your stack, save ₹99 shipping
            </h3>
            <p className="mt-3 max-w-md text-sm text-emerald-100/90">
              Orders reaching ₹1,999 automatically unlock free shipping during server-side checkout calculation.
            </p>
            <Link
              to="/store?category=protein"
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-emerald-900 transition hover:bg-emerald-50"
            >
              Shop Protein
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 to-slate-800 p-6 text-white sm:p-10">
            <span className="text-xs font-semibold uppercase tracking-widest text-emerald-400">
              Need Guidance?
            </span>
            <h3 className="mt-2 text-xl font-bold sm:text-3xl">
              Ask FitBuddy AI before you buy
            </h3>
            <p className="mt-3 max-w-md text-sm text-slate-300">
              Compare in-stock protein and supplements, review policies, check your orders, or open a support ticket with one click.
            </p>
            <Link
              to="/store/tickets"
              className="mt-6 inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Visit Support Center
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Best Sellers (live stock-sorted slice) */}
      {bestSellers.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
                Ready To Ship
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Best Sellers &amp; High Availability
              </h2>
            </div>
            <Link
              to="/store?inStock=true"
              className="text-sm font-semibold text-emerald-700 hover:underline"
            >
              Shop in-stock
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
            {bestSellers.map((product) => (
              <ProductCard key={`bs-${product.id}`} product={product} onAdd={handleAdd} />
            ))}
          </div>
        </section>
      )}

      {/* Why Choose Us */}
      <section className="mt-14 border-y border-slate-200 bg-white py-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
              Built for Reliability
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Why Athletes Choose FitOps Lite
            </h2>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {BENEFITS.map(({ icon: Icon, title, desc }) => (
              <div
                key={title}
                className="rounded-2xl border border-slate-200/80 bg-[#fafaf9] p-6 transition hover:border-emerald-200"
              >
                <div className="mb-4 inline-flex rounded-xl bg-emerald-100 p-3 text-emerald-700">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Demo Testimonials */}
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
              Community Feedback
            </p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              What Shoppers Say
            </h2>
          </div>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800 ring-1 ring-inset ring-amber-200">
            Demo Content
          </span>
        </div>
        <div className="grid gap-6 md:grid-cols-3">
          {DEMO_TESTIMONIALS.map((item) => (
            <div key={item.name} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="mb-3 flex gap-1 text-amber-500">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star key={s} className="h-4 w-4 fill-current" />
                ))}
              </div>
              <p className="text-sm leading-relaxed text-slate-700">"{item.quote}"</p>
              <div className="mt-4 border-t border-slate-100 pt-3">
                <p className="text-sm font-semibold text-slate-900">{item.name}</p>
                <p className="text-xs text-slate-500">{item.role}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Got Questions?
          </p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Frequently Asked Questions
          </h2>
        </div>
        <div className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {FAQS.map((faq, idx) => {
            const open = openFaq === idx;
            return (
              <div key={faq.q} className="px-6 py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? -1 : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left"
                >
                  <span className="text-sm font-semibold text-slate-900">{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-slate-400 transition ${
                      open ? 'rotate-180 text-emerald-600' : ''
                    }`}
                  />
                </button>
                {open && (
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">{faq.a}</p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
