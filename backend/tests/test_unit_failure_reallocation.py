import unittest
from unittest.mock import patch

from app.api.agents import fail_simulation_unit
from app.models.agents import (
    AllocationAssignment,
    AllocationUnit,
    AgentPosition,
)
from app.models.environment import GridCell
from app.models.simulation import WeatherConditions
from app.simulation.state_manager import SimulationManager


class UnitFailureReallocationTests(unittest.TestCase):
    def test_failed_unit_target_is_reassigned_to_available_unit(self):
        manager = SimulationManager()
        simulation_id = "unit-failure-reallocation-test"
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
        manager.create_simulation(simulation_id, grid, weather, total_steps=10)
        manager.start_simulation(simulation_id)

        units = [
            AllocationUnit(
                unit_id="U1",
                unit_type="fire_engine",
                position=AgentPosition(row=5, col=5),
                status="available",
                speed_mps=10,
                capacity=100,
                available_capacity=100,
                capacity_unit="litres",
            ),
            AllocationUnit(
                unit_id="U2",
                unit_type="fire_engine",
                position=AgentPosition(row=8, col=8),
                status="available",
                speed_mps=10,
                capacity=100,
                available_capacity=100,
                capacity_unit="litres",
            ),
        ]
        manager.register_units(simulation_id, units)

        manager.store_predictions(
            simulation_id,
            [{"row": 10, "col": 10, "risk_score": 0.95, "risk_category": "critical"}],
            timestep=0,
            grid_version=0,
        )
        manager.store_resource_demands(
            simulation_id,
            [{"row": 10, "col": 10, "required_capacity": 50, "capacity_unit": "litres"}],
            timestep=0,
            grid_version=0,
        )

        manager.apply_allocations(
            simulation_id,
            [
                AllocationAssignment(
                    unit_id="U1",
                    target=AgentPosition(row=10, col=10),
                    allocation_status="assigned",
                    estimated_travel_distance_m=500,
                    estimated_travel_time_seconds=50,
                    allocated_capacity=50,
                    capacity_unit="litres",
                )
            ],
        )

        with patch("app.api.agents.simulation_manager", manager):
            response = fail_simulation_unit(simulation_id, "U1")

        self.assertEqual(response.unit.status, "failed")
        self.assertIsNotNone(response.reallocation)
        self.assertEqual(len(response.reallocation.assignments), 1)
        self.assertEqual(response.reallocation.assignments[0].unit_id, "U2")
        self.assertEqual(
            response.reallocation.assignments[0].target.model_dump(),
            {"row": 10, "col": 10},
        )
        self.assertEqual(manager.get_unit(simulation_id, "U2").status, "deployed")
        self.assertEqual(manager.reallocation_counts[simulation_id], 1)
        self.assertEqual(len(manager.replanning_durations_ms[simulation_id]), 1)
        self.assertGreaterEqual(manager.replanning_durations_ms[simulation_id][0], 0.0)


if __name__ == "__main__":
    unittest.main()
