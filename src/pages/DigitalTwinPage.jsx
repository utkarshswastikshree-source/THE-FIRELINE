import { useFireline } from '../context/FirelineContext';
import { DemoBanner } from '../components/common/DemoBanner';
import { Panel } from '../components/common/Panel';
import { StatusBadge } from '../components/common/StatusBadge';
import { TwinCanvas } from '../components/twin/TwinCanvas';
import { SimulationControls } from '../components/twin/SimulationControls';
import { CanvasToolbar } from '../components/twin/CanvasToolbar';
import { CellInspector } from '../components/twin/CellInspector';
import { CanvasLegend } from '../components/twin/CanvasLegend';
import { EnvConditionsPanel } from '../components/command/EnvConditionsPanel';
import { FleetSummaryCard } from '../components/command/FleetSummaryCard';
import { EmergencyEventController } from '../components/twin/EmergencyEventController';

export function DigitalTwinPage() {
  const {
    simState,
    statistics,
    environment,
    agents,
    agentsSource,
    isPlaying,
    actionLoading,
    error,
    playbackSpeed,
    setPlaybackSpeed,
    startSimulation,
    pauseSimulation,
    stepSimulation,
    resetSimulation,
    jumpToStep,
    showGrid,
    setShowGrid,
    showPrediction,
    setShowPrediction,
    showRiskOverlay,
    setShowRiskOverlay,
    showUnits,
    setShowUnits,
    showLabels,
    setShowLabels,
    firebreakMode,
    setFirebreakMode,
    pendingFirebreaks,
    clearPendingFirebreaks,
    zoom,
    zoomIn,
    zoomOut,
    pan,
    setPan,
    resetView,
    hoveredCell,
    setHoveredCell,
    selectedCell,
    setSelectedCell,
    handleCellSelect,
    triggerDisruption,
    disruptionNotice,
    clearDisruptionNotice,
    isDemoMode,
  } = useFireline();

  const isBackendSim = simState?.dataSource === 'backend';

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {!isBackendSim && (
        <DemoBanner
          compact
          message="Demo Mode — 64×64 Contract v1 fixtures using 10-min timesteps & changed_cells delta merge. Drag canvas to pan, click to inspect."
        />
      )}

      {error && (
        <div className="rounded-md border border-red-800/70 bg-red-950/50 px-3.5 py-2 text-xs text-red-200 font-mono">
          {error}
        </div>
      )}

      <SimulationControls
        simState={simState}
        isPlaying={isPlaying}
        actionLoading={actionLoading}
        playbackSpeed={playbackSpeed}
        onStart={startSimulation}
        onPause={pauseSimulation}
        onStep={stepSimulation}
        onReset={resetSimulation}
        onSpeedChange={setPlaybackSpeed}
        onJumpToStep={jumpToStep}
      />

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
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-3 min-w-0">
          <div className="rounded-lg border border-slate-800/90 bg-[#111827] overflow-hidden">
            <CanvasToolbar
              zoom={zoom}
              onZoomIn={zoomIn}
              onZoomOut={zoomOut}
              onResetView={resetView}
              showGrid={showGrid}
              onToggleGrid={() => setShowGrid((v) => !v)}
              showPrediction={showPrediction}
              onTogglePrediction={() => setShowPrediction((v) => !v)}
              showRiskOverlay={showRiskOverlay}
              onToggleRiskOverlay={() => setShowRiskOverlay((v) => !v)}
              showUnits={showUnits}
              onToggleUnits={() => setShowUnits((v) => !v)}
              showLabels={showLabels}
              onToggleLabels={() => setShowLabels((v) => !v)}
              firebreakMode={firebreakMode}
              onToggleFirebreakMode={() => setFirebreakMode((v) => !v)}
              pendingFirebreakCount={pendingFirebreaks.length}
              hoveredCell={hoveredCell}
              selectedCell={selectedCell}
              cellSizeMeters={simState?.cell_size_meters ?? 100}
            />

            <TwinCanvas
              cells={simState?.cells}
              agents={agents}
              fireFronts={simState?.fire_fronts || simState?.active_zones || []}
              pendingFirebreaks={pendingFirebreaks}
              gridSize={simState?.grid_size ?? 64}
              showGrid={showGrid}
              showPrediction={showPrediction}
              showRiskOverlay={showRiskOverlay}
              showUnits={showUnits}
              showLabels={showLabels}
              zoom={zoom}
              pan={pan}
              onPanChange={setPan}
              hoveredCell={hoveredCell}
              selectedCell={selectedCell}
              onHoverCell={setHoveredCell}
              onSelectCell={handleCellSelect}
              firebreakMode={firebreakMode}
            />

            <div className="px-3.5 py-2 border-t border-slate-800/80 bg-[#0d1320] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                <span>
                  Burning: <strong className="text-red-400">{statistics.burning_cells}</strong>
                </span>
                <span>
                  Burned: <strong className="text-stone-300">{statistics.burned_area_ha} ha</strong>
                </span>
                <span>
                  Firebreaks: <strong className="text-amber-300">{statistics.firebreak_cells}</strong>
                </span>
                <span>
                  Containment: <strong className="text-emerald-400">{statistics.containment_pct}%</strong>
                </span>
                <span>
                  Sync:{' '}
                  <strong className="text-sky-300">
                    {simState?.update_mode === 'delta'
                      ? `Δ ${simState.last_merge_count}`
                      : 'full'}
                  </strong>
                </span>
              </div>
              <StatusBadge
                label={isBackendSim ? 'BACKEND LIVE' : 'DEMO FIXTURE'}
                variant={isBackendSim ? 'safe' : 'warning'}
              />
            </div>
          </div>

          <CanvasLegend />
        </div>

        <div className="xl:col-span-4 space-y-4">
          <CellInspector
            cells={simState?.cells}
            agents={agents}
            cellSizeMeters={simState?.cell_size_meters ?? 100}
            hoveredCell={hoveredCell}
            selectedCell={selectedCell}
            firebreakMode={firebreakMode}
            pendingFirebreaks={pendingFirebreaks}
            onClearPendingFirebreaks={clearPendingFirebreaks}
          />

          <FleetSummaryCard
            agents={agents}
            sourceLabel={agentsSource === 'backend' ? 'Backend' : 'Demo'}
            onSelectAgent={(unit) => {
              if (unit.position) setSelectedCell(unit.position);
            }}
          />

          <Panel title="Incremental Sync & Controls" subtitle="Contract v1 grid update behavior">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Initial load fetches the complete 64×64 grid. Subsequent steps merge only{' '}
              <code className="text-slate-200 font-mono">changed_cells</code> via zero-based{' '}
              <code className="text-slate-200 font-mono">(row, col)</code> without replacing unaffected rows.
              Drag to pan when Firebreak Select is off.
            </p>
          </Panel>

          <EnvConditionsPanel environment={environment} />
        </div>
      </div>
    </div>
  );
}
