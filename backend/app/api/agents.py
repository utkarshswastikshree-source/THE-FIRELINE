
import time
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


def _optimise_and_record_duration(**optimizer_args):
    """Run one optimizer execution and record its measured duration in ms."""
    simulation_id = optimizer_args["simulation_id"]
    started_at = time.perf_counter()
    result = _optimise_and_record_duration(**optimizer_args)
    duration_ms = (time.perf_counter() - started_at) * 1000.0
    # Record every completed optimizer execution independently of whether it
    # ultimately produces an assignment; successful reallocations are counted
    # separately only after persistent assignments are applied.
    simulation_manager.record_replanning_duration(simulation_id, duration_ms)
    return result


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

        # Allocation must use the latest trusted backend snapshots.
        snapshot = simulation_manager.get_allocation_data(
            request.simulation_id
        )
        if request.timestep != snapshot["timestep"]:
            raise ValueError("Allocation request has a stale timestep")
        if request.grid_version != snapshot["grid_version"]:
            raise ValueError("Allocation request has a stale grid version")

        request_predictions = [
            prediction.model_dump()
            for prediction in request.predictions
        ]
        request_demands = [
            demand.model_dump()
            for demand in request.resource_demands
        ]
        if request_predictions != snapshot["predictions"]:
            raise ValueError("Request predictions do not match the stored snapshot")
        if request_demands != snapshot["resource_demands"]:
            raise ValueError("Request resource demands do not match the stored snapshot")

        predictions = snapshot["predictions"]
        resource_demands = snapshot["resource_demands"]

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

        constraints = (
            request.constraints.model_dump()
            if request.constraints is not None
            else None
        )

        result = _optimise_and_record_duration(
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

        failed_unit_before = simulation_manager.get_unit(
            simulation_id,
            unit_id
        )
        failed_target = (
            failed_unit_before.assigned_target.model_dump()
            if failed_unit_before.assigned_target is not None
            else None
        )

        unit = simulation_manager.mark_unit_failed(
            simulation_id,
            unit_id
        )

        reallocation_response = None
        reallocation_message = "No active assignment needed replacement."

        # Reassign only the target vacated by this failed unit. Existing
        # deployments remain untouched and cannot receive duplicate coverage.
        if failed_target is not None:
            try:
                snapshot = simulation_manager.get_allocation_data(simulation_id)
                target_key = (failed_target["row"], failed_target["col"])

                active_targets = {
                    (active.assigned_target.row, active.assigned_target.col)
                    for active in simulation_manager.get_units(simulation_id)
                    if active.status == "deployed"
                    and active.assigned_target is not None
                }

                if target_key in active_targets:
                    reallocation_message = (
                        "Target remains covered by another deployed unit."
                    )
                else:
                    target_predictions = [
                        item for item in snapshot["predictions"]
                        if (item["row"], item["col"]) == target_key
                    ]
                    target_demands = [
                        item for item in snapshot["resource_demands"]
                        if (item["row"], item["col"]) == target_key
                    ]

                    if not target_predictions or not target_demands:
                        reallocation_message = (
                            "Unit marked failed. No current prediction and "
                            "resource-demand snapshot exists for its target."
                        )
                    else:
                        persistent_units = simulation_manager.get_units(
                            simulation_id
                        )
                        optimizer_units = [
                            AllocationUnit.model_validate(
                                active.model_dump(
                                    include=set(AllocationUnit.model_fields.keys())
                                )
                            ).model_dump()
                            for active in persistent_units
                        ]

                        result = _optimise_and_record_duration(
                            simulation_id=simulation_id,
                            predictions=target_predictions,
                            units=optimizer_units,
                            resource_demands=target_demands,
                            constraints=None
                        )
                        reallocation_response = AllocationResponse.model_validate(
                            result
                        )
                        simulation_manager.apply_reallocation(
                            simulation_id,
                            reallocation_response.assignments
                        )
                        reallocation_message = (
                            "The failed unit's target was re-optimized using "
                            "remaining available units."
                        )
            except ValueError as reallocation_error:
                reallocation_message = (
                    "Unit marked failed. Automatic reallocation skipped: "
                    f"{reallocation_error}"
                )

        return UnitStatusResponse(
            simulation_id=simulation_id,
            unit=unit,
            message="Unit marked as failed",
            reallocation=reallocation_response,
            reallocation_message=reallocation_message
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
