import unittest

from app.optimisation.resource_demand_generator import generate_resource_demands
from app.optimisation.resource_demand_policy import DEFAULT_RESOURCE_DEMAND_POLICY


class ResourceDemandGeneratorTests(unittest.TestCase):
    def test_risk_categories(self):
        cells = [
            {"row": 0, "col": 0, "fire_intensity": 1.0},
            {"row": 0, "col": 1, "fire_intensity": 1.0},
            {"row": 0, "col": 2, "fire_intensity": 1.0},
            {"row": 0, "col": 3, "fire_intensity": 1.0},
        ]
        predictions = [
            {"row": 0, "col": 0, "risk_category": "critical"},
            {"row": 0, "col": 1, "risk_category": "high"},
            {"row": 0, "col": 2, "risk_category": "medium"},
            {"row": 0, "col": 3, "risk_category": "low"},
        ]

        result = generate_resource_demands(cells, predictions, DEFAULT_RESOURCE_DEMAND_POLICY)

        self.assertEqual(len(result), 3)
        self.assertEqual(
            [item["required_capacity"] for item in result],
            [1000, 600, 300],
        )

    def test_capacity_scales_with_fire_intensity(self):
        cells = [
            {"row": 1, "col": 1, "fire_intensity": 0.5},
            {"row": 1, "col": 2, "fire_intensity": 1.0},
        ]
        predictions = [
            {"row": 1, "col": 1, "risk_category": "high"},
            {"row": 1, "col": 2, "risk_category": "high"},
        ]

        result = generate_resource_demands(cells, predictions, DEFAULT_RESOURCE_DEMAND_POLICY)

        self.assertEqual(
            [item["required_capacity"] for item in result],
            [450, 600],
        )

    def test_minimum_intensity_threshold_is_inclusive(self):
        cells = [
            {"row": 2, "col": 1, "fire_intensity": 0.05},
            {"row": 2, "col": 2, "fire_intensity": 0.1},
        ]
        predictions = [
            {"row": 2, "col": 1, "risk_category": "critical"},
            {"row": 2, "col": 2, "risk_category": "critical"},
        ]

        result = generate_resource_demands(cells, predictions, DEFAULT_RESOURCE_DEMAND_POLICY)

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["col"], 2)

    def test_missing_predictions_are_skipped(self):
        cells = [
            {"row": 3, "col": 1, "fire_intensity": 0.8},
            {"row": 3, "col": 2, "fire_intensity": 0.9},
        ]
        predictions = [
            {"row": 3, "col": 1, "risk_category": "high"},
        ]

        result = generate_resource_demands(cells, predictions, DEFAULT_RESOURCE_DEMAND_POLICY)

        self.assertEqual(len(result), 1)
        self.assertEqual(result[0]["col"], 1)

    def test_duplicate_prediction_coordinates_are_rejected(self):
        cells = [{"row": 4, "col": 4, "fire_intensity": 0.8}]
        predictions = [
            {"row": 4, "col": 4, "risk_category": "high"},
            {"row": 4, "col": 4, "risk_category": "critical"},
        ]

        with self.assertRaisesRegex(ValueError, "Duplicate prediction"):
            generate_resource_demands(cells, predictions, DEFAULT_RESOURCE_DEMAND_POLICY)

    def test_no_active_fire_produces_a_valid_empty_list(self):
        cells = [{"row": 5, "col": 5, "fire_intensity": 0.0}]
        predictions = [{"row": 5, "col": 5, "risk_category": "critical"}]

        result = generate_resource_demands(cells, predictions, DEFAULT_RESOURCE_DEMAND_POLICY)

        self.assertEqual(result, [])


if __name__ == "__main__":
    unittest.main()
