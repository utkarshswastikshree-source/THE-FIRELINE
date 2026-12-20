import { API_ENDPOINTS, apiRequest } from './apiClient';
import { DEMO_FRAME_COUNT, getDemoSimulationState } from '../demo/demoGridGenerator';
import { normalizeStatus } from '../types/schemas';

const GRID_SIZE = 64;
const ACTIVE_SIMULATION_KEY = 'fireline.activeSimulationId';

function getSavedSimulationId() {
  try { return globalThis.localStorage?.getItem(ACTIVE_SIMULATION_KEY) || null; }
  catch { return null; }
}

function saveSimulationId(id) {
  try { if (id) globalThis.localStorage?.setItem(ACTIVE_SIMULATION_KEY, id); }
  catch { /* Storage may be unavailable; the in-memory session still works. */ }
}

function clearSavedSimulationId() {
  try { globalThis.localStorage?.removeItem(ACTIVE_SIMULATION_KEY); }
  catch { /* Storage may be unavailable; the next request can still create a run. */ }
}

function toBackendWeather(environment = {}) {
  return {
    temperature: Number(environment.temperature_c ?? 30),
    humidity: Number(environment.humidity_pct ?? 30),
    wind_speed: Number(environment.wind_speed_kmh ?? 0),
    wind_direction: Number(environment.wind_direction_deg ?? 0),
    precipitation: Number(environment.precipitation_mm ?? 0),
  };
}

function toBackendGrid() {
  const frame = getDemoSimulationState(0);

  // The static frame-0 fixture has no active fire. A live simulation needs
  // explicit ignition sources or the propagation engine has nothing to spread
  // from. Seed the two documented demo fire-front origins into the backend
  // initial condition; the demo-only frame generator remains unchanged.
  const ignitionCells = new Set(['27:21', '42:34']);

  return frame.cells.flat().map((cell) => {
    const isIgnition = ignitionCells.has(`${cell.row}:${cell.col}`);
    return {
      row: cell.row,
      col: cell.col,
      elevation_m: Number(cell.elevation ?? 0),
      slope_degrees: Number(cell.slope ?? 0),
      vegetation_density: Number(cell.vegetation_density ?? 0),
      moisture: Number(cell.moisture ?? 0),
      fire_state: isIgnition ? 'burning' : (cell.fire_state ?? 'unburned'),
      fire_intensity: isIgnition ? 0.85 : Number(cell.fire_intensity ?? 0),
      // Synthetic protected infrastructure footprint for the demo scenario.
      protected_asset: (cell.row >= 12 && cell.row <= 16 && cell.col >= 39 && cell.col <= 43)
        || (cell.row >= 35 && cell.row <= 39 && cell.col >= 44 && cell.col <= 48),
    };
  });
}

function normalizeGrid(flatGrid = []) {
  const matrix = Array.from({ length: GRID_SIZE }, () => Array(GRID_SIZE).fill(null));
  for (const raw of flatGrid) {
    if (!Number.isInteger(raw?.row) || !Number.isInteger(raw?.col)) continue;
    if (raw.row < 0 || raw.row >= GRID_SIZE || raw.col < 0 || raw.col >= GRID_SIZE) continue;
    matrix[raw.row][raw.col] = {
      row: raw.row,
      col: raw.col,
      elevation: raw.elevation_m ?? raw.elevation ?? 0,
      slope: raw.slope_degrees ?? raw.slope ?? 0,
      vegetation_density: raw.vegetation_density ?? 0,
      moisture: raw.moisture ?? 0,
      fire_state: raw.fire_state ?? 'unburned',
      fire_intensity: raw.fire_intensity ?? 0,
      protected_asset: Boolean(raw.protected_asset),
      risk_score: raw.risk_score,
      risk_category: raw.risk_category,
      predicted_probability: raw.predicted_probability,
    };
  }
  return matrix.map((row, r) => row.map((cell, c) => cell ?? ({
    row: r, col: c, elevation: 0, slope: 0, vegetation_density: 0,
    moisture: 0, fire_state: 'unburned', fire_intensity: 0,
  })));
}

function normalizeEnvironment(weather = {}) {
  return {
    temperature_c: weather.temperature,
    humidity_pct: weather.humidity,
    wind_speed_kmh: weather.wind_speed,
    wind_direction_deg: weather.wind_direction,
    precipitation_mm: weather.precipitation,
    dataSource: 'backend',
  };
}

function normalizeBackendState(raw, stepResult = null) {
  const hasFullGrid = Array.isArray(raw?.grid) && raw.grid.length > 0;
  const grid = hasFullGrid ? normalizeGrid(raw.grid) : undefined;
  const stats = raw?.statistics ?? {};
  return {
    ...raw,
    ...(hasFullGrid ? { cells: grid } : {}),
    changed_cells: normalizeChangedCells(
      stepResult?.changed_cells ?? raw?.changed_cells ?? []
    ),
    update_mode: stepResult ? 'delta' : (raw?.update_mode || 'full'),
    status: normalizeStatus(raw?.status),
    environment: normalizeEnvironment(raw?.environment),
    statistics: {
      burning_cells: stats.burning_cells ?? 0,
      burned_cells: stats.burned_cells ?? 0,
      burning_area_ha: (stats.burning_cells ?? 0),
      burned_area_ha: (stats.burned_area_m2 ?? 0) / 10000,
      containment_pct: stats.containment_percentage ?? 0,
      active_units: 0,
    },
    elapsed_minutes: raw?.elapsed_minutes ?? (raw?.current_step ?? 0) * (raw?.timestep_minutes ?? 10),
    dataSource: 'backend',
    endpointPending: false,
  };
}

function normalizeChangedCells(changed = []) {
  return changed.map((cell) => ({
    ...cell,
    elevation: cell.elevation_m ?? cell.elevation ?? 0,
    slope: cell.slope_degrees ?? cell.slope ?? 0,
  }));
}

async function createSimulation() {
  const frame = getDemoSimulationState(0);
  const payload = await apiRequest(API_ENDPOINTS.SIMULATIONS, {
    method: 'POST',
    body: {
      weather: toBackendWeather(frame.environment),
      grid: toBackendGrid(),
      total_steps: DEMO_FRAME_COUNT - 1,
    },
  });
  if (payload?.simulation_id) saveSimulationId(payload.simulation_id);
  return normalizeBackendState(payload);
}

function demoFallback(stepIndex, err = null) {
  return {
    ...getDemoSimulationState(stepIndex, { includeChangedFromPrev: stepIndex > 0 }),
    dataSource: 'demo',
    endpointPending: Boolean(err?.isEndpointMissing),
    fallbackReason: err?.message || null,
  };
}

export const simulationService = {
  async getState({ useDemo = false, stepIndex = 0, simulationId = null } = {}) {
    if (useDemo) return demoFallback(stepIndex);
    try {
      const activeId = simulationId || getSavedSimulationId();
      if (!activeId) return await createSimulation();
      try {
        const data = await apiRequest(API_ENDPOINTS.SIMULATION_STATE(activeId));
        return normalizeBackendState(data);
      } catch (err) {
        // Backend state is in-memory. After a server restart, localStorage can
        // retain an ID that no longer exists; create a fresh seeded run instead
        // of silently switching a connected workspace into demo data.
        if (err?.status !== 404 || simulationId) throw err;
        clearSavedSimulationId();
        return await createSimulation();
      }
    } catch (err) {
      // A reachable backend must never silently become demo telemetry when
      // simulation creation/state retrieval fails. Preserve the failure reason
      // so the UI can expose the actual API error instead of fake measurements.
      return {
        ...demoFallback(stepIndex, err),
        dataSource: 'unavailable',
        endpointPending: Boolean(err?.isEndpointMissing),
        fallbackReason: err?.message || 'Unable to load backend simulation state.',
      };
    }
  },

  async start({ useDemo = false, payload = {}, simulationId = null } = {}) {
    if (useDemo) return { ...demoFallback(0), status: 'running' };
    try {
      let id = simulationId || getSavedSimulationId();
      if (!id) {
        const created = await createSimulation();
        id = created.simulation_id;
      }
      const data = await apiRequest(API_ENDPOINTS.SIMULATION_START(id), { method: 'POST' });
      return normalizeBackendState(data);
    } catch (err) {
      return { ...demoFallback(0, err), status: 'idle' };
    }
  },

  async step({ useDemo = false, simulationId = null, currentStep = 0 } = {}) {
    if (useDemo) return demoFallback(Math.min(DEMO_FRAME_COUNT - 1, currentStep + 1));
    try {
      if (!simulationId) throw new Error('A simulation ID is required to advance a backend simulation.');
      const result = await apiRequest(API_ENDPOINTS.SIMULATION_STEP(simulationId), { method: 'POST' });
      return normalizeBackendState(result?.simulation, result?.step);
    } catch (err) {
      return { ...demoFallback(currentStep, err), dataSource: 'unavailable', fallbackReason: err.message };
    }
  },

  async pause({ useDemo = false, simulationId = null, currentStep = 0 } = {}) {
    if (useDemo) return { ...demoFallback(currentStep), status: 'paused' };
    try {
      const data = await apiRequest(API_ENDPOINTS.SIMULATION_PAUSE(simulationId), { method: 'POST' });
      return normalizeBackendState(data);
    } catch (err) {
      return { ...demoFallback(currentStep, err), dataSource: 'unavailable', fallbackReason: err.message };
    }
  },

  async resume({ useDemo = false, simulationId = null, currentStep = 0 } = {}) {
    if (useDemo) return { ...demoFallback(currentStep), status: 'running' };
    try {
      const data = await apiRequest(API_ENDPOINTS.SIMULATION_RESUME(simulationId), { method: 'POST' });
      return normalizeBackendState(data);
    } catch (err) {
      return { ...demoFallback(currentStep, err), dataSource: 'unavailable', fallbackReason: err.message };
    }
  },

  async reset({ useDemo = false, simulationId = null } = {}) {
    if (useDemo) return { ...demoFallback(0), status: 'idle' };
    try {
      const data = await apiRequest(API_ENDPOINTS.SIMULATION_RESET(simulationId), { method: 'POST' });
      return normalizeBackendState(data);
    } catch (err) {
      return { ...demoFallback(0, err), dataSource: 'unavailable', fallbackReason: err.message };
    }
  },
};
