import { UNIT_STATUS, UNIT_TYPE_META } from '../../constants/grid';
import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

const STATUS_BADGE = {
  [UNIT_STATUS.AVAILABLE]: { label: 'Available', variant: 'safe' },
  [UNIT_STATUS.STANDBY]: { label: 'Standby', variant: 'safe' },
  [UNIT_STATUS.EN_ROUTE]: { label: 'En Route', variant: 'warning' },
  [UNIT_STATUS.ENGAGED]: { label: 'Engaged', variant: 'orange' },
  [UNIT_STATUS.RETURNING]: { label: 'Cooldown/Refill', variant: 'info' },
  [UNIT_STATUS.FAILED]: { label: 'FAILED', variant: 'fire' },
};

/**
 * Operational roster of Contract v1 firefighting units/agents.
 * Displays assignments, destinations, distance, ETA, capacity, cooldown, and FAILED status.
 */
export function FleetSummaryCard({ agents = [], onSelectAgent, sourceLabel = null }) {
  const failedCount = agents.filter((u) => u.status === UNIT_STATUS.FAILED).length;
  const healthyCount = agents.length - failedCount;

  return (
    <Panel
      title="Response Fleet & Assignments"
      subtitle={`${healthyCount} operational · ${failedCount} failed`}
      action={
        sourceLabel ? (
          <StatusBadge
            label={sourceLabel}
            variant={sourceLabel === 'Backend' ? 'safe' : 'warning'}
          />
        ) : null
      }
    >
      <div className="divide-y divide-slate-800/80 max-h-[300px] overflow-y-auto pr-1">
        {agents.map((unit) => {
          const isFailed = unit.status === UNIT_STATUS.FAILED;
          const meta = UNIT_TYPE_META[unit.type] || {
            label: unit.type,
            code: 'UN',
            color: '#94a3b8',
          };
          const badge = STATUS_BADGE[unit.status] || {
            label: unit.status,
            variant: 'neutral',
          };
          const row = unit.position?.row ?? 0;
          const col = unit.position?.col ?? 0;
          const target = unit.target_position;

          return (
            <button
              key={unit.id}
              type="button"
              onClick={() => onSelectAgent && onSelectAgent(unit)}
              className={`w-full py-2.5 px-1.5 flex items-center justify-between gap-2 text-left rounded transition-colors ${
                isFailed
                  ? 'bg-red-950/20 opacity-75 hover:bg-red-950/35'
                  : 'hover:bg-slate-800/35'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-6 h-6 rounded-full border-2 bg-[#0a0f18] flex items-center justify-center font-mono text-[9px] font-bold text-slate-100 shrink-0"
                  style={{ borderColor: isFailed ? '#dc2626' : meta.color }}
                >
                  {isFailed ? '✕' : meta.code}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`font-mono text-xs font-semibold ${
                        isFailed ? 'text-red-300 line-through' : 'text-slate-100'
                      }`}
                    >
                      {unit.callsign || unit.id}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                      (R{row}, C{col})
                      {target && !isFailed ? ` → (R${target.row}, C${target.col})` : ''}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {unit.assigned_task}
                  </div>
                  {!isFailed && (unit.distance_km !== undefined || unit.eta_min !== null || unit.cooldown_min > 0) && (
                    <div className="text-[10px] font-mono text-slate-500 mt-0.5 flex flex-wrap gap-x-3 tabular-nums">
                      {unit.distance_km !== undefined && <span>Dist: {unit.distance_km} km</span>}
                      {unit.eta_min !== null && unit.eta_min !== undefined && (
                        <span className="text-sky-300/90">ETA: {unit.eta_min} min</span>
                      )}
                      {unit.cooldown_min > 0 && (
                        <span className="text-amber-300/90">CD: {unit.cooldown_min}m</span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {!isFailed && (
                  <div className="hidden sm:block text-right font-mono text-[10px] text-slate-400 tabular-nums">
                    CAP{' '}
                    <span className={unit.capacity < 25 ? 'text-amber-300' : 'text-slate-200'}>
                      {unit.capacity}%
                    </span>
                  </div>
                )}
                <StatusBadge label={badge.label} variant={badge.variant} />
              </div>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
