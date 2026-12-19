import { CELL_STATE, GRID_SIZE, UNIT_TYPE_META } from '../constants/grid';
import { CANVAS_PALETTE } from '../constants/theme';

/**
 * Pure HTML Canvas rendering engine for the 64×64 Digital Twin grid.
 * Zero simulation logic, zero React dependency, zero network access.
 *
 * Accepts normalized SimulationState arrays and visual layer toggles.
 */
export function renderDigitalTwinGrid(ctx, options) {
  const {
    width,
    height,
    grid,
    predictedSpread = null,
    riskMap = null,
    units = [],
    gridSize = GRID_SIZE,
    showGrid = true,
    showPrediction = true,
    showRiskOverlay = false,
    showUnits = true,
    showLabels = false,
    hoveredCell = null,
    selectedCell = null,
    isMini = false,
  } = options;

  if (!ctx || !grid || width <= 0 || height <= 0) return;

  const cellW = width / gridSize;
  const cellH = height / gridSize;

  // 1. Background clear
  ctx.fillStyle = CANVAS_PALETTE.background;
  ctx.fillRect(0, 0, width, height);

  // 2. Base 64×64 terrain & fire state cells
  for (let y = 0; y < gridSize; y += 1) {
    const row = grid[y];
    if (!row) continue;
    const py = y * cellH;

    for (let x = 0; x < gridSize; x += 1) {
      const state = row[x];
      const px = x * cellW;

      ctx.fillStyle = CANVAS_PALETTE.cells[state] || CANVAS_PALETTE.background;
      ctx.fillRect(px, py, cellW + 0.35, cellH + 0.35);

      // Subtle core highlight for actively burning cells so fire fronts read crisply
      if (state === CELL_STATE.ACTIVE_FIRE && cellW >= 4) {
        const inset = cellW * 0.2;
        ctx.fillStyle = CANVAS_PALETTE.fireCore;
        ctx.fillRect(px + inset, py + inset, cellW - inset * 2, cellH - inset * 2);
      }

      // Optional risk heat overlay
      if (
        showRiskOverlay &&
        riskMap &&
        state !== CELL_STATE.ACTIVE_FIRE &&
        state !== CELL_STATE.BURNED &&
        state !== CELL_STATE.WATER
      ) {
        const risk = riskMap[y]?.[x] ?? 0;
        if (risk >= 0.8) {
          ctx.fillStyle = CANVAS_PALETTE.riskOverlays.critical;
          ctx.fillRect(px, py, cellW, cellH);
        } else if (risk >= 0.6) {
          ctx.fillStyle = CANVAS_PALETTE.riskOverlays.high;
          ctx.fillRect(px, py, cellW, cellH);
        } else if (risk >= 0.35) {
          ctx.fillStyle = CANVAS_PALETTE.riskOverlays.moderate;
          ctx.fillRect(px, py, cellW, cellH);
        }
      }

      // Optional predicted spread overlay (from Member 4 / demo fixture)
      if (showPrediction && predictedSpread) {
        const prob = predictedSpread[y]?.[x] ?? 0;
        if (prob > 0.2 && state !== CELL_STATE.ACTIVE_FIRE && state !== CELL_STATE.BURNED) {
          ctx.fillStyle = `rgba(249, 115, 22, ${Math.min(0.62, prob * 0.58).toFixed(2)})`;
          ctx.fillRect(px, py, cellW, cellH);

          if (!isMini && cellW >= 6) {
            ctx.strokeStyle = CANVAS_PALETTE.predictedBorder;
            ctx.lineWidth = 0.75;
            ctx.strokeRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
          }
        }
      }
    }
  }

  // 3. Grid lines (minor 100m cells + major 16-cell / 1.6km tactical sectors)
  if (showGrid && !isMini) {
    ctx.beginPath();
    ctx.strokeStyle = CANVAS_PALETTE.gridLine;
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= gridSize; i += 1) {
      const gx = i * cellW;
      const gy = i * cellH;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
    }
    ctx.stroke();

    // Sector major lines (4×4 sectors: A1..D4)
    ctx.beginPath();
    ctx.strokeStyle = CANVAS_PALETTE.majorGridLine;
    ctx.lineWidth = 1;
    for (let i = 0; i <= gridSize; i += 16) {
      const gx = i * cellW;
      const gy = i * cellH;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
    }
    ctx.stroke();

    // Subtle sector corner tags (A1..D4)
    if (cellW >= 6.5) {
      ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
      ctx.font = '600 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      for (let sr = 0; sr < 4; sr += 1) {
        for (let sc = 0; sc < 4; sc += 1) {
          const label = `${String.fromCharCode(65 + sc)}${sr + 1}`;
          ctx.fillText(label, sc * 16 * cellW + 4, sr * 16 * cellH + 3);
        }
      }
    }
  } else if (isMini) {
    // Minimal sector crosshairs on Command Centre preview
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.lineWidth = 0.75;
    for (let i = 16; i < gridSize; i += 16) {
      ctx.moveTo(i * cellW, 0);
      ctx.lineTo(i * cellW, height);
      ctx.moveTo(0, i * cellH);
      ctx.lineTo(width, i * cellH);
    }
    ctx.stroke();
  }

  // 4. Firefighting units layer
  if (showUnits && Array.isArray(units) && units.length > 0) {
    for (const unit of units) {
      const cx = (unit.x + 0.5) * cellW;
      const cy = (unit.y + 0.5) * cellH;
      const meta = UNIT_TYPE_META[unit.type] || { color: '#38bdf8', code: 'UN' };
      const radius = isMini ? Math.max(2.5, cellW * 0.65) : Math.max(5.5, cellW * 0.62);

      // Optional faint route line to target cell
      if (!isMini && Number.isFinite(unit.targetX) && Number.isFinite(unit.targetY)) {
        const tx = (unit.targetX + 0.5) * cellW;
        const ty = (unit.targetY + 0.5) * cellH;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = `${meta.color}66`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }

      // Marker circle with dark command border for legibility
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#0a0f18';
      ctx.fill();
      ctx.lineWidth = isMini ? 1.2 : 2;
      ctx.strokeStyle = meta.color;
      ctx.stroke();

      // Inner colored dot or short code
      if (isMini || radius < 7.5) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = meta.color;
        ctx.fill();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.font = `700 ${Math.max(7, Math.min(9.5, radius * 0.85))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.code, cx, cy + 0.5);
      }

      // Optional callsign label
      if (showLabels && !isMini) {
        const label = unit.callsign || unit.id;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        const textWidth = ctx.measureText(label).width;
        const lx = cx - textWidth / 2 - 3;
        const ly = cy - radius - 14;
        ctx.fillStyle = 'rgba(10, 15, 24, 0.88)';
        ctx.fillRect(lx, ly, textWidth + 6, 12);
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.85)';
        ctx.lineWidth = 0.75;
        ctx.strokeRect(lx, ly, textWidth + 6, 12);
        ctx.fillStyle = '#f1f5f9';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(label, lx + 3, ly + 1.5);
      }
    }
  }

  // 5. Selected cell highlight
  if (!isMini && selectedCell) {
    ctx.strokeStyle = CANVAS_PALETTE.selectedStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      selectedCell.x * cellW + 0.5,
      selectedCell.y * cellH + 0.5,
      cellW - 1,
      cellH - 1
    );
  }

  // 6. Hover crosshair outline
  if (!isMini && hoveredCell) {
    ctx.strokeStyle = CANVAS_PALETTE.hoverStroke;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(
      hoveredCell.x * cellW + 0.5,
      hoveredCell.y * cellH + 0.5,
      cellW - 1,
      cellH - 1
    );
  }
}
