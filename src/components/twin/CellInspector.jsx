import { FIRE_STATE_META, RISK_CATEGORY_META, UNIT_TYPE_META } from '../../constants/grid';
import { classifyRiskScore, formatCellCoordinates } from '../../types/schemas';
import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

/**
 * Displays all Contract v1 properties for the hovered or selected (row, col) cell:
 * elevation (m), slope (°), vegetation_density (0-1), moisture (0-1),
 * fire_intensity (0-1), fire_state, risk_score / risk_category, and assigned units.
 */
export function CellInspector({
  cells,
  agents = [],
  cellSizeMeters = 100,
  hoveredCell,
  selectedCell,
  firebreakMode,
  pendingFirebreaks = [],
  onClearPendingFirebreaks,
}) {
  const coord = hoveredCell || selectedCell;
  const cell = coord && cells?.[coord.row]?.[coord.col];

  if (!coord || !cell) {
    return (
      <Panel title="Cell Inspector" subtitle="Select a 100m × 100m grid cell">
        <p className="text-xs text-slate-400">
          Hover or click any cell to inspect Contract v1 properties (elevation, slope, vegetation density, moisture, fire intensity, risk score).
        </p>
      </Panel>
    );
  }

  const coords = formatCellCoordinates(cell.row, cell.col, cellSizeMeters);
  const stateMeta = FIRE_STATE_META[cell.fire_state] || FIRE_STATE_META.unburned;
  const riskScore = cell.risk_score;
  const riskCategory =
    cell.risk_category || (riskScore !== undefined ? classifyRiskScore(riskScore) : null);
  const riskMeta = riskCategory ? RISK_CATEGORY_META[riskCategory] : null;

  const unitsHere = agents.filter(
    (u) => u.position?.row === cell.row && u.position?.col === cell.col
  );

  return (
    <Panel
      title="Cell Inspector"
      subtitle={`${coords.sector} · ${coords.label} · 100m × 100m`}
      action={
        <StatusBadge
          label={hoveredCell ? 'Hover' : 'Selected'}
          variant={hoveredCell ? 'info' : 'warning'}
        />
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-sm border border-slate-600 shrink-0"
              style={{ backgroundColor: stateMeta.color }}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 uppercase tracking-[0.04em]">
                {cell.fire_state}
              </div>
              <div className="text-[10px] text-slate-400 truncate">{stateMeta.description}</div>
            </div>
          </div>
          <span className="font-mono text-[10px] text-slate-400 shrink-0">
            ({cell.row}, {cell.col})
          </span>
        </div>

        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Elevation</dt>
            <dd className="font-mono text-slate-200 mt-0.5 tabular-nums">{cell.elevation} m</dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Slope</dt>
            <dd className="font-mono text-slate-200 mt-0.5 tabular-nums">{cell.slope}°</dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Vegetation Density</dt>
            <dd className="font-mono text-emerald-300 mt-0.5 tabular-nums">
              {Number(cell.vegetation_density ?? 0).toFixed(2)}
            </dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Moisture</dt>
            <dd className="font-mono text-sky-300 mt-0.5 tabular-nums">
              {Number(cell.moisture ?? 0).toFixed(2)}
            </dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Fire Intensity</dt>
            <dd className="font-mono text-orange-300 mt-0.5 tabular-nums">
              {Number(cell.fire_intensity ?? 0).toFixed(2)}
            </dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Risk Score</dt>
            <dd className="mt-0.5 flex items-center justify-between gap-1">
              <span className="font-mono text-slate-100 tabular-nums">
                {riskScore !== undefined ? Number(riskScore).toFixed(2) : '—'}
              </span>
              {riskMeta && <StatusBadge label={riskMeta.label} variant={riskMeta.variant} />}
            </dd>
          </div>
        </dl>

        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span>{coords.metersLabel}</span>
          {cell.predicted_probability !== undefined && cell.predicted_probability > 0 && (
            <span className="text-orange-300 tabular-nums">
              P(spread): {Math.round(cell.predicted_probability * 100)}%
            </span>
          )}
        </div>

        {unitsHere.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
              Units at ({cell.row}, {cell.col})
            </div>
            {unitsHere.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded border border-slate-700/70 bg-[#0a0f18] text-xs"
              >
                <span className="font-mono font-semibold text-slate-100">{u.callsign || u.id}</span>
                <span className="text-[10px] text-slate-400">
                  {UNIT_TYPE_META[u.type]?.label || u.type}
                </span>
              </div>
            ))}
          </div>
        )}

        {(firebreakMode || pendingFirebreaks.length > 0) && (
          <div className="p-2.5 rounded border border-amber-800/70 bg-amber-950/30 text-[11px] text-amber-200 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">
                Staged Firebreaks: {pendingFirebreaks.length} cell(s)
              </span>
              {pendingFirebreaks.length > 0 && onClearPendingFirebreaks && (
                <button
                  type="button"
                  onClick={onClearPendingFirebreaks}
                  className="text-[10px] uppercase font-mono text-amber-300 hover:text-amber-100 underline"
                >
                  Clear
                </button>
              )}
            </div>
            <p className="text-amber-100/80 text-[10px] leading-relaxed">
              Selection UI prepared. Submitting firebreaks to the backend is held until the FastAPI endpoint path and payload are confirmed by the team.
            </p>
          </div>
        )}
      </div>
    </Panel>
  );
}
