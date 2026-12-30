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
  const {
    method = 'GET',
    body,
    auth = true,
    retryOn401 = true,
    headers = {},
    signal: externalSignal,
    timeoutMs = 0,
  } = options;

  const finalHeaders = { ...headers };
  if (body !== undefined) {
    finalHeaders['Content-Type'] = 'application/json';
  }
  if (auth && accessToken) {
    finalHeaders.Authorization = `Bearer ${accessToken}`;
  }

  const requestPath = normalizeRequestPath(path);
  let timeoutId;
  let timedOut = false;
  const controller = externalSignal || timeoutMs > 0 ? new AbortController() : null;

  const onExternalAbort = () => controller?.abort();
  if (externalSignal && controller) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', onExternalAbort, { once: true });
    }
  }
  if (timeoutMs > 0 && controller) {
    timeoutId = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
  }

  let response;
  try {
    response = await fetch(`${API_BASE}${requestPath}`, {
      method,
      headers: finalHeaders,
      credentials: 'include',
      ...(controller ? { signal: controller.signal } : {}),
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch (err) {
    if (err?.name === 'AbortError') {
      if (timedOut) {
        throw new ApiClientError(
          'Request timed out. Please try again.',
          408,
          'TIMEOUT'
        );
      }
      throw new ApiClientError('Request was cancelled.', 0, 'ABORTED');
    }
    throw new ApiClientError(
      'Unable to reach the server. Please check your internet connection and try again.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
    if (externalSignal && controller) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }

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
