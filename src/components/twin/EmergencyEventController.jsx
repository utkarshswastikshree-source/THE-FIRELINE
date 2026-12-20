import { useState } from 'react';
import {
  BatteryWarning,
  Compass,
  Flame,
  Gauge,
  OctagonAlert,
  RotateCcw,
  Wind,
} from 'lucide-react';
import { DISRUPTION_TYPE, UNIT_STATUS } from '../../constants/grid';
import { Panel } from '../common/Panel';
import { StatusBadge } from '../common/StatusBadge';

/**
 * HACKHERE — THE WIND SHIFT: Emergency Event Controller.
 * Triggers live disruptions WITHOUT restarting or resetting the simulation.
 * Executes locally on Demo Mode fixtures until backend event endpoints exist.
 */
export function EmergencyEventController({
  environment,
  agents = [],
  fireFronts = [],
  events = [],
  resourceLimitActive = false,
  selectedCell = null,
  isBusy = false,
  isDemoMode = true,
  disruptionNotice = null,
  onClearNotice,
  onTriggerDisruption,
  compact = false,
}) {
  const healthyUnits = agents.filter((a) => a.status !== UNIT_STATUS.FAILED);
  const failedUnitsCount = agents.length - healthyUnits.length;
  const [targetUnitId, setTargetUnitId] = useState('');

  const trigger = (type, opts = {}) => {
    if (isBusy) return;
    onTriggerDisruption(type, opts);
  };

  return (
    <Panel
      title="Emergency Event Controller — THE WIND SHIFT"
      subtitle="Inject live disruptions mid-simulation (preserves burned area & history; never resets)"
      action={
        <div className="flex items-center gap-1.5">
          {failedUnitsCount > 0 && (
            <StatusBadge label={`${failedUnitsCount} Unit Failed`} variant="fire" />
          )}
          {resourceLimitActive && (
            <StatusBadge label="Capacity −35%" variant="warning" />
          )}
          <StatusBadge
            label={isDemoMode ? 'DEMO ENGINE' : 'LIVE BACKEND'}
            variant={isDemoMode ? 'warning' : 'success'}
          />
        </div>
      }
    >
      <div className="space-y-3">
        {/* Live Disruption Triggers */}
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${compact ? 'lg:grid-cols-5' : 'lg:grid-cols-5'} gap-2`}>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => trigger(DISRUPTION_TYPE.WIND_REVERSAL)}
            className="flex items-center gap-2 px-3 py-2 rounded-md border border-amber-700/70 bg-amber-950/35 text-amber-200 hover:bg-amber-900/45 disabled:opacity-45 text-left transition-colors"
          >
            <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Wind Reversal</div>
              <div className="text-[10px] font-mono text-amber-300/80 truncate">
                {environment?.wind_direction_label || 'NE'} → +180° flip
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => trigger(DISRUPTION_TYPE.WIND_SURGE)}
            className="flex items-center gap-2 px-3 py-2 rounded-md border border-orange-700/70 bg-orange-950/35 text-orange-200 hover:bg-orange-900/45 disabled:opacity-45 text-left transition-colors"
          >
            <Wind className="w-4 h-4 text-orange-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Wind Surge</div>
              <div className="text-[10px] font-mono text-orange-300/80 truncate">
                {environment?.wind_speed_kmh ?? 28} → +22 km/h
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={isBusy || healthyUnits.length === 0}
            onClick={() =>
              trigger(DISRUPTION_TYPE.UNIT_FAILURE, {
                agentId: targetUnitId || undefined,
              })
            }
            className="flex items-center gap-2 px-3 py-2 rounded-md border border-red-800/70 bg-red-950/35 text-red-200 hover:bg-red-900/45 disabled:opacity-45 text-left transition-colors"
          >
            <OctagonAlert className="w-4 h-4 text-red-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Unit Failure</div>
              <div className="text-[10px] font-mono text-red-300/80 truncate">
                {healthyUnits.length} healthy units
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() =>
              trigger(
                DISRUPTION_TYPE.SECONDARY_IGNITION,
                selectedCell ? { row: selectedCell.row, col: selectedCell.col } : {}
              )
            }
            className="flex items-center gap-2 px-3 py-2 rounded-md border border-pink-800/70 bg-pink-950/35 text-pink-200 hover:bg-pink-900/45 disabled:opacity-45 text-left transition-colors"
          >
            <Flame className="w-4 h-4 text-pink-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Secondary Fire</div>
              <div className="text-[10px] font-mono text-pink-300/80 truncate">
                {selectedCell
                  ? `At R${selectedCell.row}, C${selectedCell.col}`
                  : `${fireFronts.length} fronts active`}
              </div>
            </div>
          </button>

          <button
            type="button"
            disabled={isBusy}
            onClick={() => trigger(DISRUPTION_TYPE.RESOURCE_LIMIT)}
            className="flex items-center gap-2 px-3 py-2 rounded-md border border-purple-800/70 bg-purple-950/35 text-purple-200 hover:bg-purple-900/45 disabled:opacity-45 text-left transition-colors"
          >
            <BatteryWarning className="w-4 h-4 text-purple-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-semibold truncate">Resource Limit</div>
              <div className="text-[10px] font-mono text-purple-300/80 truncate">
                {resourceLimitActive ? 'Active (−35% cap)' : '−35% cap + cooldown'}
              </div>
            </div>
          </button>
        </div>

        {/* Optional target unit selector + active telemetry strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Compass className="w-3.5 h-3.5 text-amber-400" />
              {environment?.wind_direction_label || 'NE'} {environment?.wind_direction_deg ?? 52}°
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-300">
              <Gauge className="w-3.5 h-3.5 text-orange-400" />
              {environment?.wind_speed_kmh ?? 28} km/h
            </span>
            <span>
              Fronts: <strong className="text-slate-200">{fireFronts.length}</strong>
            </span>
            <span>
              Events: <strong className="text-amber-300">{events.length}</strong>
            </span>
          </div>

          {!compact && healthyUnits.length > 0 && (
            <label className="inline-flex items-center gap-1.5">
              <span className="text-slate-500">Fail target:</span>
              <select
                value={targetUnitId}
                onChange={(e) => setTargetUnitId(e.target.value)}
                className="rounded border border-slate-700 bg-[#0a0f18] px-2 py-0.5 text-[11px] font-mono text-slate-200"
              >
                <option value="">Auto (engaged)</option>
                {healthyUnits.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.callsign || u.id}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        {disruptionNotice && (
          <div
            className={`flex items-center justify-between gap-2 rounded border px-3 py-1.5 text-[11px] font-mono ${
              disruptionNotice.tone === 'fire'
                ? 'border-red-800/70 bg-red-950/40 text-red-200'
                : 'border-amber-800/70 bg-amber-950/40 text-amber-200'
            }`}
          >
            <span className="min-w-0 truncate">{disruptionNotice.message}</span>
            {onClearNotice && (
              <button
                type="button"
                onClick={onClearNotice}
                className="text-[10px] uppercase underline shrink-0"
              >
                Dismiss
              </button>
            )}
          </div>
        )}

        {/* Chronological Event & Replanning Log */}
        {!compact && events.length > 0 && (
          <div className="border-t border-slate-800/80 pt-2.5 space-y-1.5 max-h-[150px] overflow-y-auto pr-1">
            <div className="text-[10px] uppercase font-mono tracking-[0.06em] text-slate-500">
              Disruption &amp; Replanning Log
            </div>
            {events.map((evt) => (
              <div
                key={evt.id}
                className="flex items-start justify-between gap-3 px-2.5 py-1.5 rounded bg-[#0a0f18] border border-slate-800/80 text-[11px]"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] text-amber-300 tabular-nums shrink-0">
                      S{evt.step} · T+{evt.elapsed_minutes}m
                    </span>
                    <span className="font-semibold text-slate-100 truncate">{evt.title}</span>
                  </div>
                  <div className="text-[10px] text-slate-400 truncate mt-0.5">{evt.detail}</div>
                </div>
                <span className="font-mono text-[10px] text-emerald-300 shrink-0 tabular-nums">
                  {evt.replanning_ms} ms
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Panel>
  );
}
