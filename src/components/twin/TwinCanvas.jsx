import { useEffect, useRef } from 'react';
import { renderDigitalTwinGrid } from '../../canvas/gridRenderer';
import { clientPointToCell } from '../../canvas/coordinateUtils';
import { GRID_SIZE } from '../../constants/grid';

/**
 * Thin React host around the pure HTML Canvas rendering engine.
 * Supports DPR-sharp rendering, zoom scaling, hover inspection, and cell click actions.
 */
export function TwinCanvas({
  simState,
  showGrid = true,
  showPrediction = true,
  showRiskOverlay = false,
  showUnits = true,
  showLabels = false,
  zoom = 1,
  hoveredCell = null,
  selectedCell = null,
  onHoverCell,
  onSelectCell,
  isMini = false,
  firebreakBrush = false,
  className = '',
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);

  const basePixelSize = isMini ? 320 : 640;
  const displaySize = Math.round(basePixelSize * zoom);

  // Redraw whenever visual state or simulation frame updates
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !simState?.grid) return;

    const dpr = window.devicePixelRatio || 1;
    const width = isMini ? canvas.clientWidth || basePixelSize : displaySize;
    const height = isMini ? canvas.clientHeight || basePixelSize : displaySize;

    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderDigitalTwinGrid(ctx, {
      width,
      height,
      grid: simState.grid,
      predictedSpread: simState.predictedSpread,
      riskMap: simState.riskMap,
      units: simState.units,
      gridSize: simState.gridSize || GRID_SIZE,
      showGrid,
      showPrediction,
      showRiskOverlay,
      showUnits,
      showLabels,
      hoveredCell,
      selectedCell,
      isMini,
    });
  }, [
    simState,
    showGrid,
    showPrediction,
    showRiskOverlay,
    showUnits,
    showLabels,
    hoveredCell,
    selectedCell,
    displaySize,
    isMini,
    basePixelSize,
  ]);

  // Keep mini preview sharp on resize
  useEffect(() => {
    if (!isMini || !containerRef.current) return undefined;
    const ro = new ResizeObserver(() => {
      const canvas = canvasRef.current;
      if (!canvas || !simState?.grid) return;
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderDigitalTwinGrid(ctx, {
        width: rect.width,
        height: rect.height,
        grid: simState.grid,
        predictedSpread: simState.predictedSpread,
        riskMap: simState.riskMap,
        units: simState.units,
        gridSize: simState.gridSize || GRID_SIZE,
        showGrid: false,
        showPrediction,
        showRiskOverlay,
        showUnits,
        showLabels: false,
        isMini: true,
      });
    });
    ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, [isMini, simState, showPrediction, showRiskOverlay, showUnits]);

  const handlePointerMove = (e) => {
    if (isMini || !onHoverCell || !canvasRef.current) return;
    const cell = clientPointToCell({
      clientX: e.clientX,
      clientY: e.clientY,
      rect: canvasRef.current.getBoundingClientRect(),
      gridSize: simState?.gridSize || GRID_SIZE,
    });
    onHoverCell(cell);
  };

  const handlePointerLeave = () => {
    if (isMini || !onHoverCell) return;
    onHoverCell(null);
  };

  const handleClick = (e) => {
    if (isMini || !onSelectCell || !canvasRef.current) return;
    const cell = clientPointToCell({
      clientX: e.clientX,
      clientY: e.clientY,
      rect: canvasRef.current.getBoundingClientRect(),
      gridSize: simState?.gridSize || GRID_SIZE,
    });
    if (cell) onSelectCell(cell.x, cell.y);
  };

  if (isMini) {
    return (
      <div
        ref={containerRef}
        className={`relative w-full aspect-square rounded-md overflow-hidden border border-slate-800 bg-[#0b1220] ${className}`}
      >
        <canvas ref={canvasRef} className="w-full h-full block" />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className={`overflow-auto rounded-md border border-slate-800 bg-[#080d16] p-3 flex items-start justify-center min-h-[420px] max-h-[70vh] ${className}`}
    >
      <canvas
        ref={canvasRef}
        style={{ width: `${displaySize}px`, height: `${displaySize}px` }}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        className={`block shrink-0 border border-slate-700/80 shadow-inner ${
          firebreakBrush ? 'cursor-cell' : 'cursor-crosshair'
        }`}
        aria-label="Interactive 64 by 64 wildfire digital twin grid"
      />
    </div>
  );
}
