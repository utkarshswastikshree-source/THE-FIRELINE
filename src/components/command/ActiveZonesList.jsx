import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

const SEVERITY_VARIANT = {
  critical: 'fire',
  high: 'orange',
  medium: 'warning',
  moderate: 'warning',
  low: 'safe',
};

const TREND_VARIANT = {
  escalating: 'fire',
  expanding: 'fire',
  steady: 'warning',
  contained: 'safe',
};

export function ActiveZonesList({ zones = [], onInspectZone }) {
  return (
    <Panel
      title="Multi-Fire Front Management"
      subtitle={`${zones.length} simultaneous tracked fire front(s)`}
    >
      {zones.length === 0 ? (
        <p className="text-xs text-slate-400">No active fire zone summaries reported.</p>
      ) : (
        <div className="space-y-2.5">
          {zones.map((zone) => {
            const centerRow = zone.center_row ?? zone.center?.row ?? zone.centerY ?? 0;
            const centerCol = zone.center_col ?? zone.center?.col ?? zone.centerX ?? 0;
            const burning = zone.burning_cells ?? zone.activeCells ?? 0;
            const burned = zone.burned_cells ?? zone.burnedCells ?? 0;
            const containment = zone.containment_pct ?? zone.containmentPct ?? 0;
            const assignedUnits = zone.assigned_units;

            return (
              <div
                key={zone.id}
                className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18] space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0 border border-slate-700"
                        style={{ backgroundColor: zone.color || '#ef4444' }}
                      />
                      <span className="font-mono text-[10px] text-slate-300 px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/70">
                        {zone.shortCode || zone.sector} · {zone.sector}
                      </span>
                      <h3 className="text-xs font-semibold text-slate-100 truncate">
                        {zone.name}
                      </h3>
                    </div>
                    <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                      (R{centerRow}, C{centerCol}) · {burning} burning · {burned} burned
                      {assignedUnits !== undefined && (
                        <span className="text-sky-300"> · {assignedUnits} units</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <StatusBadge
                      label={zone.severity}
                      variant={SEVERITY_VARIANT[zone.severity] || 'neutral'}
                    />
                    <StatusBadge
                      label={zone.trend}
                      variant={TREND_VARIANT[zone.trend] || 'neutral'}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 transition-all"
                      style={{ width: `${containment}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10px] text-slate-300 tabular-nums w-20 text-right">
                    {containment}% contained
                  </span>
                  {onInspectZone && (
                    <button
                      type="button"
                      onClick={() => onInspectZone({ row: centerRow, col: centerCol })}
                      className="text-[10px] font-semibold uppercase tracking-[0.05em] text-orange-300 hover:text-orange-200"
                    >
                      Focus →
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </Panel>
  );
}
