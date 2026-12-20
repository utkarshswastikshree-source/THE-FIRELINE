/**
 * Base HTTP client for THE FIRELINE FastAPI backend.
 *
 * In local Vite development, requests go to the local FastAPI server.
 * In the single-service production deployment, an empty base URL makes
 * requests same-origin (for example, /api/v1/health).
 */

const defaultApiBaseUrl = import.meta.env.DEV ? 'http://localhost:8000' : '';

export const API_BASE_URL = String(
  import.meta.env.VITE_API_BASE_URL ?? defaultApiBaseUrl
).replace(/\\/+$/, '');

export const API_TIMEOUT_MS = Number(import.meta.env.VITE_API_TIMEOUT_MS || 10000);
export const FORCE_DEMO_MODE =
  String(import.meta.env.VITE_FORCE_DEMO_MODE || 'false').toLowerCase() === 'true';

/**
 * Endpoint registry aligned with the FastAPI simulation-lifecycle branch.
 * Simulation lifecycle and analytics routes are simulation-ID scoped.
 */
export const API_ENDPOINTS = Object.freeze({
  HEALTH: '/api/v1/health',
  ENVIRONMENT: '/api/v1/environment',
  SIMULATIONS: '/api/v1/simulations',
  SIMULATION_UNITS: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/units`,
  SIMULATION_RESOURCE_DEMANDS: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/resource-demands`,
  SIMULATION_ANALYTICS: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/analytics`,
  SIMULATION_EVENTS: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/events`,
  SIMULATION_STATE: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}`,
  SIMULATION_START: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/start`,
  SIMULATION_STEP: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/step`,
  SIMULATION_PAUSE: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/pause`,
  SIMULATION_RESUME: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/resume`,
  SIMULATION_RESET: (simulationId) => `/api/v1/simulations/${encodeURIComponent(simulationId)}/reset`,
  PREDICTION: '/api/v1/predictions',
  AGENTS: '/api/v1/agents',
  AGENTS_ALLOCATE: '/api/v1/agents/allocate',
  SCENARIOS_COMPARE: '/api/v1/scenarios/compare',
});

export class ApiError extends Error {
  constructor(message, { status = 0, url = '', isEndpointMissing = false, cause = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.url = url;
    this.isEndpointMissing = isEndpointMissing;
    this.cause = cause;
  }
}

/** Execute a JSON request with timeout, AbortController, and explicit error metadata. */
export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, timeoutMs = API_TIMEOUT_MS, signal: externalSignal } = options;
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
      const isEndpointMissing = response.status === 404 || response.status === 405;
      throw new ApiError(
        errorText || `Backend responded with HTTP ${response.status}`,
        { status: response.status, url, isEndpointMissing }
      );
    }

    if (response.status === 204) return null;
    return await response.json();
  } catch (err) {
    if (err instanceof ApiError) throw err;
    const message = err?.name === 'AbortError'
      ? `Request timed out after ${timeoutMs}ms`
      : err?.message || 'Network/CORS error reaching FastAPI backend';
    throw new ApiError(message, { url, cause: err });
  } finally {
    clearTimeout(timer);
    if (externalSignal) externalSignal.removeEventListener('abort', onExternalAbort);
  }
}

/** Probe FastAPI /api/v1/health. */
export async function checkBackendHealth() {
  if (FORCE_DEMO_MODE) {
    return {
      connected: false,
      mode: 'demo',
      baseUrl: API_BASE_URL,
      reason: 'VITE_FORCE_DEMO_MODE=true',
    };
  }

  try {
    const started = performance.now();
    const payload = await apiRequest(API_ENDPOINTS.HEALTH, { timeoutMs: 10000 });
    const latencyMs = Math.round(performance.now() - started);
    const healthy = payload?.status === 'healthy'
      || payload?.status === 'ok'
      || payload?.backend === 'operational';

    return {
      connected: healthy,
      mode: healthy ? 'backend' : 'demo',
      baseUrl: API_BASE_URL,
      latencyMs,
      backendState: payload?.backend || payload?.status || 'unknown',
      payload,
      reason: healthy ? null : 'Unexpected health payload',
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
