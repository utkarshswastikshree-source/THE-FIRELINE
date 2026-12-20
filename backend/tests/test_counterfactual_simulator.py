import unittest

from app.simulation.counterfactual import simulate_counterfactual


class CounterfactualSimulatorTests(unittest.TestCase):
    def setUp(self):
        self.grid = []
        for row in range(64):
            for col in range(64):
                burning = (row, col) == (32, 32)
                self.grid.append({
                    "row": row,
                    "col": col,
                    "elevation_m": 100,
                    "slope_degrees": 2,
                    "vegetation_density": 0.9,
                    "moisture": 0.1,
                    "fire_state": "burning" if burning else "unburned",
                    "fire_intensity": 0.9 if burning else 0.0,
                })
        self.weather = {
            "temperature": 34,
            "humidity": 22,
            "wind_speed": 28,
            "wind_direction": 52,
            "precipitation": 0,
        }

    def test_baseline_and_suppressed_scenarios_are_independent_and_differ(self):
        baseline = simulate_counterfactual(
            self.grid, self.weather, 10, [], horizon_steps=4
        )
        suppressed = simulate_counterfactual(
            self.grid,
            self.weather,
            10,
            [{
                "unit_id": "ENG-1",
                "target": {"row": 32, "col": 32},
                "allocated_capacity": 20,
            }],
            horizon_steps=4,
        )

        self.assertGreater(baseline["burned_area_ha"], suppressed["burned_area_ha"])
        self.assertIsNotNone(suppressed["containment_time_min"])
        self.assertEqual(len(baseline["timeline"]), len(set(
            point["minute"] for point in baseline["timeline"]
        )))
        self.assertIsNone(baseline["protected_area_ha"])
        self.assertEqual(baseline["firebreak_length_km"], 0.0)
        self.assertIn(baseline["final_containment_pct"], (0.0, 100.0))
        # Inputs are immutable; every strategy can safely reuse the same snapshot.
        self.assertEqual(
            sum(1 for cell in self.grid if cell["fire_state"] == "burning"),
            1,
        )

    def test_empty_fire_grid_has_zero_burned_area(self):
        no_fire = [dict(cell, fire_state="unburned", fire_intensity=0.0) for cell in self.grid]
        no_fire[0]["protected_asset"] = True
        no_fire[1]["fire_state"] = "firebreak"
        result = simulate_counterfactual(no_fire, self.weather, 10, [])
        self.assertEqual(result["burned_area_ha"], 0)
        self.assertEqual(result["protected_area_ha"], 1.0)
        self.assertEqual(result["firebreak_length_km"], 0.1)
        self.assertEqual(result["final_containment_pct"], 100.0)
        self.assertEqual(result["timeline"], [{"minute": 0, "burned_ha": 0.0}])


if __name__ == "__main__":
    unittest.main()
