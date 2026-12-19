import { CELL_STATE, CELL_STATE_META, UNIT_TYPE_META } from '../../constants/grid';

const LEGEND_CELL_ORDER = [
  CELL_STATE.VEGETATION,
  CELL_STATE.UNBURNED_SPARSE,
  CELL_STATE.ACTIVE_FIRE,
  CELL_STATE.BURNED,
  CELL_STATE.FIREBREAK,
  CELL_STATE.WATER,
  CELL_STATE.SAFE_ZONE,
];

/**
 * Compact map legend for terrain classes, predicted overlay, and unit markers.
 */
export function CanvasLegend() {
  return (
    <div className="rounded-lg border border-slate-800/90 bg-[#111827] px-3.5 py-3 space-y-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
        Map Legend (64×64 · 100m Cells)
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        {LEGEND_CELL_ORDER.map((stateCode) => {
          const meta = CELL_STATE_META[stateCode];
          return (
            <div key={stateCode} className="flex items-center gap-2 min-w-0">
              <span
                className="w-3 h-3 rounded-sm border border-slate-600/80 shrink-0"
                style={{ backgroundColor: meta.color }}
              />
              <span className="text-slate-300 truncate">{meta.shortLabel}</span>
            </div>
          );
        })}
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-3 h-3 rounded-sm border border-orange-500 bg-orange-500/40 shrink-0" />
          <span className="text-slate-300 truncate">Predicted Spread</span>
        </div>
      </div>

      <div className="pt-2 border-t border-slate-800/80 flex flex-wrap gap-x-4 gap-y-1.5 text-[10px] font-mono">
        {Object.values(UNIT_TYPE_META).map((u) => (
          <div key={u.code} className="flex items-center gap-1.5 text-slate-300">
            <span
              className="w-2.5 h-2.5 rounded-full border-2 bg-[#0a0f18]"
              style={{ borderColor: u.color }}
            />
            <span>{u.code}</span>
            <span className="text-slate-500">{u.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
