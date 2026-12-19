import { API_ENDPOINTS, apiRequest } from './apiClient';
import { DEMO_RISK_INTELLIGENCE } from '../demo/demoAnalytics';

/**
 * Prediction & Risk Intelligence service — Contract v1.
 * Endpoint: POST /api/v1/predictions
 *
 * RELIABILITY RULE:
 * Never present fabricated AI predictions as actual backend results.
 * When live backend mode is requested and POST /api/v1/predictions fails,
 * return `dataSource: 'unavailable'` with explicit reason rather than fake AI output.
 */
export const predictionService = {
  async requestPrediction({ useDemo = false, simulationId = null, currentStep = 0, horizonSteps = 2 } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.PREDICTION, {
          method: 'POST',
          body: {
            ...(simulationId ? { simulation_id: simulationId } : {}),
            current_step: currentStep,
            horizon_steps: horizonSteps,
          },
        });
        return {
          available: true,
          ...data,
          dataSource: 'backend',
          endpointPending: false,
        };
      } catch (err) {
        return {
          available: false,
          predicted_cells: [],
          horizon_label: `+${horizonSteps * 10} min`,
          dataSource: 'unavailable',
          endpointPending: Boolean(err?.isEndpointMissing),
          reason: err?.isEndpointMissing
            ? 'POST /api/v1/predictions is not yet implemented on backend.'
            : err?.message || 'Prediction request failed.',
        };
      }
    }

    return {
      available: true,
      horizon_label: `+${horizonSteps * 10} min`,
      ...DEMO_RISK_INTELLIGENCE,
      dataSource: 'demo',
      endpointPending: false,
    };
  },
};
