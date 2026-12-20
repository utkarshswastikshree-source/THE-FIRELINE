import {
  FIRE_STATE,
  GRID_SIZE,
  SIMULATION_STATUS,
  TIMESTEP_MINUTES,
  UNIT_STATUS,
  UNIT_TYPE,
} from '../constants/grid';
import {
  classifyRiskScore,
  computeContractStatistics,
  createCell,
  diffCellGrids,
} from '../types/schemas';

/**
 * STATIC DEMO FIXTURE GENERATOR — NOT A FIRE PHYSICS OR AI MODEL.
 *
 * Emits Contract v1 compatible 64×64 cell objects (zero-based row, col),
 * 10-minute timesteps, `changed_cells` deltas, risk scores (0..1) and
 * categories (`low`, `medium`, `high`, `critical`), and firefighting agents.
 *
 * All outputs carry explicit `dataSource: 'demo'`.
 */

export const DEMO_FRAME_COUNT = 19; // steps 0..18 (0 .. 180 min @ 10 min/step)
export const DEMO_SIMULATION_ID = 'demo-sim-v1-ooty-04';
const BASE_TIMESTAMP_MS = Date.UTC(2026, 7, 14, 14, 0, 0);

function hash2D(row, col) {
  const n = Math.sin(col * 127.1 + row * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildStaticBaseCells() {
  const base = Array.from({ length: GRID_SIZE }, (_, row) =>
    Array.from({ length: GRID_SIZE }, (_, col) => {
      const ridge =
        Math.sin(col * 0.095 + 0.4) * 90 +
        Math.cos(row * 0.085 - 0.3) * 75 +
        Math.exp(-((col - 18) ** 2 + (row - 20) ** 2) / 380) * 180 +
        Math.exp(-((col - 45) ** 2 + (row - 38) ** 2) / 420) * 150;
      const elevation = Math.round(340 + ridge + hash2D(row, col) * 12);

      // Finite-difference synthetic slope in degrees (fixture only)
      const dx = Math.cos(col * 0.095 + 0.4) * 9;
      const dy = -Math.sin(row * 0.085 - 0.3) * 7;
      const slope = Number(clamp(Math.sqrt(dx * dx + dy * dy) * 2.1 + hash2D(col, row) * 6, 1, 38).toFixed(1));

      // Natural river/lake represented via zero vegetation + high moisture (no separate fire_state)
      const riverCenterCol = 52 + Math.sin(row * 0.13) * 4.2;
      const isRiver = Math.abs(col - riverCenterCol) < 1.35 && row > 4 && row < 62;
      const isLake = (col - 10) ** 2 / 22 + (row - 52) ** 2 / 14 <= 1;

      const canopyRaw =
        0.5 +
        0.28 * Math.sin(col * 0.14) * Math.cos(row * 0.11) +
        (elevation - 320) / 800 +
        (hash2D(row * 0.7, col * 0.7) - 0.5) * 0.25;
      const vegetation_density = isRiver || isLake ? 0 : Number(clamp(canopyRaw, 0.12, 0.96).toFixed(2));
      const moisture = isRiver || isLake ? 1.0 : Number(clamp(0.18 + (1 - vegetation_density) * 0.12 + hash2D(row + 7, col) * 0.14, 0.08, 0.52).toFixed(2));

      return createCell(row, col, {
        elevation,
        slope,
        vegetation_density,
        moisture,
        fire_intensity: 0,
        fire_state: FIRE_STATE.UNBURNED,
        risk_score: 0.05,
        risk_category: 'low',
        predicted_probability: 0,
      });
    })
  );

  // Pre-existing demo containment firebreak protecting NE quadrant
  for (let i = 0; i <= 14; i += 1) {
    const col = 34 + Math.floor(i * 0.65);
    const row = 18 - Math.floor(i * 0.35);
    if (row >= 0 && row < GRID_SIZE && col >= 0 && col < GRID_SIZE) {
      base[row][col].fire_state = FIRE_STATE.FIREBREAK;
      base[row][col].vegetation_density = 0;
    }
  }

  return base;
}

const STATIC_BASE = buildStaticBaseCells();

const DEMO_FRONTS = [
  {
    id: 'ZONE-ALPHA',
    name: 'Pine Ridge North',
    sector: 'B2',
    row: 27,
    col: 21,
    baseRRow: 2.0,
    baseRCol: 2.3,
    driftRow: -0.35,
    driftCol: 0.62,
    growRRow: 0.42,
    growRCol: 0.55,
    angle: -0.35,
  },
  {
    id: 'ZONE-BRAVO',
    name: 'Cedar Creek West',
    sector: 'C3',
    row: 42,
    col: 34,
    baseRRow: 1.5,
    baseRCol: 1.7,
    driftRow: -0.28,
    driftCol: 0.45,
    growRRow: 0.32,
    growRCol: 0.42,
    angle: -0.25,
  },
];

function evaluateFrontDistance(row, col, front, step) {
  const cRow = front.row + front.driftRow * step;
  const cCol = front.col + front.driftCol * step;
  const rRow = front.baseRRow + front.growRRow * step;
  const rCol = front.baseRCol + front.growRCol * step;
  const dCol = col - cCol;
  const dRow = row - cRow;
  const cos = Math.cos(front.angle);
  const sin = Math.sin(front.angle);
  const lx = dCol * cos - dRow * sin;
  const ly = dCol * sin + dRow * cos;
  const wobble = (hash2D(row, col) - 0.5) * 0.16;
  return Math.sqrt((lx / rCol) ** 2 + (ly / rRow) ** 2) + wobble;
}

export function buildDemoAgents(step = 0) {
  const t = step / (DEMO_FRAME_COUNT - 1);
  return [
    {
      id: 'ENG-01',
      callsign: 'ENG-01',
      type: UNIT_TYPE.ENGINE,
      status: UNIT_STATUS.ENGAGED,
      position: {
        row: clamp(Math.round(22 - t * 3), 0, GRID_SIZE - 1),
        col: clamp(Math.round(28 + t * 9), 0, GRID_SIZE - 1),
      },
      target_position: { row: 16, col: 39 },
      capacity: Math.round(92 - t * 38),
      assigned_task: 'Pine Ridge NE flank suppression',
    },
    {
      id: 'ENG-04',
      callsign: 'ENG-04',
      type: UNIT_TYPE.ENGINE,
      status: UNIT_STATUS.ENGAGED,
      position: {
        row: clamp(Math.round(39 - t * 4), 0, GRID_SIZE - 1),
        col: clamp(Math.round(41 + t * 3), 0, GRID_SIZE - 1),
      },
      target_position: { row: 34, col: 44 },
      capacity: Math.round(88 - t * 42),
      assigned_task: 'Cedar Creek east anchor',
    },
    {
      id: 'GC-ALPHA',
      callsign: 'GC-ALPHA',
      type: UNIT_TYPE.GROUND_CREW,
      status: UNIT_STATUS.ENGAGED,
      position: {
        row: clamp(Math.round(19 - t * 3), 0, GRID_SIZE - 1),
        col: clamp(Math.round(33 + t * 6), 0, GRID_SIZE - 1),
      },
      target_position: { row: 14, col: 41 },
      capacity: Math.round(74 - t * 24),
      assigned_task: 'Hold northern firebreak line',
    },
    {
      id: 'GC-BRAVO',
      callsign: 'GC-BRAVO',
      type: UNIT_TYPE.GROUND_CREW,
      status: step < 3 ? UNIT_STATUS.EN_ROUTE : UNIT_STATUS.ENGAGED,
      position: {
        row: clamp(Math.round(44 - t * 8), 0, GRID_SIZE - 1),
        col: clamp(Math.round(20 + t * 14), 0, GRID_SIZE - 1),
      },
      target_position: { row: 36, col: 36 },
      capacity: Math.round(95 - t * 30),
      assigned_task: 'Cedar Creek south heel mop-up',
    },
    {
      id: 'DOZ-02',
      callsign: 'DOZ-02',
      type: UNIT_TYPE.DOZER,
      status: UNIT_STATUS.ENGAGED,
      position: {
        row: clamp(Math.round(16 - t * 2), 0, GRID_SIZE - 1),
        col: clamp(Math.round(37 + t * 7), 0, GRID_SIZE - 1),
      },
      target_position: { row: 13, col: 45 },
      capacity: 100,
      assigned_task: 'Firebreak ridge extension (demo)',
    },
    {
      id: 'AIR-07',
      callsign: 'AIR-07',
      type: UNIT_TYPE.AERIAL_TANKER,
      status: step % 4 === 0 && step > 0 ? UNIT_STATUS.RETURNING : UNIT_STATUS.ENGAGED,
      position: {
        row: clamp(Math.round(24 + Math.cos(step * 0.5) * 6 - t * 4), 0, GRID_SIZE - 1),
        col: clamp(Math.round(25 + Math.sin(step * 0.5) * 8 + t * 6), 0, GRID_SIZE - 1),
      },
      target_position: { row: 20, col: 32 },
      capacity: Math.round(100 - ((step * 22) % 85)),
      assigned_task: 'Retardant drop loop (Sector B2)',
    },
    {
      id: 'DRN-11',
      callsign: 'DRN-11',
      type: UNIT_TYPE.DRONE_SCOUT,
      status: UNIT_STATUS.ENGAGED,
      position: {
        row: clamp(Math.round(31 - t * 6 + Math.sin(step * 0.65) * 3), 0, GRID_SIZE - 1),
        col: clamp(Math.round(26 + t * 14 + Math.cos(step * 0.65) * 3), 0, GRID_SIZE - 1),
      },
      target_position: { row: 24, col: 40 },
      capacity: 100,
      assigned_task: 'Thermal perimeter scan',
    },
    {
      id: 'ENG-09',
      callsign: 'ENG-09',
      type: UNIT_TYPE.ENGINE,
      status: UNIT_STATUS.STANDBY,
      position: { row: 10, col: 47 },
      target_position: null,
      capacity: 100,
      assigned_task: 'North Ridge reserve',
    },
  ];
}

export function getDemoEnvironment(step = 0) {
  const wave = Math.sin(step * 0.35);
  return {
    temperature_c: Number((34.2 + wave * 1.1 + step * 0.05).toFixed(1)),
    humidity_pct: Math.round(clamp(22 - wave * 2.5 - step * 0.12, 12, 40)),
    wind_speed_kmh: Math.round(28 + wave * 4.5),
    wind_direction_deg: Math.round(52 + wave * 8),
    wind_direction_label: 'NE',
    fuel_moisture_pct: Number(clamp(8.4 - step * 0.06, 5.2, 12).toFixed(1)),
    drought_index: 76,
    fire_danger_index: Math.round(clamp(78 + step * 0.45, 0, 100)),
    fire_danger_rating: step > 9 ? 'critical' : 'high',
    dataSource: 'demo',
  };
}

function buildFrameCells(stepIndex) {
  const step = clamp(stepIndex, 0, DEMO_FRAME_COUNT - 1);
  const horizonStep = Math.min(step + 2, DEMO_FRAME_COUNT - 1);

  const zoneStats = DEMO_FRONTS.map((f) => ({
    id: f.id,
    name: f.name,
    sector: f.sector,
    center_row: Math.round(f.row + f.driftRow * step),
    center_col: Math.round(f.col + f.driftCol * step),
    burning_cells: 0,
    burned_cells: 0,
  }));

  const cells = STATIC_BASE.map((rowArr, row) =>
    rowArr.map((baseCell, col) => {
      const isFirebreak = baseCell.fire_state === FIRE_STATE.FIREBREAK;
      const isWater = baseCell.vegetation_density === 0 && baseCell.moisture >= 0.99;

      let minDist = Infinity;
      let minHorizonDist = Infinity;
      let closestIdx = 0;

      for (let i = 0; i < DEMO_FRONTS.length; i += 1) {
        const d = evaluateFrontDistance(row, col, DEMO_FRONTS[i], step);
        if (d < minDist) {
          minDist = d;
          closestIdx = i;
        }
        const hd = evaluateFrontDistance(row, col, DEMO_FRONTS[i], horizonStep);
        if (hd < minHorizonDist) {
          minHorizonDist = hd;
        }
      }

      let fire_state = baseCell.fire_state;
      let fire_intensity = 0;
      let predicted_probability = 0;

      if (!isFirebreak && !isWater) {
        if (minDist < 0.72 && step > 0) {
          fire_state = FIRE_STATE.BURNED;
          fire_intensity = Number(clamp(0.08 + hash2D(row + step, col) * 0.1, 0, 0.2).toFixed(2));
          zoneStats[closestIdx].burned_cells += 1;
        } else if (minDist <= 1.0) {
          fire_state = FIRE_STATE.BURNING;
          // Higher intensity near the active flaming rim
          fire_intensity = Number(
            clamp(0.45 + minDist * 0.45 + baseCell.vegetation_density * 0.1, 0.35, 1.0).toFixed(2)
          );
          zoneStats[closestIdx].burning_cells += 1;
        } else if (minHorizonDist <= 1.05 && minDist > 1.0) {
          predicted_probability = Number(clamp(1 - (minHorizonDist - 0.5) * 1.1, 0.25, 0.95).toFixed(2));
        }
      }

      const fuelWeight = baseCell.vegetation_density * 0.32;
      const proxWeight =
        isFirebreak || isWater ? 0 : clamp(1 - (minDist - 1.0) / 2.8, 0, 0.7);
      const risk_score =
        isFirebreak || isWater
          ? 0.02
          : Number(clamp(fuelWeight + proxWeight, 0, 0.98).toFixed(2));

      return {
        ...baseCell,
        fire_state,
        fire_intensity,
        risk_score,
        risk_category: classifyRiskScore(risk_score),
        predicted_probability,
      };
    })
  );

  const containment_pct = Math.min(78, Math.round(14 + step * 3.1));
  const activeZones = zoneStats.map((z, idx) => ({
    ...z,
    severity: idx === 0 ? (z.burning_cells > 45 ? 'critical' : 'high') : z.burning_cells > 28 ? 'high' : 'medium',
    trend: step > 14 ? 'contained' : idx === 0 ? 'expanding' : 'steady',
    containment_pct: clamp(containment_pct + (idx === 1 ? 12 : -6), 0, 100),
  }));

  return { cells, activeZones, containment_pct };
}

export function getDemoSimulationState(stepIndex = 0, { includeChangedFromPrev = false } = {}) {
  const step = clamp(stepIndex, 0, DEMO_FRAME_COUNT - 1);
  const { cells, activeZones, containment_pct } = buildFrameCells(step);
  const agents = buildDemoAgents(step);
  const statistics = computeContractStatistics(cells, { containment_pct }, agents);

  let changed_cells = [];
  if (includeChangedFromPrev && step > 0) {
    const prev = buildFrameCells(step - 1);
    changed_cells = diffCellGrids(prev.cells, cells);
  }

  return {
    simulation_id: DEMO_SIMULATION_ID,
    current_step: step,
    total_steps: DEMO_FRAME_COUNT,
    timestep_minutes: TIMESTEP_MINUTES,
    elapsed_minutes: step * TIMESTEP_MINUTES,
    timestamp_iso: new Date(BASE_TIMESTAMP_MS + step * TIMESTEP_MINUTES * 60000).toISOString(),
    grid_size: GRID_SIZE,
    cell_size_meters: 100,
    status: step === DEMO_FRAME_COUNT - 1 ? SIMULATION_STATUS.COMPLETED : step === 0 ? SIMULATION_STATUS.IDLE : SIMULATION_STATUS.PAUSED,
    cells,
    changed_cells,
    statistics,
    active_zones: activeZones,
    agents,
    environment: getDemoEnvironment(step),
    prediction_horizon_label: '+20 min',
    dataSource: 'demo',
  };
}
