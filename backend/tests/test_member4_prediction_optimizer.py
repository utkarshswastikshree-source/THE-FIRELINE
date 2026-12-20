import unittest

from app.prediction.risk_predictor import (
    calculate_risk_score,
    predict_multiple_cells,
    calculate_sector_summaries,
    generate_prediction_response,
)
from app.optimisation.response_optimizer import (
    find_shortest_path,
    optimise_allocations,
)


class RiskPredictionTests(unittest.TestCase):
    def setUp(self):
        self.weather = {
            "temperature": 34.0, "humidity": 25.0,
            "wind_speed": 28.0, "wind_direction": 90.0,
            "precipitation": 0.0,
        }

    def test_score_is_bounded_and_deterministic(self):
        args = (0.9, 0.1, self.weather, 0.8)
        first = calculate_risk_score(*args)
        self.assertEqual(first, calculate_risk_score(*args))
        self.assertGreaterEqual(first, 0.0)
        self.assertLessEqual(first, 1.0)

    def test_wind_direction_changes_downwind_spread_pressure(self):
        cells = []
        for row in range(3):
            for col in range(3):
                cells.append({
                    "row": row, "col": col,
                    "vegetation_density": 1.0,
                    "moisture": 0.0,
                    "fire_intensity": 1.0 if (row, col) == (1, 1) else 0.0,
                })
        east_wind = predict_multiple_cells(cells, self.weather)
        west_weather = {**self.weather, "wind_direction": 270.0}
        west_wind = predict_multiple_cells(cells, west_weather)
        east_scores = {(p["row"], p["col"]): p["risk_score"] for p in east_wind}
        west_scores = {(p["row"], p["col"]): p["risk_score"] for p in west_wind}
        self.assertGreater(east_scores[(1, 2)], west_scores[(1, 2)])
        self.assertGreater(west_scores[(1, 0)], east_scores[(1, 0)])

    def test_sector_summary_contains_16_sectors(self):
        predictions = [{"row": 0, "col": 0, "risk_score": 0.9, "risk_category": "critical"}]
        summaries = calculate_sector_summaries(predictions)
        self.assertEqual(len(summaries), 16)
        self.assertEqual(summaries[0]["sector_id"], "A1")
        self.assertEqual(summaries[0]["critical_cells"], 1)

    def test_full_response_requires_complete_grid(self):
        with self.assertRaises(ValueError):
            generate_prediction_response("sim", self.weather, [])

    def test_environmental_wind_unit_is_kmh(self):
        cells = [
            {"row": row, "col": col, "vegetation_density": .5,
             "moisture": .5, "fire_intensity": 0.0}
            for row in range(64) for col in range(64)
        ]
        response = generate_prediction_response("sim", self.weather, cells)
        wind = next(item for item in response["environmental_drivers"] if item["factor"] == "wind_speed")
        self.assertEqual(wind["unit"], "km/h")


class AllocationTests(unittest.TestCase):
    def test_diagonal_path_uses_euclidean_cell_cost(self):
        distance = find_shortest_path(
            {"row": 0, "col": 0}, {"row": 1, "col": 1}, []
        )
        self.assertAlmostEqual(distance, 2 ** 0.5 * 100, places=2)

    def test_blocked_route_is_unreachable(self):
        blocked = [{"row": 0, "col": 1}, {"row": 1, "col": 0}]
        self.assertIsNone(find_shortest_path(
            {"row": 0, "col": 0}, {"row": 1, "col": 1}, blocked
        ))

    def test_one_unit_is_not_assigned_twice(self):
        predictions = [
            {"row": 0, "col": 0, "risk_score": .9, "risk_category": "critical"},
            {"row": 0, "col": 2, "risk_score": .8, "risk_category": "high"},
        ]
        units = [{
            "unit_id": "U1", "unit_type": "engine",
            "position": {"row": 0, "col": 1}, "status": "available",
            "speed_mps": 2.0, "capacity": 1000, "available_capacity": 1000,
            "capacity_unit": "litres",
        }]
        demands = [
            {"row": 0, "col": 0, "required_capacity": 100, "capacity_unit": "litres"},
            {"row": 0, "col": 2, "required_capacity": 100, "capacity_unit": "litres"},
        ]
        result = optimise_allocations("sim", predictions, units, demands)
        self.assertEqual(len(result["assignments"]), 1)
        self.assertEqual(result["summary"]["deployed_units"], 1)
        self.assertEqual(result["summary"]["unassigned_targets"], 1)

    def test_capacity_and_unit_mismatch_are_rejected_as_candidate(self):
        prediction = [{"row": 2, "col": 2, "risk_score": .95, "risk_category": "critical"}]
        unit = [{
            "unit_id": "U1", "position": {"row": 2, "col": 1},
            "status": "available", "speed_mps": 2, "capacity": 100,
            "available_capacity": 100, "capacity_unit": "litres",
        }]
        demand = [{"row": 2, "col": 2, "required_capacity": 500, "capacity_unit": "litres"}]
        result = optimise_allocations("sim", prediction, unit, demand)
        self.assertEqual(result["assignments"], [])
        self.assertEqual(len(result["unassigned_targets"]), 1)


if __name__ == "__main__":
    unittest.main()
