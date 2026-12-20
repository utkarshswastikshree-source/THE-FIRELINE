
from copy import deepcopy
from functools import wraps
from math import isfinite
from threading import RLock
from typing import Dict, List, Optional

from app.models.environment import GridCell
from app.models.simulation import (
    SimulationState,
    WeatherConditions
)
from app.simulation.fire_fronts import derive_active_fire_fronts
from app.models.agents import (
    AllocationUnit,
    AllocationAssignment,
    SimulationUnit
)


def _synchronized(method):
    """Serialize state reads/writes so analytics can capture one consistent snapshot."""
    @wraps(method)
    def wrapper(self, *args, **kwargs):
        with self._lock:
            return method(self, *args, **kwargs)
    return wrapper


class SimulationManager:

    def __init__(self):

        self._lock = RLock()

        self.simulations: Dict[str, SimulationState] = {}

        self.grids: Dict[str, List[GridCell]] = {}

        self.initial_grids: Dict[str, List[GridCell]] = {}

        self.initial_weather: Dict[str, WeatherConditions] = {}

        # Persistent firefighting units per simulation
        self.units: Dict[str, Dict[str, SimulationUnit]] = {}

        # Versioned prediction and resource-demand snapshots per simulation.
        self.predictions: Dict[str, List[dict]] = {}
        self.resource_demands: Dict[str, List[dict]] = {}

        self.prediction_version: Dict[str, int] = {}
        self.demand_version: Dict[str, int] = {}

        self.prediction_step: Dict[str, Optional[int]] = {}
        self.demand_step: Dict[str, Optional[int]] = {}

        self.prediction_grid_version: Dict[str, Optional[int]] = {}
        self.demand_grid_version: Dict[str, Optional[int]] = {}

        # Run-scoped optimization telemetry; M4 records measured durations.
        self.reallocation_counts: Dict[str, int] = {}
        self.replanning_durations_ms: Dict[str, List[float]] = {}

        # A resource-limit event is a one-time run-scoped capacity constraint.
        self.resource_limit_active: Dict[str, bool] = {}


    # ----------------------------------
    # CREATE SIMULATION
    # ----------------------------------

    @_synchronized
    def create_simulation(
        self,
        simulation_id: str,
        grid: List[GridCell],
        weather: WeatherConditions,
        total_steps: Optional[int] = None
    ):

        if simulation_id in self.simulations:
            raise ValueError("Simulation already exists")

        if len(grid) != 4096:
            raise ValueError(
                "Grid must contain exactly 4096 cells"
            )

        coordinates = {
            (cell.row, cell.col) for cell in grid
        }

        if len(coordinates) != 4096:
            raise ValueError(
                "Grid contains duplicate cell coordinates"
            )

        initial_burning = any(cell.fire_state == "burning" for cell in grid)
        initial_ignited = initial_burning or any(
            cell.fire_state == "burned" for cell in grid
        )
        initial_burned_only = (
            initial_ignited and not initial_burning
        )

        initial_burning_count = sum(
            1 for cell in grid if cell.fire_state == "burning"
        )
        initial_burned_count = sum(
            1 for cell in grid if cell.fire_state == "burned"
        )

        state = SimulationState(
            simulation_id=simulation_id,
            status="created",
            total_steps=total_steps,
            environment=deepcopy(weather),
            has_ignited=initial_ignited,
            containment_time_minutes=0 if initial_burned_only else None
        )
        # The initial grid is already an observed simulation state. Seed its
        # counters so analytics and the first UI render agree before step one.
        state.statistics.burning_cells = initial_burning_count
        state.statistics.burned_cells = initial_burned_count
        state.statistics.burned_area_m2 = (
            initial_burned_count * 100 * 100
        )
        state.statistics.active_fire_zones = len(derive_active_fire_fronts(grid))

        self.simulations[simulation_id] = state

        self.grids[simulation_id] = deepcopy(grid)

        self.initial_grids[simulation_id] = deepcopy(grid)

        self.initial_weather[simulation_id] = deepcopy(weather)

        self.units[simulation_id] = {}

        self.predictions[simulation_id] = []
        self.resource_demands[simulation_id] = []

        self.prediction_version[simulation_id] = 0
        self.demand_version[simulation_id] = 0

        self.prediction_step[simulation_id] = None
        self.demand_step[simulation_id] = None

        self.prediction_grid_version[simulation_id] = None
        self.demand_grid_version[simulation_id] = None

        self.reallocation_counts[simulation_id] = 0
        self.replanning_durations_ms[simulation_id] = []
        self.resource_limit_active[simulation_id] = False

        return state


    # ----------------------------------
    # STORE / READ PREDICTION SNAPSHOTS
    # ----------------------------------

    @_synchronized
    def store_predictions(
        self,
        simulation_id: str,
        predictions: List[dict],
        timestep: Optional[int] = None,
        grid_version: Optional[int] = None
    ):
        state = self.get_simulation(simulation_id)
        if not predictions:
            raise ValueError("Predictions cannot be empty")

        snapshot_step = state.current_step if timestep is None else timestep
        snapshot_grid_version = (
            state.grid_version if grid_version is None else grid_version
        )

        # Validate before mutating stored data or version counters.
        if snapshot_step != state.current_step:
            raise ValueError("Cannot store predictions for a stale timestep")
        if snapshot_grid_version != state.grid_version:
            raise ValueError("Cannot store predictions for a stale grid version")

        self.predictions[simulation_id] = deepcopy(predictions)
        self.prediction_version[simulation_id] += 1
        self.prediction_step[simulation_id] = snapshot_step
        self.prediction_grid_version[simulation_id] = snapshot_grid_version
        return self.get_predictions(simulation_id)

    @_synchronized
    def get_predictions(self, simulation_id: str):
        self.get_simulation(simulation_id)
        return {
            "predictions": deepcopy(self.predictions[simulation_id]),
            "version": self.prediction_version[simulation_id],
            "timestep": self.prediction_step[simulation_id],
            "grid_version": self.prediction_grid_version[simulation_id],
        }

    # ----------------------------------
    # STORE / READ RESOURCE-DEMAND SNAPSHOTS
    # ----------------------------------

    @_synchronized
    def store_resource_demands(
        self,
        simulation_id: str,
        resource_demands: List[dict],
        timestep: Optional[int] = None,
        grid_version: Optional[int] = None
    ):
        state = self.get_simulation(simulation_id)
        snapshot_step = state.current_step if timestep is None else timestep
        snapshot_grid_version = (
            state.grid_version if grid_version is None else grid_version
        )

        # Validate before mutating stored data or version counters.
        if snapshot_step != state.current_step:
            raise ValueError("Cannot store demands for a stale timestep")
        if snapshot_grid_version != state.grid_version:
            raise ValueError("Cannot store demands for a stale grid version")

        self.resource_demands[simulation_id] = deepcopy(resource_demands)
        self.demand_version[simulation_id] += 1
        self.demand_step[simulation_id] = snapshot_step
        self.demand_grid_version[simulation_id] = snapshot_grid_version
        return self.get_resource_demands(simulation_id)

    @_synchronized
    def get_resource_demands(self, simulation_id: str):
        self.get_simulation(simulation_id)
        return {
            "resource_demands": deepcopy(self.resource_demands[simulation_id]),
            "version": self.demand_version[simulation_id],
            "timestep": self.demand_step[simulation_id],
            "grid_version": self.demand_grid_version[simulation_id],
        }

    # ----------------------------------
    # CHECK ALLOCATION SNAPSHOT FRESHNESS
    # ----------------------------------

    @_synchronized
    def get_allocation_data(self, simulation_id: str):
        state = self.get_simulation(simulation_id)
        predictions = self.get_predictions(simulation_id)
        demands = self.get_resource_demands(simulation_id)

        if not predictions["predictions"]:
            raise ValueError("No predictions available for this simulation")
        if predictions["timestep"] != demands["timestep"]:
            raise ValueError("Predictions and resource demands have different timesteps")
        if predictions["timestep"] != state.current_step:
            raise ValueError("Allocation data is outdated for the current simulation step")
        if predictions["grid_version"] != demands["grid_version"]:
            raise ValueError("Predictions and resource demands have different grid versions")
        if predictions["grid_version"] != state.grid_version:
            raise ValueError("Allocation data is outdated for the current grid version")

        return {
            "predictions": predictions["predictions"],
            "resource_demands": demands["resource_demands"],
            "prediction_version": predictions["version"],
            "demand_version": demands["version"],
            "timestep": predictions["timestep"],
            "grid_version": predictions["grid_version"],
        }

    @_synchronized
    def get_counterfactual_snapshot(self, simulation_id: str):
        """Return an immutable copy of the current scenario input snapshot."""
        state = self.get_simulation(simulation_id)
        allocation = self.get_allocation_data(simulation_id)
        return {
            "grid": deepcopy(self.grids[simulation_id]),
            "weather": deepcopy(state.environment).model_dump(),
            "timestep_minutes": state.timestep_minutes,
            "current_step": state.current_step,
            "grid_version": state.grid_version,
            "units": deepcopy(list(self.units[simulation_id].values())),
            "allocation": allocation,
        }


    # ----------------------------------
    # GET SIMULATION
    # ----------------------------------

    @_synchronized
    def get_simulation(self, simulation_id: str):

        if simulation_id not in self.simulations:
            raise ValueError("Simulation not found")

        return self.simulations[simulation_id]


    # ----------------------------------
    # UPDATE WEATHER
    # ----------------------------------

    @_synchronized
    def update_weather(self, simulation_id, weather):

        state = self.get_simulation(simulation_id)

        if state.status != "running":
            raise ValueError(
                "Weather can only be updated during a running simulation"
            )

        state.environment = deepcopy(weather)

        # Version the full prediction input snapshot (grid + environment).
        # This also makes in-flight predictions using old weather stale.
        state.grid_version += 1

        # Weather changes invalidate all derived snapshots.
        self.predictions[simulation_id] = []
        self.resource_demands[simulation_id] = []
        self.prediction_step[simulation_id] = None
        self.demand_step[simulation_id] = None
        self.prediction_grid_version[simulation_id] = None
        self.demand_grid_version[simulation_id] = None

        return state


    @_synchronized
    def apply_secondary_ignition(
        self,
        simulation_id: str,
        row: int,
        col: int,
        intensity: float = 0.82,
    ):
        """Ignite a bounded local cluster and invalidate derived snapshots."""
        state = self.get_simulation(simulation_id)
        if state.status != "running":
            raise ValueError("Secondary ignition requires a running simulation")
        if not (0 <= row < 64 and 0 <= col < 64):
            raise ValueError("Ignition coordinates must be inside the 64x64 grid")
        if not (0 < intensity <= 1):
            raise ValueError("Ignition intensity must be in (0, 1]")

        updated = []
        ignited = 0
        for cell in self.grids[simulation_id]:
            distance_sq = (cell.row - row) ** 2 + (cell.col - col) ** 2
            if distance_sq <= 2 and cell.fire_state == "unburned":
                if cell.vegetation_density <= 0 or cell.moisture >= 0.99:
                    updated.append(cell)
                    continue
                updated.append(cell.model_copy(update={
                    "fire_state": "burning",
                    "fire_intensity": intensity,
                }))
                ignited += 1
            else:
                updated.append(cell)

        if ignited == 0:
            raise ValueError("Ignition location has no eligible unburned fuel cells")

        self.grids[simulation_id] = updated
        state.has_ignited = True
        state.statistics.burning_cells = sum(
            1 for cell in updated if cell.fire_state == "burning"
        )
        state.statistics.burned_cells = sum(
            1 for cell in updated if cell.fire_state == "burned"
        )
        state.statistics.burned_area_m2 = (
            state.statistics.burned_cells * 100 * 100
        )
        state.statistics.active_fire_zones = len(derive_active_fire_fronts(updated))
        self._invalidate_derived_snapshots(simulation_id)
        return {"ignited_cells": ignited, "grid_version": state.grid_version}

    @_synchronized
    def apply_resource_limit(self, simulation_id: str, factor: float = 0.65):
        """Reduce currently available fleet capacity without falsifying consumption."""
        self.get_simulation(simulation_id)
        if not (0 < factor <= 1):
            raise ValueError("Resource limit factor must be in (0, 1]")
        if self.resource_limit_active[simulation_id]:
            return {
                "affected_units": [],
                "capacity_factor": factor,
                "already_active": True,
            }
        limited = []
        for unit in self.units[simulation_id].values():
            if unit.status == "failed":
                continue
            unit.available_capacity = round(unit.available_capacity * factor, 6)
            limited.append(unit.unit_id)
        self.resource_limit_active[simulation_id] = True
        return {
            "affected_units": limited,
            "capacity_factor": factor,
            "already_active": False,
        }

    def _invalidate_derived_snapshots(self, simulation_id: str):
        state = self.simulations[simulation_id]
        state.grid_version += 1
        self.predictions[simulation_id] = []
        self.resource_demands[simulation_id] = []
        self.prediction_step[simulation_id] = None
        self.demand_step[simulation_id] = None
        self.prediction_grid_version[simulation_id] = None
        self.demand_grid_version[simulation_id] = None

    # ----------------------------------
    # START SIMULATION
    # ----------------------------------

    @_synchronized
    def start_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "created":
            raise ValueError("Simulation cannot be started")

        state.status = "running"

        return state


    # ----------------------------------
    # PAUSE SIMULATION
    # ----------------------------------

    @_synchronized
    def pause_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "running":
            raise ValueError("Simulation is not running")

        state.status = "paused"

        return state


    # ----------------------------------
    # RESUME SIMULATION
    # ----------------------------------

    @_synchronized
    def resume_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "paused":
            raise ValueError("Simulation is not paused")

        state.status = "running"

        return state


    # ----------------------------------
    # REGISTER UNITS
    # ----------------------------------

    @_synchronized
    def register_units(
        self,
        simulation_id: str,
        units: List[AllocationUnit]
    ):

        self.get_simulation(simulation_id)

        if self.units[simulation_id]:
            raise ValueError(
                "Units are already registered for this simulation"
            )

        registered = {}

        for unit in units:

            if unit.unit_id in registered:
                raise ValueError(
                    f"Duplicate unit ID: {unit.unit_id}"
                )

            # Initial capacity difference is treated as
            # previously consumed capacity.
            consumed = (
                unit.capacity - unit.available_capacity
            )

            persistent_unit = SimulationUnit(
                **unit.model_dump(),
                assigned_target=None,
                reserved_capacity=0,
                consumed_capacity=consumed,
                run_consumed_capacity=0
            )

            registered[unit.unit_id] = persistent_unit

        self.units[simulation_id] = registered

        return self.get_units(simulation_id)


    # ----------------------------------
    # GET ALL UNITS
    # ----------------------------------

    @_synchronized
    def get_units(self, simulation_id: str):

        self.get_simulation(simulation_id)

        return deepcopy(
            list(self.units[simulation_id].values())
        )


    # ----------------------------------
    # GET ONE UNIT
    # ----------------------------------

    @_synchronized
    def get_unit(self, simulation_id: str, unit_id: str):

        self.get_simulation(simulation_id)

        unit = self.units[simulation_id].get(unit_id)

        if unit is None:
            raise ValueError("Unit not found")

        return unit


    # ----------------------------------
    # APPLY ALLOCATION RESULTS
    # ----------------------------------

    @_synchronized
    def apply_allocations(
        self,
        simulation_id: str,
        assignments: List[AllocationAssignment]
    ):

        self.get_simulation(simulation_id)

        assigned_in_cycle = set()

        # Validate all assignments before changing state.
        for assignment in assignments:

            if assignment.unit_id in assigned_in_cycle:
                raise ValueError(
                    "A unit cannot receive multiple assignments "
                    "in one allocation cycle"
                )

            assigned_in_cycle.add(assignment.unit_id)

            unit = self.get_unit(
                simulation_id,
                assignment.unit_id
            )

            if unit.status != "available":
                raise ValueError(
                    f"Unit {unit.unit_id} is not available"
                )

            if unit.capacity_unit != assignment.capacity_unit:
                raise ValueError(
                    f"Capacity unit mismatch for {unit.unit_id}"
                )

            if assignment.allocated_capacity <= 0:
                raise ValueError(
                    "Allocated capacity must be positive"
                )

            if assignment.allocated_capacity > unit.available_capacity:
                raise ValueError(
                    f"Insufficient available capacity for {unit.unit_id}"
                )

        # Apply assignments after validation succeeds.
        for assignment in assignments:

            unit = self.get_unit(
                simulation_id,
                assignment.unit_id
            )

            unit.assigned_target = deepcopy(
                assignment.target
            )

            unit.status = "deployed"

            unit.available_capacity -= (
                assignment.allocated_capacity
            )

            unit.reserved_capacity += (
                assignment.allocated_capacity
            )

        return self.get_units(simulation_id)


    @_synchronized
    def apply_reallocation(
        self,
        simulation_id: str,
        assignments: List[AllocationAssignment]
    ):
        """Persist replacement assignments and count the event atomically."""
        applied_units = self.apply_allocations(simulation_id, assignments)
        if assignments:
            self.record_successful_reallocation(simulation_id)
        return applied_units


    # ----------------------------------
    # MARK UNIT FAILED
    # ----------------------------------

    @_synchronized
    def mark_unit_failed(
        self,
        simulation_id: str,
        unit_id: str
    ):

        unit = self.get_unit(simulation_id, unit_id)

        if unit.status == "failed":
            raise ValueError("Unit is already failed")

        # A failed unit is never eligible for allocation.
        # Existing reservations remain recorded.
        unit.status = "failed"

        unit.assigned_target = None

        return deepcopy(unit)


    # ----------------------------------
    # COMPLETE UNIT ASSIGNMENT
    # ----------------------------------

    @_synchronized
    def complete_unit_assignment(
        self,
        simulation_id: str,
        unit_id: str,
        consumed_capacity: float
    ):

        unit = self.get_unit(simulation_id, unit_id)

        if unit.status != "deployed":
            raise ValueError(
                "Only deployed units can complete assignments"
            )

        if consumed_capacity > unit.reserved_capacity:
            raise ValueError(
                "Consumed capacity cannot exceed reserved capacity"
            )

        # Release the full reservation.
        # Record only actual consumption.
        unit.consumed_capacity += consumed_capacity
        unit.run_consumed_capacity += consumed_capacity

        unit.reserved_capacity = 0

        unit.available_capacity = (
            unit.capacity - unit.consumed_capacity
        )

        unit.assigned_target = None

        unit.status = "returning"

        return deepcopy(unit)


    # ----------------------------------
    # MARK RETURNING UNIT AVAILABLE
    # ----------------------------------

    @_synchronized
    def mark_unit_available(
        self,
        simulation_id: str,
        unit_id: str
    ):

        unit = self.get_unit(simulation_id, unit_id)

        if unit.status != "returning":
            raise ValueError(
                "Only returning units can become available"
            )

        unit.status = "available"

        return deepcopy(unit)


    # ----------------------------------
    # RESET SIMULATION
    # ----------------------------------

    @_synchronized
    def reset_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        self.grids[simulation_id] = deepcopy(
            self.initial_grids[simulation_id]
        )

        state.environment = deepcopy(
            self.initial_weather[simulation_id]
        )

        state.status = "created"

        state.current_step = 0

        state.elapsed_minutes = 0

        state.grid_version = 0

        state.statistics = type(state.statistics)()
        initial_grid = self.initial_grids[simulation_id]
        state.statistics.burning_cells = sum(
            1 for cell in initial_grid if cell.fire_state == "burning"
        )
        state.statistics.burned_cells = sum(
            1 for cell in initial_grid if cell.fire_state == "burned"
        )
        state.statistics.burned_area_m2 = state.statistics.burned_cells * 100 * 100
        state.statistics.active_fire_zones = len(derive_active_fire_fronts(initial_grid))
        initial_burning = any(cell.fire_state == "burning" for cell in initial_grid)
        state.has_ignited = initial_burning or any(
            cell.fire_state == "burned" for cell in initial_grid
        )
        state.containment_time_minutes = (
            0 if state.has_ignited and not initial_burning else None
        )

        # Reset run state but retain lifetime consumption and failed-unit history.
        for unit in self.units[simulation_id].values():
            unit.run_consumed_capacity = 0
            unit.reserved_capacity = 0
            unit.available_capacity = unit.capacity - unit.consumed_capacity
            unit.assigned_target = None
            if unit.status in ("deployed", "returning"):
                unit.status = "available"

        self.reallocation_counts[simulation_id] = 0
        self.replanning_durations_ms[simulation_id] = []
        self.resource_limit_active[simulation_id] = False

        # Clear all derived snapshots and their metadata after reset.
        self.predictions[simulation_id] = []
        self.resource_demands[simulation_id] = []
        self.prediction_version[simulation_id] = 0
        self.demand_version[simulation_id] = 0
        self.prediction_step[simulation_id] = None
        self.demand_step[simulation_id] = None
        self.prediction_grid_version[simulation_id] = None
        self.demand_grid_version[simulation_id] = None

        # Unit records are deliberately preserved here.
        # Resetting the grid does not silently erase unit history.

        return state


    # ----------------------------------
    # OPTIMIZATION TELEMETRY / ANALYTICS SNAPSHOT
    # ----------------------------------

    @_synchronized
    def record_successful_reallocation(self, simulation_id: str):
        """Count a replacement only after its assignment has been persisted."""
        self.get_simulation(simulation_id)
        self.reallocation_counts[simulation_id] += 1
        return self.reallocation_counts[simulation_id]

    @_synchronized
    def record_replanning_duration(self, simulation_id: str, duration_ms: float):
        """Store M4's time.perf_counter()-measured optimizer duration in milliseconds."""
        self.get_simulation(simulation_id)
        if (
            isinstance(duration_ms, bool)
            or not isinstance(duration_ms, (int, float))
            or not isfinite(float(duration_ms))
            or duration_ms < 0
        ):
            raise ValueError("Replanning duration must be a finite non-negative number")
        self.replanning_durations_ms[simulation_id].append(round(float(duration_ms), 3))
        return len(self.replanning_durations_ms[simulation_id])

    @_synchronized
    def get_analytics_snapshot(self, simulation_id: str):
        """Return detached simulation, grid, unit and optimization data under one lock."""
        state = self.get_simulation(simulation_id)
        durations = list(self.replanning_durations_ms[simulation_id])
        return {
            "state": deepcopy(state),
            "grid": deepcopy(self.grids[simulation_id]),
            "units": deepcopy(list(self.units[simulation_id].values())),
            "optimization": {
                "reallocation_count": self.reallocation_counts[simulation_id],
                "replanning_durations_ms": durations,
            },
        }


simulation_manager = SimulationManager()
