from app.optimisation.resource_demand_generator import generate_resource_demands
from app.optimisation.response_optimizer import optimise_allocations


policy = {
    "capacity_unit": "litres",
    "minimum_fire_intensity": 0.1,
    "risk_capacity": {
        "critical": 1000,
        "high": 600,
        "medium": 300,
        "low": 0
    }
}


def test_successful_integration():

    cells = [
        {"row": 2, "col": 2, "fire_intensity": 0.8}
    ]

    predictions = [
        {
            "row": 2,
            "col": 2,
            "risk_score": 0.8,
            "risk_category": "high"
        }
    ]

    units = [
        {
            "unit_id": "U1",
            "unit_type": "fire_engine",
            "position": {"row": 0, "col": 0},
            "status": "available",
            "speed_mps": 10,
            "capacity": 600,
            "available_capacity": 600,
            "capacity_unit": "litres"
        }
    ]

    demands = generate_resource_demands(
        cells, predictions, policy
    )

    result = optimise_allocations(
        "SIM001",
        predictions,
        units,
        demands
    )

    assert len(demands) == 1
    assert len(result["assignments"]) == 1
    assert result["assignments"][0]["unit_id"] == "U1"

    print("TEST 1 PASSED: Generator and optimiser integrated.")


def test_insufficient_capacity():

    cells = [
        {"row": 2, "col": 2, "fire_intensity": 1.0}
    ]

    predictions = [
        {
            "row": 2,
            "col": 2,
            "risk_score": 0.9,
            "risk_category": "critical"
        }
    ]

    units = [
        {
            "unit_id": "U2",
            "unit_type": "fire_engine",
            "position": {"row": 0, "col": 0},
            "status": "available",
            "speed_mps": 10,
            "capacity": 500,
            "available_capacity": 500,
            "capacity_unit": "litres"
        }
    ]

    demands = generate_resource_demands(
        cells, predictions, policy
    )

    result = optimise_allocations(
        "SIM002",
        predictions,
        units,
        demands
    )

    assert len(result["assignments"]) == 0
    assert len(result["unassigned_targets"]) == 1

    print("TEST 2 PASSED: Insufficient capacity handled.")


if __name__ == "__main__":

    test_successful_integration()
    test_insufficient_capacity()

    print("\nALL INTEGRATION TESTS PASSED!")