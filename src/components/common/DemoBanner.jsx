import { Database } from 'lucide-react';

/**
 * Explicit data provenance banner shown whenever demo fixtures are active.
 */
export function DemoBanner({ message, compact = false }) {
  return (
    <div
      className={`flex items-center gap-2.5 rounded-md border border-amber-800/60 bg-amber-950/35 text-amber-200 ${
        compact ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
      }`}
    >
      <Database className="w-3.5 h-3.5 text-amber-400 shrink-0" />
      <span className="font-semibold uppercase tracking-[0.06em] text-amber-300 shrink-0">
        Demo Data
      </span>
      <span className="text-amber-100/80 min-w-0 truncate">
        {message ||
          'Showing static pre-authored fixtures. Connect Python FastAPI backend (VITE_API_BASE_URL) for live simulation & AI outputs.'}
      </span>
    </div>
  );
}
