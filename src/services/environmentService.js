import { API_ENDPOINTS, apiRequest } from './apiClient';
import { getDemoEnvironment } from '../demo/demoGridGenerator';

/**
 * Environment service — Contract v1.
 * Endpoint: GET /api/v1/environment
 * Status on team/main: pending backend implementation.
 */
export const environmentService = {
  async getEnvironment({ useDemo = false, stepIndex = 0 } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.ENVIRONMENT);
        return {
          ...data,
          dataSource: 'backend',
          endpointPending: false,
        };
      } catch (err) {
        return {
          ...getDemoEnvironment(stepIndex),
          dataSource: 'demo',
          endpointPending: Boolean(err?.isEndpointMissing),
          fallbackReason: err?.message || 'Environment endpoint unavailable',
        };
      }
    }

    return {
      ...getDemoEnvironment(stepIndex),
      dataSource: 'demo',
      endpointPending: false,
    };
  },
};
