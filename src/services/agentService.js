import { API_ENDPOINTS, apiRequest } from './apiClient';
import { buildDemoAgents } from '../demo/demoGridGenerator';
import { normalizeAgent } from '../types/schemas';

const UNIT_SPEED_MPS = {
  engine: 2.5,
  ground_crew: 1.2,
  dozer: 1.5,
  aerial_tanker: 35,
  drone_scout: 12,
};

function toBackendUnit(agent) {
  const status = ['standby', 'available'].includes(String(agent.status).toLowerCase())
    ? 'available'
    : String(agent.status).toLowerCase() === 'returning'
      ? 'returning'
      : 'deployed';
  const capacity = Math.max(0, Number(agent.capacity ?? 0));
  return {
    unit_id: String(agent.id),
    unit_type: String(agent.type ?? 'ground_crew'),
    position: {
      row: Number(agent.position?.row ?? 0),
      col: Number(agent.position?.col ?? 0),
    },
    status,
    speed_mps: UNIT_SPEED_MPS[agent.type] ?? 1.2,
    capacity,
    available_capacity: capacity,
    capacity_unit: 'litres',
  };
}

function fromBackendUnit(unit) {
  return normalizeAgent({
    id: unit.unit_id,
    callsign: unit.unit_id,
    type: unit.unit_type,
    position: unit.position,
    target_position: unit.assigned_target,
    status: unit.status === 'deployed' ? 'engaged' : unit.status,
    capacity: unit.available_capacity,
    assigned_task: unit.assigned_target ? 'Assigned to response target' : 'Available',
  });
}

export const agentService = {
  async getAgents({ useDemo = false, stepIndex = 0, simulationId = null } = {}) {
    if (useDemo) {
      return { agents: buildDemoAgents(stepIndex), dataSource: 'demo', endpointPending: false };
    }
    try {
      if (!simulationId) throw new Error('A simulation ID is required to load firefighting units.');
      let units = await apiRequest(API_ENDPOINTS.SIMULATION_UNITS(simulationId));
      if (!Array.isArray(units)) throw new Error('Backend returned an invalid unit list.');
      if (units.length === 0) {
        const initialUnits = buildDemoAgents(0).map(toBackendUnit);
        units = await apiRequest(API_ENDPOINTS.SIMULATION_UNITS(simulationId), {
          method: 'POST',
          body: initialUnits,
        });
      }
      return {
        agents: units.map(fromBackendUnit).filter(Boolean),
        units,
        dataSource: 'backend',
        endpointPending: false,
      };
    } catch (err) {
      return {
        agents: [],
        dataSource: 'unavailable',
        endpointPending: Boolean(err?.isEndpointMissing),
        fallbackReason: err?.message || 'Unable to load simulation units.',
      };
    }
  },

  async allocateAgents({
    useDemo = false,
    simulationId = null,
    payload = {},
  } = {}) {
    if (useDemo) {
      return {
        success: true,
        agents: null,
        dataSource: 'demo',
        endpointPending: false,
        note: 'Demo Mode: Allocation is a preview; no backend allocation was submitted.',
      };
    }

    const { predictions, units, resource_demands, constraints } = payload;
    if (!simulationId || !Array.isArray(predictions) || !Array.isArray(units) ||
        !Array.isArray(resource_demands)) {
      return {
        success: false,
        agents: null,
        dataSource: 'unavailable',
        endpointPending: false,
        reason: 'Live allocation requires simulation_id, predictions, registered units, and resource_demands. The resource-demand policy has not yet been finalized, so no guessed values were submitted.',
      };
    }

    try {
      const data = await apiRequest(API_ENDPOINTS.AGENTS_ALLOCATE, {
        method: 'POST',
        body: { simulation_id: simulationId, predictions, units, resource_demands, constraints },
      });
      const current = await apiRequest(API_ENDPOINTS.SIMULATION_UNITS(simulationId));
      return {
        success: true,
        agents: current.map(fromBackendUnit).filter(Boolean),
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
        reason: err?.message || 'Allocation request failed.',
      };
    }
  },
};
