export const ROLES = Object.freeze({
  ADMIN: 'admin',
  CUSTOMER: 'customer',
});

export const ONBOARDING_STATUSES = Object.freeze({
  PENDING: 'pending',
  PROFILE_COMPLETE: 'profile_complete',
  FIRST_ORDER: 'first_order',
  ACTIVE: 'active',
});

export const ORDER_STATUSES = Object.freeze({
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  PACKED: 'packed',
  SHIPPED: 'shipped',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
});

export const TICKET_STATUSES = Object.freeze({
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
});

export const TICKET_PRIORITIES = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
});

export const TICKET_CATEGORIES = Object.freeze({
  ORDER: 'order',
  PRODUCT: 'product',
  ONBOARDING: 'onboarding',
  BILLING: 'billing',
  OTHER: 'other',
});

export const LANGUAGES = Object.freeze(['en', 'hi', 'gu']);

export const HEALTH_CHECKUP_STATUSES = Object.freeze({
  PENDING: 'pending',
  COMPLETED: 'completed',
  SKIPPED: 'skipped',
});

export const FITNESS_GOALS = Object.freeze([
  'weight_loss',
  'weight_gain',
  'maintain',
  'general_fitness',
]);

export const REFRESH_COOKIE_NAME = 'fitops_refresh_token';
export const BCRYPT_SALT_ROUNDS = 12;
