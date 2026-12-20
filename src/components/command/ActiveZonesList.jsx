import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

const SEVERITY_VARIANT = {
  critical: 'fire',
  high: 'orange',
  medium: 'warning',
  low: 'safe',
};

export function ActiveZonesList({ zones = [], onInspectZone }) {
  return (
    <Panel
      title="Multi-Fire Front Management"
      subtitle={`${zones.length} active connected fire front(s) · 8-neighbour tracking`}
    >
      {zones.length === 0 ? (
        <div className="rounded-md border border-slate-800/80 bg-[#0a0f18] p-3">
          <p className="text-xs text-slate-300">No active fire fronts detected.</p>
          <p className="text-[11px] text-slate-500 mt-1">
            Fronts appear when burning cells form one or more connected clusters.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {zones.map((zone) => {
            const centerRow = zone.center_row ?? zone.center?.row ?? 0;
            const centerCol = zone.center_col ?? zone.center?.col ?? 0;
            const burning = zone.burning_cells ?? 0;
            const area = zone.burning_area_ha ?? burning;
            const intensity = zone.mean_intensity;
            return (
              <div
                key={zone.id}
                className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="w-2.5 h-2.5 rounded-sm shrink-0 border border-red-400 bg-red-500" />
                      <span className="font-mono text-[10px] text-slate-300 px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/70">
                        {zone.shortCode || zone.id} · {zone.sector || 'Unknown sector'}
                      </span>
                      <h3 className="text-xs font-semibold text-slate-100 truncate">
                        {zone.name || 'Active fire front'}
                      </h3>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                      Center (R{centerRow}, C{centerCol}) · {burning} burning cells · {area} ha
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 font-mono">
                      Bounds R{zone.min_row}–{zone.max_row}, C{zone.min_col}–{zone.max_col}
                      {Number.isFinite(intensity) ? ` · Mean intensity ${(intensity * 100).toFixed(0)}%` : ''}
                    </div>
                  </div>
                  <StatusBadge
                    label={zone.severity || 'active'}
                    variant={SEVERITY_VARIANT[zone.severity] || 'neutral'}
                  />
                </div>
                {onInspectZone && (
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => onInspectZone({ row: Math.round(centerRow), col: Math.round(centerCol) })}
                      className="text-[10px] font-semibold uppercase tracking-[0.05em] text-orange-300 hover:text-orange-200"
                    >
                      Focus on twin →
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
