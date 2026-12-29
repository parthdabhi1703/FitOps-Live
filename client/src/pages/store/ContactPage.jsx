import { Clock, LifeBuoy, Mail, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

export function ContactPage() {
  const { t } = useTranslation();

  return (
    <div className="mx-auto max-w-4xl space-y-8 px-4 py-12 sm:px-6 lg:px-8">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
          Customer Care
        </p>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">
          {t('pages.contactTitle')}
        </h1>
        <p className="text-sm text-slate-600">
          The fastest way to get help with an order, return, or product is through our connected Support Ticket system.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <Mail className="h-5 w-5 text-emerald-600" />
          <p className="mt-2 text-sm font-bold text-slate-900">Demo Support Email</p>
          <p className="mt-1 text-xs text-slate-500">support@demo.fitops.local</p>
        </div>
        <div className="card p-5">
          <Clock className="h-5 w-5 text-emerald-600" />
          <p className="mt-2 text-sm font-bold text-slate-900">Support Hours</p>
          <p className="mt-1 text-xs text-slate-500">Mon–Sat, 9:00 AM – 7:00 PM IST</p>
        </div>
        <div className="card p-5">
          <MapPin className="h-5 w-5 text-emerald-600" />
          <p className="mt-2 text-sm font-bold text-slate-900">Location (Demo)</p>
          <p className="mt-1 text-xs text-slate-500">Gujarat &amp; Bengaluru, India</p>
        </div>
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-4 bg-emerald-50 p-6 ring-1 ring-emerald-200">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <LifeBuoy className="h-5 w-5 text-emerald-600" />
            Raise a Support Ticket
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Link directly to an order and track admin replies right inside your account.
          </p>
        </div>
        <Link to="/store/tickets?new=1" className="btn-accent">
          Open Support Center
        </Link>
      </div>
    </div>
  );
}
