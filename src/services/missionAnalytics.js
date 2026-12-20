/**
 * Derive mission analytics only from observed simulation state.
 * Each grid cell represents 1 hectare (100 m x 100 m).
 * Missing operational metrics remain null rather than being fabricated.
 */

const RISK_CATEGORIES = ['low', 'medium', 'high', 'critical'];

function categoryForCell(cell) {
  if (RISK_CATEGORIES.includes(cell?.risk_category)) return cell.risk_category;
  if (cell?.risk_score == null || cell.risk_score === '') return null;
  const score = Number(cell.risk_score);
  if (!Number.isFinite(score)) return null;
  if (score < 0.25) return 'low';
  if (score < 0.5) return 'medium';
  if (score < 0.75) return 'high';
  return 'critical';
}

export function buildLiveRiskDistribution(cells = [], predictions = []) {
  const counts = Object.fromEntries(RISK_CATEGORIES.map((category) => [category, 0]));
  const predictionByCell = new Map(predictions.map((item) => [`${item.row}:${item.col}`, item]));
  for (const cell of cells.flat?.() ?? cells) {
    const prediction = predictionByCell.get(`${cell.row}:${cell.col}`);
    const category = categoryForCell({ ...cell, ...prediction });
    if (category) counts[category] += 1;
  }
  const colors = {
    low: '#22c55e',
    medium: '#eab308',
    high: '#f97316',
    critical: '#ef4444',
  };
  return RISK_CATEGORIES.map((category) => ({
    name: category[0].toUpperCase() + category.slice(1),
    cells: counts[category],
    color: colors[category],
  }));
}

export function buildLiveResourceSummary(agents = []) {
  const grouped = new Map();
  for (const agent of agents) {
    const type = agent?.type || 'Unknown';
    const item = grouped.get(type) || { type, total_units: 0, deployed_units: 0, available_capacity_litres: 0 };
    item.total_units += 1;
    if (['engaged', 'deployed'].includes(String(agent?.status).toLowerCase())) item.deployed_units += 1;
    const capacity = Number(agent?.capacity);
    if (Number.isFinite(capacity) && capacity >= 0) item.available_capacity_litres += capacity;
    grouped.set(type, item);
  }
  return [...grouped.values()];
}

export function buildLiveMissionKpis({ cells = [], agents = [], spreadHistory = [] } = {}) {
  const flatCells = cells.flat?.() ?? cells;
  const burnedCells = flatCells.filter((cell) => cell?.fire_state === 'burned').length;
  const burningCells = flatCells.filter((cell) => cell?.fire_state === 'burning').length;
  const latest = spreadHistory[spreadHistory.length - 1];
  const deployedUnits = agents.filter((agent) =>
    ['engaged', 'deployed'].includes(String(agent?.status).toLowerCase())
  ).length;

  return {
    burned_area_ha: burnedCells,
    burning_area_ha: burningCells,
    elapsed_minutes: latest?.minute ?? null,
    deployed_units: deployedUnits,
    total_units: agents.length,
    containment_time_min: null,
    travel_distance_km: null,
    resource_consumed_litres: null,
  };
}
