/**
 * Standardized command-centre card container.
 */
export function Panel({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
}) {
  return (
    <section
      className={`rounded-lg border border-slate-800/90 bg-[#111827] flex flex-col min-w-0 ${className}`}
    >
      {(title || subtitle || action) && (
        <header className="flex items-start justify-between gap-3 px-4 py-3 border-b border-slate-800/80">
          <div className="min-w-0">
            {title && (
              <h2 className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-200 truncate">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      <div className={`p-4 flex-1 min-w-0 ${bodyClassName}`}>{children}</div>
    </section>
  );
}
