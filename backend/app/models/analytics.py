
from pydantic import BaseModel, Field
from typing import List


class FireSpreadPoint(BaseModel):
    step: int = Field(ge=0)
    elapsed_minutes: int = Field(ge=0)
    burning_cells: int = Field(ge=0)
    burned_cells: int = Field(ge=0)
    burned_area_m2: float = Field(ge=0)


class MissionAnalytics(BaseModel):

    simulation_id: str

    total_steps: int = 0

    elapsed_minutes: int = 0

    burning_cells: int = 0

    burned_cells: int = 0

    burned_area_m2: float = 0.0

    active_fire_zones: int = 0

    containment_percentage: float = Field(
        default=0.0,
        ge=0,
        le=100
    )

    units_deployed: int = 0

    resources_used: float = 0.0

    resources_unit: str = "litres"

    fire_history: List[FireSpreadPoint] = Field(
        default_factory=list
    )
