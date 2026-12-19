import { API_ENDPOINTS, apiRequest } from './apiClient';
import { buildDemoAgents } from '../demo/demoGridGenerator';
import { normalizeAgent } from '../types/schemas';

/**
 * Firefighting Units / Agents service — Contract v1.
 *
 * Endpoints:
 *   GET  /api/v1/agents
 *   POST /api/v1/agents/allocate
 *
 * Status on team/main: pending backend implementation.
 */
export const agentService = {
  async getAgents({ useDemo = false, stepIndex = 0 } = {}) {
    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.AGENTS);
        const list = Array.isArray(data) ? data : Array.isArray(data?.agents) ? data.agents : null;
        if (list) {
          return {
            agents: list.map(normalizeAgent).filter(Boolean),
            dataSource: 'backend',
            endpointPending: false,
          };
        }
      } catch (err) {
        return {
          agents: buildDemoAgents(stepIndex),
          dataSource: 'demo',
          endpointPending: Boolean(err?.isEndpointMissing),
          fallbackReason: err?.message || 'Agents endpoint unavailable',
        };
      }
    }

    return {
      agents: buildDemoAgents(stepIndex),
      dataSource: 'demo',
      endpointPending: false,
    };
  },

  async allocateAgents({
    useDemo = false,
    simulationId = null,
    agentId = null,
    target = null,
    strategy = 'optimised',
    payload = {},
  } = {}) {
    const requestBody = {
      ...(simulationId ? { simulation_id: simulationId } : {}),
      ...(agentId ? { agent_id: agentId } : {}),
      ...(target ? { target } : {}),
      strategy,
      ...payload,
    };

    if (!useDemo) {
      try {
        const data = await apiRequest(API_ENDPOINTS.AGENTS_ALLOCATE, {
          method: 'POST',
          body: requestBody,
        });
        const list = Array.isArray(data?.agents) ? data.agents.map(normalizeAgent).filter(Boolean) : null;
        return {
          success: true,
          agents: list,
          allocation: data,
          dataSource: 'backend',
          endpointPending: false,
        };
      } catch (err) {
        return {
          success: false,
          agents: null,
          dataSource: err?.isEndpointMissing ? 'unavailable' : 'error',
          endpointPending: Boolean(err?.isEndpointMissing),
          reason: err?.isEndpointMissing
            ? 'POST /api/v1/agents/allocate is not yet implemented on backend.'
            : err?.message || 'Allocation request failed.',
        };
      }
    }

    return {
      success: true,
      agents: null,
      dataSource: 'demo',
      endpointPending: false,
      note: 'Demo Mode: Allocation simulated as preview only (no backend call sent).',
    };
  },
};
