import { CELL_STATE, GRID_SIZE, UNIT_STATUS, UNIT_TYPE } from '../constants/grid';
import { createEmptyMatrix } from '../types/schemas';

/**
 * STATIC DEMO FIXTURE GENERATOR — NOT A FIRE PHYSICS OR AI MODEL.
 *
 * Produces deterministic, pre-authored 64×64 snapshot frames (t = 0..120 min)
 * so Member 1's Digital Twin Canvas, playback controls, prediction overlay,
 * and unit markers can be inspected before the Python FastAPI backend (Member 3)
 * and AI agent engine (Member 4) are connected.
 *
 * All outputs carry `dataSource: 'demo'`.
 */

const STEP_DURATION_MINUTES = 5;
const TOTAL_DEMO_FRAMES = 25; // 0 min .. 120 min
const BASE_TIMESTAMP_MS = Date.UTC(2026, 7, 14, 14, 0, 0);

// Deterministic pseudo-random helper purely for static terrain layout variety.
function hash2D(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function buildStaticTerrain() {
  const terrain = createEmptyMatrix(CELL_STATE.UNBURNED_SPARSE);
  const elevation = createEmptyMatrix(120);

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      // Ridge + valley synthetic elevation profile (meters)
      const ridge =
        Math.sin(x * 0.095 + 0.4) * 90 +
        Math.cos(y * 0.085 - 0.3) * 75 +
        Math.exp(-((x - 18) ** 2 + (y - 20) ** 2) / 380) * 180 +
        Math.exp(-((x - 45) ** 2 + (y - 38) ** 2) / 420) * 150;
      elevation[y][x] = Math.round(340 + ridge + hash2D(x, y) * 12);

      // Dense vegetation canopy bands
      const canopyScore =
        Math.sin(x * 0.14) * Math.cos(y * 0.11) +
        (elevation[y][x] - 320) / 280 +
        (hash2D(x * 0.7, y * 0.7) - 0.5) * 0.45;
      if (canopyScore > 0.28) {
        terrain[y][x] = CELL_STATE.VEGETATION;
      }

      // Winding river / reservoir along eastern-southern edge (natural barrier)
      const riverCenterX = 52 + Math.sin(y * 0.13) * 4.2;
      if (Math.abs(x - riverCenterX) < 1.35 && y > 4 && y < 62) {
        terrain[y][x] = CELL_STATE.WATER;
      }
      // Small alpine lake near NW corner
      if ((x - 10) ** 2 / 22 + (y - 52) ** 2 / 14 <= 1) {
        terrain[y][x] = CELL_STATE.WATER;
      }
    }
  }

  // Protected safe zones (evacuation town / relay infrastructure)
  const safeBlocks = [
    { x0: 44, y0: 8, x1: 50, y1: 12 }, // North Ridge Station
    { x0: 56, y0: 46, x1: 61, y1: 52 }, // East Basin Depot
    { x0: 7, y0: 10, x1: 11, y1: 13 }, // West Lookout Refuge
  ];
  for (const b of safeBlocks) {
    for (let y = b.y0; y <= b.y1; y += 1) {
      for (let x = b.x0; x <= b.x1; x += 1) {
        terrain[y][x] = CELL_STATE.SAFE_ZONE;
      }
    }
  }

  // Pre-constructed static demo firebreak line protecting North Ridge Station
  for (let i = 0; i <= 14; i += 1) {
    const fx = 34 + Math.floor(i * 0.65);
    const fy = 18 - Math.floor(i * 0.35);
    if (fx >= 0 && fx < GRID_SIZE && fy >= 0 && fy < GRID_SIZE) {
      terrain[fy][fx] = CELL_STATE.FIREBREAK;
    }
  }

  return { terrain, elevation };
}

const STATIC_BASE = buildStaticTerrain();

// Fixed elliptical fire envelope descriptor for static demo frame generation.
const DEMO_FRONTS = [
  {
    id: 'ZONE-ALPHA',
    name: 'Pine Ridge North',
    sector: 'B2',
    cx: 21,
    cy: 27,
    baseRx: 2.2,
    baseRy: 1.9,
    driftX: 0.42, // illustrative NE drift per step
    driftY: -0.22,
    growRx: 0.38,
    growRy: 0.28,
    angle: -0.35,
  },
  {
    id: 'ZONE-BRAVO',
    name: 'Cedar Creek West',
    sector: 'C3',
    cx: 34,
    cy: 42,
    baseRx: 1.6,
    baseRy: 1.4,
    driftX: 0.30,
    driftY: -0.18,
    growRx: 0.29,
    growRy: 0.22,
    angle: -0.25,
  },
];

function evaluateFrontDistance(x, y, front, step) {
  const cx = front.cx + front.driftX * step;
  const cy = front.cy + front.driftY * step;
  const rx = front.baseRx + front.growRx * step;
  const ry = front.baseRy + front.growRy * step;
  const dx = x - cx;
  const dy = y - cy;
  const cos = Math.cos(front.angle);
  const sin = Math.sin(front.angle);
  const lx = dx * cos - dy * sin;
  const ly = dx * sin + dy * cos;
  const wobble = (hash2D(x, y) - 0.5) * 0.18;
  return Math.sqrt((lx / rx) ** 2 + (ly / ry) ** 2) + wobble;
}

function buildDemoUnits(step) {
  const t = step / (TOTAL_DEMO_FRAMES - 1);
  return [
    {
      id: 'U-101',
      callsign: 'ENG-01',
      type: UNIT_TYPE.ENGINE,
      status: UNIT_STATUS.ENGAGED,
      x: clamp(Math.round(28 + t * 9), 0, GRID_SIZE - 1),
      y: clamp(Math.round(22 - t * 3), 0, GRID_SIZE - 1),
      targetX: 39,
      targetY: 16,
      waterPct: Math.round(92 - t * 38),
      fatiguePct: Math.round(18 + t * 32),
      assignment: 'Pine Ridge containment flank',
    },
    {
      id: 'U-102',
      callsign: 'ENG-04',
      type: UNIT_TYPE.ENGINE,
      status: UNIT_STATUS.ENGAGED,
      x: clamp(Math.round(41 + t * 3), 0, GRID_SIZE - 1),
      y: clamp(Math.round(39 - t * 4), 0, GRID_SIZE - 1),
      targetX: 44,
      targetY: 34,
      waterPct: Math.round(88 - t * 42),
      fatiguePct: Math.round(22 + t * 28),
      assignment: 'Cedar Creek east anchor',
    },
    {
      id: 'U-201',
      callsign: 'GC-ALPHA',
      type: UNIT_TYPE.GROUND_CREW,
      status: UNIT_STATUS.ENGAGED,
      x: clamp(Math.round(33 + t * 6), 0, GRID_SIZE - 1),
      y: clamp(Math.round(19 - t * 3), 0, GRID_SIZE - 1),
      targetX: 41,
      targetY: 14,
      waterPct: Math.round(74 - t * 24),
      fatiguePct: Math.round(26 + t * 34),
      assignment: 'North Ridge Station line hold',
    },
    {
      id: 'U-202',
      callsign: 'GC-BRAVO',
      type: UNIT_TYPE.GROUND_CREW,
      status: step < 4 ? UNIT_STATUS.EN_ROUTE : UNIT_STATUS.ENGAGED,
      x: clamp(Math.round(20 + t * 14), 0, GRID_SIZE - 1),
      y: clamp(Math.round(44 - t * 8), 0, GRID_SIZE - 1),
      targetX: 36,
      targetY: 36,
      waterPct: Math.round(95 - t * 30),
      fatiguePct: Math.round(12 + t * 25),
      assignment: 'Cedar Creek south heel',
    },
    {
      id: 'U-301',
      callsign: 'DOZ-02',
      type: UNIT_TYPE.DOZER,
      status: UNIT_STATUS.ENGAGED,
      x: clamp(Math.round(37 + t * 7), 0, GRID_SIZE - 1),
      y: clamp(Math.round(16 - t * 2), 0, GRID_SIZE - 1),
      targetX: 45,
      targetY: 13,
      waterPct: 100,
      fatiguePct: Math.round(20 + t * 22),
      assignment: 'Firebreak extension (demo line)',
    },
    {
      id: 'U-401',
      callsign: 'AIR-07',
      type: UNIT_TYPE.AERIAL_TANKER,
      status: step % 5 === 0 ? UNIT_STATUS.RETURNING : UNIT_STATUS.ENGAGED,
      x: clamp(Math.round(25 + Math.sin(step * 0.45) * 8 + t * 6), 0, GRID_SIZE - 1),
      y: clamp(Math.round(24 + Math.cos(step * 0.45) * 6 - t * 4), 0, GRID_SIZE - 1),
      targetX: 32,
      targetY: 20,
      waterPct: Math.round(100 - ((step * 18) % 85)),
      fatiguePct: Math.round(14 + t * 20),
      assignment: 'Head-fire retardant drop loop',
    },
    {
      id: 'U-501',
      callsign: 'DRN-11',
      type: UNIT_TYPE.DRONE_SCOUT,
      status: UNIT_STATUS.ENGAGED,
      x: clamp(Math.round(26 + t * 14 + Math.cos(step * 0.6) * 3), 0, GRID_SIZE - 1),
      y: clamp(Math.round(31 - t * 6 + Math.sin(step * 0.6) * 3), 0, GRID_SIZE - 1),
      targetX: 40,
      targetY: 24,
      waterPct: 100,
      fatiguePct: Math.round(10 + t * 18),
      assignment: 'Thermal perimeter telemetry',
    },
    {
      id: 'U-103',
      callsign: 'ENG-09',
      type: UNIT_TYPE.ENGINE,
      status: UNIT_STATUS.STANDBY,
      x: 47,
      y: 10,
      targetX: 47,
      targetY: 10,
      waterPct: 100,
      fatiguePct: 6,
      assignment: 'North Ridge Station reserve',
    },
  ];
}

function buildDemoFrame(stepIndex, extraFirebreaks = []) {
  const step = clamp(stepIndex, 0, TOTAL_DEMO_FRAMES - 1);
  const grid = STATIC_BASE.terrain.map((row) => [...row]);
  const predictedSpread = createEmptyMatrix(0);
  const riskMap = createEmptyMatrix(0);
  const horizonStep = Math.min(step + 3, TOTAL_DEMO_FRAMES - 1);

  // Add any user-placed demo firebreaks (visual annotation only)
  for (const fb of extraFirebreaks) {
    if (fb.y >= 0 && fb.y < GRID_SIZE && fb.x >= 0 && fb.x < GRID_SIZE) {
      if (grid[fb.y][fb.x] !== CELL_STATE.WATER && grid[fb.y][fb.x] !== CELL_STATE.SAFE_ZONE) {
        grid[fb.y][fb.x] = CELL_STATE.FIREBREAK;
      }
    }
  }

  // Static zone metrics accumulators
  const zoneStats = DEMO_FRONTS.map((f) => ({
    id: f.id,
    name: f.name,
    sector: f.sector,
    centerX: Math.round(f.cx + f.driftX * step),
    centerY: Math.round(f.cy + f.driftY * step),
    activeCells: 0,
    burnedCells: 0,
  }));

  let highRiskCellsCount = 0;

  for (let y = 0; y < GRID_SIZE; y += 1) {
    for (let x = 0; x < GRID_SIZE; x += 1) {
      const baseCell = grid[y][x];
      const isBarrier =
        baseCell === CELL_STATE.WATER ||
        baseCell === CELL_STATE.FIREBREAK ||
        baseCell === CELL_STATE.SAFE_ZONE;

      let minDist = Infinity;
      let minHorizonDist = Infinity;
      let closestIdx = 0;

      for (let i = 0; i < DEMO_FRONTS.length; i += 1) {
        const d = evaluateFrontDistance(x, y, DEMO_FRONTS[i], step);
        if (d < minDist) {
          minDist = d;
          closestIdx = i;
        }
        const hd = evaluateFrontDistance(x, y, DEMO_FRONTS[i], horizonStep);
        if (hd < minHorizonDist) {
          minHorizonDist = hd;
        }
      }

      if (!isBarrier) {
        if (minDist < 0.72 && step > 0) {
          grid[y][x] = CELL_STATE.BURNED;
          zoneStats[closestIdx].burnedCells += 1;
        } else if (minDist <= 1.0) {
          grid[y][x] = CELL_STATE.ACTIVE_FIRE;
          zoneStats[closestIdx].activeCells += 1;
        } else if (minHorizonDist <= 1.05 && minDist > 1.0) {
          // Pre-authored illustrative spread ring for the +15 min overlay toggle
          const prob = clamp(1 - (minHorizonDist - 0.5) * 1.1, 0.25, 0.95);
          predictedSpread[y][x] = Number(prob.toFixed(2));
        }
      }

      // Static illustrative risk surface weighted by canopy + proximity to active fronts
      const fuelWeight = baseCell === CELL_STATE.VEGETATION ? 0.28 : 0.12;
      const proxWeight = isBarrier ? 0 : clamp(1 - (minDist - 1.0) / 2.8, 0, 0.72);
      const risk = isBarrier ? 0.02 : Number(clamp(fuelWeight + proxWeight, 0, 0.98).toFixed(2));
      riskMap[y][x] = risk;

      if (!isBarrier && risk >= 0.65 && grid[y][x] !== CELL_STATE.BURNED && grid[y][x] !== CELL_STATE.ACTIVE_FIRE) {
        highRiskCellsCount += 1;
      }
    }
  }

  const containmentPct = Math.min(78, Math.round(14 + step * 2.1));

  const activeZones = zoneStats.map((z, idx) => ({
    ...z,
    severity: idx === 0 ? (z.activeCells > 45 ? 'critical' : 'high') : z.activeCells > 28 ? 'high' : 'moderate',
    trend: step > 18 ? 'contained' : idx === 0 ? 'expanding' : 'steady',
    containmentPct: clamp(containmentPct + (idx === 1 ? 12 : -6), 0, 100),
  }));

  const envWave = Math.sin(step * 0.35);
  const environment = {
    temperatureC: Number((34.2 + envWave * 1.1 + step * 0.04).toFixed(1)),
    humidityPct: Math.round(clamp(22 - envWave * 2.5 - step * 0.1, 12, 40)),
    windSpeedKmh: Math.round(28 + envWave * 4.5),
    windDirectionDeg: Math.round(52 + envWave * 8),
    windDirectionLabel: 'NE',
    fuelMoisturePct: Number(clamp(8.4 - step * 0.05, 5.2, 12).toFixed(1)),
    droughtIndex: 76,
    fireDangerIndex: Math.round(clamp(78 + step * 0.35, 0, 100)),
    fireDangerRating: step > 12 ? 'extreme' : 'high',
  };

  return {
    scenarioId: 'demo-ooty-sector-4',
    stepIndex: step,
    totalSteps: TOTAL_DEMO_FRAMES,
    simTimeMinutes: step * STEP_DURATION_MINUTES,
    stepDurationMinutes: STEP_DURATION_MINUTES,
    timestampIso: new Date(BASE_TIMESTAMP_MS + step * STEP_DURATION_MINUTES * 60000).toISOString(),
    gridSize: GRID_SIZE,
    cellSizeMeters: 100,
    grid,
    predictedSpread,
    riskMap,
    elevationMap: STATIC_BASE.elevation,
    environment,
    units: buildDemoUnits(step),
    activeZones,
    highRiskCellsCount,
    containmentPct,
    status: step === TOTAL_DEMO_FRAMES - 1 ? 'complete' : 'paused',
    dataSource: 'demo',
    predictionHorizonLabel: '+15 min',
  };
}

export const DEMO_FRAME_COUNT = TOTAL_DEMO_FRAMES;
export const DEMO_STEP_MINUTES = STEP_DURATION_MINUTES;

export function getDemoSimulationFrame(stepIndex = 0, extraFirebreaks = []) {
  return buildDemoFrame(stepIndex, extraFirebreaks);
}
