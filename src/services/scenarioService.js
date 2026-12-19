import { API_ENDPOINTS, apiRequest } from './apiClient';
import { DEMO_SCENARIOS } from '../demo/demoScenarios';

/**
 * Counterfactual Scenario Comparison service — Contract v1.
 * Endpoint: POST /api/v1/scenarios/compare
 * Status on team/main: pending backend implementation.
 */
export const scenarioService = {
  async compareScenarios({
    useDemo = false,
    simulationId = null,
    scenarioIds = ['baseline', 'manual', 'optimised'],
  } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.SCENARIOS_COMPARE, {
          method: 'POST',
          body: {
            ...(simulationId ? { simulation_id: simulationId } : {}),
            scenarios: scenarioIds,
          },
        });
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.scenarios)
            ? data.scenarios
            : Array.isArray(data?.results)
              ? data.results
              : null;

        if (list) {
          return {
            scenarios: list.map((s) => ({ ...s, dataSource: 'backend' })),
            dataSource: 'backend',
            endpointPending: false,
          };
        }
      } catch (err) {
        const filtered = DEMO_SCENARIOS.filter((s) => scenarioIds.includes(s.id));
        return {
          scenarios: filtered.length ? filtered : DEMO_SCENARIOS,
          dataSource: 'demo',
          endpointPending: Boolean(err?.isEndpointMissing),
          fallbackReason: err?.message || 'Scenario compare endpoint unavailable',
        };
      }
    }

    const filtered = DEMO_SCENARIOS.filter((s) => scenarioIds.includes(s.id));
    return {
      scenarios: filtered.length ? filtered : DEMO_SCENARIOS,
      dataSource: 'demo',
      endpointPending: false,
    };
  },
};
