
from copy import deepcopy
from typing import Dict, List, Optional

from app.models.environment import GridCell
from app.models.simulation import (
    SimulationState,
    WeatherConditions
)
from app.models.agents import (
    AllocationUnit,
    AllocationAssignment,
    SimulationUnit
)


class SimulationManager:

    def __init__(self):

        self.simulations: Dict[str, SimulationState] = {}

        self.grids: Dict[str, List[GridCell]] = {}

        self.initial_grids: Dict[str, List[GridCell]] = {}

        self.initial_weather: Dict[str, WeatherConditions] = {}

        # Persistent firefighting units per simulation
        self.units: Dict[str, Dict[str, SimulationUnit]] = {}


    # ----------------------------------
    # CREATE SIMULATION
    # ----------------------------------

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

        state = SimulationState(
            simulation_id=simulation_id,
            status="created",
            total_steps=total_steps,
            environment=deepcopy(weather)
        )

        self.simulations[simulation_id] = state

        self.grids[simulation_id] = deepcopy(grid)

        self.initial_grids[simulation_id] = deepcopy(grid)

        self.initial_weather[simulation_id] = deepcopy(weather)

        self.units[simulation_id] = {}

        return state


    # ----------------------------------
    # GET SIMULATION
    # ----------------------------------

    def get_simulation(self, simulation_id: str):

        if simulation_id not in self.simulations:
            raise ValueError("Simulation not found")

        return self.simulations[simulation_id]


    # ----------------------------------
    # UPDATE WEATHER
    # ----------------------------------

    def update_weather(self, simulation_id, weather):

        state = self.get_simulation(simulation_id)

        if state.status != "running":
            raise ValueError(
                "Weather can only be updated during a running simulation"
            )

        state.environment = deepcopy(weather)

        return state


    # ----------------------------------
    # START SIMULATION
    # ----------------------------------

    def start_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "created":
            raise ValueError("Simulation cannot be started")

        state.status = "running"

        return state


    # ----------------------------------
    # PAUSE SIMULATION
    # ----------------------------------

    def pause_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "running":
            raise ValueError("Simulation is not running")

        state.status = "paused"

        return state


    # ----------------------------------
    # RESUME SIMULATION
    # ----------------------------------

    def resume_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "paused":
            raise ValueError("Simulation is not paused")

        state.status = "running"

        return state


    # ----------------------------------
    # REGISTER UNITS
    # ----------------------------------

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
                consumed_capacity=consumed
            )

            registered[unit.unit_id] = persistent_unit

        self.units[simulation_id] = registered

        return self.get_units(simulation_id)


    # ----------------------------------
    # GET ALL UNITS
    # ----------------------------------

    def get_units(self, simulation_id: str):

        self.get_simulation(simulation_id)

        return deepcopy(
            list(self.units[simulation_id].values())
        )


    # ----------------------------------
    # GET ONE UNIT
    # ----------------------------------

    def get_unit(self, simulation_id: str, unit_id: str):

        self.get_simulation(simulation_id)

        unit = self.units[simulation_id].get(unit_id)

        if unit is None:
            raise ValueError("Unit not found")

        return unit


    # ----------------------------------
    # APPLY ALLOCATION RESULTS
    # ----------------------------------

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


    # ----------------------------------
    # MARK UNIT FAILED
    # ----------------------------------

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

        # Unit records are deliberately preserved here.
        # Resetting the grid does not silently erase unit history.

        return state


simulation_manager = SimulationManager()
