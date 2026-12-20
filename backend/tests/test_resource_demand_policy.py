import unittest

from app.optimisation.resource_demand_generator import generate_resource_demands
from app.optimisation.resource_demand_policy import DEFAULT_RESOURCE_DEMAND_POLICY


class ResourceDemandPolicyTests(unittest.TestCase):
    def test_critical_demand_fits_registered_fleet_capacity_scale(self):
        cells = [{
            "row": 12,
            "col": 18,
            "fire_intensity": 0.9,
        }]
        predictions = [{
            "row": 12,
            "col": 18,
            "risk_score": 0.95,
            "risk_category": "critical",
        }]

        demands = generate_resource_demands(
            cells,
            predictions,
            DEFAULT_RESOURCE_DEMAND_POLICY,
        )

        self.assertEqual(len(demands), 1)
        self.assertEqual(demands[0]["capacity_unit"], "capacity_points")
        self.assertGreater(demands[0]["required_capacity"], 0)
        self.assertLessEqual(demands[0]["required_capacity"], 100)

    def test_no_demand_is_generated_for_unignited_cells(self):
        cells = [{"row": 12, "col": 18, "fire_intensity": 0.0}]
        predictions = [{
            "row": 12,
            "col": 18,
            "risk_score": 0.95,
            "risk_category": "critical",
        }]

        self.assertEqual(
            generate_resource_demands(
                cells, predictions, DEFAULT_RESOURCE_DEMAND_POLICY
            ),
            [],
        )


if __name__ == "__main__":
    unittest.main()
