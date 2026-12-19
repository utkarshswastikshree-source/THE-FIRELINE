import { CELL_STATE } from './grid';

/**
 * Pure color palette consumed by src/canvas/gridRenderer.js.
 * Kept aligned with Tailwind dark emergency command centre tokens.
 */
export const CANVAS_PALETTE = Object.freeze({
  background: '#0b1220',
  gridLine: 'rgba(148, 163, 184, 0.14)',
  majorGridLine: 'rgba(148, 163, 184, 0.28)',
  hoverStroke: '#f8fafc',
  selectedStroke: '#facc15',
  predictedFill: 'rgba(251, 146, 60, 0.42)',
  predictedBorder: 'rgba(249, 115, 22, 0.92)',
  fireCore: '#ff7b29',
  fireRim: '#dc2626',
  cells: {
    [CELL_STATE.UNBURNED_SPARSE]: '#1f3327',
    [CELL_STATE.VEGETATION]: '#194d34',
    [CELL_STATE.ACTIVE_FIRE]: '#ef4444',
    [CELL_STATE.BURNED]: '#332826',
    [CELL_STATE.FIREBREAK]: '#d4af37',
    [CELL_STATE.WATER]: '#1c4668',
    [CELL_STATE.SAFE_ZONE]: '#1fa958',
  },
  riskOverlays: {
    low: 'rgba(34, 197, 94, 0.0)',
    moderate: 'rgba(234, 179, 8, 0.16)',
    high: 'rgba(249, 115, 22, 0.28)',
    critical: 'rgba(239, 68, 68, 0.36)',
  },
});

export const CHART_COLORS = Object.freeze({
  fire: '#ef4444',
  orange: '#f97316',
  warning: '#eab308',
  safe: '#22c55e',
  info: '#38bdf8',
  muted: '#64748b',
  burned: '#a8a29e',
  purple: '#a78bfa',
  grid: '#1e293b',
  axis: '#64748b',
  tooltipBg: '#0f172a',
  tooltipBorder: '#334155',
});
