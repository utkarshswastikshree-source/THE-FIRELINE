import { useCallback, useEffect, useState } from 'react';
import { API_BASE_URL, checkBackendHealth } from '../services/apiClient';

/**
 * Monitors Python FastAPI backend connectivity and manages demo-mode state.
 */
export function useBackendStatus() {
  const [status, setStatus] = useState({
    state: 'checking', // 'checking' | 'connected' | 'demo'
    connected: false,
    baseUrl: API_BASE_URL,
    latencyMs: null,
    version: null,
    reason: null,
    lastChecked: null,
  });

  const checkConnection = useCallback(async () => {
    setStatus((prev) => ({ ...prev, state: 'checking' }));
    const result = await checkBackendHealth();
    setStatus({
      state: result.connected ? 'connected' : 'demo',
      connected: result.connected,
      baseUrl: result.baseUrl,
      latencyMs: result.latencyMs ?? null,
      version: result.version ?? null,
      reason: result.reason ?? null,
      lastChecked: new Date(),
    });
    return result;
  }, []);

  useEffect(() => {
    checkConnection();
  }, [checkConnection]);

  return {
    backendStatus: status,
    isDemoMode: !status.connected,
    checkConnection,
  };
}
