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

/**
 * View 2: Predictive Digital Twin (Member 1)
 * Interactive 64×64 HTML Canvas (100m × 100m cells) decoupled from simulation logic.
 */
export function DigitalTwinPage({ sim, isDemoMode }) {
  const { simState, metrics, isPlaying, error } = sim;

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto">
      {isDemoMode && (
        <DemoBanner
          compact
          message="Static demo frame playback — fire spread, predicted overlay, and unit movements are pre-authored fixtures (no physics/AI executed in browser)."
        />
      )}

      {error && (
        <div className="rounded-md border border-red-800/70 bg-red-950/50 px-3.5 py-2 text-xs text-red-200 font-mono">
          {error}
        </div>
      )}

      {/* Playback controls */}
      <SimulationControls
        simState={simState}
        isPlaying={isPlaying}
        playbackSpeed={sim.playbackSpeed}
        onStart={sim.start}
        onPause={sim.pause}
        onStep={sim.stepForward}
        onReset={sim.resetSimulation}
        onSpeedChange={sim.setPlaybackSpeed}
        onJumpToStep={sim.jumpToStep}
      />

      {/* Main layout: Canvas + Inspector sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        <div className="xl:col-span-8 space-y-3 min-w-0">
          <div className="rounded-lg border border-slate-800/90 bg-[#111827] overflow-hidden">
            <CanvasToolbar
              zoom={sim.zoom}
              onZoomIn={sim.zoomIn}
              onZoomOut={sim.zoomOut}
              onResetZoom={sim.resetZoom}
              showGrid={sim.showGrid}
              onToggleGrid={() => sim.setShowGrid((v) => !v)}
              showPrediction={sim.showPrediction}
              onTogglePrediction={() => sim.setShowPrediction((v) => !v)}
              showRiskOverlay={sim.showRiskOverlay}
              onToggleRiskOverlay={() => sim.setShowRiskOverlay((v) => !v)}
              showUnits={sim.showUnits}
              onToggleUnits={() => sim.setShowUnits((v) => !v)}
              showLabels={sim.showLabels}
              onToggleLabels={() => sim.setShowLabels((v) => !v)}
              firebreakBrush={sim.firebreakBrush}
              onToggleFirebreakBrush={() => sim.setFirebreakBrush((v) => !v)}
              hoveredCell={sim.hoveredCell}
              selectedCell={sim.selectedCell}
              cellSizeMeters={simState?.cellSizeMeters ?? 100}
            />

            <TwinCanvas
              simState={simState}
              showGrid={sim.showGrid}
              showPrediction={sim.showPrediction}
              showRiskOverlay={sim.showRiskOverlay}
              showUnits={sim.showUnits}
              showLabels={sim.showLabels}
              zoom={sim.zoom}
              hoveredCell={sim.hoveredCell}
              selectedCell={sim.selectedCell}
              onHoverCell={sim.setHoveredCell}
              onSelectCell={sim.handleCellAction}
              firebreakBrush={sim.firebreakBrush}
            />

            {/* Bottom canvas status strip */}
            <div className="px-3.5 py-2 border-t border-slate-800/80 bg-[#0d1320] flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 tabular-nums">
                <span>
                  Fire: <strong className="text-red-400">{metrics.activeFireHa} ha</strong>
                </span>
                <span>
                  Burned: <strong className="text-stone-300">{metrics.burnedAreaHa} ha</strong>
                </span>
                <span>
                  Firebreaks: <strong className="text-amber-300">{metrics.firebreakCells} cells</strong>
                </span>
                <span>
                  Containment: <strong className="text-emerald-400">{simState?.containmentPct ?? 0}%</strong>
                </span>
              </div>
              <StatusBadge
                label={isDemoMode ? 'DEMO FIXTURE' : 'LIVE BACKEND'}
                variant={isDemoMode ? 'warning' : 'safe'}
              />
            </div>
          </div>

          <CanvasLegend />
        </div>

        {/* Right rail: Cell Inspector + Env + Units */}
        <div className="xl:col-span-4 space-y-4">
          <CellInspector
            simState={simState}
            hoveredCell={sim.hoveredCell}
            selectedCell={sim.selectedCell}
            firebreakBrush={sim.firebreakBrush}
          />

          <FleetSummaryCard
            units={simState?.units || []}
            onSelectUnit={(unit) => {
              sim.setSelectedCell({ x: unit.x, y: unit.y });
            }}
          />

          <Panel title="Layer Guide" subtitle="Canvas separation contract">
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Rendering lives purely inside <code className="text-slate-200 font-mono">src/canvas/gridRenderer.js</code>.
              Toggle layers above without mutating simulation state.
              When Member 3 &amp; Member 4 connect the FastAPI backend, this exact view switches to live matrices.
            </p>
          </Panel>

          <EnvConditionsPanel environment={simState?.environment} />
        </div>
      </div>
    </div>
  );
}
