import { apiRequest } from './apiClient';
import {
  DEMO_FRAME_COUNT,
  getDemoSimulationFrame,
} from '../demo/demoGridGenerator';

/**
 * Simulation API adapter for Member 3 (Python FastAPI fire simulation)
 * and Member 4 (spread prediction overlay).
 *
 * Endpoints:
 *   GET  /api/v1/simulation/state?step=<n>
 *   POST /api/v1/simulation/step        { currentStep, steps }
 *   POST /api/v1/simulation/reset       { scenarioId }
 *   GET  /api/v1/simulation/predict?horizonMin=<m>
 *   POST /api/v1/simulation/firebreak   { x, y }
 */

const localDemoState = {
  stepIndex: 0,
  extraFirebreaks: [],
};

export const simulationService = {
  /**
   * Fetch current simulation state matching SimulationState schema.
   */
  async getState({ useDemo = false, stepIndex } = {}) {
    if (!useDemo) {
      try {
        const query = stepIndex !== undefined ? `?step=${stepIndex}` : '';
        const data = await apiRequest(`/api/v1/simulation/state${query}`);
        return { ...data, dataSource: 'live' };
      } catch {
        // Fallback transparently to clearly labeled demo fixture
      }
    }
    const targetStep = stepIndex !== undefined ? stepIndex : localDemoState.stepIndex;
    localDemoState.stepIndex = targetStep;
    return getDemoSimulationFrame(targetStep, localDemoState.extraFirebreaks);
  },

  /**
   * Advance simulation by one or more discrete steps.
   * In demo mode, advances through static pre-authored fixture frames only.
   */
  async step({ currentStep, steps = 1, useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/simulation/step', {
          method: 'POST',
          body: { currentStep, steps },
        });
        return { ...data, dataSource: 'live' };
      } catch {
        // Fallback to demo fixture frame
      }
    }
    const base = currentStep !== undefined ? currentStep : localDemoState.stepIndex;
    const nextStep = Math.min(DEMO_FRAME_COUNT - 1, base + steps);
    localDemoState.stepIndex = nextStep;
    return getDemoSimulationFrame(nextStep, localDemoState.extraFirebreaks);
  },

  /**
   * Reset simulation to step 0 and clear placed demo firebreaks.
   */
  async reset({ scenarioId = 'demo-ooty-sector-4', useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/simulation/reset', {
          method: 'POST',
          body: { scenarioId },
        });
        return { ...data, dataSource: 'live' };
      } catch {
        // Fallback to demo fixture frame
      }
    }
    localDemoState.stepIndex = 0;
    localDemoState.extraFirebreaks = [];
    return getDemoSimulationFrame(0, []);
  },

  /**
   * Place a containment firebreak annotation at cell (x, y).
   * When live backend is connected, delegates to Member 3 physics state.
   */
  async toggleFirebreakCell({ x, y, currentStep, useDemo = false }) {
    if (!useDemo) {
      try {
        const data = await apiRequest('/api/v1/simulation/firebreak', {
          method: 'POST',
          body: { x, y },
        });
        return { ...data, dataSource: 'live' };
      } catch {
        // Fallback to local visual annotation in demo mode
      }
    }

    const idx = localDemoState.extraFirebreaks.findIndex((fb) => fb.x === x && fb.y === y);
    if (idx >= 0) {
      localDemoState.extraFirebreaks.splice(idx, 1);
    } else {
      localDemoState.extraFirebreaks.push({ x, y });
    }
    const step = currentStep !== undefined ? currentStep : localDemoState.stepIndex;
    return getDemoSimulationFrame(step, localDemoState.extraFirebreaks);
  },

  /**
   * Fetch predicted spread probability matrix (Member 4).
   */
  async getPrediction({ horizonMin = 15, currentStep = 0, useDemo = false } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(`/api/v1/simulation/predict?horizonMin=${horizonMin}`);
        return { ...data, dataSource: 'live' };
      } catch {
        // Fallback to static fixture matrix
      }
    }
    const frame = getDemoSimulationFrame(currentStep, localDemoState.extraFirebreaks);
    return {
      horizonLabel: `+${horizonMin} min`,
      predictedSpread: frame.predictedSpread,
      dataSource: 'demo',
    };
  },
};
