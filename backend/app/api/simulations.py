
from typing import List, Optional, Literal
from uuid import uuid4

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.models.environment import GridCell
from app.models.simulation import (
    SimulationState,
    WeatherConditions
)
from app.simulation.state_manager import simulation_manager
from app.simulation.engine import simulation_engine
from app.simulation.fire_fronts import derive_active_fire_fronts
from app.models.mission_analytics import MissionAnalyticsResponse
from app.mission_analytics import build_mission_analytics


router = APIRouter(
    prefix="/api/v1/simulations",
    tags=["Simulations"]
)


# ----------------------------------
# REQUEST MODEL
# ----------------------------------

class SimulationCreateRequest(BaseModel):

    simulation_id: Optional[str] = None

    weather: WeatherConditions

    grid: List[GridCell]

    total_steps: Optional[int] = Field(
        default=None,
        gt=0
    )


class EmergencyEventRequest(BaseModel):
    type: Literal[
        "wind_reversal",
        "wind_surge",
        "unit_failure",
        "secondary_ignition",
        "resource_limit",
    ]
    unit_id: Optional[str] = None
    row: Optional[int] = Field(default=None, ge=0, le=63)
    col: Optional[int] = Field(default=None, ge=0, le=63)


# ----------------------------------
# RESPONSE MODEL
# ----------------------------------

class SimulationResponse(SimulationState):

    grid: List[GridCell]
    active_zones: List[dict] = Field(default_factory=list)


# ----------------------------------
# RESPONSE HELPER
# ----------------------------------

def build_response(simulation_id: str):

    state = simulation_manager.get_simulation(simulation_id)

    grid = simulation_manager.grids[simulation_id]
    active_zones = derive_active_fire_fronts(grid)
    state.statistics.active_fire_zones = len(active_zones)
    return SimulationResponse(
        **state.model_dump(),
        grid=grid,
        active_zones=active_zones,
    )


# ----------------------------------
# CREATE SIMULATION
# ----------------------------------

@router.post(
    "",
    response_model=SimulationResponse,
    status_code=201
)
def create_simulation(request: SimulationCreateRequest):

    simulation_id = request.simulation_id or str(uuid4())

    try:
        state = simulation_manager.create_simulation(
            simulation_id=simulation_id,
            grid=request.grid,
            weather=request.weather,
            total_steps=request.total_steps
        )

        return SimulationResponse(
            **state.model_dump(),
            grid=simulation_manager.grids[simulation_id]
        )

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error)
        )


# ----------------------------------
# GET SIMULATION STATE
# ----------------------------------

@router.get(
    "/{simulation_id}",
    response_model=SimulationResponse
)
def get_simulation(simulation_id: str):

    try:
        return build_response(simulation_id)

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )


# ----------------------------------
# START SIMULATION
# ----------------------------------

@router.post(
    "/{simulation_id}/start",
    response_model=SimulationResponse
)
def start_simulation(simulation_id: str):

    try:
        simulation_manager.start_simulation(simulation_id)
        return build_response(simulation_id)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ----------------------------------
# ADVANCE SIMULATION STEP
# ----------------------------------

@router.post(
    "/{simulation_id}/step"
)
def advance_simulation_step(simulation_id: str):

    try:
        step_result = simulation_engine.advance_step(
            simulation_id
        )

        # Step responses are delta-only. The complete grid is returned by
        # create/get/reset endpoints, not redundantly on every timestep.
        state = simulation_manager.get_simulation(simulation_id)
        return {
            "step": step_result,
            "simulation": {
                **state.model_dump(),
                "update_mode": "delta",
                "active_zones": step_result["active_zones"],
            }
        }

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ----------------------------------
# PAUSE SIMULATION
# ----------------------------------

@router.post(
    "/{simulation_id}/pause",
    response_model=SimulationResponse
)
def pause_simulation(simulation_id: str):

    try:
        simulation_manager.pause_simulation(simulation_id)
        return build_response(simulation_id)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ----------------------------------
# RESUME SIMULATION
# ----------------------------------

@router.post(
    "/{simulation_id}/resume",
    response_model=SimulationResponse
)
def resume_simulation(simulation_id: str):

    try:
        simulation_manager.resume_simulation(simulation_id)
        return build_response(simulation_id)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )


# ----------------------------------
# RESET SIMULATION
# ----------------------------------

@router.post(
    "/{simulation_id}/reset",
    response_model=SimulationResponse
)
def reset_simulation(simulation_id: str):

    try:
        simulation_manager.reset_simulation(simulation_id)
        return build_response(simulation_id)

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )


# ----------------------------------
# UPDATE WEATHER
# ----------------------------------

@router.patch(
    "/{simulation_id}/weather",
    response_model=SimulationResponse
)
def update_weather(
    simulation_id: str,
    weather: WeatherConditions
):

    try:
        simulation_manager.update_weather(
            simulation_id,
            weather
        )

        return build_response(simulation_id)

    except ValueError as error:
        raise HTTPException(
            status_code=400,
            detail=str(error)
        )

# M3: Read-only latest resource-demand snapshot.
@router.get("/{simulation_id}/resource-demands")
def get_simulation_resource_demands(simulation_id: str):
    """Return the latest resource-demand snapshot if it matches current state."""
    try:
        state = simulation_manager.get_simulation(simulation_id)
        snapshot = simulation_manager.get_resource_demands(simulation_id)

        demands = snapshot["resource_demands"]
        timestep = snapshot["timestep"]
        grid_version = snapshot["grid_version"]

        if timestep is None or grid_version is None:
            raise HTTPException(
                status_code=409,
                detail="Resource-demand snapshot is missing version metadata"
            )

        if timestep != state.current_step:
            raise HTTPException(
                status_code=409,
                detail="Resource-demand snapshot has a stale timestep"
            )

        if grid_version != state.grid_version:
            raise HTTPException(
                status_code=409,
                detail="Resource-demand snapshot has a stale grid version"
            )

        return {
            "simulation_id": simulation_id,
            "timestep": timestep,
            "grid_version": grid_version,
            "version": snapshot["version"],
            "resource_demands": demands
        }

    except HTTPException:
        raise
    except (KeyError, ValueError):
        raise HTTPException(
            status_code=404,
            detail="Simulation or resource-demand snapshot not found"
        )

# Emergency disruption events. Mutations are applied to the live backend state.
@router.post("/{simulation_id}/events")
def apply_emergency_event(simulation_id: str, request: EmergencyEventRequest):
    try:
        state = simulation_manager.get_simulation(simulation_id)
        if state.status != "running":
            raise ValueError("Emergency events require a running simulation")

        event_data = {"type": request.type}
        if request.type == "wind_reversal":
            weather = state.environment.model_copy(update={
                "wind_direction": (state.environment.wind_direction + 180) % 360
            })
            simulation_manager.update_weather(simulation_id, weather)
            event_data["wind_direction"] = weather.wind_direction
        elif request.type == "wind_surge":
            weather = state.environment.model_copy(update={
                "wind_speed": min(95, state.environment.wind_speed + 22),
                "humidity": max(8, state.environment.humidity - 4),
            })
            simulation_manager.update_weather(simulation_id, weather)
            event_data["wind_speed"] = weather.wind_speed
            event_data["humidity"] = weather.humidity
        elif request.type == "secondary_ignition":
            # Match the demo controller's deterministic fallback locations when
            # the operator has not selected a grid cell in the live UI.
            ignition_candidates = (
                [(request.row, request.col)]
                if request.row is not None and request.col is not None
                else [(14, 18), (46, 16), (24, 46), (12, 42)]
            )
            ignition_result = None
            last_ignition_error = None
            for ignition_row, ignition_col in ignition_candidates:
                try:
                    ignition_result = simulation_manager.apply_secondary_ignition(
                        simulation_id, ignition_row, ignition_col
                    )
                    event_data.update({
                        "row": ignition_row,
                        "col": ignition_col,
                        **ignition_result,
                    })
                    break
                except ValueError as ignition_error:
                    last_ignition_error = ignition_error
            if ignition_result is None:
                raise ValueError(
                    str(last_ignition_error)
                    if last_ignition_error
                    else "No eligible secondary ignition location is available"
                )
        elif request.type == "resource_limit":
            event_data.update(simulation_manager.apply_resource_limit(
                simulation_id, factor=0.65
            ))
        elif request.type == "unit_failure":
            if not request.unit_id:
                raise ValueError("Unit failure requires unit_id")
            failed = simulation_manager.mark_unit_failed(
                simulation_id, request.unit_id
            )
            event_data["unit"] = failed.model_dump()

        return {
            "simulation": build_response(simulation_id),
            "event": event_data,
            "reallocation_performed": False,
            "message": (
                "Event applied. Re-run prediction and allocation against the "
                "new state before dispatching resources."
            ),
        }
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error))


# M3: Read-only Mission Analytics v1 endpoint.
@router.get(
    "/{simulation_id}/analytics",
    response_model=MissionAnalyticsResponse
)
def get_simulation_analytics(simulation_id: str) -> MissionAnalyticsResponse:
    """Return observed simulation, fire, resource and optimization metrics."""
    try:
        snapshot = simulation_manager.get_analytics_snapshot(simulation_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))

    return MissionAnalyticsResponse.model_validate(
        build_mission_analytics(snapshot)
    )

