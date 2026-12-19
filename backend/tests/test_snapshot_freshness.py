import unittest

from app.models.environment import GridCell
from app.models.simulation import WeatherConditions
from app.simulation.state_manager import SimulationManager


class SnapshotFreshnessTests(unittest.TestCase):
    def make_manager(self):
        manager = SimulationManager()
        grid = [
            GridCell(
                row=row,
                col=col,
                elevation_m=100,
                slope_degrees=10,
                vegetation_density=0.8,
                moisture=0.2,
                fire_state="unburned",
                fire_intensity=0,
            )
            for row in range(64)
            for col in range(64)
        ]
        weather = WeatherConditions(
            temperature=35,
            humidity=30,
            wind_speed=15,
            wind_direction=90,
            precipitation=0,
        )
        manager.create_simulation(
            simulation_id="snapshot-test",
            grid=grid,
            weather=weather,
            total_steps=10,
        )
        manager.start_simulation("snapshot-test")
        return manager

    def test_matching_snapshots_are_available_for_allocation(self):
        manager = self.make_manager()
        predictions = [
            {"row": 10, "col": 10, "risk_score": 0.8, "risk_category": "high"}
        ]
        demands = [
            {"row": 10, "col": 10, "required_capacity": 100.0, "capacity_unit": "litres"}
        ]

        manager.store_predictions("snapshot-test", predictions, timestep=0, grid_version=0)
        manager.store_resource_demands("snapshot-test", demands, timestep=0, grid_version=0)

        snapshot = manager.get_allocation_data("snapshot-test")
        self.assertEqual(snapshot["timestep"], 0)
        self.assertEqual(snapshot["grid_version"], 0)
        self.assertEqual(snapshot["predictions"], predictions)
        self.assertEqual(snapshot["resource_demands"], demands)

    def test_stale_prediction_write_does_not_overwrite_valid_snapshot(self):
        manager = self.make_manager()
        original = [
            {"row": 1, "col": 1, "risk_score": 0.4, "risk_category": "medium"}
        ]
        manager.store_predictions("snapshot-test", original, timestep=0, grid_version=0)

        with self.assertRaisesRegex(ValueError, "stale timestep"):
            manager.store_predictions(
                "snapshot-test",
                [{"row": 2, "col": 2, "risk_score": 0.9, "risk_category": "critical"}],
                timestep=1,
                grid_version=0,
            )

        stored = manager.get_predictions("snapshot-test")
        self.assertEqual(stored["predictions"], original)
        self.assertEqual(stored["version"], 1)

    def test_empty_demand_snapshot_is_valid_for_no_active_fire(self):
        manager = self.make_manager()
        manager.store_predictions(
            "snapshot-test",
            [{"row": 1, "col": 1, "risk_score": 0.1, "risk_category": "low"}],
            timestep=0,
            grid_version=0,
        )
        manager.store_resource_demands(
            "snapshot-test",
            [],
            timestep=0,
            grid_version=0,
        )

        snapshot = manager.get_allocation_data("snapshot-test")
        self.assertEqual(snapshot["resource_demands"], [])
        self.assertEqual(snapshot["timestep"], 0)
        self.assertEqual(snapshot["grid_version"], 0)

    def test_stale_demand_write_does_not_overwrite_valid_snapshot(self):
        manager = self.make_manager()
        original = [
            {"row": 1, "col": 1, "required_capacity": 50.0, "capacity_unit": "litres"}
        ]
        manager.store_resource_demands(
            "snapshot-test", original, timestep=0, grid_version=0
        )

        with self.assertRaisesRegex(ValueError, "stale grid version"):
            manager.store_resource_demands(
                "snapshot-test",
                [{"row": 2, "col": 2, "required_capacity": 99.0, "capacity_unit": "litres"}],
                timestep=0,
                grid_version=1,
            )

        stored = manager.get_resource_demands("snapshot-test")
        self.assertEqual(stored["resource_demands"], original)
        self.assertEqual(stored["version"], 1)

    def test_weather_change_invalidates_prediction_and_demand_snapshots(self):
        manager = self.make_manager()
        manager.store_predictions(
            "snapshot-test",
            [{"row": 1, "col": 1, "risk_score": 0.4, "risk_category": "medium"}],
            timestep=0,
            grid_version=0,
        )
        manager.store_resource_demands(
            "snapshot-test",
            [{"row": 1, "col": 1, "required_capacity": 50, "capacity_unit": "litres"}],
            timestep=0,
            grid_version=0,
        )

        changed_weather = WeatherConditions(
            temperature=38,
            humidity=25,
            wind_speed=20,
            wind_direction=100,
            precipitation=0,
        )
        manager.update_weather("snapshot-test", changed_weather)

        self.assertEqual(manager.get_simulation("snapshot-test").grid_version, 1)
        self.assertEqual(manager.get_predictions("snapshot-test")["predictions"], [])
        self.assertEqual(manager.get_resource_demands("snapshot-test")["resource_demands"], [])
        with self.assertRaisesRegex(ValueError, "No predictions available"):
            manager.get_allocation_data("snapshot-test")


if __name__ == "__main__":
    unittest.main()
