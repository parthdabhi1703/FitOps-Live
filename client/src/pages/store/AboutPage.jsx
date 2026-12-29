import { Dumbbell, HeartPulse, ShieldCheck, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function AboutPage() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-3">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          FitOps Lite 3.0
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
          {t('pages.aboutTitle')}
        </h1>
        <p className="max-w-3xl text-base leading-relaxed text-slate-600">
          FitOps Lite is a demonstration fitness-commerce and wellness operations platform combining a mobile-first PWA storefront, server-verified discount pricing, multilingual support (English, Hindi, Gujarati), FitTrack Pro membership tracking, Gemini-powered FitBuddy AI, and a connected MERN admin console.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        {[
          {
            icon: Dumbbell,
            title: 'Real-Time Commerce Engine',
            desc: 'All MRP discounts, selling prices, 18% GST, shipping thresholds, and atomic stock updates run strictly on the Express/MongoDB backend.',
          },
          {
            icon: HeartPulse,
            title: 'Privacy-First Wellness',
            desc: 'BMI screening requires explicit consent, separates minor vs adult ranges, provides downloadable PDF reports, and never shares health data with Gemini.',
          },
          {
            icon: Sparkles,
            title: 'Multilingual FitBuddy AI',
            desc: 'Powered by @google/genai with deterministic fallback mode so shoppers can explore products, policies, and their own orders in EN, HI, or GU.',
          },
          {
            icon: ShieldCheck,
            title: 'Security & Load Balancing',
            desc: 'Helmet, CORS allowlist, Zod validation, rotating HttpOnly refresh cookies, RBAC, and Docker + Nginx routing across two stateless API instances.',
          },
        ].map(({ icon: Icon, title, desc }) => (
          <div key={title} className="card p-6">
            <div className="mb-3 inline-flex rounded-xl bg-emerald-100 p-2.5 text-emerald-700">
              <Icon className="h-5 w-5" />
            </div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            <p className="mt-1.5 text-sm text-slate-600">{desc}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3">
        <Link to="/store" className="btn-accent">{t('hero.shopCta')}</Link>
        <Link to="/fitness-tracker" className="btn-secondary">{t('nav.fitnessTracker')}</Link>
      </div>
    </div>
  );
}
