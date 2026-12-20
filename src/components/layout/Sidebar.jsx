import {
  AlertTriangle,
  BarChart3,
  Flame,
  GitCompare,
  LayoutDashboard,
  Map,
  X,
} from 'lucide-react';
import { NAV_ITEMS } from '../../constants/navigation';
import { GRID_SIZE, CELL_SIZE_METERS } from '../../constants/grid';

const ICON_MAP = {
  LayoutDashboard,
  Map,
  AlertTriangle,
  GitCompare,
  BarChart3,
};

export function Sidebar({ activeView, onSelectView, isOpenMobile, onCloseMobile, backendStatus }) {
  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-black/60 z-30 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-60 bg-[#0d1320] border-r border-slate-800/90 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          isOpenMobile ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800/90 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-md bg-orange-950/80 border border-orange-700/70 flex items-center justify-center shrink-0">
              <Flame className="w-4 h-4 text-orange-400" strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold tracking-[0.06em] text-slate-100 leading-none">
                THE FIRELINE
              </div>
              <div className="text-[10px] font-mono text-slate-400 mt-1 truncate">
                Wildfire Digital Twin
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1 text-slate-400 hover:text-slate-100 rounded"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-1" aria-label="Primary">
          <div className="px-2.5 pb-1.5 text-[10px] font-mono uppercase tracking-[0.08em] text-slate-500">
            Operations
          </div>
          {NAV_ITEMS.map((item) => {
            const Icon = ICON_MAP[item.icon] || LayoutDashboard;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectView(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-md text-left transition-colors border ${
                  active
                    ? 'bg-orange-950/35 border-orange-700/60 text-slate-100'
                    : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${active ? 'text-orange-400' : 'text-slate-400'}`}
                  strokeWidth={1.9}
                />
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate">{item.label}</div>
                  <div className="text-[10px] text-slate-500 truncate mt-0.5">
                    {item.owner}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Sector & Backend Spec Footer */}
        <div className="p-3 border-t border-slate-800/90 space-y-2 text-[11px] font-mono">
          <div className="flex items-center justify-between text-slate-400">
            <span>Grid Spec</span>
            <span className="text-slate-200">
              {GRID_SIZE}×{GRID_SIZE} · {CELL_SIZE_METERS}m
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-400">
            <span>Coverage</span>
            <span className="text-slate-200">40.96 km²</span>
          </div>
          <div className="pt-2 border-t border-slate-800/70 flex items-center justify-between">
            <span className="text-slate-500">API Mode</span>
            <span
              className={
                backendStatus.connected ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'
              }
            >
              {backendStatus.state === 'checking'
                ? 'PROBING'
                : backendStatus.connected
                  ? 'LIVE'
                  : 'DEMO'}
            </span>
          </div>
        </div>
      </aside>
    </>
  );
}
