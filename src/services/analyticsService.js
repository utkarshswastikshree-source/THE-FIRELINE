import { API_ENDPOINTS, apiRequest } from './apiClient';
import { DEMO_MISSION_ANALYTICS } from '../demo/demoAnalytics';

function unavailableAnalytics(reason, endpointPending = false) {
  return {
    dataSource: 'backend',
    endpointPending,
    metrics: null,
    fallbackReason: reason,
  };
}

function validateAnalytics(payload, simulationId) {
  if (!payload || payload.simulation_id !== simulationId ||
      !payload.fire || !payload.resources || !payload.movement ||
      !payload.protection || !payload.optimization) {
    throw new Error('Backend returned an invalid Mission Analytics response.');
  }
  if (!Number.isInteger(payload.current_step) || payload.current_step < 0 ||
      !Number.isFinite(payload.elapsed_minutes) || payload.elapsed_minutes < 0) {
    throw new Error('Backend returned invalid simulation timing metrics.');
  }
  return { ...payload, dataSource: 'backend', endpointPending: false };
}

export const analyticsService = {
  async getMissionAnalytics({ useDemo = false, simulationId = null } = {}) {
    if (useDemo) {
      return { ...DEMO_MISSION_ANALYTICS, dataSource: 'demo', endpointPending: false };
    }
    if (!simulationId) return unavailableAnalytics('No active simulation ID.');

    try {
      const payload = await apiRequest(API_ENDPOINTS.SIMULATION_ANALYTICS(simulationId));
      return validateAnalytics(payload, simulationId);
    } catch (error) {
      if (error?.isEndpointMissing) {
        return unavailableAnalytics('Backend analytics endpoint is not implemented yet.', true);
      }
      return unavailableAnalytics(error?.message || 'Unable to load mission analytics.');
    }
  },
};
