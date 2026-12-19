import { GRID_SIZE } from '../constants/grid';

/**
 * Pure projection utilities between HTML Canvas client coordinates and 64×64 grid cells.
 */
export function clientPointToCell({
  clientX,
  clientY,
  rect,
  gridSize = GRID_SIZE,
  padding = 0,
}) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;
  const usableWidth = rect.width - padding * 2;
  const usableHeight = rect.height - padding * 2;
  if (usableWidth <= 0 || usableHeight <= 0) return null;

  const localX = clientX - rect.left - padding;
  const localY = clientY - rect.top - padding;
  const x = Math.floor((localX / usableWidth) * gridSize);
  const y = Math.floor((localY / usableHeight) * gridSize);

  if (x < 0 || x >= gridSize || y < 0 || y >= gridSize) {
    return null;
  }
  return { x, y };
}
