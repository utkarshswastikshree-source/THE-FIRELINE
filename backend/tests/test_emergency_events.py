import unittest
from unittest.mock import patch

from fastapi import HTTPException

from app.api.simulations import EmergencyEventRequest, apply_emergency_event
from app.api.predictions import create_prediction
from app.api.agents import allocate_agents
from app.models.agents import AgentPosition, AllocationRequest, AllocationUnit
from app.models.prediction import PredictionRequest
from app.models.environment import GridCell
from app.models.simulation import WeatherConditions
from app.simulation.state_manager import SimulationManager
from app.prediction.risk_predictor import generate_adaptation_signals


class EmergencyEventTests(unittest.TestCase):
    def setUp(self):
        self.manager = SimulationManager()
        grid = []
        for row in range(64):
            for col in range(64):
                grid.append(GridCell(
                    row=row,
                    col=col,
                    elevation_m=100,
                    slope_degrees=5,
                    vegetation_density=0.8,
                    moisture=0.2,
                    fire_state="burning" if (row, col) == (27, 21) else "unburned",
                    fire_intensity=0.85 if (row, col) == (27, 21) else 0,
                ))
        weather = WeatherConditions(
            temperature=34, humidity=22, wind_speed=28,
            wind_direction=52, precipitation=0,
        )
        self.manager.create_simulation("event-test", grid, weather, total_steps=18)
        self.manager.start_simulation("event-test")
        self.manager.register_units("event-test", [
            AllocationUnit(
                unit_id="ENG-1",
                unit_type="engine",
                position=AgentPosition(row=20, col=20),
                status="available",
                speed_mps=10,
                capacity=100,
                available_capacity=100,
                capacity_unit="litres",
            )
        ])

    def call_event(self, request):
        with patch("app.api.simulations.simulation_manager", self.manager):
            return apply_emergency_event("event-test", request)

    def test_wind_reversal_updates_direction_and_invalidates_snapshots(self):
        result = self.call_event(EmergencyEventRequest(type="wind_reversal"))
        self.assertEqual(result["simulation"].environment.wind_direction, 232)
        self.assertEqual(result["event"]["wind_direction"], 232)

    def test_wind_surge_updates_speed_and_humidity(self):
        result = self.call_event(EmergencyEventRequest(type="wind_surge"))
        self.assertEqual(result["simulation"].environment.wind_speed, 50)
        self.assertEqual(result["simulation"].environment.humidity, 18)

    def test_secondary_ignition_changes_grid_and_versions_it(self):
        result = self.call_event(EmergencyEventRequest(
            type="secondary_ignition", row=10, col=10
        ))
        self.assertGreater(result["event"]["ignited_cells"], 0)
        self.assertGreater(result["simulation"].grid_version, 0)
        self.assertGreater(result["simulation"].statistics.burning_cells, 1)

    def test_resource_limit_reduces_available_capacity_without_consumption(self):
        result = self.call_event(EmergencyEventRequest(type="resource_limit"))
        unit = self.manager.get_unit("event-test", "ENG-1")
        self.assertEqual(unit.available_capacity, 65)
        self.assertEqual(unit.consumed_capacity, 0)
        self.assertEqual(result["event"]["capacity_factor"], 0.65)

    def test_resource_limit_is_not_applied_twice_in_one_run(self):
        self.call_event(EmergencyEventRequest(type="resource_limit"))
        second = self.call_event(EmergencyEventRequest(type="resource_limit"))
        unit = self.manager.get_unit("event-test", "ENG-1")
        self.assertEqual(unit.available_capacity, 65)
        self.assertTrue(second["event"]["already_active"])
        self.assertEqual(second["event"]["affected_units"], [])

    def test_reset_clears_resource_limit_for_next_run(self):
        self.call_event(EmergencyEventRequest(type="resource_limit"))
        self.manager.reset_simulation("event-test")
        self.manager.start_simulation("event-test")
        result = self.call_event(EmergencyEventRequest(type="resource_limit"))
        unit = self.manager.get_unit("event-test", "ENG-1")
        self.assertEqual(unit.available_capacity, 65)
        self.assertFalse(result["event"]["already_active"])

    def test_unit_failure_marks_selected_unit_failed(self):
        result = self.call_event(EmergencyEventRequest(
            type="unit_failure", unit_id="ENG-1"
        ))
        self.assertEqual(result["event"]["unit"]["status"], "failed")

    def test_secondary_ignition_uses_default_location_without_selection(self):
        result = self.call_event(EmergencyEventRequest(type="secondary_ignition"))
        self.assertGreater(result["event"]["ignited_cells"], 0)
        self.assertIn((result["event"]["row"], result["event"]["col"]),
                      {(14, 18), (46, 16), (24, 46), (12, 42)})

    def test_wind_surge_is_capped_at_95_kmh(self):
        state = self.manager.get_simulation("event-test")
        state.environment.wind_speed = 90
        result = self.call_event(EmergencyEventRequest(type="wind_surge"))
        self.assertEqual(result["simulation"].environment.wind_speed, 95)


    def test_adaptation_signals_are_generated_from_weather_and_sector_risk(self):
        signals = generate_adaptation_signals(
            {"wind_speed": 28, "humidity": 22},
            [
                {"sector_id": "A1", "critical_cells": 3, "high_risk_cells": 8},
                {"sector_id": "B2", "critical_cells": 0, "high_risk_cells": 5},
            ],
        )
        signal_ids = {signal["id"] for signal in signals}
        self.assertIn("high-wind-spread", signal_ids)
        self.assertIn("low-humidity-fuel-drying", signal_ids)
        self.assertIn("critical-sector-A1", signal_ids)
        self.assertIn("elevated-sector-B2", signal_ids)
        self.assertTrue(all(signal["severity"] in {"critical", "warning", "info"}
                            for signal in signals))

    def test_prediction_response_includes_adaptation_signals(self):
        state = self.manager.get_simulation("event-test")
        request = PredictionRequest(
            simulation_id="event-test",
            weather=state.environment.model_dump(),
            cells=[{
                "row": cell.row, "col": cell.col,
                "vegetation_density": cell.vegetation_density,
                "moisture": cell.moisture,
                "fire_intensity": cell.fire_intensity,
            } for cell in self.manager.grids["event-test"]],
        )
        with patch("app.api.predictions.simulation_manager", self.manager):
            prediction = create_prediction(request)
        self.assertGreater(len(prediction.adaptation_signals), 0)
        self.assertTrue(all(signal.id and signal.title and signal.detail
                            for signal in prediction.adaptation_signals))

    def test_event_prediction_allocation_workflow_rejects_stale_snapshot(self):
        self.call_event(EmergencyEventRequest(type="secondary_ignition", row=10, col=10))
        state = self.manager.get_simulation("event-test")
        request = PredictionRequest(
            simulation_id="event-test",
            weather=state.environment.model_dump(),
            cells=[{
                "row": cell.row, "col": cell.col,
                "vegetation_density": cell.vegetation_density,
                "moisture": cell.moisture,
                "fire_intensity": cell.fire_intensity,
            } for cell in self.manager.grids["event-test"]],
        )
        with patch("app.api.predictions.simulation_manager", self.manager):
            prediction = create_prediction(request)
        demand_snapshot = self.manager.get_resource_demands("event-test")
        self.assertEqual(prediction.grid_version, state.grid_version)
        self.assertEqual(demand_snapshot["grid_version"], state.grid_version)
        units = self.manager.get_units("event-test")
        allocation_request = AllocationRequest(
            simulation_id="event-test",
            timestep=prediction.timestep,
            grid_version=prediction.grid_version,
            predictions=[item.model_dump() for item in prediction.predictions],
            units=[AllocationUnit.model_validate(
                unit.model_dump(include=set(AllocationUnit.model_fields.keys()))
            ) for unit in units],
            resource_demands=demand_snapshot["resource_demands"],
        )
        with patch("app.api.agents.simulation_manager", self.manager):
            allocation = allocate_agents(allocation_request)
        self.assertEqual(allocation.summary.total_units, 1)

        self.call_event(EmergencyEventRequest(type="wind_reversal"))
        with patch("app.api.agents.simulation_manager", self.manager):
            with self.assertRaises(HTTPException) as raised:
                allocate_agents(allocation_request)
        self.assertEqual(raised.exception.status_code, 409)

    def test_event_rejected_when_simulation_not_running(self):
        self.manager.pause_simulation("event-test")
        with self.assertRaises(HTTPException) as raised:
            self.call_event(EmergencyEventRequest(type="wind_reversal"))
        self.assertEqual(raised.exception.status_code, 409)


if __name__ == "__main__":
    unittest.main()
