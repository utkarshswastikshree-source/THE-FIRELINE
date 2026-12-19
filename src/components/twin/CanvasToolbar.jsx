import {
  Activity,
  Grid3X3,
  Layers,
  Maximize2,
  Shield,
  Tag,
  Users,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatCellCoordinates } from '../../types/schemas';

/**
 * Toolbar for zoom, pan-reset, grid toggle, overlays, firebreak staging UI,
 * and zero-based (row, col) coordinate readout.
 */
export function CanvasToolbar({
  zoom,
  onZoomIn,
  onZoomOut,
  onResetView,
  showGrid,
  onToggleGrid,
  showPrediction,
  onTogglePrediction,
  showRiskOverlay,
  onToggleRiskOverlay,
  showUnits,
  onToggleUnits,
  showLabels,
  onToggleLabels,
  firebreakMode,
  onToggleFirebreakMode,
  pendingFirebreakCount = 0,
  hoveredCell,
  selectedCell,
  cellSizeMeters = 100,
}) {
  const activeCoord = hoveredCell || selectedCell;
  const formatted = activeCoord
    ? formatCellCoordinates(activeCoord.row, activeCoord.col, cellSizeMeters)
    : null;

  const ToggleBtn = ({
    active,
    onClick,
    icon: Icon,
    label,
    activeClass = 'bg-orange-950/70 border-orange-700/80 text-orange-200',
  }) => (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-medium transition-colors ${
        active
          ? activeClass
          : 'bg-[#0a0f18] border-slate-700/80 text-slate-400 hover:text-slate-200 hover:border-slate-500'
      }`}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </button>
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 px-3 py-2 border-b border-slate-800/80 bg-[#0d1320]">
      <div className="flex flex-wrap items-center gap-1.5">
        <ToggleBtn active={showGrid} onClick={onToggleGrid} icon={Grid3X3} label="Grid" activeClass="bg-slate-700/60 border-slate-500 text-slate-100" />
        <ToggleBtn active={showPrediction} onClick={onTogglePrediction} icon={Layers} label="Predicted" />
        <ToggleBtn active={showRiskOverlay} onClick={onToggleRiskOverlay} icon={Activity} label="Risk Heat" activeClass="bg-red-950/70 border-red-700/70 text-red-200" />
        <ToggleBtn active={showUnits} onClick={onToggleUnits} icon={Users} label="Units" activeClass="bg-sky-950/70 border-sky-700/70 text-sky-200" />
        <ToggleBtn active={showLabels} onClick={onToggleLabels} icon={Tag} label="Labels" activeClass="bg-slate-700/60 border-slate-500 text-slate-100" />
        <ToggleBtn
          active={firebreakMode}
          onClick={onToggleFirebreakMode}
          icon={Shield}
          label={pendingFirebreakCount > 0 ? `Firebreak (${pendingFirebreakCount})` : 'Firebreak Select'}
          activeClass="bg-amber-950/70 border-amber-600/80 text-amber-200"
        />
      </div>

      <div className="flex items-center gap-2.5">
        <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded border border-slate-800 bg-[#0a0f18] font-mono text-[11px] text-slate-300 tabular-nums">
          {formatted ? (
            <>
              <span className="text-slate-500">{formatted.sector}</span>
              <span className="text-slate-100 font-semibold">{formatted.label}</span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-400">{formatted.metersLabel}</span>
            </>
          ) : (
            <span className="text-slate-500">Hover grid cell</span>
          )}
        </div>

        <div className="flex items-center gap-1 border border-slate-800 rounded-md p-0.5 bg-[#0a0f18]">
          <button
            type="button"
            onClick={onZoomOut}
            className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
            title="Zoom out"
            aria-label="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="px-1.5 font-mono text-[11px] text-slate-200 tabular-nums min-w-[42px] text-center">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={onZoomIn}
            className="p-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
            title="Zoom in"
            aria-label="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetView}
            className="p-1 text-slate-400 hover:text-white hover:bg-slate-800 rounded border-l border-slate-800 ml-0.5"
            title="Reset zoom and pan"
            aria-label="Reset zoom and pan"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
