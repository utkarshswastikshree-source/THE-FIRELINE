import { API_ENDPOINTS, apiRequest } from './apiClient';
import {
  DEMO_FRAME_COUNT,
  getDemoSimulationState,
} from '../demo/demoGridGenerator';
import { normalizeStatus } from '../types/schemas';

/**
 * Simulation lifecycle service — Contract v1.
 *
 * Prepared endpoints:
 *   POST /api/v1/simulation/start
 *   GET  /api/v1/simulation/state
 *   POST /api/v1/simulation/step
 *   POST /api/v1/simulation/pause
 *   POST /api/v1/simulation/resume
 *   POST /api/v1/simulation/reset
 *
 * Firebreak placement endpoint is intentionally NOT called until confirmed
 * by the backend team.
 *
 * Status on team/main: pending backend implementation.
 */

function tagBackendState(data) {
  return {
    ...data,
    status: normalizeStatus(data?.status),
    dataSource: 'backend',
    endpointPending: false,
  };
}

function demoFallback(stepIndex, options = {}, err = null) {
  const frame = getDemoSimulationState(stepIndex, options);
  return {
    ...frame,
    dataSource: 'demo',
    endpointPending: Boolean(err?.isEndpointMissing),
    fallbackReason: err?.message || null,
  };
}

export const simulationService = {
  /** Initial load of full 64×64 grid + state. */
  async getState({ useDemo = false, stepIndex = 0, simulationId = null } = {}) {
    if (!useDemo) {
      try {
        const query = simulationId
          ? `?simulation_id=${encodeURIComponent(simulationId)}`
          : '';
        const data = await apiRequest(`${API_ENDPOINTS.SIMULATION_STATE}${query}`);
        return tagBackendState(data);
      } catch (err) {
        return demoFallback(stepIndex, { includeChangedFromPrev: false }, err);
      }
    }
    return demoFallback(stepIndex, { includeChangedFromPrev: false });
  },

  /** Start a new or idle simulation session. */
  async start({ useDemo = false, payload = {} } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.SIMULATION_START, {
          method: 'POST',
          body: payload,
        });
        return tagBackendState(data);
      } catch (err) {
        return { ...demoFallback(0, {}, err), status: 'running' };
      }
    }
    return { ...demoFallback(0), status: 'running' };
  },

  /** Advance simulation by one 10-minute step; returns `changed_cells` delta. */
  async step({ useDemo = false, simulationId = null, currentStep = 0 } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.SIMULATION_STEP, {
          method: 'POST',
          body: {
            ...(simulationId ? { simulation_id: simulationId } : {}),
            current_step: currentStep,
          },
        });
        return tagBackendState(data);
      } catch (err) {
        const nextStep = Math.min(DEMO_FRAME_COUNT - 1, currentStep + 1);
        return demoFallback(nextStep, { includeChangedFromPrev: true }, err);
      }
    }
    const nextStep = Math.min(DEMO_FRAME_COUNT - 1, currentStep + 1);
    return demoFallback(nextStep, { includeChangedFromPrev: true });
  },

  async pause({ useDemo = false, simulationId = null, currentStep = 0 } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.SIMULATION_PAUSE, {
          method: 'POST',
          body: simulationId ? { simulation_id: simulationId } : {},
        });
        return tagBackendState(data);
      } catch (err) {
        return { ...demoFallback(currentStep, {}, err), status: 'paused' };
      }
    }
    return { ...demoFallback(currentStep), status: 'paused' };
  },

  async resume({ useDemo = false, simulationId = null, currentStep = 0 } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.SIMULATION_RESUME, {
          method: 'POST',
          body: simulationId ? { simulation_id: simulationId } : {},
        });
        return tagBackendState(data);
      } catch (err) {
        return { ...demoFallback(currentStep, {}, err), status: 'running' };
      }
    }
    return { ...demoFallback(currentStep), status: 'running' };
  },

  async reset({ useDemo = false, simulationId = null } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.SIMULATION_RESET, {
          method: 'POST',
          body: simulationId ? { simulation_id: simulationId } : {},
        });
        return tagBackendState(data);
      } catch (err) {
        return { ...demoFallback(0, {}, err), status: 'idle' };
      }
    }
    return { ...demoFallback(0), status: 'idle' };
  },
};
