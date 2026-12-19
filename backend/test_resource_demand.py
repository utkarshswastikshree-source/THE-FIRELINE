from app.optimisation.resource_demand_generator import generate_resource_demands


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


def test_risk_categories():

    cells = [
        {"row": 0, "col": 0, "fire_intensity": 1.0},
        {"row": 0, "col": 1, "fire_intensity": 1.0},
        {"row": 0, "col": 2, "fire_intensity": 1.0},
        {"row": 0, "col": 3, "fire_intensity": 1.0}
    ]

    predictions = [
        {"row": 0, "col": 0, "risk_category": "critical"},
        {"row": 0, "col": 1, "risk_category": "high"},
        {"row": 0, "col": 2, "risk_category": "medium"},
        {"row": 0, "col": 3, "risk_category": "low"}
    ]

    result = generate_resource_demands(cells, predictions, policy)

    assert len(result) == 3
    assert result[0]["required_capacity"] == 1000
    assert result[1]["required_capacity"] == 600
    assert result[2]["required_capacity"] == 300

    print("TEST 1 PASSED: Risk categories")


def test_intensity():

    cells = [
        {"row": 1, "col": 1, "fire_intensity": 0.5},
        {"row": 1, "col": 2, "fire_intensity": 1.0}
    ]

    predictions = [
        {"row": 1, "col": 1, "risk_category": "high"},
        {"row": 1, "col": 2, "risk_category": "high"}
    ]

    result = generate_resource_demands(cells, predictions, policy)

    assert result[0]["required_capacity"] == 450
    assert result[1]["required_capacity"] == 600

    print("TEST 2 PASSED: Fire intensity")


def test_threshold():

    cells = [
        {"row": 2, "col": 1, "fire_intensity": 0.05},
        {"row": 2, "col": 2, "fire_intensity": 0.1}
    ]

    predictions = [
        {"row": 2, "col": 1, "risk_category": "critical"},
        {"row": 2, "col": 2, "risk_category": "critical"}
    ]

    result = generate_resource_demands(cells, predictions, policy)

    assert len(result) == 1
    assert result[0]["col"] == 2

    print("TEST 3 PASSED: Minimum intensity threshold")


def test_missing_prediction():

    cells = [
        {"row": 3, "col": 1, "fire_intensity": 0.8},
        {"row": 3, "col": 2, "fire_intensity": 0.9}
    ]

    predictions = [
        {"row": 3, "col": 1, "risk_category": "high"}
    ]

    result = generate_resource_demands(cells, predictions, policy)

    assert len(result) == 1
    assert result[0]["col"] == 1

    print("TEST 4 PASSED: Missing predictions")


if __name__ == "__main__":

    test_risk_categories()
    test_intensity()
    test_threshold()
    test_missing_prediction()

    print("\nALL RESOURCE DEMAND TESTS PASSED!")