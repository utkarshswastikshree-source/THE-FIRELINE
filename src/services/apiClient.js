/**
 * Base HTTP client for the Python FastAPI backend (Member 3 & Member 4).
 * Configured via VITE_API_BASE_URL (default: http://localhost:8000).
 */

export const API_BASE_URL = (
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
).replace(/\/+$/, '');

export const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS || 4000);
export const FORCE_DEMO_MODE =
  String(import.meta.env.VITE_FORCE_DEMO_MODE || 'false').toLowerCase() === 'true';

export class ApiError extends Error {
  constructor(message, { status = 0, url = '', cause = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.url = url;
    this.cause = cause;
  }
}

/**
 * Execute a typed JSON request with timeout handling.
 */
export async function apiRequest(path, options = {}) {
  const {
    method = 'GET',
    body,
    headers = {},
    timeoutMs = API_TIMEOUT_MS,
    signal: externalSignal,
  } = options;

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new ApiError('Request aborted', { url });
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new ApiError(
        errorText || `Backend responded with HTTP ${response.status}`,
        { status: response.status, url }
      );
    }

    if (response.status === 204) {
      return null;
    }

    return await response.json();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const message =
      err?.name === 'AbortError'
        ? `Request timed out after ${timeoutMs}ms`
        : err?.message || 'Network error reaching backend';
    throw new ApiError(message, { url, cause: err });
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener('abort', onExternalAbort);
    }
  }
}

/**
 * Probe backend readiness via FastAPI health route.
 * Expected response: { status: "ok", version?: string, services?: object }
 */
export async function checkBackendHealth() {
  if (FORCE_DEMO_MODE) {
    return { connected: false, mode: 'demo', baseUrl: API_BASE_URL, reason: 'VITE_FORCE_DEMO_MODE=true' };
  }

  try {
    const started = performance.now();
    const payload = await apiRequest('/api/v1/health', { timeoutMs: 2000 });
    const latencyMs = Math.round(performance.now() - started);
    return {
      connected: true,
      mode: 'live',
      baseUrl: API_BASE_URL,
      latencyMs,
      version: payload?.version || 'v1',
      payload,
    };
  } catch (err) {
    return {
      connected: false,
      mode: 'demo',
      baseUrl: API_BASE_URL,
      reason: err?.message || 'Backend unreachable',
    };
  }
}
