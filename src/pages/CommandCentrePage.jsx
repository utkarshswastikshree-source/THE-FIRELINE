import { AlertTriangle, Flame, Layers, Server, ShieldCheck, Truck } from 'lucide-react';
import { TIMESTEP_MINUTES } from '../constants/grid';
import { useFireline } from '../context/FirelineContext';
import { DemoBanner } from '../components/common/DemoBanner';
import { MetricCard } from '../components/common/MetricCard';
import { Panel } from '../components/common/Panel';
import { StatusBadge } from '../components/common/StatusBadge';
import { EnvConditionsPanel } from '../components/command/EnvConditionsPanel';
import { ActiveZonesList } from '../components/command/ActiveZonesList';
import { FleetSummaryCard } from '../components/command/FleetSummaryCard';
import { TwinMiniPreview } from '../components/command/TwinMiniPreview';
import { EmergencyEventController } from '../components/twin/EmergencyEventController';

export function CommandCentrePage({ onNavigate }) {
  const {
    simState,
    statistics,
    environment,
    agents,
    agentsSource,
    backendStatus,
    setSelectedCell,
    selectedCell,
    triggerDisruption,
    disruptionNotice,
    clearDisruptionNotice,
    actionLoading,
    isDemoMode,
  } = useFireline();

  const isBackendSim = simState?.dataSource === 'backend';
  const currentStep = simState?.current_step ?? 0;
  const elapsedMin = simState?.elapsed_minutes ?? currentStep * TIMESTEP_MINUTES;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {!isBackendSim && (
        <DemoBanner
          message={
            backendStatus.connected
              ? `FastAPI /api/v1/health reachable (${backendStatus.latencyMs}ms), but simulation endpoints are pending — displaying clearly labeled Demo Mode data.`
              : `Demo Mode active — displaying static 64×64 Contract v1 fixtures. FastAPI target: ${backendStatus.baseUrl}.`
          }
        />
      )}

      {/* Top Operational KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <MetricCard
          label="Burning Cells"
          value={statistics.burning_cells}
          unit={`(${statistics.burning_area_ha} ha)`}
          meta={`${simState?.active_zones?.length ?? 0} active fire zones`}
          icon={Flame}
          tone="fire"
        />
        <MetricCard
          label="Burned Area"
          value={statistics.burned_area_ha}
          unit="ha"
          meta={`${statistics.burned_cells} burned cells · Containment ${statistics.containment_pct}%`}
          icon={Layers}
          tone="orange"
        />
        <MetricCard
          label="High-Risk Cells"
          value={statistics.high_risk_cells}
          unit={`(${statistics.high_risk_area_ha} ha)`}
          meta="Unburned cells with risk score ≥ 0.60"
          icon={AlertTriangle}
          tone="warning"
        />
        <MetricCard
          label="Active Units"
          value={`${statistics.active_units} / ${agents.length}`}
          meta={`${statistics.failed_units ?? 0} failed · ${agentsSource === 'backend' ? 'Backend API' : 'Demo Fixture'}`}
          icon={Truck}
          tone="safe"
        />
      </div>

      <EmergencyEventController
        environment={environment}
        agents={agents}
        fireFronts={simState?.fire_fronts || simState?.active_zones || []}
        events={simState?.disruption_events || []}
        resourceLimitActive={Boolean(simState?.resource_limit_active)}
        selectedCell={selectedCell}
        isBusy={Boolean(actionLoading.disruption)}
        isDemoMode={isDemoMode}
        disruptionNotice={disruptionNotice}
        onClearNotice={clearDisruptionNotice}
        onTriggerDisruption={triggerDisruption}
        compact
      />

      {/* Main operational grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-5 space-y-4">
          <TwinMiniPreview
            simState={simState}
            agents={agents}
            onOpenDigitalTwin={() => onNavigate('digital-twin')}
          />
          <EnvConditionsPanel environment={environment} />
        </div>

        <div className="xl:col-span-7 space-y-4">
          <ActiveZonesList
            zones={simState?.active_zones || []}
            onInspectZone={(coord) => {
              setSelectedCell(coord);
              onNavigate('digital-twin');
            }}
          />

          <FleetSummaryCard
            agents={agents}
            sourceLabel={agentsSource === 'backend' ? 'Backend' : 'Demo'}
            onSelectAgent={(unit) => {
              if (unit.position) setSelectedCell(unit.position);
              onNavigate('digital-twin');
            }}
          />

          <Panel
            title="System & Integration Status"
            subtitle="Contract v1 runtime metadata & FastAPI connectivity"
            action={
              <StatusBadge
                label={isBackendSim ? 'Live Simulation' : backendStatus.connected ? 'Health OK · Sim Pending' : 'Demo Fallback'}
                variant={isBackendSim ? 'safe' : backendStatus.connected ? 'info' : 'warning'}
                dot
              />
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]">
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                  <Server className="w-3.5 h-3.5" /> FastAPI Backend
                </div>
                <div className="font-mono text-slate-200 mt-1 truncate" title={backendStatus.baseUrl}>
                  {backendStatus.baseUrl}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                  {backendStatus.connected
                    ? `Health: ${backendStatus.backendState} (${backendStatus.latencyMs}ms)`
                    : backendStatus.reason || 'Awaiting server'}
                </div>
              </div>

              <div className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]">
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                  <Layers className="w-3.5 h-3.5" /> Simulation Session
                </div>
                <div className="font-mono text-slate-200 mt-1 truncate" title={simState?.simulation_id}>
                  {simState?.simulation_id || '—'}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 font-mono uppercase">
                  {simState?.status ?? 'idle'} · Step {currentStep} · T+{elapsedMin}m
                </div>
              </div>

              <div className="p-3 rounded-md border border-slate-800/90 bg-[#0a0f18]">
                <div className="flex items-center gap-1.5 text-slate-400 text-[10px] uppercase">
                  <ShieldCheck className="w-3.5 h-3.5" /> Grid Sync Mode
                </div>
                <div className="font-mono text-emerald-300 mt-1 tabular-nums">
                  {simState?.update_mode === 'delta'
                    ? `Delta (${simState?.last_merge_count ?? 0} cells)`
                    : 'Full 64×64 load'}
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5 font-mono">
                  {statistics.firebreak_cells} firebreak cells
                </div>
              </div>
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
