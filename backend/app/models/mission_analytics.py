from typing import Literal, Optional

from pydantic import BaseModel, Field


class MissionAnalyticsFire(BaseModel):
    burned_cells: int = Field(ge=0)
    burning_cells: int = Field(ge=0)
    burned_area_ha: float = Field(ge=0)
    burning_area_ha: float = Field(ge=0)
    containment_time_minutes: Optional[int] = Field(default=None, ge=0)
    containment_percentage: Optional[float] = Field(default=None, ge=0, le=100)


class MissionAnalyticsResources(BaseModel):
    total_units: int = Field(ge=0)
    deployed_units: int = Field(ge=0)
    consumed_capacity: Optional[float] = Field(default=None, ge=0)
    capacity_unit: Optional[str] = None


class MissionAnalyticsMovement(BaseModel):
    cumulative_distance_m: Optional[float] = Field(default=None, ge=0)
    cumulative_travel_time_seconds: Optional[float] = Field(default=None, ge=0)


class MissionAnalyticsProtection(BaseModel):
    protected_cells: Optional[int] = Field(default=None, ge=0)
    protected_area_ha: Optional[float] = Field(default=None, ge=0)


class MissionAnalyticsOptimization(BaseModel):
    reallocation_count: Optional[int] = Field(default=None, ge=0)
    total_replanning_time_ms: Optional[float] = Field(default=None, ge=0)
    average_replanning_time_ms: Optional[float] = Field(default=None, ge=0)
    last_replanning_time_ms: Optional[float] = Field(default=None, ge=0)


class MissionAnalyticsResponse(BaseModel):
    schema_version: Literal["1.0"] = "1.0"
    simulation_id: str
    simulation_status: Literal["created", "running", "paused", "completed"]
    current_step: int = Field(ge=0)
    total_steps: Optional[int] = Field(default=None, gt=0)
    timestep_minutes: int = Field(gt=0)
    elapsed_minutes: int = Field(ge=0)
    fire: MissionAnalyticsFire
    resources: MissionAnalyticsResources
    movement: MissionAnalyticsMovement
    protection: MissionAnalyticsProtection
    optimization: MissionAnalyticsOptimization
