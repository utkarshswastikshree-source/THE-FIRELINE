import { API_ENDPOINTS, apiRequest } from './apiClient';

export const emergencyEventService = {
  async apply({ simulationId, type, options = {} }) {
    if (!simulationId) throw new Error('A simulation ID is required for live emergency events.');
    const body = { type };
    if (type === 'unit_failure') body.unit_id = options.agentId;
    if (type === 'secondary_ignition') {
      if (Number.isInteger(options.row)) body.row = options.row;
      if (Number.isInteger(options.col)) body.col = options.col;
    }
    return apiRequest(API_ENDPOINTS.SIMULATION_EVENTS(simulationId), {
      method: 'POST',
      body,
    });
  },
};
