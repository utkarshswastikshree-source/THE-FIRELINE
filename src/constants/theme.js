import { FIRE_STATE, RISK_CATEGORY } from './grid';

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
  pendingFirebreakFill: 'rgba(250, 204, 21, 0.32)',
  pendingFirebreakStroke: 'rgba(250, 204, 21, 0.95)',
  predictedBorder: 'rgba(249, 115, 22, 0.92)',
  fireCore: '#ff8a3d',
  fireStates: {
    [FIRE_STATE.UNBURNED]: '#194d34',
    [FIRE_STATE.BURNING]: '#dc2626',
    [FIRE_STATE.BURNED]: '#332826',
    [FIRE_STATE.FIREBREAK]: '#d4af37',
  },
  riskOverlays: {
    [RISK_CATEGORY.LOW]: 'rgba(34, 197, 94, 0.0)',
    [RISK_CATEGORY.MEDIUM]: 'rgba(234, 179, 8, 0.22)',
    [RISK_CATEGORY.HIGH]: 'rgba(249, 115, 22, 0.34)',
    [RISK_CATEGORY.CRITICAL]: 'rgba(239, 68, 68, 0.44)',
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
