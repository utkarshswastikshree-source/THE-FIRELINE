from app.optimisation.response_optimizer import optimise_allocations


def test_failed_unit_replacement():

    predictions = [
        {
            "row": 10,
            "col": 10,
            "risk_score": 0.95,
            "risk_category": "critical"
        }
    ]

    # U1 has failed. U2 is available.
    units = [
        {
            "unit_id": "U1",
            "unit_type": "fire_engine",
            "position": {"row": 5, "col": 5},
            "status": "failed",
            "speed_mps": 10,
            "capacity": 100,
            "available_capacity": 100,
            "capacity_unit": "litres"
        },
        {
            "unit_id": "U2",
            "unit_type": "fire_engine",
            "position": {"row": 8, "col": 8},
            "status": "available",
            "speed_mps": 10,
            "capacity": 100,
            "available_capacity": 100,
            "capacity_unit": "litres"
        }
    ]

    resource_demands = [
        {
            "row": 10,
            "col": 10,
            "required_capacity": 50,
            "capacity_unit": "litres"
        }
    ]

    result = optimise_allocations(
        simulation_id="test-001",
        predictions=predictions,
        units=units,
        resource_demands=resource_demands
    )

    assert len(result["assignments"]) == 1
    assert result["assignments"][0]["unit_id"] == "U2"
    assert result["assignments"][0]["target"] == {
        "row": 10,
        "col": 10
    }

    print("TEST 1 PASSED: Failed unit excluded.")
    print("TEST 2 PASSED: Replacement unit assigned.")


def test_no_replacement():

    units = [
        {
            "unit_id": "U1",
            "unit_type": "fire_engine",
            "position": {"row": 5, "col": 5},
            "status": "failed",
            "speed_mps": 10,
            "capacity": 100,
            "available_capacity": 100,
            "capacity_unit": "litres"
        }
    ]

    result = optimise_allocations(
        simulation_id="test-002",
        predictions=[
            {
                "row": 10,
                "col": 10,
                "risk_score": 0.95,
                "risk_category": "critical"
            }
        ],
        units=units,
        resource_demands=[
            {
                "row": 10,
                "col": 10,
                "required_capacity": 50,
                "capacity_unit": "litres"
            }
        ]
    )

    assert len(result["assignments"]) == 0
    assert len(result["unassigned_targets"]) == 1

    print("TEST 3 PASSED: No replacement available.")


def test_insufficient_capacity():

    units = [
        {
            "unit_id": "U3",
            "unit_type": "fire_engine",
            "position": {"row": 5, "col": 5},
            "status": "available",
            "speed_mps": 10,
            "capacity": 30,
            "available_capacity": 30,
            "capacity_unit": "litres"
        }
    ]

    result = optimise_allocations(
        simulation_id="test-003",
        predictions=[
            {
                "row": 10,
                "col": 10,
                "risk_score": 0.90,
                "risk_category": "critical"
            }
        ],
        units=units,
        resource_demands=[
            {
                "row": 10,
                "col": 10,
                "required_capacity": 50,
                "capacity_unit": "litres"
            }
        ]
    )

    assert len(result["assignments"]) == 0
    assert len(result["unassigned_targets"]) == 1

    print("TEST 4 PASSED: Insufficient capacity handled.")



if __name__ == "__main__":

    test_failed_unit_replacement()
    test_no_replacement()
    test_insufficient_capacity()

    print("\nALL REALLOCATION TESTS PASSED!")