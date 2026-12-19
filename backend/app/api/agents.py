
from typing import List

from fastapi import APIRouter, HTTPException

from app.models.agents import (
    AllocationUnit,
    AllocationRequest,
    AllocationResponse,
    SimulationUnit,
    UnitStatusResponse,
    UnitCompletionRequest
)

from app.optimisation.response_optimizer import (
    optimise_allocations
)

from app.simulation.state_manager import simulation_manager


# ----------------------------------
# ROUTER
# ----------------------------------

router = APIRouter(
    prefix="/api/v1",
    tags=["Firefighting Agents"]
)


# ----------------------------------
# REGISTER SIMULATION UNITS
# ----------------------------------

@router.post(
    "/simulations/{simulation_id}/units",
    response_model=List[SimulationUnit],
    status_code=201
)
def register_simulation_units(
    simulation_id: str,
    units: List[AllocationUnit]
):

    try:
        return simulation_manager.register_units(
            simulation_id,
            units
        )

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error)
        )


# ----------------------------------
# GET SIMULATION UNITS
# ----------------------------------

@router.get(
    "/simulations/{simulation_id}/units",
    response_model=List[SimulationUnit]
)
def get_simulation_units(simulation_id: str):

    try:
        return simulation_manager.get_units(simulation_id)

    except ValueError as error:
        raise HTTPException(
            status_code=404,
            detail=str(error)
        )


# ----------------------------------
# ALLOCATE AND APPLY ASSIGNMENTS
# ----------------------------------

@router.post(
    "/agents/allocate",
    response_model=AllocationResponse
)
def allocate_agents(
    request: AllocationRequest
) -> AllocationResponse:

    try:

        simulation_manager.get_simulation(
            request.simulation_id
        )

        persistent_units = simulation_manager.get_units(
            request.simulation_id
        )

        if not persistent_units:

            persistent_units = simulation_manager.register_units(
                request.simulation_id,
                request.units
            )

        persistent_ids = {
            unit.unit_id for unit in persistent_units
        }

        request_ids = {
            unit.unit_id for unit in request.units
        }

        if persistent_ids != request_ids:
            raise ValueError(
                "Request unit IDs do not match registered simulation units"
            )

        optimizer_units = [
            AllocationUnit.model_validate(
                unit.model_dump(
                    include=set(AllocationUnit.model_fields.keys())
                )
            ).model_dump()
            for unit in persistent_units
        ]

        predictions = [
            prediction.model_dump()
            for prediction in request.predictions
        ]

        resource_demands = [
            demand.model_dump()
            for demand in request.resource_demands
        ]

        constraints = (
            request.constraints.model_dump()
            if request.constraints is not None
            else None
        )

        result = optimise_allocations(
            simulation_id=request.simulation_id,
            predictions=predictions,
            units=optimizer_units,
            resource_demands=resource_demands,
            constraints=constraints
        )

        allocation_response = AllocationResponse.model_validate(
            result
        )

        simulation_manager.apply_allocations(
            request.simulation_id,
            allocation_response.assignments
        )

        return allocation_response

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error)
        )


# ----------------------------------
# MARK UNIT FAILED
# ----------------------------------

@router.post(
    "/simulations/{simulation_id}/units/{unit_id}/fail",
    response_model=UnitStatusResponse
)
def fail_simulation_unit(
    simulation_id: str,
    unit_id: str
):

    try:

        unit = simulation_manager.mark_unit_failed(
            simulation_id,
            unit_id
        )

        return UnitStatusResponse(
            simulation_id=simulation_id,
            unit=unit,
            message="Unit marked as failed"
        )

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error)
        )


# ----------------------------------
# COMPLETE UNIT ASSIGNMENT
# ----------------------------------

@router.post(
    "/simulations/{simulation_id}/units/{unit_id}/complete",
    response_model=UnitStatusResponse
)
def complete_unit_assignment(
    simulation_id: str,
    unit_id: str,
    request: UnitCompletionRequest
):

    try:

        unit = simulation_manager.complete_unit_assignment(
            simulation_id,
            unit_id,
            request.consumed_capacity
        )

        return UnitStatusResponse(
            simulation_id=simulation_id,
            unit=unit,
            message="Assignment completed and resource consumption recorded"
        )

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error)
        )


# ----------------------------------
# RETURN UNIT TO AVAILABLE
# ----------------------------------

@router.post(
    "/simulations/{simulation_id}/units/{unit_id}/available",
    response_model=UnitStatusResponse
)
def make_unit_available(
    simulation_id: str,
    unit_id: str
):

    try:

        unit = simulation_manager.mark_unit_available(
            simulation_id,
            unit_id
        )

        return UnitStatusResponse(
            simulation_id=simulation_id,
            unit=unit,
            message="Unit is now available for allocation"
        )

    except ValueError as error:
        raise HTTPException(
            status_code=409,
            detail=str(error)
        )
