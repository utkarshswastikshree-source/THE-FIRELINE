
from typing import List, Optional, Literal

from pydantic import BaseModel, Field, model_validator


# ----------------------------------
# AGENT POSITION
# ----------------------------------

class AgentPosition(BaseModel):
    row: int = Field(ge=0, le=63)
    col: int = Field(ge=0, le=63)


# ----------------------------------
# ALLOCATION PREDICTION
# ----------------------------------

class AllocationPrediction(BaseModel):
    row: int = Field(ge=0, le=63)
    col: int = Field(ge=0, le=63)
    risk_score: float = Field(ge=0, le=1)

    risk_category: Literal[
        "low", "medium", "high", "critical"
    ]


# ----------------------------------
# ALLOCATION UNIT
# ----------------------------------

class AllocationUnit(BaseModel):
    unit_id: str
    unit_type: str
    position: AgentPosition

    status: Literal[
        "available", "deployed", "returning", "failed"
    ]

    speed_mps: float = Field(gt=0)
    capacity: float = Field(ge=0)
    available_capacity: float = Field(ge=0)
    capacity_unit: str = "litres"

    @model_validator(mode="after")
    def check_capacity(self):
        if self.available_capacity > self.capacity:
            raise ValueError(
                "Available capacity cannot exceed total capacity"
            )
        return self


# ----------------------------------
# PERSISTENT SIMULATION UNIT
# ----------------------------------

class SimulationUnit(AllocationUnit):
    assigned_target: Optional[AgentPosition] = None

    reserved_capacity: float = Field(default=0, ge=0)
    # Lifetime consumption is retained across simulation resets.
    consumed_capacity: float = Field(default=0, ge=0)
    # Consumption recorded during the current simulation run only.
    run_consumed_capacity: float = Field(default=0, ge=0)

    @model_validator(mode="after")
    def check_resource_accounting(self):
        total = (
            self.available_capacity
            + self.reserved_capacity
            + self.consumed_capacity
        )

        if self.run_consumed_capacity > self.consumed_capacity + 0.000001:
            raise ValueError("Run consumption cannot exceed lifetime consumption")

        if total > self.capacity + 0.000001:
            raise ValueError(
                "Available, reserved and consumed capacity "
                "cannot exceed total capacity"
            )

        return self


# ----------------------------------
# RESOURCE DEMAND
# ----------------------------------

class ResourceDemand(BaseModel):
    row: int = Field(ge=0, le=63)
    col: int = Field(ge=0, le=63)
    required_capacity: float = Field(gt=0)
    capacity_unit: str


# ----------------------------------
# ALLOCATION CONSTRAINTS
# ----------------------------------

class AllocationConstraints(BaseModel):
    blocked_cells: List[AgentPosition] = Field(
        default_factory=list
    )

    max_travel_distance_m: Optional[float] = Field(
        default=None,
        gt=0
    )


# ----------------------------------
# ALLOCATION REQUEST
# ----------------------------------

class AllocationRequest(BaseModel):
    simulation_id: str
    timestep: int = Field(ge=0)
    grid_version: int = Field(ge=0)
    predictions: List[AllocationPrediction]
    units: List[AllocationUnit]
    resource_demands: List[ResourceDemand]
    constraints: Optional[AllocationConstraints] = None


# ----------------------------------
# ALLOCATION ASSIGNMENT
# ----------------------------------

class AllocationAssignment(BaseModel):
    unit_id: str
    target: AgentPosition
    allocation_status: Literal["assigned"]
    estimated_travel_distance_m: float
    estimated_travel_time_seconds: float
    allocated_capacity: float
    capacity_unit: str


# ----------------------------------
# UNASSIGNED TARGET
# ----------------------------------

class UnassignedTarget(BaseModel):
    target: AgentPosition

    risk_category: Literal[
        "low", "medium", "high", "critical"
    ]

    required_capacity: Optional[float] = None
    capacity_unit: Optional[str] = None
    reason: str


# ----------------------------------
# ALLOCATION SUMMARY
# ----------------------------------

class AllocationSummary(BaseModel):
    total_units: int
    deployed_units: int
    assigned_targets: int
    unassigned_targets: int


# ----------------------------------
# ALLOCATION RESPONSE
# ----------------------------------

class AllocationResponse(BaseModel):
    simulation_id: str
    assignments: List[AllocationAssignment]
    unassigned_targets: List[UnassignedTarget]
    summary: AllocationSummary


# ----------------------------------
# UNIT COMPLETION REQUEST
# ----------------------------------

class UnitCompletionRequest(BaseModel):
    consumed_capacity: float = Field(ge=0)


# ----------------------------------
# UNIT STATUS RESPONSE
# ----------------------------------

class UnitStatusResponse(BaseModel):
    simulation_id: str
    unit: SimulationUnit
    message: str
    reallocation: Optional[AllocationResponse] = None
    reallocation_message: Optional[str] = None
