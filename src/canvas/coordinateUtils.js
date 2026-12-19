import { GRID_SIZE } from '../constants/grid';

/**
 * Pure projection utilities between HTML Canvas client coordinates
 * and zero-based Contract v1 { row, col } grid cells.
 */
export function clientPointToCell({
  clientX,
  clientY,
  rect,
  gridSize = GRID_SIZE,
}) {
  if (!rect || rect.width <= 0 || rect.height <= 0) return null;

  const localX = clientX - rect.left;
  const localY = clientY - rect.top;
  const col = Math.floor((localX / rect.width) * gridSize);
  const row = Math.floor((localY / rect.height) * gridSize);

  if (row < 0 || row >= gridSize || col < 0 || col >= gridSize) {
    return null;
  }
  return { row, col };
}
