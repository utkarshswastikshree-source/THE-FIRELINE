/**
 * Canonical 64×64 spatial grid constants shared across
 * Member 1 (Frontend), Member 2 (Analytics), Member 3 (Backend), and Member 4 (AI Agents).
 */
export const GRID_SIZE = 64;
export const CELL_SIZE_METERS = 100;
export const CELL_AREA_HECTARES = (CELL_SIZE_METERS * CELL_SIZE_METERS) / 10000; // 1 ha per cell
export const TOTAL_CELLS = GRID_SIZE * GRID_SIZE; // 4096 cells
export const TOTAL_AREA_HECTARES = TOTAL_CELLS * CELL_AREA_HECTARES; // 4096 ha (40.96 km²)
export const SECTOR_EXTENT_KM = (GRID_SIZE * CELL_SIZE_METERS) / 1000; // 6.4 km

/**
 * Discrete cell state codes stored in the 64×64 grid matrix.
 * Must match Python FastAPI backend serialization format.
 */
export const CELL_STATE = Object.freeze({
  UNBURNED_SPARSE: 0, // Low-density scrub / grassland
  VEGETATION: 1,      // Dense forest / canopy fuel
  ACTIVE_FIRE: 2,     // Actively burning cell
  BURNED: 3,          // Post-burn / extinguished ash
  FIREBREAK: 4,       // Constructed / natural containment line
  WATER: 5,           // Water body / non-burnable safe zone
  SAFE_ZONE: 6,       // Protected infrastructure / cleared refuge
});

export const CELL_STATE_META = Object.freeze({
  [CELL_STATE.UNBURNED_SPARSE]: {
    label: 'Sparse Fuel',
    shortLabel: 'Sparse',
    description: 'Grassland and low scrub fuel bed',
    color: '#233529',
    badgeClass: 'bg-emerald-950 text-emerald-300 border-emerald-800/70',
  },
  [CELL_STATE.VEGETATION]: {
    label: 'Dense Vegetation',
    shortLabel: 'Vegetation',
    description: 'High-load canopy and conifer fuel',
    color: '#1b4a34',
    badgeClass: 'bg-emerald-900/70 text-emerald-200 border-emerald-700/70',
  },
  [CELL_STATE.ACTIVE_FIRE]: {
    label: 'Active Fire',
    shortLabel: 'Active Fire',
    description: 'Actively flaming front cell',
    color: '#ef4444',
    badgeClass: 'bg-red-950 text-red-300 border-red-700/80',
  },
  [CELL_STATE.BURNED]: {
    label: 'Burned Area',
    shortLabel: 'Burned',
    description: 'Consumed fuel / smoldering ash',
    color: '#3a2d2b',
    badgeClass: 'bg-stone-800 text-stone-300 border-stone-600/80',
  },
  [CELL_STATE.FIREBREAK]: {
    label: 'Firebreak',
    shortLabel: 'Firebreak',
    description: 'Cleared containment line',
    color: '#d9b44a',
    badgeClass: 'bg-amber-950 text-amber-300 border-amber-700/80',
  },
  [CELL_STATE.WATER]: {
    label: 'Water Body',
    shortLabel: 'Water',
    description: 'Non-burnable surface water barrier',
    color: '#1f4b6e',
    badgeClass: 'bg-sky-950 text-sky-300 border-sky-700/70',
  },
  [CELL_STATE.SAFE_ZONE]: {
    label: 'Protected Zone',
    shortLabel: 'Safe Zone',
    description: 'Asset or evacuation safe sector',
    color: '#22c55e',
    badgeClass: 'bg-green-950 text-green-300 border-green-700/80',
  },
});

export const RISK_LEVEL = Object.freeze({
  LOW: 'low',
  MODERATE: 'moderate',
  HIGH: 'high',
  CRITICAL: 'critical',
});

export const UNIT_TYPE = Object.freeze({
  GROUND_CREW: 'ground_crew',
  ENGINE: 'engine',
  AERIAL_TANKER: 'aerial_tanker',
  DOZER: 'dozer',
  DRONE_SCOUT: 'drone_scout',
});

export const UNIT_TYPE_META = Object.freeze({
  [UNIT_TYPE.GROUND_CREW]: { label: 'Ground Crew', code: 'GC', color: '#38bdf8' },
  [UNIT_TYPE.ENGINE]: { label: 'Fire Engine', code: 'EN', color: '#60a5fa' },
  [UNIT_TYPE.AERIAL_TANKER]: { label: 'Aerial Tanker', code: 'AT', color: '#facc15' },
  [UNIT_TYPE.DOZER]: { label: 'Dozer Unit', code: 'DZ', color: '#a78bfa' },
  [UNIT_TYPE.DRONE_SCOUT]: { label: 'Scout Drone', code: 'DR', color: '#34d399' },
});

export const UNIT_STATUS = Object.freeze({
  AVAILABLE: 'available',
  EN_ROUTE: 'en_route',
  ENGAGED: 'engaged',
  RETURNING: 'returning',
  STANDBY: 'standby',
});
