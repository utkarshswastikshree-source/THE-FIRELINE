import { Clock, Menu, RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { StatusBadge } from '../common/StatusBadge';
import { NAV_ITEMS } from '../../constants/navigation';
import { SIMULATION_STATUS, TIMESTEP_MINUTES } from '../../constants/grid';

function formatSimTime(minutes = 0) {
  const hrs = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mins = String(minutes % 60).padStart(2, '0');
  return `T+${hrs}:${mins}`;
}

export function TopBar({
  activeView,
  onOpenMobile,
  backendStatus,
  onRetryConnection,
  simState,
}) {
  const currentNav = NAV_ITEMS.find((item) => item.id === activeView) || NAV_ITEMS[0];
  const isChecking = backendStatus.state === 'checking';
  const status = simState?.status ?? SIMULATION_STATUS.IDLE;
  const elapsedMinutes =
    simState?.elapsed_minutes ?? (simState?.current_step ?? 0) * TIMESTEP_MINUTES;

  const statusVariant =
    status === SIMULATION_STATUS.RUNNING
      ? 'orange'
      : status === SIMULATION_STATUS.COMPLETED
        ? 'safe'
        : status === SIMULATION_STATUS.PAUSED
          ? 'warning'
          : 'neutral';

  const dataModeLabel = isChecking
    ? 'Checking API…'
    : backendStatus.connected
      ? simState?.dataSource === 'backend'
        ? 'Backend Live'
        : 'API Up · Demo Data'
      : 'Demo Mode';

  return (
    <header className="h-14 shrink-0 border-b border-slate-800/90 bg-[#0d1320] px-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobile}
          className="lg:hidden p-1.5 rounded border border-slate-700/70 text-slate-300 hover:bg-slate-800"
          aria-label="Open navigation"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="min-w-0">
          <h1 className="text-sm font-semibold text-slate-100 truncate">
            {currentNav.label}
          </h1>
          <p className="text-[11px] text-slate-400 truncate hidden sm:block">
            {currentNav.description}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded border border-slate-800 bg-[#0a0f18] text-[11px] font-mono">
          <Clock className="w-3.5 h-3.5 text-slate-400" />
          <span className="text-slate-200 tabular-nums">
            {formatSimTime(elapsedMinutes)}
          </span>
          <span className="text-slate-600">|</span>
          <StatusBadge label={status} variant={statusVariant} dot />
        </div>

        <div className="flex items-center gap-1.5">
          <div
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-mono ${
              backendStatus.connected && simState?.dataSource === 'backend'
                ? 'border-emerald-800/70 bg-emerald-950/50 text-emerald-300'
                : 'border-amber-800/70 bg-amber-950/40 text-amber-300'
            }`}
            title={
              backendStatus.connected
                ? `Health OK at ${backendStatus.baseUrl} (${backendStatus.latencyMs}ms). Data source: ${simState?.dataSource}`
                : `Demo fallback active — ${backendStatus.baseUrl} (${backendStatus.reason || 'offline'})`
            }
          >
            {backendStatus.connected ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span className="hidden sm:inline">{dataModeLabel}</span>
          </div>

          <button
            type="button"
            onClick={onRetryConnection}
            disabled={isChecking}
            className="p-1.5 rounded border border-slate-700/80 bg-[#0a0f18] text-slate-300 hover:text-slate-100 hover:border-slate-500 disabled:opacity-50 transition-colors"
            title={`Reconnect to ${backendStatus.baseUrl}`}
            aria-label="Check backend connection"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isChecking ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
    </header>
  );
}
