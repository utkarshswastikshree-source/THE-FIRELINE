import { FIRE_STATE_META, UNIT_TYPE_META } from '../../constants/grid';

/**
 * Compact map legend for Contract v1 fire states, risk heatmap, staged firebreaks, and units.
 */
export function CanvasLegend() {
  return (
    <div className="rounded-lg border border-slate-800/90 bg-[#111827] px-3.5 py-3 space-y-2.5">
      <div className="text-[10px] font-semibold uppercase tracking-[0.08em] text-slate-400">
        Map Legend (64×64 · 100m × 100m · Contract v1)
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
        {Object.entries(FIRE_STATE_META).map(([key, meta]) => (
          <div key={key} className="flex items-center gap-2 min-w-0">
            <span
              className="w-3 h-3 rounded-sm border border-slate-600/80 shrink-0"
              style={{ backgroundColor: meta.color }}
            />
            <span className="text-slate-300 truncate">{meta.label}</span>
          </div>
        ))}
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-3 h-3 rounded-sm border border-orange-500 bg-orange-500/40 shrink-0" />
          <span className="text-slate-300 truncate">Predicted Spread</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-3 h-3 rounded-sm bg-[#1c4668] border border-sky-700/60 shrink-0" />
          <span className="text-slate-300 truncate">Water (Moist.=1)</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-3 h-3 rounded-sm border border-yellow-400 bg-yellow-400/30 shrink-0" />
          <span className="text-slate-300 truncate">Staged Firebreak</span>
        </div>
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-3 h-3 rounded-sm bg-gradient-to-r from-yellow-500/50 via-orange-500/60 to-red-500/70 border border-slate-600/60 shrink-0" />
          <span className="text-slate-300 truncate">Risk (Med/Hi/Crit)</span>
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
