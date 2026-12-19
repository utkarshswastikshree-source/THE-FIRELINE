import { AlertTriangle, Flame, Layers, Server, ShieldCheck, Truck } from 'lucide-react';
import { UNIT_STATUS } from '../constants/grid';
import { DemoBanner } from '../components/common/DemoBanner';
import { MetricCard } from '../components/common/MetricCard';
import { Panel } from '../components/common/Panel';
import { StatusBadge } from '../components/common/StatusBadge';
import { EnvConditionsPanel } from '../components/command/EnvConditionsPanel';
import { ActiveZonesList } from '../components/command/ActiveZonesList';
import { FleetSummaryCard } from '../components/command/FleetSummaryCard';
import { TwinMiniPreview } from '../components/command/TwinMiniPreview';

/**
 * View 1: Command Centre (Member 1)
 * Operational overview of active fire zones, burned area, high-risk regions,
 * available units, environment, simulation status, and backend connection.
 */
export function CommandCentrePage({
  simState,
  metrics,
  isPlaying,
  isDemoMode,
  backendStatus,
  onNavigate,
  onFocusCell,
}) {
  const units = simState?.units || [];
  const availableUnits = units.filter(
    (u) => u.status === UNIT_STATUS.AVAILABLE || u.status === UNIT_STATUS.STANDBY
  ).length;
  const engagedUnits = units.filter((u) => u.status === UNIT_STATUS.ENGAGED).length;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {isDemoMode && (
        <DemoBanner message="Demo Mode active — displaying static 64×64 fixture snapshot. Connect FastAPI backend at VITE_API_BASE_URL for live telemetry." />
      )}

      {/* Top Operational KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricCard
          label="Active Fire Zones"
          value={simState?.activeZones?.length ?? 0}
          unit={`(${metrics.activeFireHa} ha)`}
          meta={`${metrics.activeFireCells} burning cells across 64×64 grid`}
          icon={Flame}
          tone="fire"
        />
        <MetricCard
          label="Burned Area"
          value={metrics.burnedAreaHa}
          unit="ha"
          meta={`Containment: ${simState?.containmentPct ?? 0}% perimeter`}
          icon={Layers}
          tone="orange"
        />
        <MetricCard
          label="High-Risk Regions"
          value={metrics.highRiskHa}
          unit="ha"
          meta={`${metrics.highRiskCells} unburned cells ≥ 65% risk`}
          icon={AlertTriangle}
          tone="warning"
        />
        <MetricCard
          label="Available Units"
          value={`${availableUnits} / ${units.length}`}
          meta={`${engagedUnits} actively engaged · ${units.length - availableUnits - engagedUnits} transit/refill`}
          icon={Truck}
          tone="safe"
        />
      </div>

      {/* Main operational grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Live Grid Snapshot + Environment */}
        <div className="xl:col-span-5 space-y-4">
          <TwinMiniPreview
            simState={simState}
            onOpenDigitalTwin={() => onNavigate('digital-twin')}
          />
          <EnvConditionsPanel environment={simState?.environment} />
        </div>

        {/* Right: Active Zones + Fleet + System Status */}
        <div className="xl:col-span-7 space-y-4">
          <ActiveZonesList
            zones={simState?.activeZones || []}
            onInspectZone={(zone) => {
              onFocusCell({ x: zone.centerX, y: zone.centerY });
              onNavigate('digital-twin');
            }}
          />

          <FleetSummaryCard
            units={units}
            onSelectUnit={(unit) => {
              onFocusCell({ x: unit.x, y: unit.y });
              onNavigate('digital-twin');
            }}
          />

          <Panel
            title="System & Integration Status"
            subtitle="Backend API readiness & simulation runtime status"
            action={
              <StatusBadge
                label={backendStatus.connected ? 'API Connected' : 'Demo Fallback'}
                variant={backendStatus.connected ? 'safe' : 'warning'}
                dot
              />
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]">
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                  <Server className="w-3.5 h-3.5" /> Backend Endpoint
                </div>
                <div className="font-mono text-slate-200 mt-1 truncate" title={backendStatus.baseUrl}>
                  {backendStatus.baseUrl}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                  {backendStatus.connected
                    ? `Latency: ${backendStatus.latencyMs}ms`
                    : backendStatus.reason || 'Awaiting FastAPI server'}
                </div>
              </div>

              <div className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]">
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                  <Layers className="w-3.5 h-3.5" /> Simulation Runtime
                </div>
                <div className="font-mono text-slate-200 mt-1">
                  {isPlaying ? 'RUNNING' : 'PAUSED'} · Step {simState?.stepIndex ?? 0}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                  Elapsed: T+{simState?.simTimeMinutes ?? 0} min · {simState?.stepDurationMinutes ?? 5}m/step
                </div>
              </div>

              <div className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]">
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" /> Protected Areas
                </div>
                <div className="font-mono text-emerald-300 mt-1 tabular-nums">
                  {metrics.safeZoneCells} ha safe zones
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                  {metrics.firebreakCells} firebreak cells active
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
