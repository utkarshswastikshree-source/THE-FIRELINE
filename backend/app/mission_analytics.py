from typing import Any, Dict


def build_mission_analytics(snapshot: Dict[str, Any]) -> dict:
    """Build the v1 analytics response from one detached state snapshot."""
    state = snapshot["state"]
    grid = snapshot["grid"]
    units = snapshot["units"]
    optimization_snapshot = snapshot["optimization"]

    burned_cells = sum(1 for cell in grid if cell.fire_state == "burned")
    burning_cells = sum(1 for cell in grid if cell.fire_state == "burning")
    protected_cells = sum(1 for cell in grid if getattr(cell, "protected_asset", False))
    cell_area_ha = (state.cell_size_meters ** 2) / 10_000

    capacity_units = {unit.capacity_unit for unit in units}
    if len(capacity_units) > 1:
        consumed_capacity = None
        capacity_unit = None
    else:
        consumed_capacity = round(
            sum(unit.run_consumed_capacity for unit in units),
            3,
        )
        capacity_unit = next(iter(capacity_units), None)

    deployed_units = sum(1 for unit in units if unit.status == "deployed")

    durations = optimization_snapshot["replanning_durations_ms"]
    if durations:
        total_replanning_time_ms = round(sum(durations), 3)
        average_replanning_time_ms = round(
            total_replanning_time_ms / len(durations),
            3,
        )
        last_replanning_time_ms = round(durations[-1], 3)
    else:
        total_replanning_time_ms = None
        average_replanning_time_ms = None
        last_replanning_time_ms = None

    # No mapped protected cells means the footprint is unknown/not supplied,
    # not a measured zero-hectare protected zone.
    protected_cells_value = protected_cells if protected_cells > 0 else None
    protected_area_value = (
        round(protected_cells * cell_area_ha, 4)
        if protected_cells > 0
        else None
    )

    return {
        "schema_version": "1.0",
        "simulation_id": state.simulation_id,
        "simulation_status": state.status,
        "current_step": state.current_step,
        "total_steps": state.total_steps,
        "timestep_minutes": state.timestep_minutes,
        "elapsed_minutes": state.elapsed_minutes,
        "fire": {
            "burned_cells": burned_cells,
            "burning_cells": burning_cells,
            "burned_area_ha": round(burned_cells * cell_area_ha, 4),
            "burning_area_ha": round(burning_cells * cell_area_ha, 4),
            "containment_time_minutes": state.containment_time_minutes,
            "containment_percentage": None,
        },
        "resources": {
            "total_units": len(units),
            "deployed_units": deployed_units,
            "consumed_capacity": consumed_capacity,
            "capacity_unit": capacity_unit,
        },
        "movement": {
            "cumulative_distance_m": None,
            "cumulative_travel_time_seconds": None,
        },
        "protection": {
            "protected_cells": protected_cells_value,
            "protected_area_ha": protected_area_value,
        },
        "optimization": {
            "reallocation_count": optimization_snapshot["reallocation_count"],
            "total_replanning_time_ms": total_replanning_time_ms,
            "average_replanning_time_ms": average_replanning_time_ms,
            "last_replanning_time_ms": last_replanning_time_ms,
        },
    }
