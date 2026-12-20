/**
 * Crisp semantic pill indicator used across navigation, tables, and headers.
 */
const VARIANT_CLASSES = {
  fire: 'bg-red-950/80 text-red-300 border-red-800/70',
  orange: 'bg-orange-950/80 text-orange-300 border-orange-800/70',
  warning: 'bg-amber-950/80 text-amber-300 border-amber-800/70',
  safe: 'bg-emerald-950/80 text-emerald-300 border-emerald-800/70',
  info: 'bg-sky-950/80 text-sky-300 border-sky-800/70',
  neutral: 'bg-slate-800/80 text-slate-300 border-slate-700/70',
};

const DOT_CLASSES = {
  fire: 'bg-red-400',
  orange: 'bg-orange-400',
  warning: 'bg-amber-400',
  safe: 'bg-emerald-400',
  info: 'bg-sky-400',
  neutral: 'bg-slate-400',
};

export function StatusBadge({ label, variant = 'neutral', dot = false, className = '' }) {
  const cls = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral;
  const dotCls = DOT_CLASSES[variant] || DOT_CLASSES.neutral;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-mono font-semibold uppercase tracking-[0.05em] border ${cls} ${className}`}
    >
      {dot && <span className={`w-1.5 h-1.5 rounded-full ${dotCls}`} />}
      {label}
    </span>
  );
}
