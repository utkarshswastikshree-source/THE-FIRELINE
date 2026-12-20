import unittest
from unittest.mock import patch

from app.api.simulations import advance_simulation_step
from app.models.environment import GridCell
from app.models.simulation import WeatherConditions
from app.simulation.engine import SimulationEngine
from app.simulation.state_manager import SimulationManager


class IncrementalSyncTests(unittest.TestCase):
    def make_running_simulation(self):
        manager = SimulationManager()
        grid = []
        for row in range(64):
            for col in range(64):
                burning = (row, col) == (20, 20)
                grid.append(GridCell(
                    row=row,
                    col=col,
                    elevation_m=100,
                    slope_degrees=2,
                    vegetation_density=0.9,
                    moisture=0.1,
                    fire_state="burning" if burning else "unburned",
                    fire_intensity=0.9 if burning else 0.0,
                ))
        manager.create_simulation(
            "delta-test",
            grid,
            WeatherConditions(
                temperature=35,
                humidity=20,
                wind_speed=20,
                wind_direction=0,
                precipitation=0,
            ),
            total_steps=5,
        )
        manager.start_simulation("delta-test")
        return manager

    def test_engine_returns_only_cells_that_changed_this_step(self):
        manager = self.make_running_simulation()
        before = {
            (cell.row, cell.col): cell.model_dump()
            for cell in manager.grids["delta-test"]
        }

        result = SimulationEngine(manager).advance_step("delta-test")

        expected = {
            (cell.row, cell.col)
            for cell in manager.grids["delta-test"]
            if before[(cell.row, cell.col)] != cell.model_dump()
        }
        returned = {(cell["row"], cell["col"]) for cell in result["changed_cells"]}

        self.assertEqual(returned, expected)
        self.assertGreater(len(returned), 0)
        self.assertEqual(len(returned), len(result["changed_cells"]))
        self.assertEqual(result["update_mode"], "delta")
        self.assertNotIn((0, 0), returned)

    def test_step_api_does_not_return_the_complete_grid(self):
        manager = self.make_running_simulation()
        engine = SimulationEngine(manager)
        with patch("app.api.simulations.simulation_manager", manager), \
             patch("app.api.simulations.simulation_engine", engine):
            response = advance_simulation_step("delta-test")

        self.assertEqual(response["simulation"]["update_mode"], "delta")
        self.assertNotIn("grid", response["simulation"])
        self.assertIn("changed_cells", response["step"])
        self.assertEqual(
            response["step"]["changed_cells"],
            response["simulation"].get("changed_cells", response["step"]["changed_cells"]),
        )


if __name__ == "__main__":
    unittest.main()
