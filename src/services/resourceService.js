import { agentService } from './agentService';
import { predictionService } from './predictionService';
import { DEMO_MISSION_ANALYTICS } from '../demo/demoAnalytics';

/**
 * Compatibility facade preserving Member 2 imports without duplicating API logic.
 * Delegates agents -> agentService and risk -> predictionService.
 */
export const resourceService = {
  getUnits: ({ useDemo = false, stepIndex = 0 } = {}) =>
    agentService.getAgents({ useDemo, stepIndex }),

  getRiskIntelligence: ({ useDemo = false, simulationId = null, currentStep = 0 } = {}) =>
    predictionService.requestPrediction({ useDemo, simulationId, currentStep }),

  /**
   * Mission analytics endpoint is not yet confirmed in Contract v1.
   * Returns clearly labeled demo fixtures until backend analytics route is finalized.
   */
  async getMissionAnalytics() {
    return {
      ...DEMO_MISSION_ANALYTICS,
      dataSource: 'demo',
      endpointPending: true,
    };
  },
};
