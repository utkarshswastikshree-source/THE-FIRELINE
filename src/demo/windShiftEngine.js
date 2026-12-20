import {
  CELL_SIZE_METERS,
  DISRUPTION_TYPE,
  FIRE_FRONT_PALETTE,
  FIRE_STATE,
  GRID_SIZE,
  UNIT_STATUS,
  UNIT_TYPE_META,
} from '../constants/grid';
import { classifyRiskScore, computeContractStatistics } from '../types/schemas';

/**
 * DEMO-ONLY Dynamic Escalation & Replanning Engine for HACKHERE: THE WIND SHIFT.
 *
 * IMPORTANT:
 * - Clearly tagged `dataSource: 'demo'`. NOT real wildfire physics or backend AI.
 * - Exists strictly so judges can interactively experience dynamic wind shifts,
 *   secondary ignitions, unit failures, resource limitations, non-destructive
 *   continuation, risk reassessment, and autonomous reallocation while backend
 *   endpoints beyond /api/v1/health are pending implementation.
 */

const COMPASS_LABELS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function degreesToCompass(deg) {
  const normalized = ((deg % 360) + 360) % 360;
  return COMPASS_LABELS[Math.round(normalized / 45) % 8];
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function isWaterCell(cell) {
  return cell.vegetation_density === 0 && cell.moisture >= 0.95;
}

/**
 * Convert wind bearing into unit vector in grid coordinates (row = south+, col = east+).
 * Bearing 0° = North (-row), 90° = East (+col), 180° = South (+row), 270° = West (-col).
 */
function windToGridVector(deg) {
  const rad = (deg * Math.PI) / 180;
  return {
    dRow: -Math.cos(rad),
    dCol: Math.sin(rad),
  };
}

function sectorCode(row, col) {
  const colChar = String.fromCharCode(65 + Math.min(3, Math.floor(col / 16)));
  const rowNum = Math.min(4, Math.floor(row / 16)) + 1;
  return `${colChar}${rowNum}`;
}

/**
 * Tag initial demo cells with fire_front_id (`FIRE-A`, `FIRE-B`) and ensure
 * front metadata carries color, origin, center, and containment stats.
 */
export function initializeWindShiftMetadata(simState) {
  const baseFronts = [
    {
      id: 'FIRE-A',
      shortCode: 'A',
      name: 'Pine Ridge North',
      color: FIRE_FRONT_PALETTE[0],
      origin: { row: 27, col: 21 },
      sector: 'B2',
      containment_pct: 18,
    },
    {
      id: 'FIRE-B',
      shortCode: 'B',
      name: 'Cedar Creek West',
      color: FIRE_FRONT_PALETTE[1],
      origin: { row: 42, col: 34 },
      sector: 'C3',
      containment_pct: 28,
    },
  ];

  const cells = simState.cells.map((rowArr) =>
    rowArr.map((cell) => {
      if (cell.fire_state === FIRE_STATE.BURNING || cell.fire_state === FIRE_STATE.BURNED) {
        const dA = Math.hypot(cell.row - 27, cell.col - 21);
        const dB = Math.hypot(cell.row - 42, cell.col - 34);
        return {
          ...cell,
          fire_front_id: dA <= dB ? 'FIRE-A' : 'FIRE-B',
        };
      }
      return { ...cell, fire_front_id: null };
    })
  );

  const reassessed = reassessRiskAndPrediction(cells, baseFronts, simState.environment);
  const { agents, reallocationSummary } = reallocateUnitsAcrossFronts(
    simState.agents,
    reassessed.fronts,
    { resourceLimitActive: false, cooldownPenaltyMin: 0 }
  );

  const stats = computeContractStatistics(
    reassessed.cells,
    { containment_pct: computeOverallContainment(reassessed.fronts) },
    agents
  );

  const strategySnapshot = buildStrategyMetrics({
    label: 'Original Plan',
    fronts: reassessed.fronts,
    agents,
    stats,
    replanningTimeMs: 0,
    disruptionsCount: 0,
    resourcesConsumed: 18,
    baselineBurnedHa: stats.burned_area_ha,
    decisions: [
      'Initial dispatch anchored around two primary fronts (FIRE-A, FIRE-B).',
      'Standard NE wind downwind prediction horizon (+20 min).',
      'All 8 fleet units healthy with zero cooldown penalties.',
    ],
  });

  return {
    ...simState,
    cells: reassessed.cells,
    agents,
    active_zones: reassessed.fronts,
    fire_fronts: reassessed.fronts,
    statistics: stats,
    resources_consumed_total: 18,
    resource_limit_active: false,
    resource_cap_factor: 1.0,
    reallocation_summary: reallocationSummary,
    risk_intelligence: reassessed.riskIntelligence,
    original_strategy: strategySnapshot,
    adapted_strategy: null,
  };
}

function computeOverallContainment(fronts) {
  if (!fronts.length) return 0;
  const active = fronts.filter((f) => f.burning_cells > 0);
  const list = active.length ? active : fronts;
  return Math.round(
    list.reduce((sum, f) => sum + (f.containment_pct ?? 0), 0) / list.length
  );
}

/**
 * Recalculate cell-wise risk scores (0..1), predicted spread probability,
 * and sector summaries using the CURRENT weather vector and ALL active fire fronts.
 */
export function reassessRiskAndPrediction(cells, frontsInput, environment) {
  const windDeg = environment?.wind_direction_deg ?? 52;
  const windSpeed = environment?.wind_speed_kmh ?? 28;
  const humidity = environment?.humidity_pct ?? 22;
  const windVec = windToGridVector(windDeg);
  const windFactor = clamp(windSpeed / 28, 0.7, 2.8);
  const dryFactor = clamp((45 - humidity) / 28, 0.65, 1.45);

  // Compute live front summaries from the actual grid cells
  const frontAccum = new Map();
  for (const f of frontsInput) {
    frontAccum.set(f.id, {
      ...f,
      burning_cells: 0,
      burned_cells: 0,
      sumRow: 0,
      sumCol: 0,
      burningPoints: [],
    });
  }

  for (let r = 0; r < GRID_SIZE; r += 1) {
    for (let c = 0; c < GRID_SIZE; c += 1) {
      const cell = cells[r][c];
      if (!cell.fire_front_id) continue;
      const acc = frontAccum.get(cell.fire_front_id);
      if (!acc) continue;
      if (cell.fire_state === FIRE_STATE.BURNING) {
        acc.burning_cells += 1;
        acc.sumRow += r;
        acc.sumCol += c;
        acc.burningPoints.push({ row: r, col: c });
      } else if (cell.fire_state === FIRE_STATE.BURNED) {
        acc.burned_cells += 1;
      }
    }
  }

  // Downwind sample points for fast, smooth predictive reassessment
  const allActiveCenters = [];
  const fronts = [];
  for (const acc of frontAccum.values()) {
    const center =
      acc.burning_cells > 0
        ? {
            row: Math.round(acc.sumRow / acc.burning_cells),
            col: Math.round(acc.sumCol / acc.burning_cells),
          }
        : acc.center || acc.origin;

    const maxRadius = Math.max(2.2, Math.sqrt(Math.max(1, acc.burning_cells) / Math.PI) + 1.2);
    allActiveCenters.push({ id: acc.id, center, maxRadius, points: acc.burningPoints });

    fronts.push({
      id: acc.id,
      shortCode: acc.shortCode,
      name: acc.name,
      color: acc.color,
      origin: acc.origin,
      center,
      center_row: center.row,
      center_col: center.col,
      sector: sectorCode(center.row, center.col),
      burning_cells: acc.burning_cells,
      burned_cells: acc.burned_cells,
      containment_pct: acc.containment_pct ?? 15,
      severity:
        acc.burning_cells > 55
          ? 'critical'
          : acc.burning_cells > 25
            ? 'high'
            : acc.burning_cells > 8
              ? 'medium'
              : 'low',
      trend:
        (acc.containment_pct ?? 0) >= 75
          ? 'contained'
          : windSpeed >= 45
            ? 'escalating'
            : 'expanding',
    });
  }

  // Track 4×4 sector risk statistics for Risk Intelligence breakdown
  const sectorStats = new Map();
  let highRiskCount = 0;
  let criticalCount = 0;
  let riskSum = 0;
  let burnableCount = 0;

  const updatedCells = cells.map((rowArr, r) =>
    rowArr.map((cell, c) => {
      if (isWaterCell(cell) || cell.fire_state === FIRE_STATE.FIREBREAK) {
        return {
          ...cell,
          risk_score: 0.02,
          risk_category: 'low',
          predicted_probability: 0,
        };
      }

      if (cell.fire_state === FIRE_STATE.BURNED) {
        return {
          ...cell,
          risk_score: 0.08,
          risk_category: 'low',
          predicted_probability: 0,
        };
      }

      if (cell.fire_state === FIRE_STATE.BURNING) {
        burnableCount += 1;
        riskSum += 1.0;
        criticalCount += 1;
        return {
          ...cell,
          risk_score: 0.99,
          risk_category: 'critical',
          predicted_probability: 0,
        };
      }

      // Unburned cell: compute directional downwind exposure to every active fire front
      let maxExposure = 0;
      let maxPred = 0;
      for (const fInfo of allActiveCenters) {
        const dRow = r - fInfo.center.row;
        const dCol = c - fInfo.center.col;
        const dist = Math.hypot(dRow, dCol);
        if (dist > 22) continue;

        const dirAlign =
          dist > 0.01 ? (dRow * windVec.dRow + dCol * windVec.dCol) / dist : 0; // -1 upwind .. +1 downwind
        const downwindBoost = dirAlign > 0 ? 1 + dirAlign * 0.95 * windFactor : 0.45;
        const effectiveDist = dist / downwindBoost;
        const reach = fInfo.maxRadius + 3.2 * windFactor;

        const exposure = clamp(1 - (effectiveDist - fInfo.maxRadius * 0.6) / (reach * 1.45), 0, 0.96);
        if (exposure > maxExposure) maxExposure = exposure;

        // Predicted next-horizon ignition probability envelope
        const horizonReach = fInfo.maxRadius + 2.4 * windFactor;
        if (effectiveDist <= horizonReach && dist <= fInfo.maxRadius + 7.5 * windFactor) {
          const prob = clamp(1 - (effectiveDist - fInfo.maxRadius * 0.5) / (horizonReach * 0.95), 0.22, 0.96);
          if (prob > maxPred) maxPred = prob;
        }
      }

      const fuelWeight = cell.vegetation_density * 0.24 * dryFactor;
      const slopeWeight = (cell.slope / 40) * 0.1;
      const risk_score = Number(clamp(fuelWeight + slopeWeight + maxExposure * 0.72, 0.04, 0.98).toFixed(2));
      const risk_category = classifyRiskScore(risk_score);
      const predicted_probability = Number(maxPred.toFixed(2));

      burnableCount += 1;
      riskSum += risk_score;
      if (risk_category === 'critical') criticalCount += 1;
      else if (risk_category === 'high') highRiskCount += 1;

      const sCode = sectorCode(r, c);
      const sEntry = sectorStats.get(sCode) || {
        sector: sCode,
        riskSum: 0,
        count: 0,
        vegSum: 0,
        criticalCells: 0,
      };
      sEntry.riskSum += risk_score;
      sEntry.count += 1;
      sEntry.vegSum += cell.vegetation_density;
      if (risk_category === 'critical') sEntry.criticalCells += 1;
      sectorStats.set(sCode, sEntry);

      return {
        ...cell,
        risk_score,
        risk_category,
        predicted_probability,
      };
    })
  );

  // Build dynamic sector breakdown (top 6 most exposed tactical quadrants)
  const sector_breakdown = Array.from(sectorStats.values())
    .map((s) => {
      const avg = s.count > 0 ? s.riskSum / s.count : 0;
      const boost = s.criticalCells > 12 ? 0.22 : s.criticalCells > 4 ? 0.12 : 0;
      const score = Number(clamp(avg + boost, 0.05, 0.98).toFixed(2));
      return {
        sector: s.sector,
        name: `Tactical Quadrant ${s.sector}`,
        risk_score: score,
        area_ha: s.count,
        primary_fuel:
          s.vegSum / Math.max(1, s.count) > 0.6
            ? 'Dense Conifer'
            : s.vegSum / Math.max(1, s.count) > 0.3
              ? 'Mixed Canopy'
              : 'Sparse Scrub',
        risk_category: classifyRiskScore(score),
      };
    })
    .sort((a, b) => b.risk_score - a.risk_score)
    .slice(0, 6);

  const composite = Number(
    clamp((riskSum / Math.max(1, burnableCount)) * 1.4 + (windSpeed / 95) * 0.25, 0.15, 0.98).toFixed(2)
  );

  const windScore = Number(clamp(windSpeed / 65, 0.2, 1).toFixed(2));
  const humidityScore = Number(clamp((50 - humidity) / 40, 0.15, 1).toFixed(2));

  const riskIntelligence = {
    available: true,
    dataSource: 'demo',
    sector_risk_score: composite,
    risk_category: classifyRiskScore(composite),
    horizon_label: '+20 min',
    updated_at: new Date().toISOString(),
    vulnerable_count: highRiskCount + criticalCount,
    drivers: [
      {
        id: 'wind',
        label: `${degreesToCompass(windDeg)} Wind (${Math.round(windDeg)}°)`,
        value: `${windSpeed} km/h`,
        score: windScore,
        trend: windSpeed >= 40 ? 'rising' : 'steady',
      },
      {
        id: 'humidity',
        label: 'Relative Humidity',
        value: `${humidity}%`,
        score: humidityScore,
        trend: humidity <= 20 ? 'falling' : 'steady',
      },
      {
        id: 'fronts',
        label: 'Active Fire Fronts',
        value: `${fronts.filter((f) => f.burning_cells > 0).length} fronts`,
        score: Number(clamp(fronts.length * 0.28, 0.2, 0.98).toFixed(2)),
        trend: fronts.length > 2 ? 'rising' : 'steady',
      },
      {
        id: 'exposure',
        label: 'High/Critical Cells',
        value: `${highRiskCount + criticalCount} ha`,
        score: Number(clamp((highRiskCount + criticalCount) / 1100, 0.15, 0.98).toFixed(2)),
        trend: windSpeed >= 40 ? 'rising' : 'steady',
      },
    ],
    sector_breakdown,
    adaptation_signals: [
      {
        id: 'SIG-WIND',
        severity: windSpeed >= 45 ? 'critical' : 'warning',
        title: `Active Wind Vector: ${degreesToCompass(windDeg)} @ ${windSpeed} km/h`,
        detail: `Predicted propagation cones realigned downwind (${Math.round(windDeg)}°). Highest vulnerability in Sector ${sector_breakdown[0]?.sector || 'B2'}.`,
        time_label: 'LIVE',
      },
      ...fronts.slice(0, 3).map((f) => ({
        id: `SIG-${f.id}`,
        severity: f.severity === 'critical' ? 'critical' : f.severity === 'high' ? 'warning' : 'info',
        title: `${f.name} (${f.id}) — ${f.burning_cells} burning cells`,
        detail: `Containment at ${f.containment_pct}% in Sector ${f.sector} (center R${f.center_row}, C${f.center_col}).`,
        time_label: f.trend.toUpperCase(),
      })),
    ],
  };

  return { cells: updatedCells, fronts, riskIntelligence };
}

/**
 * Autonomous reallocation engine (DEMO ONLY).
 * - Excludes failed units permanently.
 * - Respects capacity (>0) and cooldown constraints.
 * - Distributes healthy units across ALL active fire fronts, weighting by severity
 *   and minimizing travel distance / ETA.
 */
export function reallocateUnitsAcrossFronts(
  agents,
  fronts,
  { resourceLimitActive = false, cooldownPenaltyMin = 0, failedId = null } = {}
) {
  const activeFronts = fronts.filter((f) => f.burning_cells > 0).length
    ? fronts.filter((f) => f.burning_cells > 0)
    : fronts;

  const healthy = [];
  const nextAgents = [];

  for (const agent of agents) {
    const isNowFailed = agent.id === failedId || agent.status === UNIT_STATUS.FAILED;
    if (isNowFailed) {
      nextAgents.push({
        ...agent,
        status: UNIT_STATUS.FAILED,
        capacity: 0,
        target_position: null,
        assigned_fire_id: null,
        distance_km: 0,
        eta_min: null,
        assigned_task: 'OFFLINE — Unit failure (removed from pool)',
      });
    } else {
      healthy.push({ ...agent });
    }
  }

  // Sort active fronts by severity (burning_cells desc) so largest threats receive priority
  const priorityFronts = [...activeFronts].sort(
    (a, b) => (b.burning_cells ?? 0) - (a.burning_cells ?? 0)
  );
  const frontLoad = new Map(priorityFronts.map((f) => [f.id, 0]));

  let reassignedCount = 0;
  let totalTravelKm = 0;
  let maxEtaMin = 0;

  for (const unit of healthy) {
    const meta = UNIT_TYPE_META[unit.type] || { speedKmh: 20 };
    const prevTarget = unit.assigned_fire_id;
    const cooldown = Math.max(0, (unit.cooldown_min ?? 0) + cooldownPenaltyMin);
    const hasCapacity = (unit.capacity ?? 0) > 10;

    if (!hasCapacity || cooldown >= 15 || priorityFronts.length === 0) {
      const standbyUnit = {
        ...unit,
        status: UNIT_STATUS.RETURNING,
        target_position: null,
        assigned_fire_id: null,
        distance_km: 0,
        eta_min: null,
        cooldown_min: cooldown || 10,
        assigned_task: !hasCapacity
          ? 'Refill / capacity exhausted'
          : `Cooldown hold (${cooldown} min remaining)`,
      };
      nextAgents.push(standbyUnit);
      continue;
    }

    // Score each front by coverage need + travel distance
    let bestFront = priorityFronts[0];
    let bestScore = Infinity;
    let bestDistKm = 0;

    for (const f of priorityFronts) {
      const dCells = Math.hypot(
        (unit.position?.row ?? 0) - f.center_row,
        (unit.position?.col ?? 0) - f.center_col
      );
      const distKm = (dCells * CELL_SIZE_METERS) / 1000;
      const loadPenalty = (frontLoad.get(f.id) ?? 0) * (resourceLimitActive ? 3.4 : 2.6);
      const score = distKm + loadPenalty;
      if (score < bestScore) {
        bestScore = score;
        bestFront = f;
        bestDistKm = distKm;
      }
    }

    frontLoad.set(bestFront.id, (frontLoad.get(bestFront.id) ?? 0) + 1);
    const distKmRounded = Number(bestDistKm.toFixed(2));
    const etaMin = Math.max(1, Math.round((bestDistKm / Math.max(5, meta.speedKmh)) * 60) + Math.round(cooldown * 0.4));

    if (prevTarget !== bestFront.id) reassignedCount += 1;
    totalTravelKm += distKmRounded;
    if (etaMin > maxEtaMin) maxEtaMin = etaMin;

    // Aim just downwind of the front center to flank the head
    const targetPos = {
      row: clamp(bestFront.center_row - 1, 0, GRID_SIZE - 1),
      col: clamp(bestFront.center_col + 1, 0, GRID_SIZE - 1),
    };

    nextAgents.push({
      ...unit,
      status: distKmRounded > 0.6 ? UNIT_STATUS.EN_ROUTE : UNIT_STATUS.ENGAGED,
      target_position: targetPos,
      assigned_fire_id: bestFront.id,
      distance_km: distKmRounded,
      eta_min: etaMin,
      cooldown_min: Math.min(12, cooldown),
      assigned_task: `Reassigned → ${bestFront.name} (${bestFront.id})`,
    });
  }

  // Attach assigned unit count back onto each front summary
  const frontsWithUnits = fronts.map((f) => ({
    ...f,
    assigned_units: nextAgents.filter(
      (a) => a.assigned_fire_id === f.id && a.status !== UNIT_STATUS.FAILED
    ).length,
  }));

  const healthyCount = nextAgents.filter((a) => a.status !== UNIT_STATUS.FAILED).length;
  const failedCount = nextAgents.length - healthyCount;
  const coveredFronts = frontsWithUnits.filter(
    (f) => f.burning_cells > 0 && f.assigned_units > 0
  ).length;
  const activeFrontCount = Math.max(
    1,
    frontsWithUnits.filter((f) => f.burning_cells > 0).length
  );

  return {
    agents: nextAgents,
    fronts: frontsWithUnits,
    reallocationSummary: {
      reassigned_count: reassignedCount,
      healthy_units: healthyCount,
      failed_units: failedCount,
      total_travel_km: Number(totalTravelKm.toFixed(1)),
      max_eta_min: maxEtaMin,
      front_coverage_ratio: `${coveredFronts}/${activeFrontCount}`,
      coverage_pct: Math.round((coveredFronts / activeFrontCount) * 100),
      resource_limit_active: resourceLimitActive,
    },
  };
}

/**
 * Advance the LIVE grid by ONE 10-minute step WITHOUT resetting previously burned cells
 * or accumulated resource consumption. Uses current wind vector & all active fronts.
 */
export function advanceWindShiftStep(currentState) {
  const step = (currentState.current_step ?? 0) + 1;
  const elapsed = (currentState.elapsed_minutes ?? 0) + (currentState.timestep_minutes ?? 10);
  const env = currentState.environment;
  const windVec = windToGridVector(env.wind_direction_deg);
  const windSpeed = env.wind_speed_kmh ?? 28;
  const baseSpread = clamp(0.24 + (windSpeed / 100) * 0.42, 0.22, 0.72);

  // Build lookup of unit suppression strength near cells
  const healthyUnits = (currentState.agents || []).filter(
    (a) => a.status !== UNIT_STATUS.FAILED && (a.capacity ?? 0) > 10
  );
  const suppressionAt = (r, c) => {
    let power = 0;
    for (const u of healthyUnits) {
      const target = u.target_position || u.position;
      if (!target) continue;
      const d = Math.hypot(r - target.row, c - target.col);
      if (d <= 3.5) {
        power += (currentState.resource_limit_active ? 0.16 : 0.26) * Math.max(0.3, (u.capacity ?? 50) / 100);
      }
    }
    return clamp(power, 0, 0.65);
  };

  // Clone grid snapshot for neighbor reads so step evolution is synchronous
  const prevCells = currentState.cells;
  const changed_cells = [];
  const nextCells = prevCells.map((rowArr, r) =>
    rowArr.map((cell, c) => {
      // Previously burned & barriers remain preserved permanently
      if (
        cell.fire_state === FIRE_STATE.BURNED ||
        cell.fire_state === FIRE_STATE.FIREBREAK ||
        isWaterCell(cell)
      ) {
        return cell;
      }

      if (cell.fire_state === FIRE_STATE.BURNING) {
        const supp = suppressionAt(r, c);
        const nextIntensity = Number(
          clamp(cell.fire_intensity + 0.08 - supp * 0.42, 0.05, 1.0).toFixed(2)
        );
        // Burn out after high consumption or heavy suppression
        const shouldBurnOut = nextIntensity <= 0.18 || ((r * 17 + c * 31 + step * 7) % 11 === 0 && cell.fire_intensity >= 0.72);
        if (shouldBurnOut) {
          const updated = {
            ...cell,
            fire_state: FIRE_STATE.BURNED,
            fire_intensity: 0.08,
          };
          changed_cells.push(updated);
          return updated;
        }
        if (nextIntensity !== cell.fire_intensity) {
          const updated = { ...cell, fire_intensity: nextIntensity };
          changed_cells.push(updated);
          return updated;
        }
        return cell;
      }

      // Unburned cell: check burning 8-neighbors biased by CURRENT wind vector
      let igniteScore = 0;
      let sourceFrontId = null;
      for (let dr = -1; dr <= 1; dr += 1) {
        for (let dc = -1; dc <= 1; dc += 1) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr < 0 || nr >= GRID_SIZE || nc < 0 || nc >= GRID_SIZE) continue;
          const nCell = prevCells[nr][nc];
          if (nCell.fire_state !== FIRE_STATE.BURNING) continue;

          // Vector from burning neighbor -> this cell
          const toLen = Math.hypot(-dr, -dc);
          const align = ((-dr) * windVec.dRow + (-dc) * windVec.dCol) / toLen; // +1 downwind
          const directional = align > 0 ? 1 + align * 1.15 : 0.42;
          const score =
            (nCell.fire_intensity ?? 0.6) *
            directional *
            (0.45 + cell.vegetation_density * 0.6) *
            (1 - cell.moisture * 0.5);
          if (score > igniteScore) {
            igniteScore = score;
            sourceFrontId = nCell.fire_front_id || 'FIRE-A';
          }
        }
      }

      const deterministicNoise = Math.sin(r * 12.9898 + c * 78.233 + step * 3.17) * 0.14;
      const threshold = 1.0 - baseSpread + suppressionAt(r, c) * 0.45;
      if (igniteScore + deterministicNoise >= threshold && sourceFrontId) {
        const updated = {
          ...cell,
          fire_state: FIRE_STATE.BURNING,
          fire_intensity: Number(clamp(0.48 + cell.vegetation_density * 0.35, 0.4, 0.92).toFixed(2)),
          fire_front_id: sourceFrontId,
        };
        changed_cells.push(updated);
        return updated;
      }

      return cell;
    })
  );

  // Move healthy units gently toward their assigned target & accumulate consumption
  const burnRate = currentState.resource_limit_active ? 8 : 5;
  const movedAgents = (currentState.agents || []).map((u) => {
    if (u.status === UNIT_STATUS.FAILED) return u;
    const nextCap = Math.max(0, (u.capacity ?? 80) - (u.status === UNIT_STATUS.ENGAGED ? burnRate : 2));
    const nextCooldown = Math.max(0, (u.cooldown_min ?? 0) - 3);
    if (!u.target_position) {
      return { ...u, capacity: nextCap, cooldown_min: nextCooldown };
    }
    const dr = u.target_position.row - u.position.row;
    const dc = u.target_position.col - u.position.col;
    const stepR = dr === 0 ? 0 : Math.sign(dr) * Math.min(Math.abs(dr), 2);
    const stepC = dc === 0 ? 0 : Math.sign(dc) * Math.min(Math.abs(dc), 2);
    const pos = { row: u.position.row + stepR, col: u.position.col + stepC };
    const distKm = Number(((Math.hypot(u.target_position.row - pos.row, u.target_position.col - pos.col) * CELL_SIZE_METERS) / 1000).toFixed(2));
    return {
      ...u,
      position: pos,
      capacity: nextCap,
      cooldown_min: nextCooldown,
      distance_km: distKm,
      status: distKm <= 0.4 ? UNIT_STATUS.ENGAGED : UNIT_STATUS.EN_ROUTE,
    };
  });

  // Update per-front containment incrementally based on unit coverage
  const updatedFrontsBase = (currentState.fire_fronts || []).map((f) => {
    const unitCount = movedAgents.filter(
      (u) => u.assigned_fire_id === f.id && u.status !== UNIT_STATUS.FAILED && u.capacity > 10
    ).length;
    const gain = unitCount > 0 ? Math.min(8, unitCount * (currentState.resource_limit_active ? 1.8 : 2.8)) : -3;
    const windPenalty = windSpeed >= 45 ? 3.5 : windSpeed >= 35 ? 1.5 : 0;
    const containment_pct = Math.round(clamp((f.containment_pct ?? 15) + gain - windPenalty, 4, 98));
    return { ...f, containment_pct };
  });

  const reassessed = reassessRiskAndPrediction(nextCells, updatedFrontsBase, env);
  const overallContainment = computeOverallContainment(reassessed.fronts);
  const resourcesConsumed =
    (currentState.resources_consumed_total ?? 18) +
    healthyUnits.length * (currentState.resource_limit_active ? 3 : 2);

  const stats = computeContractStatistics(
    reassessed.cells,
    { containment_pct: overallContainment },
    movedAgents
  );

  // Also advance projected baseline burned area gently for Original vs Adapted delta
  const baselineBurnedHa = Math.round(
    (currentState.original_strategy?.burned_area_ha ?? stats.burned_area_ha) +
      Math.max(4, Math.round(11 - step * 0.15))
  );

  const nextOriginal = currentState.original_strategy
    ? {
        ...currentState.original_strategy,
        burned_area_ha: baselineBurnedHa,
      }
    : null;

  const hasDisruptions = (currentState.disruption_events?.length ?? 0) > 0;
  const nextAdapted = hasDisruptions
    ? buildStrategyMetrics({
        label: 'Adapted Plan',
        fronts: reassessed.fronts,
        agents: movedAgents,
        stats,
        replanningTimeMs: currentState.last_replanning_ms ?? 142,
        disruptionsCount: currentState.disruption_events.length,
        resourcesConsumed,
        baselineBurnedHa,
        decisions: currentState.adapted_strategy?.decisions || [],
      })
    : null;

  return {
    ...currentState,
    current_step: step,
    elapsed_minutes: elapsed,
    cells: reassessed.cells,
    changed_cells,
    agents: movedAgents,
    fire_fronts: reassessed.fronts,
    active_zones: reassessed.fronts,
    statistics: stats,
    resources_consumed_total: resourcesConsumed,
    risk_intelligence: reassessed.riskIntelligence,
    original_strategy: nextOriginal,
    adapted_strategy: nextAdapted,
    last_merge_count: changed_cells.length,
    update_mode: 'delta',
    dataSource: 'demo',
  };
}

function buildStrategyMetrics({
  label,
  fronts,
  agents,
  stats,
  replanningTimeMs,
  disruptionsCount,
  resourcesConsumed,
  baselineBurnedHa,
  decisions,
}) {
  const healthy = agents.filter((a) => a.status !== UNIT_STATUS.FAILED);
  const failedCount = agents.length - healthy.length;
  const avgCapRemaining = healthy.length
    ? healthy.reduce((s, a) => s + (a.capacity ?? 0), 0) / healthy.length
    : 0;
  const activeFronts = Math.max(1, fronts.filter((f) => f.burning_cells > 0).length);
  const coveredFronts = fronts.filter(
    (f) => f.burning_cells > 0 && healthy.some((a) => a.assigned_fire_id === f.id)
  ).length;

  const additional_burned_ha = Math.max(0, stats.burned_area_ha - (baselineBurnedHa ?? stats.burned_area_ha));
  const resource_utilisation_pct = Math.round(clamp(100 - avgCapRemaining, 10, 99));
  const containment_effectiveness_pct = Math.round(clamp(stats.containment_pct, 0, 100));
  const coordination_score = Math.round(clamp((coveredFronts / activeFronts) * 100, 0, 100));
  const resilience_score = Math.round(
    clamp(
      coordination_score * 0.45 +
        (healthy.length / Math.max(1, agents.length)) * 35 +
        containment_effectiveness_pct * 0.2,
      10,
      98
    )
  );

  return {
    label,
    burned_area_ha: stats.burned_area_ha,
    additional_burned_ha,
    replanning_time_ms: replanningTimeMs,
    resource_utilisation_pct,
    resources_consumed: resourcesConsumed,
    containment_effectiveness_pct,
    coordination_score,
    resilience_score,
    active_fronts: activeFronts,
    covered_fronts: coveredFronts,
    healthy_units: healthy.length,
    failed_units: failedCount,
    disruptions_count: disruptionsCount,
    decisions,
  };
}

/**
 * Trigger an emergency disruption on the LIVE state WITHOUT resetting or losing history.
 */
export function applyDisruptionEvent(currentState, type, options = {}) {
  const startedMs = performance.now();
  let env = { ...currentState.environment };
  let cells = currentState.cells;
  let fronts = [...(currentState.fire_fronts || [])];
  let agents = [...(currentState.agents || [])];
  let resourceLimitActive = Boolean(currentState.resource_limit_active);
  let cooldownPenaltyMin = 0;
  let failedId = null;
  let title = '';
  let detail = '';
  const decisions = [];

  if (type === DISRUPTION_TYPE.WIND_REVERSAL) {
    const oldDir = env.wind_direction_deg;
    const oldLabel = env.wind_direction_label;
    const newDir = (oldDir + 180) % 360;
    const newLabel = degreesToCompass(newDir);
    env = {
      ...env,
      wind_direction_deg: newDir,
      wind_direction_label: newLabel,
      fire_danger_index: clamp((env.fire_danger_index ?? 78) + 8, 0, 100),
      fire_danger_rating: 'critical',
    };
    title = `Sudden Wind Reversal (${oldLabel} → ${newLabel})`;
    detail = `Bearing flipped +180° from ${oldDir}° to ${newDir}°. All prediction cones recalculated without resetting simulation.`;
    decisions.push(`Flipped downwind spread corridor ${oldLabel} → ${newLabel} (${newDir}°).`);
    decisions.push('Prioritized newly exposed upwind flank sectors.');
  } else if (type === DISRUPTION_TYPE.WIND_SURGE) {
    const oldSpeed = env.wind_speed_kmh;
    const newSpeed = clamp(oldSpeed + 22, 10, 95);
    env = {
      ...env,
      wind_speed_kmh: newSpeed,
      humidity_pct: clamp((env.humidity_pct ?? 22) - 4, 8, 60),
      fire_danger_index: clamp((env.fire_danger_index ?? 78) + 12, 0, 100),
      fire_danger_rating: 'critical',
    };
    title = `Wind Speed Surge (${oldSpeed} → ${newSpeed} km/h)`;
    detail = `Extreme gust acceleration detected. Risk scores escalated and containment effectiveness recalculated.`;
    decisions.push(`Wind escalation +${newSpeed - oldSpeed} km/h; elevated aerial & anchor priorities.`);
  } else if (type === DISRUPTION_TYPE.UNIT_FAILURE) {
    const candidates = agents.filter((a) => a.status !== UNIT_STATUS.FAILED);
    const chosen =
      (options.agentId && candidates.find((a) => a.id === options.agentId)) ||
      candidates.find((a) => a.status === UNIT_STATUS.ENGAGED) ||
      candidates[0];

    if (!chosen) {
      return { state: currentState, event: null, error: 'No operational units remain to fail.' };
    }
    failedId = chosen.id;
    title = `Unit Failure: ${chosen.callsign || chosen.id}`;
    detail = `${chosen.callsign || chosen.id} (${chosen.type}) went offline at (R${chosen.position.row}, C${chosen.position.col}). Removed from pool; fleet redistributed.`;
    decisions.push(`Removed ${chosen.callsign || chosen.id} from active roster.`);
    decisions.push('Triggered autonomous reallocation across all active fronts.');
  } else if (type === DISRUPTION_TYPE.SECONDARY_IGNITION) {
    const nextIdx = fronts.length;
    const letter = String.fromCharCode(65 + (nextIdx % 26));
    const newId = `FIRE-${letter}`;
    const presetSpots = [
      { row: 14, col: 18, name: 'West Ridge Spot Fire' },
      { row: 46, col: 16, name: 'South Pine Outbreak' },
      { row: 24, col: 46, name: 'East Basin Jump Fire' },
      { row: 12, col: 42, name: 'North Depot Ember Ignition' },
    ];
    const preset = presetSpots[(nextIdx - 2) % presetSpots.length];
    let targetRow = options.row ?? preset.row;
    let targetCol = options.col ?? preset.col;
    // Avoid spawning on water or already-burning cells
    if (
      targetRow < 0 ||
      targetRow >= GRID_SIZE ||
      targetCol < 0 ||
      targetCol >= GRID_SIZE ||
      isWaterCell(cells[targetRow][targetCol])
    ) {
      targetRow = preset.row;
      targetCol = preset.col;
    }

    const newFront = {
      id: newId,
      shortCode: letter,
      name: options.row !== undefined ? `Spot Fire (${sectorCode(targetRow, targetCol)})` : preset.name,
      color: FIRE_FRONT_PALETTE[nextIdx % FIRE_FRONT_PALETTE.length],
      origin: { row: targetRow, col: targetCol },
      center: { row: targetRow, col: targetCol },
      center_row: targetRow,
      center_col: targetCol,
      sector: sectorCode(targetRow, targetCol),
      containment_pct: 5,
    };
    fronts = [...fronts, newFront];

    cells = cells.map((rowArr, r) =>
      rowArr.map((cell, c) => {
        if (Math.hypot(r - targetRow, c - targetCol) <= 1.4 && !isWaterCell(cell) && cell.fire_state !== FIRE_STATE.FIREBREAK) {
          return {
            ...cell,
            fire_state: FIRE_STATE.BURNING,
            fire_intensity: 0.82,
            fire_front_id: newId,
          };
        }
        return cell;
      })
    );

    title = `Secondary Ignition: ${newId} (R${targetRow}, C${targetCol})`;
    detail = `New simultaneous fire front ignited in Sector ${newFront.sector}. Multi-front reallocation triggered.`;
    decisions.push(`Registered simultaneous fire front ${newId} (${newFront.name}).`);
    decisions.push('Split remaining units to maintain coverage across all active fronts.');
  } else if (type === DISRUPTION_TYPE.RESOURCE_LIMIT) {
    resourceLimitActive = true;
    cooldownPenaltyMin = 6;
    agents = agents.map((a) =>
      a.status === UNIT_STATUS.FAILED
        ? a
        : { ...a, capacity: Math.max(12, Math.round((a.capacity ?? 80) * 0.65)) }
    );
    title = 'Resource Limitation Enforced (−35% Capacity)';
    detail = 'Fleet water/retardant supply throttled by 35% with +6 min dispatch cooldown penalty.';
    decisions.push('Reduced effective capacity by 35% across all healthy units.');
    decisions.push('Applied +6 min cooldown constraint; prioritized high-severity fronts.');
  }

  const reassessed = reassessRiskAndPrediction(cells, fronts, env);
  const { agents: nextAgents, fronts: frontsWithUnits, reallocationSummary } =
    reallocateUnitsAcrossFronts(agents, reassessed.fronts, {
      resourceLimitActive,
      cooldownPenaltyMin,
      failedId,
    });

  const replanningMs = Math.max(18, Math.round((performance.now() - startedMs) * 4 + 92));
  const overallContainment = computeOverallContainment(frontsWithUnits);
  const stats = computeContractStatistics(
    reassessed.cells,
    { containment_pct: overallContainment },
    nextAgents
  );

  const event = {
    id: `EVT-${Date.now()}-${Math.floor(Math.random() * 100)}`,
    type,
    step: currentState.current_step ?? 0,
    elapsed_minutes: currentState.elapsed_minutes ?? 0,
    title,
    detail,
    replanning_ms: replanningMs,
    reassigned_units: reallocationSummary.reassigned_count,
    timestamp_iso: new Date().toISOString(),
  };

  const eventLog = [event, ...(currentState.disruption_events || [])].slice(0, 18);
  const prevDecisions = currentState.adapted_strategy?.decisions || [];
  const mergedDecisions = [...decisions, ...prevDecisions].slice(0, 6);

  const baselineBurnedHa = currentState.original_strategy?.burned_area_ha ?? stats.burned_area_ha;
  const adaptedStrategy = buildStrategyMetrics({
    label: 'Adapted Plan',
    fronts: frontsWithUnits,
    agents: nextAgents,
    stats,
    replanningTimeMs: replanningMs,
    disruptionsCount: eventLog.length,
    resourcesConsumed: currentState.resources_consumed_total ?? 18,
    baselineBurnedHa,
    decisions: mergedDecisions,
  });

  return {
    event,
    error: null,
    state: {
      ...currentState,
      environment: env,
      cells: reassessed.cells,
      agents: nextAgents,
      fire_fronts: frontsWithUnits,
      active_zones: frontsWithUnits,
      statistics: stats,
      resource_limit_active: resourceLimitActive,
      resource_cap_factor: resourceLimitActive ? 0.65 : 1.0,
      reallocation_summary: reallocationSummary,
      risk_intelligence: reassessed.riskIntelligence,
      disruption_events: eventLog,
      last_replanning_ms: replanningMs,
      adapted_strategy: adaptedStrategy,
      dataSource: 'demo',
    },
  };
}
