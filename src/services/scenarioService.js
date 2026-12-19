import { apiRequest } from './apiClient';
import { DEMO_SCENARIOS } from '../demo/demoScenarios';

/**
 * Counterfactual Scenario API adapter for Member 1 (Response Laboratory)
 * and Member 4 (autonomous strategy evaluation).
 *
 * Endpoints:
 *   GET  /api/v1/scenarios
 *   POST /api/v1/scenarios/compare  { scenarioIds: string[] }
 */

export const scenarioService = {
  async listScenarios({ useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/scenarios');
        if (Array.isArray(data?.scenarios)) {
          return {
            scenarios: data.scenarios.map((s) => ({ ...s, dataSource: 'live' })),
            dataSource: 'live',
          };
        }
      } catch {
        // Fallback to demo fixtures
      }
    }
    return {
      scenarios: DEMO_SCENARIOS,
      dataSource: 'demo',
    };
  },

  async compareScenarios({ scenarioIds = ['baseline', 'manual', 'optimised'], useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/scenarios/compare', {
          method: 'POST',
          body: { scenarioIds },
        });
        if (Array.isArray(data?.scenarios)) {
          return {
            scenarios: data.scenarios.map((s) => ({ ...s, dataSource: 'live' })),
            dataSource: 'live',
          };
        }
      } catch {
        // Fallback to demo fixtures
      }
    }
    const filtered = DEMO_SCENARIOS.filter((s) => scenarioIds.includes(s.id));
    return {
      scenarios: filtered.length ? filtered : DEMO_SCENARIOS,
      dataSource: 'demo',
    };
  },
};
