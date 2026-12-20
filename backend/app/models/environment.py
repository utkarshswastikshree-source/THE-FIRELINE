from pydantic import BaseModel, Field, ConfigDict


class GridCell(BaseModel):
    model_config = ConfigDict(extra="forbid")

    row: int = Field(ge=0, le=63)
    col: int = Field(ge=0, le=63)

    elevation_m: float
    slope_degrees: float = Field(ge=0, le=90)

    vegetation_density: float = Field(ge=0, le=1)
    moisture: float = Field(ge=0, le=1)

    fire_state: str = Field(
        pattern="^(unburned|burning|burned|firebreak)$"
    )

    fire_intensity: float = Field(ge=0, le=1)

    # Explicitly mapped protected asset footprint; defaults to unmarked.
    protected_asset: bool = False