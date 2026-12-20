from fastapi import APIRouter, HTTPException
from pydantic import ValidationError

from app.models.prediction import (
    PredictionRequest,
    PredictionResponse
)

from app.prediction.risk_predictor import (
    generate_prediction_response
)

from app.simulation.state_manager import simulation_manager
from app.optimisation.resource_demand_generator import generate_resource_demands
from app.optimisation.resource_demand_policy import DEFAULT_RESOURCE_DEMAND_POLICY


router = APIRouter(
    prefix="/api/v1",
    tags=["Predictions"]
)


@router.post(
    "/predictions",
    response_model=PredictionResponse,
    responses={
        404: {"description": "Simulation not found"},
        409: {"description": "Simulation changed while prediction was running"},
        422: {"description": "Invalid prediction request or prediction output"}
    }
)
def create_prediction(
    request: PredictionRequest
) -> PredictionResponse:
    # Capture the exact simulation snapshot used by this prediction.
    try:
        state = simulation_manager.get_simulation(request.simulation_id)
    except ValueError as error:
        raise HTTPException(status_code=404, detail=str(error))

    snapshot_timestep = state.current_step
    snapshot_grid_version = state.grid_version

    # Predictions must describe the current server-owned simulation state,
    # not an arbitrary or stale grid supplied by a client.
    weather_data = state.environment.model_dump()
    if request.weather.model_dump() != weather_data:
        raise HTTPException(
            status_code=409,
            detail="Prediction weather does not match the current simulation environment"
        )

    current_grid = simulation_manager.grids[request.simulation_id]
    cell_data = [
        {
            "row": cell.row,
            "col": cell.col,
            "vegetation_density": cell.vegetation_density,
            "moisture": cell.moisture,
            "fire_intensity": cell.fire_intensity,
        }
        for cell in current_grid
    ]

    submitted_cells = [cell.model_dump() for cell in request.cells]
    submitted_by_coordinate = {
        (cell["row"], cell["col"]): cell
        for cell in submitted_cells
    }
    current_by_coordinate = {
        (cell["row"], cell["col"]): cell
        for cell in cell_data
    }
    if (
        len(submitted_by_coordinate) != len(submitted_cells)
        or submitted_by_coordinate != current_by_coordinate
    ):
        raise HTTPException(
            status_code=409,
            detail="Prediction cells do not match the current simulation grid"
        )

    try:
        result = generate_prediction_response(
            simulation_id=request.simulation_id,
            weather=weather_data,
            cells=cell_data
        )
        result["timestep"] = snapshot_timestep
        result["grid_version"] = snapshot_grid_version
        response = PredictionResponse.model_validate(result)
    except (ValueError, ValidationError) as error:
        raise HTTPException(status_code=422, detail=str(error))

    # Derive resource demands from the same cell/prediction snapshot.
    try:
        resource_demands = generate_resource_demands(
            cells=cell_data,
            predictions=[prediction.model_dump() for prediction in response.predictions],
            policy=DEFAULT_RESOURCE_DEMAND_POLICY
        )
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))

    # Store both outputs against the same versioned simulation snapshot.
    try:
        simulation_manager.store_predictions(
            request.simulation_id,
            [prediction.model_dump() for prediction in response.predictions],
            timestep=snapshot_timestep,
            grid_version=snapshot_grid_version
        )
        simulation_manager.store_resource_demands(
            request.simulation_id,
            resource_demands,
            timestep=snapshot_timestep,
            grid_version=snapshot_grid_version
        )
    except ValueError as error:
        raise HTTPException(status_code=409, detail=str(error))

    return response
