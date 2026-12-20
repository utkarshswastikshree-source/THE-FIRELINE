import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app.api.scenarios import ScenarioCompareRequest, compare_scenarios
from app.models.agents import AgentPosition, AllocationUnit
from app.models.environment import GridCell
from app.models.simulation import WeatherConditions
from app.simulation.state_manager import SimulationManager


class ScenarioComparisonTests(unittest.TestCase):
    def setUp(self):
        self.manager = SimulationManager()
        grid = [
            GridCell(
                row=row, col=col, elevation_m=100, slope_degrees=2,
                vegetation_density=0.8, moisture=0.2,
                fire_state="burning" if (row, col) == (30, 30) else "unburned",
                fire_intensity=0.9 if (row, col) == (30, 30) else 0,
            )
            for row in range(64) for col in range(64)
        ]
        self.manager.create_simulation(
            "scenario-test", grid,
            WeatherConditions(
                temperature=34, humidity=22, wind_speed=28,
                wind_direction=52, precipitation=0,
            ),
            total_steps=10,
        )
        self.manager.start_simulation("scenario-test")
        self.manager.register_units("scenario-test", [
            AllocationUnit(
                unit_id="ENG-1", unit_type="engine",
                position=AgentPosition(row=25, col=25),
                status="available", speed_mps=10,
                capacity=100, available_capacity=100,
                capacity_unit="litres",
            ),
            AllocationUnit(
                unit_id="ENG-2", unit_type="engine",
                position=AgentPosition(row=50, col=50),
                status="available", speed_mps=8,
                capacity=100, available_capacity=100,
                capacity_unit="litres",
            ),
        ])
        predictions = [{
            "row": 30, "col": 30, "risk_score": 0.95,
            "risk_category": "critical",
        }]
        demands = [{
            "row": 30, "col": 30, "required_capacity": 40,
            "capacity_unit": "litres",
        }]
        self.manager.store_predictions("scenario-test", predictions)
        self.manager.store_resource_demands("scenario-test", demands)

    def test_returns_three_backend_scenarios_without_mutating_units(self):
        before = self.manager.get_units("scenario-test")
        with patch("app.api.scenarios.simulation_manager", self.manager):
            result = compare_scenarios(ScenarioCompareRequest(
                simulation_id="scenario-test",
                scenarios=["baseline", "manual", "optimised"],
            ))
        after = self.manager.get_units("scenario-test")

        self.assertEqual([item["id"] for item in result["scenarios"]],
                         ["baseline", "manual", "optimised"])
        self.assertTrue(all(item["dataSource"] == "backend" for item in result["scenarios"]))
        self.assertEqual(result["comparison_scope"], "dispatch_allocation_and_simplified_counterfactual_fire_spread")
        self.assertIsNotNone(result["scenarios"][0]["burned_area_ha"])
        self.assertTrue(all(item["timeline"] for item in result["scenarios"]))
        self.assertTrue(all(item["final_containment_pct"] in (0.0, 100.0) for item in result["scenarios"]))
        self.assertTrue(all(item["firebreak_length_km"] == 0.0 for item in result["scenarios"]))
        self.assertEqual(result["scenarios"][0]["fire_model"]["calibration"], "uncalibrated_planning_assumption")
        self.assertEqual(result["scenarios"][0]["units_deployed"], 0)
        self.assertEqual(result["scenarios"][1]["units_deployed"], 1)
        self.assertEqual(result["scenarios"][2]["units_deployed"], 1)
        self.assertEqual(before, after)

    def test_rejects_comparison_without_current_prediction_snapshot(self):
        self.manager.predictions["scenario-test"] = []
        with patch("app.api.scenarios.simulation_manager", self.manager):
            with self.assertRaises(HTTPException) as raised:
                compare_scenarios(ScenarioCompareRequest(simulation_id="scenario-test"))
        self.assertEqual(raised.exception.status_code, 409)


if __name__ == "__main__":
    unittest.main()
