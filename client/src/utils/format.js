export function formatInr(paise) {
  const amount = Number(paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function humanizeStatus(value) {
  if (!value) return '—';
  return String(value)
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

export const ORDER_STATUS_NEXT = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['packed', 'cancelled'],
  packed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const ONBOARDING_OPTIONS = [
  'pending',
  'profile_complete',
  'first_order',
  'active',
];

export const TICKET_STATUS_OPTIONS = ['open', 'in_progress', 'resolved', 'closed'];
export const TICKET_PRIORITY_OPTIONS = ['low', 'medium', 'high'];
export const TICKET_CATEGORY_OPTIONS = ['order', 'product', 'onboarding', 'billing', 'other'];
