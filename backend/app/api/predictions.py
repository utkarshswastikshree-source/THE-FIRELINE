
from fastapi import APIRouter, HTTPException

from app.models.prediction import (
    PredictionRequest,
    PredictionResponse
)

from app.prediction.risk_predictor import (
    generate_prediction_response
)


router = APIRouter(
    prefix="/api/v1",
    tags=["Predictions"]
)


@router.post(
    "/predictions",
    response_model=PredictionResponse,
    responses={
        422: {
            "description": "Invalid prediction request or empty cells"
        }
    }
)
def create_prediction(
    request: PredictionRequest
) -> PredictionResponse:

    try:
        # Convert Pydantic models into dictionaries
        weather_data = request.weather.model_dump()

        cell_data = [
            cell.model_dump()
            for cell in request.cells
        ]

        # Call Riya's actual prediction function
        result = generate_prediction_response(
            simulation_id=request.simulation_id,
            weather=weather_data,
            cells=cell_data
        )

        # Validate actual model output
        return PredictionResponse.model_validate(result)

    except ValueError as error:
        raise HTTPException(
            status_code=422,
            detail=str(error)
        )
