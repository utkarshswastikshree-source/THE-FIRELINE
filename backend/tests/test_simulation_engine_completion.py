import unittest
from types import SimpleNamespace

from app.simulation.engine import SimulationEngine


class FakeCell:
    def __init__(self, row, col, fire_state="unburned", fire_intensity=0.0):
        self.row = row
        self.col = col
        self.elevation_m = 100.0
        self.slope_degrees = 10.0
        self.vegetation_density = 0.8
        self.moisture = 0.2
        self.fire_state = fire_state
        self.fire_intensity = fire_intensity

    def model_copy(self, update):
        values = {
            "row": self.row,
            "col": self.col,
            "fire_state": self.fire_state,
            "fire_intensity": self.fire_intensity,
        }
        values.update(update)
        return FakeCell(**values)

    def model_dump(self):
        return {
            "row": self.row,
            "col": self.col,
            "fire_state": self.fire_state,
            "fire_intensity": self.fire_intensity,
        }


class SimulationEngineCompletionTests(unittest.TestCase):
    def make_engine(self, total_steps):
        simulation_id = "unit-test-simulation"
        grid = [
            FakeCell(row, col)
            for row in range(64)
            for col in range(64)
        ]
        state = SimpleNamespace(
            status="running",
            current_step=0,
            total_steps=total_steps,
            timestep_minutes=10,
            elapsed_minutes=0,
            grid_version=0,
            environment=SimpleNamespace(
                temperature=35.0,
                humidity=30.0,
                wind_speed=15.0,
                wind_direction=90.0,
                precipitation=0.0,
            ),
            statistics=SimpleNamespace(
                burning_cells=0,
                burned_cells=0,
                burned_area_m2=0.0,
            ),
        )

        class FakeManager:
            def __init__(self):
                self.grids = {simulation_id: grid}

            def get_simulation(self, requested_id):
                if requested_id != simulation_id:
                    raise ValueError("Simulation not found")
                return state

        manager = FakeManager()
        return SimulationEngine(manager), state, simulation_id

    def test_fixed_duration_does_not_finish_when_fire_is_absent(self):
        engine, state, simulation_id = self.make_engine(total_steps=10)

        first_result = engine.advance_step(simulation_id)
        self.assertEqual(first_result["current_step"], 1)
        self.assertEqual(first_result["status"], "running")

        for _ in range(8):
            engine.advance_step(simulation_id)

        self.assertEqual(state.current_step, 9)
        self.assertEqual(state.status, "running")

        final_result = engine.advance_step(simulation_id)
        self.assertEqual(final_result["current_step"], 10)
        self.assertEqual(final_result["status"], "completed")

    def test_open_ended_simulation_finishes_when_no_fire_is_active(self):
        engine, state, simulation_id = self.make_engine(total_steps=None)

        result = engine.advance_step(simulation_id)

        self.assertEqual(result["current_step"], 1)
        self.assertEqual(result["status"], "completed")
        self.assertEqual(state.status, "completed")


if __name__ == "__main__":
    unittest.main()
