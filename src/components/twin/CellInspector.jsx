import { CELL_STATE_META, UNIT_TYPE_META } from '../../constants/grid';
import { classifyRiskScore, formatCellCoordinates } from '../../types/schemas';
import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

const RISK_VARIANT = {
  low: 'safe',
  moderate: 'warning',
  high: 'orange',
  critical: 'fire',
};

/**
 * Displays metadata for the hovered or selected 100m×100m cell.
 */
export function CellInspector({ simState, hoveredCell, selectedCell, firebreakBrush }) {
  const cell = hoveredCell || selectedCell;

  if (!cell || !simState?.grid) {
    return (
      <Panel title="Cell Inspector" subtitle="Select a 100m × 100m grid cell">
        <p className="text-xs text-slate-400">Move cursor over or click any grid cell to inspect state, elevation, spread probability, and assigned units.</p>
      </Panel>
    );
  }

  const { x, y } = cell;
  const code = simState.grid[y]?.[x] ?? 0;
  const meta = CELL_STATE_META[code] || CELL_STATE_META[0];
  const coords = formatCellCoordinates(x, y, simState.cellSizeMeters);
  const riskScore = simState.riskMap?.[y]?.[x] ?? 0;
  const riskLevel = classifyRiskScore(riskScore);
  const spreadProb = simState.predictedSpread?.[y]?.[x] ?? 0;
  const elevation = simState.elevationMap?.[y]?.[x] ?? null;

  const unitsHere = (simState.units || []).filter((u) => u.x === x && u.y === y);

  return (
    <Panel
      title="Cell Inspector"
      subtitle={`${coords.sector} · ${coords.label} · 100m × 100m (1 ha)`}
      action={<StatusBadge label={hoveredCell ? 'Hover' : 'Locked'} variant={hoveredCell ? 'info' : 'warning'} />}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-800/80">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3.5 h-3.5 rounded-sm border border-slate-600 shrink-0"
              style={{ backgroundColor: meta.color }}
            />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-100 truncate">{meta.label}</div>
              <div className="text-[10px] text-slate-400 truncate">{meta.description}</div>
            </div>
          </div>
          <span className="font-mono text-[10px] text-slate-400 shrink-0">ID:{code}</span>
        </div>

        <dl className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Coordinates</dt>
            <dd className="font-mono text-slate-200 mt-0.5 tabular-nums">{coords.label}</dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Elevation</dt>
            <dd className="font-mono text-slate-200 mt-0.5 tabular-nums">
              {elevation !== null ? `${elevation} m` : '—'}
            </dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Risk Index</dt>
            <dd className="mt-0.5 flex items-center justify-between gap-1">
              <span className="font-mono text-slate-100 tabular-nums">{Math.round(riskScore * 100)}</span>
              <StatusBadge label={riskLevel} variant={RISK_VARIANT[riskLevel]} />
            </dd>
          </div>
          <div className="p-2 rounded bg-[#0a0f18] border border-slate-800/80">
            <dt className="text-[10px] uppercase text-slate-500">Spread ({simState.predictionHorizonLabel})</dt>
            <dd className="font-mono text-orange-300 mt-0.5 tabular-nums">
              {Math.round(spreadProb * 100)}%
            </dd>
          </div>
        </dl>

        <div className="text-[10px] font-mono text-slate-400">
          {coords.metersLabel}
        </div>

        {unitsHere.length > 0 && (
          <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-[0.06em] text-slate-400">
              Units in Cell
            </div>
            {unitsHere.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between px-2.5 py-1.5 rounded border border-slate-700/70 bg-[#0a0f18] text-xs"
              >
                <span className="font-mono font-semibold text-slate-100">{u.callsign}</span>
                <span className="text-[10px] text-slate-400">
                  {UNIT_TYPE_META[u.type]?.label || u.type}
                </span>
              </div>
            ))}
          </div>
        )}

        {firebreakBrush && (
          <div className="p-2 rounded border border-amber-800/70 bg-amber-950/30 text-[11px] text-amber-200">
            Firebreak Brush active: click any non-water cell to toggle a containment line cell.
          </div>
        )}
      </div>
    </Panel>
  );
}
