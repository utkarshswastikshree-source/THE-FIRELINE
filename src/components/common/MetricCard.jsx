/**
 * Compact operational KPI card with semantic tone accent.
 */
const TONE_STYLES = {
  fire: {
    border: 'border-red-900/50',
    accent: 'bg-red-500',
    icon: 'text-red-400 bg-red-950/70 border-red-800/60',
    value: 'text-red-300',
  },
  warning: {
    border: 'border-amber-900/50',
    accent: 'bg-amber-500',
    icon: 'text-amber-400 bg-amber-950/70 border-amber-800/60',
    value: 'text-amber-300',
  },
  safe: {
    border: 'border-emerald-900/50',
    accent: 'bg-emerald-500',
    icon: 'text-emerald-400 bg-emerald-950/70 border-emerald-800/60',
    value: 'text-emerald-300',
  },
  orange: {
    border: 'border-orange-900/50',
    accent: 'bg-orange-500',
    icon: 'text-orange-400 bg-orange-950/70 border-orange-800/60',
    value: 'text-orange-300',
  },
  neutral: {
    border: 'border-slate-800/90',
    accent: 'bg-slate-500',
    icon: 'text-slate-300 bg-slate-800/80 border-slate-700/70',
    value: 'text-slate-100',
  },
};

export function MetricCard({
  label,
  value,
  unit,
  meta,
  icon: Icon,
  tone = 'neutral',
}) {
  const style = TONE_STYLES[tone] || TONE_STYLES.neutral;

  return (
    <div
      className={`relative overflow-hidden rounded-lg border ${style.border} bg-[#111827] px-4 py-3.5`}
    >
      <span className={`absolute inset-y-0 left-0 w-[3px] ${style.accent}`} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-medium uppercase tracking-[0.06em] text-slate-400 truncate">
            {label}
          </div>
          <div className="mt-1.5 flex items-baseline gap-1.5">
            <span className={`font-mono text-2xl font-semibold tabular-nums ${style.value}`}>
              {value}
            </span>
            {unit && <span className="text-xs font-mono text-slate-400">{unit}</span>}
          </div>
        </div>
        {Icon && (
          <div className={`p-2 rounded-md border shrink-0 ${style.icon}`}>
            <Icon className="w-4 h-4" strokeWidth={1.8} />
          </div>
        )}
      </div>
      {meta && <div className="mt-2 text-[11px] text-slate-400 truncate">{meta}</div>}
    </div>
  );
}
