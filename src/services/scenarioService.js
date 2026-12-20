import { API_ENDPOINTS, apiRequest } from './apiClient';
import { DEMO_SCENARIOS } from '../demo/demoScenarios';

export const scenarioService = {
  async compareScenarios({
    useDemo = false,
    simulationId = null,
    scenarioIds = ['baseline', 'manual', 'optimised'],
  } = {}) {
    if (useDemo) {
      const filtered = DEMO_SCENARIOS.filter((scenario) => scenarioIds.includes(scenario.id));
      return {
        scenarios: filtered.length ? filtered : DEMO_SCENARIOS,
        dataSource: 'demo',
        endpointPending: false,
      };
    }

    if (!simulationId) {
      return {
        scenarios: [],
        dataSource: 'backend-unavailable',
        endpointPending: false,
        fallbackReason: 'No active backend simulation is available for comparison.',
      };
    }

    try {
      const data = await apiRequest(API_ENDPOINTS.SCENARIOS_COMPARE, {
        method: 'POST',
        body: { simulation_id: simulationId, scenarios: scenarioIds },
      });
      const list = Array.isArray(data?.scenarios) ? data.scenarios : null;
      if (!list) throw new Error('Scenario comparison returned an invalid response.');
      return {
        scenarios: list.map((scenario) => ({ ...scenario, dataSource: 'backend' })),
        dataSource: 'backend',
        endpointPending: false,
        comparisonScope: data.comparison_scope,
        unsupportedMetrics: data.unsupported_metrics || [],
      };
    } catch (error) {
      return {
        scenarios: [],
        dataSource: 'backend-unavailable',
        endpointPending: Boolean(error?.isEndpointMissing),
        fallbackReason: error?.message || 'Live scenario comparison failed.',
      };
    }
  },
};
