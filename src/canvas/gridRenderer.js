import { FIRE_STATE, GRID_SIZE, UNIT_STATUS, UNIT_TYPE_META } from '../constants/grid';
import { CANVAS_PALETTE } from '../constants/theme';
import { classifyRiskScore } from '../types/schemas';

/**
 * Interpolate vegetation canopy color from sparse scrub to dense conifer
 * using Contract v1 `vegetation_density` (0..1) and `moisture` (0..1).
 */
function getUnburnedFill(cell) {
  const veg = Math.max(0, Math.min(1, cell.vegetation_density ?? 0.4));
  const moisture = Math.max(0, Math.min(1, cell.moisture ?? 0.25));

  // Water / saturated non-burnable surface
  if (veg === 0 && moisture >= 0.95) {
    return '#1c4668';
  }
  // Bare cleared / low-fuel ground
  if (veg <= 0.08) {
    return '#2c362e';
  }
  // Blend dark olive scrub -> deep conifer emerald by vegetation_density
  const r = Math.round(35 - veg * 12);
  const g = Math.round(52 + veg * 32);
  const b = Math.round(41 + veg * 12);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Compute active fire color & bright ember core scaled by `fire_intensity` (0..1).
 */
function getBurningFill(intensity = 0.7) {
  const clamped = Math.max(0.15, Math.min(1, intensity));
  const r = Math.round(190 + clamped * 65);
  const g = Math.round(38 + clamped * 88);
  const b = Math.round(20 + clamped * 16);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Pure HTML Canvas rendering engine for the Contract v1 64×64 grid.
 * Zero simulation logic, zero React dependency, zero network access.
 */
export function renderDigitalTwinGrid(ctx, options) {
  const {
    width,
    height,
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
    hoveredCell = null,
    selectedCell = null,
    isMini = false,
  } = options;

  if (!ctx || !Array.isArray(cells) || cells.length === 0 || width <= 0 || height <= 0) return;

  const cellW = width / gridSize;
  const cellH = height / gridSize;

  // Build quick lookup set for staged firebreak selections & front colors
  const pendingSet = new Set(
    pendingFirebreaks.map((p) => `${p.row},${p.col}`)
  );
  const frontColorMap = new Map(
    (fireFronts || []).map((f) => [f.id, f.color])
  );

  // 1. Background clear
  ctx.fillStyle = CANVAS_PALETTE.background;
  ctx.fillRect(0, 0, width, height);

  // 2. Contract v1 64×64 cells
  for (let row = 0; row < gridSize; row += 1) {
    const rowArr = cells[row];
    if (!rowArr) continue;
    const py = row * cellH;

    for (let col = 0; col < gridSize; col += 1) {
      const cell = rowArr[col];
      if (!cell) continue;
      const px = col * cellW;

      if (cell.fire_state === FIRE_STATE.BURNING) {
        const frontColor = cell.fire_front_id ? frontColorMap.get(cell.fire_front_id) : null;
        ctx.fillStyle = getBurningFill(cell.fire_intensity);
        ctx.fillRect(px, py, cellW + 0.35, cellH + 0.35);

        if (frontColor && cellW >= 4.5) {
          ctx.strokeStyle = frontColor;
          ctx.lineWidth = 1;
          ctx.strokeRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
        }

        if (cellW >= 4 && (cell.fire_intensity ?? 0) >= 0.5) {
          const inset = cellW * (0.28 - (cell.fire_intensity - 0.5) * 0.2);
          ctx.fillStyle = frontColor || CANVAS_PALETTE.fireCore;
          ctx.fillRect(px + inset, py + inset, cellW - inset * 2, cellH - inset * 2);
        }
      } else if (cell.fire_state === FIRE_STATE.BURNED) {
        ctx.fillStyle = CANVAS_PALETTE.fireStates[FIRE_STATE.BURNED];
        ctx.fillRect(px, py, cellW + 0.35, cellH + 0.35);
      } else if (cell.fire_state === FIRE_STATE.FIREBREAK) {
        ctx.fillStyle = CANVAS_PALETTE.fireStates[FIRE_STATE.FIREBREAK];
        ctx.fillRect(px, py, cellW + 0.35, cellH + 0.35);
      } else {
        ctx.fillStyle = getUnburnedFill(cell);
        ctx.fillRect(px, py, cellW + 0.35, cellH + 0.35);
      }

      // Risk heatmap overlay (Contract v1: low | medium | high | critical)
      if (
        showRiskOverlay &&
        cell.fire_state === FIRE_STATE.UNBURNED &&
        (cell.risk_score !== undefined || cell.risk_category)
      ) {
        const category = cell.risk_category || classifyRiskScore(cell.risk_score ?? 0);
        const overlay = CANVAS_PALETTE.riskOverlays[category];
        if (overlay && category !== 'low') {
          ctx.fillStyle = overlay;
          ctx.fillRect(px, py, cellW, cellH);
        }
      }

      // Predicted fire spread overlay (only when backend/demo provides probability)
      if (
        showPrediction &&
        cell.fire_state === FIRE_STATE.UNBURNED &&
        (cell.predicted_probability ?? 0) > 0.2
      ) {
        const prob = cell.predicted_probability;
        ctx.fillStyle = `rgba(249, 115, 22, ${Math.min(0.62, prob * 0.58).toFixed(2)})`;
        ctx.fillRect(px, py, cellW, cellH);

        if (!isMini && cellW >= 6) {
          ctx.strokeStyle = CANVAS_PALETTE.predictedBorder;
          ctx.lineWidth = 0.75;
          ctx.strokeRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
        }
      }

      // Staged (pending) firebreak selection marker
      if (!isMini && pendingSet.has(`${row},${col}`)) {
        ctx.fillStyle = CANVAS_PALETTE.pendingFirebreakFill;
        ctx.fillRect(px, py, cellW, cellH);
        ctx.strokeStyle = CANVAS_PALETTE.pendingFirebreakStroke;
        ctx.lineWidth = 1.25;
        ctx.strokeRect(px + 0.5, py + 0.5, cellW - 1, cellH - 1);
      }
    }
  }

  // 3. Gridlines (minor 100m cells + major 16-cell / 1.6km tactical sectors)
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

  // 3b. Multi-fire front labels at active centers
  if (!isMini && Array.isArray(fireFronts) && fireFronts.length > 0) {
    for (const front of fireFronts) {
      if ((front.burning_cells ?? 0) === 0) continue;
      const fx = ((front.center_col ?? front.origin?.col ?? 0) + 0.5) * cellW;
      const fy = ((front.center_row ?? front.origin?.row ?? 0) + 0.5) * cellH;
      const tag = front.shortCode || front.id.replace('FIRE-', '');
      ctx.font = '700 9px "JetBrains Mono", monospace';
      const w = Math.max(15, ctx.measureText(tag).width + 8);
      ctx.fillStyle = 'rgba(10, 15, 24, 0.9)';
      ctx.fillRect(fx - w / 2, fy - 8, w, 15);
      ctx.strokeStyle = front.color || '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(fx - w / 2, fy - 8, w, 15);
      ctx.fillStyle = front.color || '#fca5a5';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, fx, fy - 0.5);
    }
  }

  // 4. Firefighting units / agents layer (Contract v1: position: { row, col })
  if (showUnits && Array.isArray(agents) && agents.length > 0) {
    for (const unit of agents) {
      const isFailed = unit.status === UNIT_STATUS.FAILED;
      const uRow = unit.position?.row ?? 0;
      const uCol = unit.position?.col ?? 0;
      const cx = (uCol + 0.5) * cellW;
      const cy = (uRow + 0.5) * cellH;
      const meta = UNIT_TYPE_META[unit.type] || { color: '#38bdf8', code: 'UN' };
      const strokeColor = isFailed ? '#dc2626' : meta.color;
      const radius = isMini ? Math.max(2.5, cellW * 0.65) : Math.max(5.5, cellW * 0.62);

      if (!isMini && !isFailed && unit.target_position) {
        const tx = (unit.target_position.col + 0.5) * cellW;
        const ty = (unit.target_position.row + 0.5) * cellH;
        ctx.save();
        ctx.setLineDash([3, 3]);
        ctx.strokeStyle = `${meta.color}77`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(tx, ty);
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = isFailed ? '#2a0f12' : '#0a0f18';
      ctx.fill();
      ctx.lineWidth = isMini ? 1.2 : 2;
      ctx.strokeStyle = strokeColor;
      ctx.stroke();

      if (isFailed && !isMini) {
        const d = radius * 0.5;
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx - d, cy - d);
        ctx.lineTo(cx + d, cy + d);
        ctx.moveTo(cx + d, cy - d);
        ctx.lineTo(cx - d, cy + d);
        ctx.stroke();
      } else if (isMini || radius < 7.5) {
        ctx.beginPath();
        ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
        ctx.fillStyle = strokeColor;
        ctx.fill();
      } else {
        ctx.fillStyle = '#f8fafc';
        ctx.font = `700 ${Math.max(7, Math.min(9.5, radius * 0.85))}px "JetBrains Mono", monospace`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(meta.code, cx, cy + 0.5);
      }

      if (showLabels && !isMini) {
        const label = isFailed ? `${unit.callsign || unit.id} [FAIL]` : unit.callsign || unit.id;
        ctx.font = '600 9px "JetBrains Mono", monospace';
        const textWidth = ctx.measureText(label).width;
        const lx = cx - textWidth / 2 - 3;
        const ly = cy - radius - 14;
        ctx.fillStyle = isFailed ? 'rgba(69, 10, 10, 0.92)' : 'rgba(10, 15, 24, 0.88)';
        ctx.fillRect(lx, ly, textWidth + 6, 12);
        ctx.strokeStyle = isFailed ? 'rgba(220, 38, 38, 0.9)' : 'rgba(51, 65, 85, 0.85)';
        ctx.lineWidth = 0.75;
        ctx.strokeRect(lx, ly, textWidth + 6, 12);
        ctx.fillStyle = isFailed ? '#fecaca' : '#f1f5f9';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(label, lx + 3, ly + 1.5);
      }
    }
  }

  // 5. Selected cell outline (row, col)
  if (!isMini && selectedCell) {
    ctx.strokeStyle = CANVAS_PALETTE.selectedStroke;
    ctx.lineWidth = 2;
    ctx.strokeRect(
      selectedCell.col * cellW + 0.5,
      selectedCell.row * cellH + 0.5,
      cellW - 1,
      cellH - 1
    );
  }

  // 6. Hovered cell outline (row, col)
  if (!isMini && hoveredCell) {
    ctx.strokeStyle = CANVAS_PALETTE.hoverStroke;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(
      hoveredCell.col * cellW + 0.5,
      hoveredCell.row * cellH + 0.5,
      cellW - 1,
      cellH - 1
    );
  }
}
