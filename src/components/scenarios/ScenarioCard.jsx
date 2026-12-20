import { StatusBadge } from '../common/StatusBadge';

const CARD_THEME = {
  baseline: { border: 'border-red-900/60', badge: 'fire', metric: 'text-red-300' },
  manual: { border: 'border-amber-900/60', badge: 'warning', metric: 'text-amber-300' },
  optimised: { border: 'border-emerald-800/70', badge: 'safe', metric: 'text-emerald-300' },
};

export function ScenarioCard({ scenario, isSelected, onToggle }) {
  const theme = CARD_THEME[scenario.id] || {
    border: 'border-slate-800',
    badge: 'neutral',
    metric: 'text-slate-100',
  };

  const burnedHa = scenario.burned_area_ha ?? scenario.burnedAreaHa ?? null;
  const protectedHa = scenario.protected_area_ha ?? scenario.protectedAreaHa ?? null;
  const containmentMin = scenario.containment_time_min ?? scenario.containmentTimeMin ?? null;
  const resources = scenario.resources_consumed ?? scenario.resourceScore ?? null;
  const travelKm = scenario.travel_distance_km ?? null;

  return (
    <div
      className={`rounded-lg border ${
        isSelected ? theme.border : 'border-slate-800/70 opacity-65'
      } bg-[#111827] p-4 flex flex-col gap-3 transition-opacity`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-slate-100">{scenario.name}</h3>
            <StatusBadge label={scenario.strategyTag} variant={theme.badge} />
          </div>
          <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
            {scenario.description}
          </p>
        </div>
        {onToggle && (
          <input
            type="checkbox"
            checked={isSelected}
            onChange={() => onToggle(scenario.id)}
            className="mt-1 accent-orange-500 cursor-pointer shrink-0"
            aria-label={`Include ${scenario.name} in comparison`}
          />
        )}
      </div>

      <dl className="grid grid-cols-2 gap-2.5 text-xs pt-2 border-t border-slate-800/80">
        <div className="p-2.5 rounded bg-[#0a0f18] border border-slate-800/80">
          <dt className="text-[10px] uppercase text-slate-500">Burned Area</dt>
          <dd className={`font-mono text-lg font-semibold mt-0.5 tabular-nums ${theme.metric}`}>
            {burnedHa ?? 'Not measured'} {burnedHa !== null && <span className="text-[10px] text-slate-400">ha</span>}
          </dd>
        </div>
        <div className="p-2.5 rounded bg-[#0a0f18] border border-slate-800/80">
          <dt className="text-[10px] uppercase text-slate-500">Protected Area</dt>
          <dd className="font-mono text-lg font-semibold text-emerald-300 mt-0.5 tabular-nums">
            {protectedHa === null ? 'Not measured' : protectedHa.toLocaleString()} {protectedHa !== null && <span className="text-[10px] text-slate-400">ha</span>}
          </dd>
        </div>
        <div className="p-2.5 rounded bg-[#0a0f18] border border-slate-800/80">
          <dt className="text-[10px] uppercase text-slate-500">Containment Time</dt>
          <dd className="font-mono text-base font-semibold text-slate-100 mt-0.5 tabular-nums">
            {containmentMin ?? 'Not measured'} {containmentMin !== null && <span className="text-[10px] text-slate-400">min</span>}
          </dd>
        </div>
        <div className="p-2.5 rounded bg-[#0a0f18] border border-slate-800/80">
          <dt className="text-[10px] uppercase text-slate-500">Allocated Capacity / Travel</dt>
          <dd className="font-mono text-sm font-semibold text-slate-100 mt-1 tabular-nums">
            {resources === null ? '—' : resources} <span className="text-[10px] text-slate-500">capacity</span> · {travelKm === null ? '—' : travelKm}{' '}
            <span className="text-[10px] text-slate-500">km</span>
          </dd>
        </div>
      </dl>

      {Array.isArray(scenario.keyNotes) && scenario.keyNotes.length > 0 && (
        <ul className="space-y-1 text-[11px] text-slate-400 pt-1">
          {scenario.keyNotes.map((note, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <span className="text-slate-600 mt-0.5">•</span>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
