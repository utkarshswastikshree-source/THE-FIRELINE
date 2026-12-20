import { Database, Radio } from 'lucide-react';

/**
 * Explicit data provenance banner. Demo fixtures and live backend telemetry
 * use distinct labels and visual treatments.
 */
export function DemoBanner({ message, compact = false, live = false, unavailable = false }) {
  const Icon = live ? Radio : Database;
  const tone = live
    ? 'border-emerald-800/60 bg-emerald-950/25 text-emerald-200'
    : unavailable
      ? 'border-red-800/60 bg-red-950/25 text-red-200'
      : 'border-amber-800/60 bg-amber-950/35 text-amber-200';

  return (
    <div
      className={`flex items-center gap-2.5 rounded-md border ${tone} ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
      }`}
    >
      <Icon className={`w-3.5 h-3.5 shrink-0 ${live ? 'text-emerald-400' : unavailable ? 'text-red-400' : 'text-amber-400'}`} />
      <span className={`font-semibold uppercase tracking-[0.06em] shrink-0 ${live ? 'text-emerald-300' : unavailable ? 'text-red-300' : 'text-amber-300'}`}>
        {live ? 'Live Telemetry' : unavailable ? 'Live Simulation Unavailable' : 'Demo Data'}
      </span>
      <span className={`min-w-0 truncate ${live ? 'text-emerald-100/80' : unavailable ? 'text-red-100/80' : 'text-amber-100/80'}`}>
        {message ||
          (live
            ? 'Metrics are sourced from the connected backend; unsupported telemetry remains unavailable.'
            : 'Showing static pre-authored fixtures. Connect Python FastAPI backend (VITE_API_BASE_URL) for live simulation & AI outputs.')}
      </span>
    </div>
  );
}
