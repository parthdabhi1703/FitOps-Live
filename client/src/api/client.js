export function normalizeApiBase(raw) {
  let base = String(raw || '').trim();
  if (!base) return '/api';
  base = base.replace(/\/+$/, '');
  // Collapse accidental duplicate trailing /api segments
  while (base.endsWith('/api/api')) {
    base = base.slice(0, -4);
  }
  // Append /api when an absolute backend origin is provided without the prefix
  if (/^https?:\/\//i.test(base) && !base.endsWith('/api')) {
    base = `${base}/api`;
  }
  return base || '/api';
}

function normalizeRequestPath(path) {
  const normalized = String(path || '').startsWith('/') ? String(path) : `/${path}`;
  if (API_BASE.endsWith('/api') && (normalized === '/api' || normalized.startsWith('/api/'))) {
    return normalized.slice(4) || '/';
  }
  return normalized;
}

const API_BASE = normalizeApiBase(
  import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || '/api'
);

let accessToken = null;
let refreshPromise = null;
let lastInstanceId = null;
const instanceListeners = new Set();

export function setAccessToken(token) {
  accessToken = token || null;
}

export function getAccessToken() {
  return accessToken;
}

export function subscribeInstanceId(listener) {
  instanceListeners.add(listener);
  if (lastInstanceId) listener(lastInstanceId);
  return () => instanceListeners.delete(listener);
}

function recordInstanceHeader(response) {
  const id = response.headers.get('x-fitops-instance');
  if (id && id !== lastInstanceId) {
    lastInstanceId = id;
    instanceListeners.forEach((fn) => fn(id));
  }
}

export class ApiClientError extends Error {
  constructor(message, status, code, details) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function performRefresh() {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then(async (res) => {
        recordInstanceHeader(res);
        if (!res.ok) {
          setAccessToken(null);
          return null;
        }
        const json = await res.json();
        const nextToken = json?.data?.accessToken || null;
        setAccessToken(nextToken);
        return json?.data || null;
      })
      .catch(() => {
        setAccessToken(null);
        return null;
      })
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, auth = true, retryOn401 = true, headers = {} } = options;

  const finalHeaders = { ...headers };
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (auth && accessToken) {
    finalHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const requestPath = normalizeRequestPath(path);
  const response = await fetch(`${API_BASE}${requestPath}`, {
    method,
    headers: finalHeaders,
    credentials: 'include',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });

  recordInstanceHeader(response);

  if (response.status === 401 && auth && retryOn401 && !requestPath.startsWith('/auth/')) {
    const refreshed = await performRefresh();
    if (refreshed?.accessToken) {
      return apiRequest(path, { ...options, retryOn401: false });
    }
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.success === false) {
    const err = payload?.error || {};
    throw new ApiClientError(
      err.message || `Request failed with status ${response.status}`,
      response.status,
      err.code || 'REQUEST_FAILED',
      err.details
    );
  }

  return payload;
}

export { API_BASE };

export async function trySilentRefresh() {
  return performRefresh();
}

export function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      search.set(key, String(value));
    }
  });
  const str = search.toString();
  return str ? `?${str}` : '';
}
