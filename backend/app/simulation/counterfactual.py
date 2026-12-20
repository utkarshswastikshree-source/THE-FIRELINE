"""Deterministic, simplified counterfactual wildfire response simulator.

This is a planning model, not a calibrated operational fire-behaviour model.
All scenarios start from the same immutable grid/weather snapshot. Suppression
parameters are explicit assumptions and must be calibrated against field data
before operational use.
"""
from copy import deepcopy
from math import hypot, radians, cos, sin


CELL_SIZE_M = 100.0
CELL_AREA_HA = 1.0
DEFAULT_HORIZON_STEPS = 18
SUPPRESSION_BUDGET_PER_UNIT_STEP = 10.0
SUPPRESSION_INTENSITY_REDUCTION_PER_BUDGET = 0.12
SUPPRESSION_RADIUS_CELLS = 1.5


def _as_dict(cell):
    return cell.model_dump() if hasattr(cell, "model_dump") else dict(cell)


def _spread_score(target, neighbour, weather, dr, dc):
    distance = hypot(dr, dc)
    angle = radians(weather["wind_direction"])
    wind_row, wind_col = -cos(angle), sin(angle)
    wind_factor = min(weather["wind_speed"] / 30.0, 1.0)
    alignment = (-dr * wind_row - dc * wind_col) / distance
    directional = max(0.25, 1.0 + alignment * wind_factor)
    fuel = 0.4 + target["vegetation_density"] * 0.6
    moisture = 1.0 - target["moisture"] * 0.7
    weather_factor = 1.0 + min(max(weather["temperature"], 0), 50) / 100 + wind_factor * 0.4
    slope = 1.0 + min(target["slope_degrees"], 45) / 90
    rain = 1.0 / (1.0 + weather["precipitation"] * 0.15)
    return neighbour["fire_intensity"] * directional * fuel * moisture * weather_factor * slope * rain / distance


def simulate_counterfactual(grid, weather, timestep_minutes, assignments, horizon_steps=DEFAULT_HORIZON_STEPS):
    """Run one scenario without mutating the live simulation snapshot."""
    cells = [_as_dict(cell) for cell in deepcopy(grid)]
    if len(cells) != 4096:
        raise ValueError("Counterfactual simulation requires a complete 64x64 grid")
    cell_map = {(cell["row"], cell["col"]): cell for cell in cells}
    if len(cell_map) != 4096:
        raise ValueError("Counterfactual grid contains duplicate coordinates")

    units = []
    for assignment in assignments:
        units.append({
            "target": (assignment["target"]["row"], assignment["target"]["col"]),
            "budget": float(assignment["allocated_capacity"]),
            "unit_id": assignment["unit_id"],
        })

    burned = sum(1 for cell in cells if cell["fire_state"] == "burned")
    protected_cells = sum(1 for cell in cells if cell.get("protected_asset", False))
    firebreak_cells = sum(1 for cell in cells if cell["fire_state"] == "firebreak")
    initial_burning = sum(1 for cell in cells if cell["fire_state"] == "burning")
    timeline = [{"minute": 0, "burned_ha": round(burned * CELL_AREA_HA, 2)}]
    containment_time = 0 if initial_burning == 0 and burned > 0 else None
    completed_steps = 0

    for step in range(1, horizon_steps + 1):
        current_burning = [c for c in cells if c["fire_state"] == "burning"]
        if not current_burning:
            break

        # Suppression budget is consumed only by units with remaining capacity.
        # The same assignment is applied each timestep until its budget is spent.
        suppression_by_cell = {}
        for unit in units:
            if unit["budget"] <= 0:
                continue
            spend = min(SUPPRESSION_BUDGET_PER_UNIT_STEP, unit["budget"])
            unit["budget"] -= spend
            strength = min(0.85, spend * SUPPRESSION_INTENSITY_REDUCTION_PER_BUDGET)
            tr, tc = unit["target"]
            for cell in current_burning:
                distance = hypot(cell["row"] - tr, cell["col"] - tc)
                if distance <= SUPPRESSION_RADIUS_CELLS:
                    key = (cell["row"], cell["col"])
                    suppression_by_cell[key] = min(
                        0.95, suppression_by_cell.get(key, 0.0) + strength
                    )

        # Calculate spread synchronously from the current burning front, with
        # suppression reducing the intensity available to ignite neighbours.
        next_cells = { (c["row"], c["col"]): dict(c) for c in cells }
        burning_intensity = {}
        for cell in current_burning:
            key = (cell["row"], cell["col"])
            reduction = suppression_by_cell.get(key, 0.0)
            remaining = cell["fire_intensity"] * (1.0 - reduction)
            burning_intensity[key] = remaining
            if remaining < 0.18 and reduction > 0:
                next_cells[key]["fire_state"] = "unburned"
                next_cells[key]["fire_intensity"] = 0.0
            else:
                next_cells[key]["fire_state"] = "burned"
                next_cells[key]["fire_intensity"] = 0.0

        for target in cells:
            key = (target["row"], target["col"])
            if target["fire_state"] != "unburned":
                continue
            best = 0.0
            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):
                    if dr == 0 and dc == 0:
                        continue
                    neighbour = cell_map.get((target["row"] + dr, target["col"] + dc))
                    if neighbour is None or neighbour["fire_state"] != "burning":
                        continue
                    source_intensity = burning_intensity.get(
                        (neighbour["row"], neighbour["col"]), neighbour["fire_intensity"]
                    )
                    if source_intensity <= 0:
                        continue
                    source = dict(neighbour)
                    source["fire_intensity"] = source_intensity
                    best = max(best, _spread_score(target, source, weather, dr, dc))

            # A unit's operational footprint also reduces ignition pressure
            # in the immediate response area, representing active line work.
            pressure_reduction = 0.0
            for unit in units:
                if unit["budget"] <= 0:
                    continue
                if hypot(target["row"] - unit["target"][0], target["col"] - unit["target"][1]) <= SUPPRESSION_RADIUS_CELLS:
                    pressure_reduction = max(pressure_reduction, 0.35)
            best *= (1.0 - pressure_reduction)
            if best >= 0.65:
                next_cells[key]["fire_state"] = "burning"
                next_cells[key]["fire_intensity"] = min(1.0, max(0.4, best))

        cells = list(next_cells.values())
        cell_map = {(c["row"], c["col"]): c for c in cells}
        burned = sum(1 for c in cells if c["fire_state"] == "burned")
        burning = sum(1 for c in cells if c["fire_state"] == "burning")
        completed_steps = step
        timeline.append({
            "minute": step * timestep_minutes,
            "burned_ha": round(burned * CELL_AREA_HA, 2),
        })
        if burning == 0:
            containment_time = step * timestep_minutes
            break

    final_burning = sum(1 for c in cells if c["fire_state"] == "burning")
    total_burned_ha = round(burned * CELL_AREA_HA, 2)
    protected_area_ha = round(protected_cells * CELL_AREA_HA, 2)
    firebreak_length_km = round(firebreak_cells * CELL_SIZE_M / 1000.0, 3)
    final_containment_pct = 100.0 if final_burning == 0 else 0.0
    return {
        "burned_area_ha": total_burned_ha,
        "protected_area_ha": protected_area_ha if protected_cells else None,
        "protected_cells": protected_cells,
        "final_containment_pct": final_containment_pct,
        "firebreak_length_km": firebreak_length_km,
        "containment_time_min": containment_time,
        "final_burning_cells": final_burning,
        "final_burned_cells": burned,
        "initial_burning_cells": initial_burning,
        "timeline": timeline,
        "simulated_steps": completed_steps,
        "horizon_minutes": horizon_steps * timestep_minutes,
        "model": {
            "name": "deterministic_cellular_suppression_v1",
            "calibration": "uncalibrated_planning_assumption",
            "cell_size_m": CELL_SIZE_M,
            "suppression_radius_cells": SUPPRESSION_RADIUS_CELLS,
            "suppression_budget_per_unit_step": SUPPRESSION_BUDGET_PER_UNIT_STEP,
            "suppression_intensity_reduction_per_budget": SUPPRESSION_INTENSITY_REDUCTION_PER_BUDGET,
        },
    }
