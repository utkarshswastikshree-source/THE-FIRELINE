
from typing import List, Optional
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


# ----------------------------------
# RESPONSE MODEL
# ----------------------------------

class SimulationResponse(SimulationState):

    grid: List[GridCell]


# ----------------------------------
# RESPONSE HELPER
# ----------------------------------

def build_response(simulation_id: str):

    state = simulation_manager.get_simulation(simulation_id)

    return SimulationResponse(
        **state.model_dump(),
        grid=simulation_manager.grids[simulation_id]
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

        return {
            "step": step_result,
            "simulation": build_response(simulation_id)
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

