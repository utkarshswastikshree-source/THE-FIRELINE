import { useEffect, useRef } from 'react';
import { renderDigitalTwinGrid } from '../../canvas/gridRenderer';
import { clientPointToCell } from '../../canvas/coordinateUtils';
import { GRID_SIZE } from '../../constants/grid';

/**
 * Thin React host around the pure HTML Canvas renderer.
 * Supports DPR scaling, zoom, pointer-drag panning, hover inspection,
 * and zero-based (row, col) cell selection.
 */
export function TwinCanvas({
  cells,
  agents = [],
  fireFronts = [],
  pendingFirebreaks = [],
  gridSize = GRID_SIZE,
  showGrid = true,
  showPrediction = true,
  showRiskOverlay = false,
  showUnits = true,
  showLabels = false,
  zoom = 1,
  pan = { x: 0, y: 0 },
  onPanChange,
  hoveredCell = null,
  selectedCell = null,
  onHoverCell,
  onSelectCell,
  isMini = false,
  firebreakMode = false,
  className = '',
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const dragRef = useRef(null);

  const basePixelSize = isMini ? 320 : 640;
  const displaySize = Math.round(basePixelSize * zoom);

  // Redraw whenever cells, overlays, units, or zoom change
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !Array.isArray(cells) || cells.length === 0) return;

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
      cells,
      agents,
      fireFronts,
      pendingFirebreaks,
      gridSize,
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
    cells,
    agents,
    fireFronts,
    pendingFirebreaks,
    gridSize,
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

  // Keep mini preview sharp on container resize
  useEffect(() => {
    if (!isMini || !containerRef.current) return undefined;
    const ro = new ResizeObserver(() => {
      const canvas = canvasRef.current;
      if (!canvas || !Array.isArray(cells) || cells.length === 0) return;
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
        cells,
        agents,
        fireFronts,
        gridSize,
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
  }, [isMini, cells, agents, gridSize, showPrediction, showRiskOverlay, showUnits]);

  const handlePointerDown = (e) => {
    if (isMini || e.button !== 0 || firebreakMode) return;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      originPanX: pan.x,
      originPanY: pan.y,
      moved: false,
    };
  };

  const handlePointerMove = (e) => {
    if (isMini || !canvasRef.current) return;

    if (dragRef.current && onPanChange) {
      const dx = e.clientX - dragRef.current.startX;
      const dy = e.clientY - dragRef.current.startY;
      if (Math.hypot(dx, dy) > 4) {
        dragRef.current.moved = true;
        onPanChange({
          x: Math.round(dragRef.current.originPanX + dx),
          y: Math.round(dragRef.current.originPanY + dy),
        });
        return;
      }
    }

    if (onHoverCell) {
      const cell = clientPointToCell({
        clientX: e.clientX,
        clientY: e.clientY,
        rect: canvasRef.current.getBoundingClientRect(),
        gridSize,
      });
      onHoverCell(cell);
    }
  };

  const handlePointerUp = (e) => {
    if (isMini || !canvasRef.current) return;
    const wasDrag = dragRef.current?.moved;
    dragRef.current = null;
    if (wasDrag) return;

    if (onSelectCell) {
      const cell = clientPointToCell({
        clientX: e.clientX,
        clientY: e.clientY,
        rect: canvasRef.current.getBoundingClientRect(),
        gridSize,
      });
      if (cell) onSelectCell(cell.row, cell.col);
    }
  };

  const handlePointerLeave = () => {
    dragRef.current = null;
    if (isMini || !onHoverCell) return;
    onHoverCell(null);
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
      className={`overflow-hidden rounded-md border border-slate-800 bg-[#080d16] p-3 flex items-center justify-center min-h-[460px] max-h-[72vh] select-none ${className}`}
    >
      <div
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px)`,
        }}
      >
        <canvas
          ref={canvasRef}
          style={{ width: `${displaySize}px`, height: `${displaySize}px` }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          className={`block shrink-0 border border-slate-700/80 shadow-inner ${
            firebreakMode ? 'cursor-cell' : 'cursor-grab active:cursor-grabbing'
          }`}
          aria-label="Interactive 64 by 64 Contract v1 wildfire digital twin grid"
        />
      </div>
    </div>
  );
}
