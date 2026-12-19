import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

const SEVERITY_VARIANT = {
  critical: 'fire',
  high: 'orange',
  moderate: 'warning',
  low: 'safe',
};

const TREND_VARIANT = {
  expanding: 'fire',
  steady: 'warning',
  contained: 'safe',
};

/**
 * Operational list of active fire zones with sector coordinates and containment progress.
 */
export function ActiveZonesList({ zones = [], onInspectZone }) {
  return (
    <Panel
      title="Active Fire Zones"
      subtitle={`${zones.length} tracked perimeter sectors`}
    >
      <div className="space-y-2.5">
        {zones.map((zone) => (
          <div
            key={zone.id}
            className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18] space-y-2"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[10px] text-slate-400 px-1.5 py-0.5 rounded bg-slate-800/80 border border-slate-700/70">
                    {zone.sector}
                  </span>
                  <h3 className="text-xs font-semibold text-slate-100 truncate">
                    {zone.name}
                  </h3>
                </div>
                <div className="text-[11px] font-mono text-slate-400 mt-1 tabular-nums">
                  Center ({zone.centerX}, {zone.centerY}) · {zone.activeCells} ha active · {zone.burnedCells} ha burned
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <StatusBadge label={zone.severity} variant={SEVERITY_VARIANT[zone.severity] || 'neutral'} />
                <StatusBadge label={zone.trend} variant={TREND_VARIANT[zone.trend] || 'neutral'} />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all"
                  style={{ width: `${zone.containmentPct}%` }}
                />
              </div>
              <span className="font-mono text-[10px] text-slate-300 tabular-nums w-20 text-right">
                {zone.containmentPct}% contained
              </span>
              {onInspectZone && (
                <button
                  type="button"
                  onClick={() => onInspectZone(zone)}
                  className="text-[10px] font-semibold uppercase tracking-[0.05em] text-orange-300 hover:text-orange-200"
                >
                  Focus →
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}
