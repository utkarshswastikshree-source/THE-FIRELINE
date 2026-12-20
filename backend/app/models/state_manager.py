
from copy import deepcopy
from typing import Dict, List, Optional

from app.models.environment import GridCell
from app.models.simulation import (
    SimulationState,
    WeatherConditions
)


class SimulationManager:

    def __init__(self):
        self.simulations: Dict[str, SimulationState] = {}
        self.grids: Dict[str, List[GridCell]] = {}
        self.initial_grids: Dict[str, List[GridCell]] = {}
        self.initial_weather: Dict[str, WeatherConditions] = {}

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
            raise ValueError("Grid must contain exactly 4096 cells")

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

        return state

    def get_simulation(self, simulation_id: str):

        if simulation_id not in self.simulations:
            raise ValueError("Simulation not found")

        return self.simulations[simulation_id]

    def update_weather(self, simulation_id, weather):

        state = self.get_simulation(simulation_id)

        if state.status != "running":
            raise ValueError("Weather can only be updated during a running simulation")

        state.environment = deepcopy(weather)
        return state

    def start_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "created":
            raise ValueError("Simulation cannot be started")

        state.status = "running"
        return state

    def pause_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "running":
            raise ValueError("Simulation is not running")

        state.status = "paused"
        return state

    def resume_simulation(self, simulation_id):

        state = self.get_simulation(simulation_id)

        if state.status != "paused":
            raise ValueError("Simulation is not paused")

        state.status = "running"
        return state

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

        return state


simulation_manager = SimulationManager()
