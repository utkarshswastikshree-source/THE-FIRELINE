import { UNIT_STATUS, UNIT_TYPE_META } from '../../constants/grid';
import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

const STATUS_BADGE = {
  [UNIT_STATUS.AVAILABLE]: { label: 'Available', variant: 'safe' },
  [UNIT_STATUS.STANDBY]: { label: 'Standby', variant: 'safe' },
  [UNIT_STATUS.EN_ROUTE]: { label: 'En Route', variant: 'warning' },
  [UNIT_STATUS.ENGAGED]: { label: 'Engaged', variant: 'orange' },
  [UNIT_STATUS.RETURNING]: { label: 'Refill', variant: 'info' },
};

/**
 * Operational roster of Contract v1 firefighting units/agents.
 */
export function FleetSummaryCard({ agents = [], onSelectAgent, sourceLabel = null }) {
  const readyCount = agents.filter(
    (u) => u.status === UNIT_STATUS.AVAILABLE || u.status === UNIT_STATUS.STANDBY
  ).length;

  return (
    <Panel
      title="Response Fleet"
      subtitle={`${agents.length} total units · ${readyCount} available/standby`}
      action={
        sourceLabel ? (
          <StatusBadge
            label={sourceLabel}
            variant={sourceLabel === 'Backend' ? 'safe' : 'warning'}
          />
        ) : null
      }
    >
      <div className="divide-y divide-slate-800/80 max-h-[280px] overflow-y-auto pr-1">
        {agents.map((unit) => {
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

          return (
            <button
              key={unit.id}
              type="button"
              onClick={() => onSelectAgent && onSelectAgent(unit)}
              className="w-full py-2.5 px-1 flex items-center justify-between gap-2 text-left hover:bg-slate-800/35 rounded transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className="w-6 h-6 rounded-full border-2 bg-[#0a0f18] flex items-center justify-center font-mono text-[9px] font-bold text-slate-100 shrink-0"
                  style={{ borderColor: meta.color }}
                >
                  {meta.code}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-slate-100">
                      {unit.callsign || unit.id}
                    </span>
                    <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                      (R{row}, C{col})
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">
                    {unit.assigned_task}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <div className="hidden sm:block text-right font-mono text-[10px] text-slate-400 tabular-nums">
                  CAP <span className="text-slate-200">{unit.capacity}%</span>
                </div>
                <StatusBadge label={badge.label} variant={badge.variant} />
              </div>
            </button>
          );
        })}
      </div>
    </Panel>
  );
}
