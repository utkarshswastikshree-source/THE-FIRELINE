from typing import Dict
from pydantic import BaseModel, Field, ConfigDict

from app.models.agents import AllocationResponse


class ScenarioCompareRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    original_result: AllocationResponse
    adapted_result: AllocationResponse


class StrategyMetrics(BaseModel):
    deployed_units: int = Field(ge=0)
    assigned_targets: int = Field(ge=0)
    unassigned_targets: int = Field(ge=0)
    total_travel_distance_m: float = Field(ge=0)
    total_travel_time_seconds: float = Field(ge=0)
    total_allocated_capacity: float = Field(ge=0)


class ScenarioCompareResponse(BaseModel):
    simulation_id: str
    original_strategy: StrategyMetrics
    adapted_strategy: StrategyMetrics
    differences: Dict[str, float]
