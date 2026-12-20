"""Read-only, snapshot-consistent response strategy comparison.

This endpoint compares dispatch/allocation performance only. It does not
simulate suppression effects, fire growth counterfactuals or containment.
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from typing import List, Literal, Optional

from app.optimisation.response_optimizer import (
    optimise_allocations,
    find_shortest_path,
)
from app.simulation.state_manager import simulation_manager
from app.simulation.counterfactual import simulate_counterfactual


router = APIRouter(prefix="/api/v1/scenarios", tags=["Scenario Comparison"])
ScenarioId = Literal["baseline", "manual", "optimised"]


class ScenarioCompareRequest(BaseModel):
    simulation_id: str
    scenarios: List[ScenarioId] = Field(
        default_factory=lambda: ["baseline", "manual", "optimised"],
        min_length=1,
    )


def _scenario_result(scenario_id, name, description, assignments, unassigned, units, fire_outcome, extra_notes=None):
    distance_m = sum(item["estimated_travel_distance_m"] for item in assignments)
    allocated = sum(item["allocated_capacity"] for item in assignments)
    units_by_id = {unit["unit_id"]: unit for unit in units}
    water_used_liters = sum(
        item["allocated_capacity"] for item in assignments
        if item["capacity_unit"] == "litres"
    )
    retardant_drops = sum(
        item["allocated_capacity"] for item in assignments
        if "air" in units_by_id.get(item["unit_id"], {}).get("unit_type", "").lower()
        and item["capacity_unit"] == "drops"
    )
    return {
        "id": scenario_id,
        "name": name,
        "strategyTag": {
            "baseline": "No dispatch",
            "manual": "Nearest suitable unit",
            "optimised": "Constraint-aware optimiser",
        }[scenario_id],
        "description": description,
        "burned_area_ha": fire_outcome["burned_area_ha"],
        "protected_area_ha": fire_outcome["protected_area_ha"],
        "containment_time_min": fire_outcome["containment_time_min"],
        "final_containment_pct": fire_outcome["final_containment_pct"],
        "resources_consumed": round(allocated, 2),
        "travel_distance_km": round(distance_m / 1000, 3),
        "water_used_liters": round(water_used_liters, 2) if any(item["capacity_unit"] == "litres" for item in assignments) else None,
        "units_deployed": len({item["unit_id"] for item in assignments}),
        "retardant_drops": int(retardant_drops) if any(
            "air" in units_by_id.get(item["unit_id"], {}).get("unit_type", "").lower()
            and item["capacity_unit"] == "drops" for item in assignments
        ) else None,
        "firebreak_length_km": fire_outcome["firebreak_length_km"],
        "assignments": assignments,
        "unassigned_targets": unassigned,
        "summary": {
            "available_units_considered": sum(1 for unit in units if unit["status"] == "available"),
            "ineligible_units": sum(1 for unit in units if unit["status"] != "available"),
            "units_deployed": len({item["unit_id"] for item in assignments}),
            "assigned_targets": len(assignments),
            "unassigned_targets": len(unassigned),
            "total_estimated_travel_distance_m": round(distance_m, 2),
            "total_allocated_capacity": round(allocated, 2),
            "capacity_unit": units[0]["capacity_unit"] if units else None,
        },
        "timeline": fire_outcome["timeline"],
        "fire_model": fire_outcome["model"],
        "keyNotes": (extra_notes or []) + [
            "Fire outcomes are deterministic counterfactual estimates from the simplified cellular suppression model; parameters are not field-calibrated.",
            "Protected area is measured only where input grid cells are explicitly marked protected_asset=true; an unmarked grid reports it as unavailable.",
            "Final containment is binary: 100% when no burning cells remain at the end of the model horizon, otherwise 0%.",
            "Firebreak length counts existing firebreak cells; this model does not construct new firebreaks.",
            "Water discharged is reported only when assignment capacity is explicitly expressed in litres; capacity_points are not converted to litres.",
            "Retardant drops are counted only for aerial units whose allocation capacity is explicitly expressed in drops."
        ],
        "dataSource": "backend",
    }


def _manual_dispatch(simulation_id, predictions, units, demands):
    demand_map = {(item["row"], item["col"]): item for item in demands}
    available = [unit for unit in units if unit["status"] == "available"]
    available.sort(key=lambda unit: unit["unit_id"])
    targets = sorted(
        [item for item in predictions if item["risk_category"] in ("critical", "high")],
        key=lambda item: (0 if item["risk_category"] == "critical" else 1, -item["risk_score"], item["row"], item["col"]),
    )
    assignments, unassigned = [], []
    used = set()
    for target in targets:
        key = (target["row"], target["col"])
        demand = demand_map.get(key)
        if demand is None:
            unassigned.append({
                "target": {"row": key[0], "col": key[1]},
                "risk_category": target["risk_category"],
                "required_capacity": None,
                "capacity_unit": None,
                "reason": "Resource demand not provided",
            })
            continue
        candidates = []
        for unit in available:
            if unit["unit_id"] in used:
                continue
            if unit["capacity_unit"] != demand["capacity_unit"] or unit["available_capacity"] < demand["required_capacity"]:
                continue
            distance = find_shortest_path(unit["position"], {"row": key[0], "col": key[1]}, [])
            if distance is not None:
                candidates.append((distance, unit["unit_id"], unit))
        if not candidates:
            unassigned.append({
                "target": {"row": key[0], "col": key[1]},
                "risk_category": target["risk_category"],
                "required_capacity": demand["required_capacity"],
                "capacity_unit": demand["capacity_unit"],
                "reason": "No available unit meets capacity and route constraints",
            })
            continue
        distance, _, unit = min(candidates, key=lambda candidate: (candidate[0], candidate[1]))
        used.add(unit["unit_id"])
        assignments.append({
            "unit_id": unit["unit_id"],
            "target": {"row": key[0], "col": key[1]},
            "allocation_status": "assigned",
            "estimated_travel_distance_m": distance,
            "estimated_travel_time_seconds": round(distance / unit["speed_mps"], 2),
            "allocated_capacity": demand["required_capacity"],
            "capacity_unit": demand["capacity_unit"],
        })
    return assignments, unassigned


@router.post("/compare")
def compare_scenarios(request: ScenarioCompareRequest):
    try:
        scenario_snapshot = simulation_manager.get_counterfactual_snapshot(request.simulation_id)
        snapshot = scenario_snapshot["allocation"]
        units = [
            unit.model_dump()
            for unit in scenario_snapshot["units"]
        ]
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error))

    predictions = snapshot["predictions"]
    demands = snapshot["resource_demands"]
    results = []

    for scenario_id in request.scenarios:
        if scenario_id == "baseline":
            results.append(_scenario_result(
                "baseline",
                "Baseline (No Intervention)",
                "No units dispatched; fire spread is simulated without suppression.",
                [],
                [],
                units,
                simulate_counterfactual(
                    scenario_snapshot["grid"],
                    scenario_snapshot["weather"],
                    scenario_snapshot["timestep_minutes"],
                    [],
                ),
                ["Reference case: no units are dispatched; fire spreads without suppression."],
            ))
        elif scenario_id == "manual":
            assignments, unassigned = _manual_dispatch(
                request.simulation_id, predictions, units, demands
            )
            results.append(_scenario_result(
                "manual",
                "Manual Dispatch Plan",
                "Greedy nearest-suitable-unit dispatch to highest-risk targets.",
                assignments,
                unassigned,
                units,
                simulate_counterfactual(
                    scenario_snapshot["grid"],
                    scenario_snapshot["weather"],
                    scenario_snapshot["timestep_minutes"],
                    assignments,
                ),
                ["Targets are prioritised by risk; the nearest eligible available unit is assigned first."],
            ))
        elif scenario_id == "optimised":
            try:
                allocation = optimise_allocations(
                    simulation_id=request.simulation_id,
                    predictions=predictions,
                    units=units,
                    resource_demands=demands,
                    constraints=None,
                )
            except ValueError as error:
                raise HTTPException(status_code=409, detail=str(error))
            results.append(_scenario_result(
                "optimised",
                "Optimised Adaptive Strategy",
                "Constraint-aware optimiser minimising eligible unit travel time.",
                allocation["assignments"],
                allocation["unassigned_targets"],
                units,
                simulate_counterfactual(
                    scenario_snapshot["grid"],
                    scenario_snapshot["weather"],
                    scenario_snapshot["timestep_minutes"],
                    allocation["assignments"],
                ),
                ["Uses the backend optimiser with route distance, unit status and capacity constraints."],
            ))

    # Report the eligibility picture so a zero-assignment result is
    # explainable instead of looking like a silently failed comparison.
    eligible_units = sum(1 for unit in units if unit["status"] == "available")
    priority_targets = sum(
        1 for item in predictions if item["risk_category"] in ("critical", "high")
    )
    demand_targets = len(demands)

    return {
        "simulation_id": request.simulation_id,
        "timestep": snapshot["timestep"],
        "grid_version": snapshot["grid_version"],
        "scenarios": results,
        "comparison_scope": "dispatch_allocation_and_simplified_counterfactual_fire_spread",
        "fire_model": {
            "name": "deterministic_cellular_suppression_v1",
            "calibration": "uncalibrated_planning_assumption",
            "warning": "Counterfactual estimates are for comparative planning only, not operational fire predictions.",
        },
        "fleet_diagnostics": {
            "registered_units": len(units),
            "eligible_available_units": eligible_units,
            "ineligible_units": len(units) - eligible_units,
            "high_or_critical_targets": priority_targets,
            "resource_demand_targets": demand_targets,
        },
        "unsupported_metrics": [
            "water_used_liters",
            "retardant_drops",
        ],
    }
