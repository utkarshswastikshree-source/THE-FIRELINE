import {
  CELL_AREA_HECTARES,
  FIRE_STATE,
  GRID_SIZE,
  RISK_CATEGORY,
  SIMULATION_STATUS,
  TIMESTEP_MINUTES,
} from '../constants/grid';

/**
 * Contract v1 shared schemas & pure normalization/merge helpers for THE FIRELINE.
 *
 * All coordinates are zero-based { row, col } where row, col ∈ [0..63].
 * Backend responses (once implemented in FastAPI) are normalized conservatively
 * without inventing or fabricating missing server values.
 */

/**
 * @typedef {Object} GridCell
 * @property {number} row                 Zero-based row index (0..63)
 * @property {number} col                 Zero-based column index (0..63)
 * @property {number} elevation           Terrain elevation in meters
 * @property {number} slope               Terrain slope in degrees
 * @property {number} vegetation_density  Normalized canopy/fuel density (0..1)
 * @property {number} moisture            Normalized fuel moisture (0..1)
 * @property {number} fire_intensity      Normalized burning intensity (0..1)
 * @property {'unburned'|'burning'|'burned'|'firebreak'} fire_state
 * @property {number} [risk_score]        Optional risk score (0..1)
 * @property {'low'|'medium'|'high'|'critical'} [risk_category]
 * @property {number} [predicted_probability] Optional predicted ignition prob (0..1)
 */

/**
 * @typedef {Object} FireAgent
 * @property {string} id
 * @property {string} [callsign]
 * @property {string} type
 * @property {{row:number, col:number}} position
 * @property {{row:number, col:number}|null} [target_position]
 * @property {string} status
 * @property {number} capacity            Remaining capacity (0..100 or backend units)
 * @property {string} assigned_task
 */

/**
 * @typedef {Object} SimulationStatistics
 * @property {number} unburned_cells
 * @property {number} burning_cells
 * @property {number} burned_cells
 * @property {number} firebreak_cells
 * @property {number} burning_area_ha
 * @property {number} burned_area_ha
 * @property {number} high_risk_cells
 * @property {number} containment_pct
 * @property {number} [active_units]
 */

/**
 * Convert numeric risk score (0..1) into Contract v1 category.
 */
export function classifyRiskScore(score) {
  if (score >= 0.8) return RISK_CATEGORY.CRITICAL;
  if (score >= 0.6) return RISK_CATEGORY.HIGH;
  if (score >= 0.35) return RISK_CATEGORY.MEDIUM;
  return RISK_CATEGORY.LOW;
}

/**
 * Create a Contract v1 GridCell object with safe defaults.
 */
export function createCell(row, col, overrides = {}) {
  const vegetation_density = overrides.vegetation_density ?? 0;
  const moisture = overrides.moisture ?? 0;
  const fire_intensity = overrides.fire_intensity ?? 0;
  const fire_state = overrides.fire_state ?? FIRE_STATE.UNBURNED;
  const risk_score = overrides.risk_score;

  return {
    row,
    col,
    elevation: overrides.elevation ?? 0,
    slope: overrides.slope ?? 0,
    vegetation_density,
    moisture,
    fire_intensity,
    fire_state,
    ...(risk_score !== undefined
      ? {
          risk_score,
          risk_category: overrides.risk_category ?? classifyRiskScore(risk_score),
        }
      : overrides.risk_category
        ? { risk_category: overrides.risk_category }
        : {}),
    ...(overrides.predicted_probability !== undefined
      ? { predicted_probability: overrides.predicted_probability }
      : {}),
  };
}

/**
 * Build an empty 64×64 matrix of Contract v1 cell objects.
 */
export function createEmptyCellGrid(size = GRID_SIZE) {
  return Array.from({ length: size }, (_, row) =>
    Array.from({ length: size }, (_, col) => createCell(row, col))
  );
}

/**
 * Merge a list of Contract v1 `changed_cells` into an existing 64×64 cell grid
 * using zero-based (row, col), cloning ONLY touched rows so untouched cells
 * keep object identity and the full grid is never replaced.
 */
export function mergeChangedCells(currentGrid, changedCells = []) {
  if (!Array.isArray(currentGrid) || !Array.isArray(changedCells) || changedCells.length === 0) {
    return currentGrid;
  }

  let nextGrid = currentGrid;
  const clonedRows = new Set();

  for (const patch of changedCells) {
    const row = patch?.row;
    const col = patch?.col;
    if (
      !Number.isInteger(row) ||
      !Number.isInteger(col) ||
      row < 0 ||
      row >= nextGrid.length ||
      col < 0 ||
      col >= (nextGrid[row]?.length ?? 0)
    ) {
      continue;
    }

    if (nextGrid === currentGrid) {
      nextGrid = currentGrid.slice();
    }
    if (!clonedRows.has(row)) {
      nextGrid[row] = nextGrid[row].slice();
      clonedRows.add(row);
    }

    const existing = nextGrid[row][col];
    const mergedRisk = patch.risk_score !== undefined ? patch.risk_score : existing.risk_score;
    nextGrid[row][col] = {
      ...existing,
      ...patch,
      row,
      col,
      ...(mergedRisk !== undefined && patch.risk_category === undefined
        ? { risk_category: classifyRiskScore(mergedRisk) }
        : {}),
    };
  }

  return nextGrid;
}

/**
 * Compute authoritative statistics directly from a Contract v1 64×64 cell grid.
 * Pure aggregation — never mutates grid state.
 */
export function computeContractStatistics(cells, existingStats = null, agents = []) {
  let unburned_cells = 0;
  let burning_cells = 0;
  let burned_cells = 0;
  let firebreak_cells = 0;
  let high_risk_cells = 0;

  if (Array.isArray(cells)) {
    for (let r = 0; r < cells.length; r += 1) {
      const row = cells[r];
      if (!row) continue;
      for (let c = 0; c < row.length; c += 1) {
        const cell = row[c];
        if (!cell) continue;
        if (cell.fire_state === FIRE_STATE.BURNING) burning_cells += 1;
        else if (cell.fire_state === FIRE_STATE.BURNED) burned_cells += 1;
        else if (cell.fire_state === FIRE_STATE.FIREBREAK) firebreak_cells += 1;
        else unburned_cells += 1;

        if (
          cell.fire_state === FIRE_STATE.UNBURNED &&
          ((cell.risk_score ?? 0) >= 0.6 ||
            cell.risk_category === RISK_CATEGORY.HIGH ||
            cell.risk_category === RISK_CATEGORY.CRITICAL)
        ) {
          high_risk_cells += 1;
        }
      }
    }
  }

  const active_units = Array.isArray(agents)
    ? agents.filter((a) => a.status === 'engaged' || a.status === 'en_route').length
    : 0;
  const failed_units = Array.isArray(agents)
    ? agents.filter((a) => a.status === 'failed').length
    : 0;

  return {
    unburned_cells: existingStats?.unburned_cells ?? unburned_cells,
    burning_cells: existingStats?.burning_cells ?? burning_cells,
    burned_cells: existingStats?.burned_cells ?? burned_cells,
    firebreak_cells: existingStats?.firebreak_cells ?? firebreak_cells,
    burning_area_ha:
      existingStats?.burning_area_ha ?? burning_cells * CELL_AREA_HECTARES,
    burned_area_ha:
      existingStats?.burned_area_ha ?? burned_cells * CELL_AREA_HECTARES,
    high_risk_cells: existingStats?.high_risk_cells ?? high_risk_cells,
    high_risk_area_ha:
      (existingStats?.high_risk_cells ?? high_risk_cells) * CELL_AREA_HECTARES,
    containment_pct: existingStats?.containment_pct ?? 0,
    active_units: existingStats?.active_units ?? active_units,
    failed_units: existingStats?.failed_units ?? failed_units,
    timestep_minutes: existingStats?.timestep_minutes ?? TIMESTEP_MINUTES,
  };
}

/**
 * Compute cell-to-cell diff (changed_cells) between two 64×64 grids.
 * Used only by static demo fixture playback to mirror backend delta semantics.
 */
export function diffCellGrids(prevGrid, nextGrid) {
  const changed = [];
  if (!prevGrid || !nextGrid) return changed;

  for (let r = 0; r < nextGrid.length; r += 1) {
    for (let c = 0; c < nextGrid[r].length; c += 1) {
      const a = prevGrid[r]?.[c];
      const b = nextGrid[r]?.[c];
      if (!a || !b) continue;
      if (
        a.fire_state !== b.fire_state ||
        a.fire_intensity !== b.fire_intensity ||
        a.risk_score !== b.risk_score ||
        a.risk_category !== b.risk_category ||
        a.predicted_probability !== b.predicted_probability
      ) {
        changed.push({ ...b });
      }
    }
  }
  return changed;
}

/**
 * Convert zero-based (row, col) coordinates to sector & metric display strings.
 */
export function formatCellCoordinates(row, col, cellSizeMeters = 100) {
  const sectorCol = Math.floor(col / 16);
  const sectorRow = Math.floor(row / 16);
  const colLabel = String.fromCharCode(65 + sectorCol); // A-D
  const eastingM = col * cellSizeMeters;
  const northingM = row * cellSizeMeters;
  return {
    label: `R${row} · C${col}`,
    shortLabel: `(${row}, ${col})`,
    sector: `${colLabel}${sectorRow + 1}`,
    eastingM,
    northingM,
    metersLabel: `E ${eastingM.toLocaleString()}m · N ${northingM.toLocaleString()}m`,
  };
}

/**
 * Normalize a backend agent payload conservatively without fabricating fields.
 */
export function normalizeAgent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const posRow = raw.position?.row ?? raw.row ?? 0;
  const posCol = raw.position?.col ?? raw.col ?? 0;
  const targetRow = raw.target_position?.row ?? raw.target_row;
  const targetCol = raw.target_position?.col ?? raw.target_col;

  return {
    id: String(raw.id ?? raw.agent_id ?? ''),
    callsign: raw.callsign ?? String(raw.id ?? 'UNIT'),
    type: raw.type ?? 'ground_crew',
    position: { row: Number(posRow), col: Number(posCol) },
    target_position:
      Number.isFinite(targetRow) && Number.isFinite(targetCol)
        ? { row: Number(targetRow), col: Number(targetCol) }
        : null,
    status: raw.status ?? 'available',
    capacity: Number.isFinite(raw.capacity) ? raw.capacity : 0,
    assigned_task: raw.assigned_task ?? 'Unassigned',
    ...(raw.assigned_fire_id !== undefined ? { assigned_fire_id: raw.assigned_fire_id } : {}),
    ...(raw.distance_km !== undefined ? { distance_km: raw.distance_km } : {}),
    ...(raw.eta_min !== undefined ? { eta_min: raw.eta_min } : {}),
    ...(raw.cooldown_min !== undefined ? { cooldown_min: raw.cooldown_min } : {}),
  };
}

/**
 * Normalize Contract v1 status string safely.
 */
export function normalizeStatus(rawStatus) {
  const val = String(rawStatus ?? SIMULATION_STATUS.IDLE).toLowerCase();
  if (val === 'complete' || val === 'completed') return SIMULATION_STATUS.COMPLETED;
  if (val === 'running') return SIMULATION_STATUS.RUNNING;
  if (val === 'paused') return SIMULATION_STATUS.PAUSED;
  return SIMULATION_STATUS.IDLE;
}
