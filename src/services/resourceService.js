import { apiRequest } from './apiClient';
import { DEMO_MISSION_ANALYTICS, DEMO_RISK_INTELLIGENCE } from '../demo/demoAnalytics';
import { getDemoSimulationFrame } from '../demo/demoGridGenerator';

/**
 * Resource, Risk Intelligence & Mission Analytics API adapter.
 * Primary integration point for Member 2 (Analytics & Resource Dashboard)
 * and Member 4 (Adaptation Engine signals).
 *
 * Endpoints:
 *   GET /api/v1/resources/units
 *   GET /api/v1/analytics/risk
 *   GET /api/v1/analytics/mission
 */

export const resourceService = {
  async getUnits({ stepIndex = 0, useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/resources/units');
        if (Array.isArray(data?.units)) {
          return { units: data.units, dataSource: 'live' };
        }
      } catch {
        // Fallback to demo fixture
      }
    }
    const frame = getDemoSimulationFrame(stepIndex);
    return { units: frame.units, dataSource: 'demo' };
  },

  async getRiskIntelligence({ useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/analytics/risk');
        return { ...data, dataSource: 'live' };
      } catch {
        // Fallback to demo fixture
      }
    }
    return DEMO_RISK_INTELLIGENCE;
  },

  async getMissionAnalytics({ useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/analytics/mission');
        return { ...data, dataSource: 'live' };
      } catch {
        // Fallback to demo fixture
      }
    }
    return DEMO_MISSION_ANALYTICS;
  },
};
