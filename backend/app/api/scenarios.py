from fastapi import APIRouter, HTTPException

from app.models.scenarios import (
    ScenarioCompareRequest,
    ScenarioCompareResponse,
)
from app.optimisation.strategy_comparator import compare_strategies

router = APIRouter(
    prefix="/api/v1/scenarios",
    tags=["Scenario Comparison"],
)


@router.post(
    "/compare",
    response_model=ScenarioCompareResponse,
)
def compare_scenario_strategies(
    request: ScenarioCompareRequest,
) -> ScenarioCompareResponse:
    try:
        result = compare_strategies(
            request.original_result.model_dump(),
            request.adapted_result.model_dump(),
        )
        return ScenarioCompareResponse.model_validate(result)
    except ValueError as error:
        raise HTTPException(status_code=422, detail=str(error))
