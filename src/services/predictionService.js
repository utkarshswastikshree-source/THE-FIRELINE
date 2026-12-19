import { API_ENDPOINTS, apiRequest } from './apiClient';
import { DEMO_RISK_INTELLIGENCE } from '../demo/demoAnalytics';

function toWeatherInput(environment = {}) {
  return {
    temperature: Number(environment.temperature_c ?? environment.temperature ?? 30),
    humidity: Number(environment.humidity_pct ?? environment.humidity ?? 30),
    wind_speed: Number(environment.wind_speed_kmh ?? environment.wind_speed ?? 0),
    wind_direction: Number(environment.wind_direction_deg ?? environment.wind_direction ?? 0),
    precipitation: Number(environment.precipitation_mm ?? environment.precipitation ?? 0),
  };
}

function toPredictionCells(grid) {
  if (!Array.isArray(grid)) return [];
  const flat = Array.isArray(grid[0]) ? grid.flat() : grid;
  return flat.map((cell) => ({
    row: Number(cell.row),
    col: Number(cell.col),
    vegetation_density: Number(cell.vegetation_density ?? 0),
    moisture: Number(cell.moisture ?? 0),
    fire_intensity: Number(cell.fire_intensity ?? 0),
  }));
}

export const predictionService = {
  async requestPrediction({
    useDemo = false,
    simulationId = null,
    currentStep = 0,
    horizonSteps = 2,
    cells = null,
    environment = null,
  } = {}) {
    if (useDemo) {
      return {
        available: true,
        horizon_label: `+${horizonSteps * 10} min`,
        ...DEMO_RISK_INTELLIGENCE,
        dataSource: 'demo',
        endpointPending: false,
      };
    }

    try {
      if (!simulationId) throw new Error('A simulation ID is required for live risk prediction.');
      const predictionCells = toPredictionCells(cells);
      if (predictionCells.length !== 4096) {
        throw new Error(`Prediction requires exactly 4096 grid cells; received ${predictionCells.length}.`);
      }
      const data = await apiRequest(API_ENDPOINTS.PREDICTION, {
        method: 'POST',
        body: {
          simulation_id: simulationId,
          weather: toWeatherInput(environment),
          cells: predictionCells,
        },
      });
      const demandSnapshot = await apiRequest(
        API_ENDPOINTS.SIMULATION_RESOURCE_DEMANDS(simulationId)
      );
      if (
        demandSnapshot.timestep !== data.timestep ||
        demandSnapshot.grid_version !== data.grid_version
      ) {
        throw new Error('Prediction and resource-demand snapshots do not match.');
      }
      return {
        available: true,
        ...data,
        predicted_cells: data.predictions ?? [],
        resource_demands: demandSnapshot.resource_demands ?? [],
        demand_version: demandSnapshot.version,
        horizon_label: `+${horizonSteps * 10} min`,
        dataSource: 'backend',
        endpointPending: false,
      };
    } catch (err) {
      return {
        available: false,
        predictions: [],
        predicted_cells: [],
        horizon_label: `+${horizonSteps * 10} min`,
        dataSource: 'unavailable',
        endpointPending: Boolean(err?.isEndpointMissing),
        reason: err?.message || 'Prediction request failed.',
      };
    }
  },
};
