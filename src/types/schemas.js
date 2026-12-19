import { CELL_AREA_HECTARES, CELL_STATE, GRID_SIZE } from '../constants/grid';

/**
 * Shared integration schemas for THE FIRELINE.
 * All backend FastAPI responses (Member 3 & Member 4) should match or be normalized
 * to these exact structures inside src/services/*.js.
 */

/**
 * @typedef {Object} EnvironmentParams
 * @property {number} temperatureC        Ambient air temperature in °C
 * @property {number} humidityPct         Relative humidity (0-100)
 * @property {number} windSpeedKmh        Sustained wind speed in km/h
 * @property {number} windDirectionDeg    Wind bearing in degrees (0=N, 90=E, 180=S, 270=W)
 * @property {string} windDirectionLabel  Compass label (e.g. 'NE')
 * @property {number} fuelMoisturePct     10-hr dead fuel moisture (0-100)
 * @property {number} droughtIndex        Drought index (0-100)
 * @property {number} fireDangerIndex     Composite index (0-100)
 * @property {string} fireDangerRating    'low' | 'moderate' | 'high' | 'extreme'
 */

/**
 * @typedef {Object} FireUnit
 * @property {string} id
 * @property {string} callsign
 * @property {string} type                One of UNIT_TYPE values
 * @property {string} status              One of UNIT_STATUS values
 * @property {number} x                   Grid column (0..63)
 * @property {number} y                   Grid row (0..63)
 * @property {number} waterPct            Remaining water/retardant capacity (0-100)
 * @property {number} fatiguePct          Crew fatigue indicator (0-100)
 * @property {string} assignment          Human-readable tactical sector assignment
 * @property {number} [targetX]           Optional target column (0..63)
 * @property {number} [targetY]           Optional target row (0..63)
 */

/**
 * @typedef {Object} FireZoneSummary
 * @property {string} id
 * @property {string} name
 * @property {string} sector
 * @property {number} centerX
 * @property {number} centerY
 * @property {number} activeCells
 * @property {number} burnedCells
 * @property {string} severity            'low' | 'moderate' | 'high' | 'critical'
 * @property {string} trend               'expanding' | 'steady' | 'contained'
 * @property {number} containmentPct
 */

/**
 * @typedef {Object} SimulationState
 * @property {string} scenarioId
 * @property {number} stepIndex           Discrete simulation step (0, 1, 2, ...)
 * @property {number} totalSteps          Total steps in fixture (or null for live unbounded)
 * @property {number} simTimeMinutes      Elapsed simulation time in minutes
 * @property {number} stepDurationMinutes Minutes per discrete step
 * @property {string} timestampIso        Simulated UTC timestamp
 * @property {number} gridSize            Always 64
 * @property {number} cellSizeMeters      Always 100
 * @property {number[][]} grid            64×64 matrix of CELL_STATE integers
 * @property {number[][]} predictedSpread 64×64 matrix of probability (0..1) for next horizon
 * @property {number[][]} riskMap         64×64 matrix of normalized risk score (0..1)
 * @property {number[][]} elevationMap    64×64 matrix of terrain elevation (meters)
 * @property {EnvironmentParams} environment
 * @property {FireUnit[]} units
 * @property {FireZoneSummary[]} activeZones
 * @property {number} highRiskCellsCount
 * @property {number} containmentPct
 * @property {string} status              'idle' | 'running' | 'paused' | 'complete'
 * @property {'demo'|'live'} dataSource   Explicit provenance flag
 * @property {string} predictionHorizonLabel e.g. '+15 min'
 */

/**
 * @typedef {Object} ScenarioResult
 * @property {string} id                  'baseline' | 'manual' | 'optimised'
 * @property {string} name
 * @property {string} strategyTag
 * @property {string} description
 * @property {number} burnedAreaHa
 * @property {number} protectedAreaHa
 * @property {number} containmentTimeMin
 * @property {number} resourceScore       Normalized consumption (0-100, lower is leaner)
 * @property {number} waterUsedLiters
 * @property {number} unitsDeployed
 * @property {number} retardantDrops
 * @property {number} firebreakLengthKm
 * @property {number} structuresProtectedPct
 * @property {number} finalContainmentPct
 * @property {Array<{minute:number, burnedHa:number, containmentPct:number}>} timeline
 * @property {string[]} keyNotes
 * @property {'demo'|'live'} dataSource
 */

/**
 * Create an empty 64×64 numeric matrix.
 */
export function createEmptyMatrix(fillValue = 0, size = GRID_SIZE) {
  return Array.from({ length: size }, () => Array(size).fill(fillValue));
}

/**
 * Compute authoritative UI summary metrics directly from a grid matrix.
 * Pure aggregation — no simulation logic.
 */
export function computeGridMetrics(grid, riskMap = null) {
  let activeFireCells = 0;
  let burnedCells = 0;
  let vegetationCells = 0;
  let firebreakCells = 0;
  let safeZoneCells = 0;
  let waterCells = 0;
  let highRiskCells = 0;

  for (let y = 0; y < grid.length; y += 1) {
    const row = grid[y];
    for (let x = 0; x < row.length; x += 1) {
      const code = row[x];
      if (code === CELL_STATE.ACTIVE_FIRE) activeFireCells += 1;
      else if (code === CELL_STATE.BURNED) burnedCells += 1;
      else if (code === CELL_STATE.VEGETATION) vegetationCells += 1;
      else if (code === CELL_STATE.FIREBREAK) firebreakCells += 1;
      else if (code === CELL_STATE.SAFE_ZONE) safeZoneCells += 1;
      else if (code === CELL_STATE.WATER) waterCells += 1;

      if (
        riskMap &&
        riskMap[y]?.[x] >= 0.65 &&
        code !== CELL_STATE.BURNED &&
        code !== CELL_STATE.WATER &&
        code !== CELL_STATE.ACTIVE_FIRE
      ) {
        highRiskCells += 1;
      }
    }
  }

  return {
    activeFireCells,
    activeFireHa: activeFireCells * CELL_AREA_HECTARES,
    burnedCells,
    burnedAreaHa: burnedCells * CELL_AREA_HECTARES,
    vegetationCells,
    firebreakCells,
    safeZoneCells,
    waterCells,
    highRiskCells,
    highRiskHa: highRiskCells * CELL_AREA_HECTARES,
  };
}

/**
 * Convert grid cell coordinates to human-readable sector grid code & meter offsets.
 */
export function formatCellCoordinates(x, y, cellSizeMeters = 100) {
  const sectorCol = Math.floor(x / 16);
  const sectorRow = Math.floor(y / 16);
  const colLabel = String.fromCharCode(65 + sectorCol); // A-D
  const eastingM = x * cellSizeMeters;
  const northingM = y * cellSizeMeters;
  return {
    label: `(${x}, ${y})`,
    sector: `${colLabel}${sectorRow + 1}`,
    eastingM,
    northingM,
    metersLabel: `E ${eastingM.toLocaleString()}m · N ${northingM.toLocaleString()}m`,
  };
}

/**
 * Convert numeric risk score (0..1) into discrete level string.
 */
export function classifyRiskScore(score) {
  if (score >= 0.8) return 'critical';
  if (score >= 0.6) return 'high';
  if (score >= 0.35) return 'moderate';
  return 'low';
}
