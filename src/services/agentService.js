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
  // Demo roster statuses describe the illustrative demo's current assignments.
  // When seeding a new backend simulation, register operational units as
  // available so the backend can make the first real dispatch decision.
  const rawStatus = String(agent.status).toLowerCase();
  const status = rawStatus === 'failed'
    ? 'failed'
    : rawStatus === 'returning'
      ? 'returning'
      : 'available';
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
    capacity_unit: 'capacity_points',
  };
}

function fromBackendUnit(unit) {
  const backendStatus = String(unit.status || 'available').toLowerCase();
  const status = backendStatus === 'deployed' ? 'engaged' : backendStatus;
  const assignedTask = (() => {
    if (backendStatus === 'failed') return 'Unit unavailable — failed';
    if (backendStatus === 'returning') return 'Returning / cooldown';
    if (backendStatus === 'deployed') {
      return unit.assigned_target
        ? 'Engaged — assigned to response target'
        : 'Engaged — target not reported by backend';
    }
    return unit.assigned_target
      ? 'Available — target metadata present'
      : 'Available';
  })();

  return normalizeAgent({
    id: unit.unit_id,
    callsign: unit.unit_id,
    type: unit.unit_type,
    position: unit.position,
    target_position: unit.assigned_target,
    status,
    capacity: unit.available_capacity,
    assigned_task: assignedTask,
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
    prediction = null,
    constraints = null,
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

    if (
      !simulationId ||
      prediction?.available !== true ||
      prediction?.dataSource !== 'backend' ||
      !Array.isArray(prediction.predictions) ||
      !Array.isArray(prediction.resource_demands) ||
      !Number.isInteger(prediction.timestep) ||
      !Number.isInteger(prediction.grid_version)
    ) {
      return {
        success: false,
        agents: null,
        dataSource: 'unavailable',
        endpointPending: false,
        reason: 'Run a fresh live prediction first. Allocation requires its matching resource-demand snapshot and version metadata.',
      };
    }

    try {
      const demandSnapshot = await apiRequest(
        API_ENDPOINTS.SIMULATION_RESOURCE_DEMANDS(simulationId)
      );
      if (
        demandSnapshot.timestep !== prediction.timestep ||
        demandSnapshot.grid_version !== prediction.grid_version ||
        JSON.stringify(demandSnapshot.resource_demands ?? []) !==
          JSON.stringify(prediction.resource_demands)
      ) {
        throw new Error('Resource-demand snapshot is stale. Request a new prediction before allocating.');
      }

      const units = await apiRequest(API_ENDPOINTS.SIMULATION_UNITS(simulationId));
      if (!Array.isArray(units) || units.length === 0) {
        throw new Error('No registered firefighting units are available for allocation.');
      }

      const allocation = await apiRequest(API_ENDPOINTS.AGENTS_ALLOCATE, {
        method: 'POST',
        body: {
          simulation_id: simulationId,
          timestep: prediction.timestep,
          grid_version: prediction.grid_version,
          predictions: prediction.predictions,
          units: units.map((unit) => ({
            unit_id: unit.unit_id,
            unit_type: unit.unit_type,
            position: unit.position,
            status: unit.status,
            speed_mps: unit.speed_mps,
            capacity: unit.capacity,
            available_capacity: unit.available_capacity,
            capacity_unit: unit.capacity_unit,
          })),
          resource_demands: demandSnapshot.resource_demands,
          ...(constraints ? { constraints } : {}),
        },
      });
      const current = await apiRequest(API_ENDPOINTS.SIMULATION_UNITS(simulationId));
      return {
        success: true,
        agents: current.map(fromBackendUnit).filter(Boolean),
        allocation,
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
