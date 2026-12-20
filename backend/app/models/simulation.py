
from typing import Literal, Optional
from pydantic import BaseModel, Field


# ----------------------------------
# WEATHER / ENVIRONMENT
# ----------------------------------

class WeatherConditions(BaseModel):

    temperature: float

    humidity: float = Field(ge=0, le=100)

    wind_speed: float = Field(ge=0)

    wind_direction: float = Field(ge=0, le=360)

    precipitation: float = Field(ge=0)


# ----------------------------------
# SIMULATION STATISTICS
# ----------------------------------

class SimulationStatistics(BaseModel):

    burning_cells: int = Field(default=0, ge=0)

    burned_cells: int = Field(default=0, ge=0)

    burned_area_m2: float = Field(default=0.0, ge=0)

    active_fire_zones: int = Field(default=0, ge=0)

    containment_percentage: float = Field(
        default=0.0,
        ge=0,
        le=100
    )


# ----------------------------------
# SIMULATION STATE
# ----------------------------------

class SimulationState(BaseModel):

    simulation_id: str

    status: Literal[
        "created",
        "running",
        "paused",
        "completed"
    ]

    current_step: int = Field(default=0, ge=0)

    total_steps: Optional[int] = Field(
        default=None,
        gt=0
    )

    timestep_minutes: int = Field(default=10, gt=0)

    elapsed_minutes: int = Field(default=0, ge=0)

    # Run-scoped ignition and containment history.
    has_ignited: bool = False
    containment_time_minutes: Optional[int] = Field(default=None, ge=0)

    grid_version: int = Field(default=0, ge=0)

    grid_size: int = Field(default=64)

    cell_size_meters: int = Field(default=100)

    environment: WeatherConditions

    statistics: SimulationStatistics = Field(
        default_factory=SimulationStatistics
    )
