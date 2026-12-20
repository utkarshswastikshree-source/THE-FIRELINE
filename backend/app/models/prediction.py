
from typing import List, Literal, Optional

from pydantic import BaseModel, Field


# Weather information
class WeatherInput(BaseModel):
    temperature: float
    humidity: float = Field(ge=0, le=100)
    wind_speed: float = Field(ge=0)
    wind_direction: float = Field(ge=0, le=360)
    precipitation: float = Field(ge=0)


# Individual grid cell input
class PredictionCellInput(BaseModel):
    row: int = Field(ge=0, le=63)
    col: int = Field(ge=0, le=63)

    vegetation_density: float = Field(ge=0, le=1)
    moisture: float = Field(ge=0, le=1)
    fire_intensity: float = Field(ge=0, le=1)


# Prediction request
class PredictionRequest(BaseModel):
    simulation_id: str
    weather: WeatherInput
    cells: List[PredictionCellInput]


# Cell-level prediction
class CellPrediction(BaseModel):
    row: int = Field(ge=0, le=63)
    col: int = Field(ge=0, le=63)

    risk_score: float = Field(ge=0, le=1)

    risk_category: Literal[
        "low",
        "medium",
        "high",
        "critical"
    ]


# Sector-level summary
class SectorSummary(BaseModel):
    sector_id: str

    average_risk: float = Field(ge=0, le=1)
    maximum_risk: float = Field(ge=0, le=1)

    high_risk_cells: int = Field(ge=0)
    critical_cells: int = Field(ge=0)


# Environmental risk drivers
class EnvironmentalDriver(BaseModel):
    factor: str
    current_value: float
    unit: str

    impact: Literal[
        "increases_risk",
        "decreases_risk",
        "neutral"
    ]


# Explainable, rule-based tactical adaptation signal.
class AdaptationSignal(BaseModel):
    id: str
    title: str
    severity: Literal["critical", "warning", "info"]
    detail: str
    time_label: str = "Current"


# Prediction response
class PredictionResponse(BaseModel):

    simulation_id: str

    # Exact simulation snapshot used to produce these predictions.
    timestep: int = Field(ge=0)
    grid_version: int = Field(ge=0)

    predictions: List[CellPrediction]

    sector_summaries: List[SectorSummary]

    environmental_drivers: List[EnvironmentalDriver]

    adaptation_signals: List[AdaptationSignal] = Field(default_factory=list)

    confidence: Optional[float] = Field(
        default=None,
        ge=0,
        le=1
    )
