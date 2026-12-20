/**
 * Canonical Contract v1 64×64 spatial grid & wildfire state constants.
 * Coordinates: zero-based { row, col } where row ∈ [0..63], col ∈ [0..63].
 * Note: Update immediately if team's contracts/ directory defines revised enum values.
 */
export const GRID_SIZE = 64;
export const CELL_SIZE_METERS = 100;
export const CELL_AREA_HECTARES = (CELL_SIZE_METERS * CELL_SIZE_METERS) / 10000; // 1 ha per cell
export const TOTAL_CELLS = GRID_SIZE * GRID_SIZE; // 4096 cells
export const TOTAL_AREA_HECTARES = TOTAL_CELLS * CELL_AREA_HECTARES; // 4096 ha (40.96 km²)
export const SECTOR_EXTENT_KM = (GRID_SIZE * CELL_SIZE_METERS) / 1000; // 6.4 km

/** Contract v1 simulation timestep duration (minutes). */
export const TIMESTEP_MINUTES = 10;

/**
 * Contract v1 canonical fire states.
 */
export const FIRE_STATE = Object.freeze({
  UNBURNED: 'unburned',
  BURNING: 'burning',
  BURNED: 'burned',
  FIREBREAK: 'firebreak',
});

/**
 * Contract v1 simulation lifecycle statuses.
 */
export const SIMULATION_STATUS = Object.freeze({
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
  COMPLETED: 'completed',
});

/**
 * Contract v1 risk categories (score 0..1).
 */
export const RISK_CATEGORY = Object.freeze({
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
});

export const FIRE_STATE_META = Object.freeze({
  [FIRE_STATE.UNBURNED]: {
    label: 'Unburned',
    shortLabel: 'Unburned',
    description: 'Fuel bed not yet ignited (shaded by vegetation density)',
    color: '#1b4a34',
    badgeClass: 'bg-emerald-950 text-emerald-300 border-emerald-800/70',
  },
  [FIRE_STATE.BURNING]: {
    label: 'Burning',
    shortLabel: 'Burning',
    description: 'Actively burning cell (scaled by fire intensity)',
    color: '#ef4444',
    badgeClass: 'bg-red-950 text-red-300 border-red-700/80',
  },
  [FIRE_STATE.BURNED]: {
    label: 'Burned',
    shortLabel: 'Burned',
    description: 'Consumed fuel / post-burn ash',
    color: '#3a2d2b',
    badgeClass: 'bg-stone-800 text-stone-300 border-stone-600/80',
  },
  [FIRE_STATE.FIREBREAK]: {
    label: 'Firebreak',
    shortLabel: 'Firebreak',
    description: 'Cleared containment barrier line',
    color: '#d4af37',
    badgeClass: 'bg-amber-950 text-amber-300 border-amber-700/80',
  },
});

export const RISK_CATEGORY_META = Object.freeze({
  [RISK_CATEGORY.LOW]: { label: 'Low', variant: 'safe', color: '#22c55e' },
  [RISK_CATEGORY.MEDIUM]: { label: 'Medium', variant: 'warning', color: '#eab308' },
  [RISK_CATEGORY.HIGH]: { label: 'High', variant: 'orange', color: '#f97316' },
  [RISK_CATEGORY.CRITICAL]: { label: 'Critical', variant: 'fire', color: '#ef4444' },
});

export const UNIT_TYPE = Object.freeze({
  GROUND_CREW: 'ground_crew',
  ENGINE: 'engine',
  AERIAL_TANKER: 'aerial_tanker',
  DOZER: 'dozer',
  DRONE_SCOUT: 'drone_scout',
});

export const UNIT_TYPE_META = Object.freeze({
  [UNIT_TYPE.GROUND_CREW]: { label: 'Ground Crew', code: 'GC', color: '#38bdf8', speedKmh: 8 },
  [UNIT_TYPE.ENGINE]: { label: 'Fire Engine', code: 'EN', color: '#60a5fa', speedKmh: 38 },
  [UNIT_TYPE.AERIAL_TANKER]: { label: 'Aerial Tanker', code: 'AT', color: '#facc15', speedKmh: 180 },
  [UNIT_TYPE.DOZER]: { label: 'Dozer Unit', code: 'DZ', color: '#a78bfa', speedKmh: 10 },
  [UNIT_TYPE.DRONE_SCOUT]: { label: 'Scout Drone', code: 'DR', color: '#34d399', speedKmh: 72 },
});

export const UNIT_STATUS = Object.freeze({
  AVAILABLE: 'available',
  EN_ROUTE: 'en_route',
  ENGAGED: 'engaged',
  RETURNING: 'returning',
  STANDBY: 'standby',
  FAILED: 'failed',
});

/**
 * Distinct visual accents for simultaneous fire fronts (Multi-Fire Management).
 */
export const FIRE_FRONT_PALETTE = Object.freeze([
  '#ef4444', // Front A — Crimson
  '#f97316', // Front B — Orange
  '#eab308', // Front C — Amber/Gold
  '#ec4899', // Front D — Magenta
  '#c084fc', // Front E — Violet
]);

/**
 * HACKHERE mission: THE WIND SHIFT emergency disruption event types.
 */
export const DISRUPTION_TYPE = Object.freeze({
  WIND_REVERSAL: 'wind_reversal',
  WIND_SURGE: 'wind_surge',
  UNIT_FAILURE: 'unit_failure',
  SECONDARY_IGNITION: 'secondary_ignition',
  RESOURCE_LIMIT: 'resource_limit',
});
