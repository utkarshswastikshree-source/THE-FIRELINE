import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app.api.simulations import get_simulation_analytics
from app.api.agents import fail_simulation_unit
from app.models.agents import (
    AgentPosition,
    AllocationAssignment,
    AllocationUnit,
)
from app.models.environment import GridCell
from app.models.simulation import WeatherConditions
from app.simulation.engine import SimulationEngine
from app.simulation.state_manager import SimulationManager


class MissionAnalyticsTests(unittest.TestCase):
    def make_manager(self, simulation_id="analytics-test", fire_overrides=None, total_steps=5):
        fire_overrides = fire_overrides or {}
        manager = SimulationManager()
        grid = []
        for row in range(64):
            for col in range(64):
                values = fire_overrides.get((row, col), {})
                grid.append(
                    GridCell(
                        row=row,
                        col=col,
                        elevation_m=100,
                        slope_degrees=values.get("slope_degrees", 10),
                        vegetation_density=values.get("vegetation_density", 0.8),
                        moisture=values.get("moisture", 0.2),
                        fire_state=values.get("fire_state", "unburned"),
                        fire_intensity=values.get("fire_intensity", 0),
                    )
                )
        weather = WeatherConditions(
            temperature=35,
            humidity=30,
            wind_speed=15,
            wind_direction=90,
            precipitation=0,
        )
        manager.create_simulation(
            simulation_id=simulation_id,
            grid=grid,
            weather=weather,
            total_steps=total_steps,
        )
        return manager

    def analytics(self, manager, simulation_id="analytics-test"):
        with patch("app.api.simulations.simulation_manager", manager):
            return get_simulation_analytics(simulation_id).model_dump()

    def register_unit(self, manager, simulation_id, unit_id="U1", capacity=200,
                      available=200, capacity_unit="litres"):
        manager.register_units(
            simulation_id,
            [
                AllocationUnit(
                    unit_id=unit_id,
                    unit_type="fire_engine",
                    position=AgentPosition(row=2, col=2),
                    status="available",
                    speed_mps=10,
                    capacity=capacity,
                    available_capacity=available,
                    capacity_unit=capacity_unit,
                )
            ],
        )

    def consume_capacity(self, manager, simulation_id, amount=120):
        manager.apply_allocations(
            simulation_id,
            [
                AllocationAssignment(
                    unit_id="U1",
                    target=AgentPosition(row=10, col=10),
                    allocation_status="assigned",
                    estimated_travel_distance_m=500,
                    estimated_travel_time_seconds=50,
                    allocated_capacity=amount,
                    capacity_unit="litres",
                )
            ],
        )
        manager.complete_unit_assignment(simulation_id, "U1", amount)

    def test_endpoint_returns_observed_fire_and_resource_metrics(self):
        manager = self.make_manager(
            fire_overrides={
                (0, 0): {"fire_state": "burned"},
                (0, 1): {"fire_state": "burning", "fire_intensity": 0.8},
            }
        )
        self.register_unit(manager, "analytics-test")
        result = self.analytics(manager)

        self.assertEqual(result["simulation_status"], "created")
        self.assertEqual(result["current_step"], 0)
        self.assertEqual(result["elapsed_minutes"], 0)
        self.assertEqual(result["fire"]["burned_cells"], 1)
        self.assertEqual(result["fire"]["burning_cells"], 1)
        self.assertEqual(result["fire"]["burned_area_ha"], 1.0)
        self.assertEqual(result["fire"]["burning_area_ha"], 1.0)
        self.assertEqual(result["resources"]["total_units"], 1)
        self.assertEqual(result["resources"]["deployed_units"], 0)

    def test_area_conversion_uses_configured_cell_size(self):
        manager = self.make_manager(
            fire_overrides={
                (0, col): {"fire_state": "burned"} for col in range(10)
            }
        )
        result = self.analytics(manager)
        self.assertEqual(result["fire"]["burned_area_ha"], 10.0)

    def test_containment_is_recorded_once_after_observed_ignition(self):
        manager = self.make_manager(
            fire_overrides={
                (32, 32): {
                    "fire_state": "burning",
                    "fire_intensity": 0.1,
                    "vegetation_density": 0.0,
                    "moisture": 1.0,
                    "slope_degrees": 0,
                }
            },
            total_steps=3,
        )
        manager.start_simulation("analytics-test")
        engine = SimulationEngine(manager)

        engine.advance_step("analytics-test")
        first = self.analytics(manager)
        self.assertEqual(first["fire"]["containment_time_minutes"], 10)
        self.assertEqual(first["elapsed_minutes"], 10)

        engine.advance_step("analytics-test")
        second = self.analytics(manager)
        self.assertEqual(second["fire"]["containment_time_minutes"], 10)
        self.assertEqual(second["elapsed_minutes"], 20)

    def test_no_ignition_never_records_containment(self):
        manager = self.make_manager(total_steps=None)
        manager.start_simulation("analytics-test")
        SimulationEngine(manager).advance_step("analytics-test")

        result = self.analytics(manager)
        self.assertEqual(result["simulation_status"], "completed")
        self.assertIsNone(result["fire"]["containment_time_minutes"])

    def test_fixed_duration_completion_with_active_fire_is_not_containment(self):
        overrides = {
            (32, 32): {
                "fire_state": "burning",
                "fire_intensity": 1.0,
                "vegetation_density": 1.0,
                "moisture": 0.0,
                "slope_degrees": 45,
            }
        }
        for position in ((31, 32), (33, 32), (32, 31), (32, 33)):
            overrides[position] = {
                "vegetation_density": 1.0,
                "moisture": 0.0,
                "slope_degrees": 45,
            }
        manager = self.make_manager(
            fire_overrides=overrides,
            total_steps=1,
        )
        manager.start_simulation("analytics-test")
        result = SimulationEngine(manager).advance_step("analytics-test")

        self.assertEqual(result["status"], "completed")
        self.assertGreater(result["burning_cells"], 0)
        self.assertIsNone(
            self.analytics(manager)["fire"]["containment_time_minutes"]
        )

    def test_registration_history_is_not_current_run_consumption(self):
        manager = self.make_manager()
        self.register_unit(manager, "analytics-test", capacity=200, available=100)
        unit = manager.get_unit("analytics-test", "U1")
        self.assertEqual(unit.consumed_capacity, 100)
        self.assertEqual(unit.run_consumed_capacity, 0)
        result = self.analytics(manager)
        self.assertEqual(result["resources"]["consumed_capacity"], 0)

    def test_completed_unit_records_actual_run_consumption(self):
        manager = self.make_manager()
        self.register_unit(manager, "analytics-test")
        self.consume_capacity(manager, "analytics-test", 120)

        unit = manager.get_unit("analytics-test", "U1")
        self.assertEqual(unit.consumed_capacity, 120)
        self.assertEqual(unit.run_consumed_capacity, 120)

        result = self.analytics(manager)
        self.assertEqual(result["resources"]["consumed_capacity"], 120)
        self.assertEqual(result["resources"]["capacity_unit"], "litres")

    def test_mixed_capacity_units_do_not_produce_invalid_aggregate(self):
        manager = self.make_manager()
        manager.register_units(
            "analytics-test",
            [
                AllocationUnit(
                    unit_id="U1", unit_type="fire_engine",
                    position=AgentPosition(row=1, col=1), status="available",
                    speed_mps=10, capacity=200, available_capacity=200,
                    capacity_unit="litres",
                ),
                AllocationUnit(
                    unit_id="U2", unit_type="water_tanker",
                    position=AgentPosition(row=2, col=2), status="available",
                    speed_mps=10, capacity=10, available_capacity=10,
                    capacity_unit="gallons",
                ),
            ],
        )
        result = self.analytics(manager)
        self.assertIsNone(result["resources"]["consumed_capacity"])
        self.assertIsNone(result["resources"]["capacity_unit"])

    def test_optimization_telemetry_uses_only_recorded_measurements(self):
        manager = self.make_manager()
        manager.record_replanning_duration("analytics-test", 2.5)
        manager.record_replanning_duration("analytics-test", 4.5)
        manager.record_successful_reallocation("analytics-test")

        result = self.analytics(manager)
        self.assertEqual(result["optimization"]["reallocation_count"], 1)
        self.assertEqual(result["optimization"]["total_replanning_time_ms"], 7.0)
        self.assertEqual(result["optimization"]["average_replanning_time_ms"], 3.5)
        self.assertEqual(result["optimization"]["last_replanning_time_ms"], 4.5)

    def test_reset_clears_run_metrics_and_preserves_lifetime_history(self):
        manager = self.make_manager()
        self.register_unit(manager, "analytics-test")
        self.consume_capacity(manager, "analytics-test", 120)
        manager.record_replanning_duration("analytics-test", 3.0)
        manager.record_successful_reallocation("analytics-test")

        manager.reset_simulation("analytics-test")
        unit = manager.get_unit("analytics-test", "U1")

        self.assertEqual(unit.consumed_capacity, 120)
        self.assertEqual(unit.run_consumed_capacity, 0)
        self.assertEqual(unit.available_capacity, 80)
        self.assertEqual(unit.status, "available")

        result = self.analytics(manager)
        self.assertEqual(result["resources"]["consumed_capacity"], 0)
        self.assertEqual(result["optimization"]["reallocation_count"], 0)
        self.assertIsNone(result["optimization"]["total_replanning_time_ms"])
        self.assertIsNone(result["fire"]["containment_time_minutes"])

    def test_movement_protection_and_undefined_percentage_remain_null(self):
        manager = self.make_manager()
        result = self.analytics(manager)
        self.assertIsNone(result["fire"]["containment_percentage"])
        self.assertIsNone(result["movement"]["cumulative_distance_m"])
        self.assertIsNone(result["movement"]["cumulative_travel_time_seconds"])
        self.assertIsNone(result["protection"]["protected_cells"])
        self.assertIsNone(result["protection"]["protected_area_ha"])

    def test_analytics_reads_do_not_mutate_prediction_or_demand_versions(self):
        manager = self.make_manager()
        manager.store_predictions(
            "analytics-test",
            [{"row": 1, "col": 1, "risk_score": 0.5, "risk_category": "medium"}],
            timestep=0,
            grid_version=0,
        )
        manager.store_resource_demands(
            "analytics-test", [], timestep=0, grid_version=0
        )
        prediction_before = manager.get_predictions("analytics-test")
        demands_before = manager.get_resource_demands("analytics-test")

        self.analytics(manager)
        self.analytics(manager)

        self.assertEqual(manager.get_predictions("analytics-test"), prediction_before)
        self.assertEqual(manager.get_resource_demands("analytics-test"), demands_before)


    def test_failed_unit_without_replacement_does_not_increment_reallocation_count(self):
        manager = self.make_manager()
        self.register_unit(manager, "analytics-test")
        with patch("app.api.agents.simulation_manager", manager):
            response = fail_simulation_unit("analytics-test", "U1")

        self.assertIsNone(response.reallocation)
        self.assertEqual(manager.reallocation_counts["analytics-test"], 0)

    def test_unknown_simulation_returns_404(self):
        manager = self.make_manager()
        with patch("app.api.simulations.simulation_manager", manager):
            with self.assertRaises(HTTPException) as raised:
                get_simulation_analytics("missing-simulation")
        self.assertEqual(raised.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()


class InitialGridStatisticsTests(unittest.TestCase):
    def test_initial_fire_counts_are_populated_at_creation(self):
        manager = SimulationManager()
        grid = []
        for row in range(64):
            for col in range(64):
                is_burning = (row, col) in {(27, 21), (42, 34)}
                grid.append(
                    GridCell(
                        row=row,
                        col=col,
                        elevation_m=100,
                        slope_degrees=10,
                        vegetation_density=0.8,
                        moisture=0.2,
                        fire_state="burning" if is_burning else "unburned",
                        fire_intensity=0.85 if is_burning else 0,
                    )
                )
        weather = WeatherConditions(
            temperature=34.2,
            humidity=22,
            wind_speed=28,
            wind_direction=52,
            precipitation=0,
        )

        state = manager.create_simulation(
            simulation_id="initial-grid-statistics-test",
            grid=grid,
            weather=weather,
            total_steps=18,
        )

        self.assertEqual(state.statistics.burning_cells, 2)
        self.assertEqual(state.statistics.burned_cells, 0)
        self.assertEqual(state.statistics.burned_area_m2, 0)
        self.assertTrue(state.has_ignited)
