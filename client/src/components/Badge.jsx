import { humanizeStatus } from '../utils/format';

const COLOR_MAP = {
  // Orders
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  confirmed: 'bg-sky-50 text-sky-700 ring-sky-200',
  packed: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  shipped: 'bg-violet-50 text-violet-700 ring-violet-200',
  delivered: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  // Onboarding
  profile_complete: 'bg-sky-50 text-sky-700 ring-sky-200',
  first_order: 'bg-indigo-50 text-indigo-700 ring-indigo-200',
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  // Tickets
  open: 'bg-amber-50 text-amber-700 ring-amber-200',
  in_progress: 'bg-sky-50 text-sky-700 ring-sky-200',
  resolved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  closed: 'bg-slate-100 text-slate-600 ring-slate-200',
  low: 'bg-slate-100 text-slate-600 ring-slate-200',
  medium: 'bg-amber-50 text-amber-700 ring-amber-200',
  high: 'bg-rose-50 text-rose-700 ring-rose-200',
  // Notifications
  mock_sent: 'bg-amber-50 text-amber-800 ring-amber-300',
  mock: 'bg-amber-50 text-amber-800 ring-amber-300',
  sent: 'bg-sky-50 text-sky-700 ring-sky-200',
  read: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  failed: 'bg-rose-50 text-rose-700 ring-rose-200',
  whatsapp_cloud: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  // Roles
  admin: 'bg-slate-900 text-white ring-slate-900',
  customer: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  inactive: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function Badge({ value, label, className = '' }) {
  const tone = COLOR_MAP[value] || 'bg-slate-100 text-slate-700 ring-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset whitespace-nowrap ${tone} ${className}`}
    >
      {label || humanizeStatus(value)}
    </span>
  );
}
