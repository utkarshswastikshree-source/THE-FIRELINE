import { agentService } from './agentService';
import { predictionService } from './predictionService';
import { analyticsService } from './analyticsService';

/** Compatibility facade for resource, risk, and mission analytics services. */
export const resourceService = {
  getUnits: ({ useDemo = false, stepIndex = 0 } = {}) =>
    agentService.getAgents({ useDemo, stepIndex }),

  getRiskIntelligence: ({ useDemo = false, simulationId = null, currentStep = 0 } = {}) =>
    predictionService.requestPrediction({ useDemo, simulationId, currentStep }),

  getMissionAnalytics: ({ useDemo = false, simulationId = null } = {}) =>
    analyticsService.getMissionAnalytics({ useDemo, simulationId }),
};
