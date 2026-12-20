
import math

from app.simulation.state_manager import simulation_manager
from app.simulation.fire_fronts import derive_active_fire_fronts


class SimulationEngine:

    CELL_SIZE_METERS = 100

    def __init__(self, manager):
        self.manager = manager

    def advance_step(self, simulation_id):
        lock = getattr(self.manager, "_lock", None)
        if lock is None:
            return self._advance_step_locked(simulation_id)
        with lock:
            return self._advance_step_locked(simulation_id)

    def _advance_step_locked(self, simulation_id):

        state = self.manager.get_simulation(simulation_id)

        if state.status != "running":
            raise ValueError("Simulation is not running")

        grid = self.manager.grids[simulation_id]
        previous_cells = {
            (cell.row, cell.col): cell.model_dump()
            for cell in grid
        }

        # Build coordinate lookup
        cell_map = {
            (cell.row, cell.col): cell
            for cell in grid
        }

        if len(cell_map) != 4096:
            raise ValueError("Simulation grid must contain 4096 unique cells")

        weather = state.environment

        # Convert wind direction to a directional vector.
        # Assumption: wind_direction represents the direction
        # towards which the wind travels.
        wind_radians = math.radians(weather.wind_direction)

        wind_row = -math.cos(wind_radians)
        wind_col = math.sin(wind_radians)

        wind_factor = min(weather.wind_speed / 30.0, 1.0)

        # Calculate updated cells synchronously
        updated_grid = []

        for cell in grid:

            if cell.fire_state in ("burned", "firebreak"):
                updated_grid.append(cell)
                continue

            if cell.fire_state == "burning":

                updated_cell = cell.model_copy(
                    update={
                        "fire_state": "burned",
                        "fire_intensity": 0.0
                    }
                )

                updated_grid.append(updated_cell)
                continue

            # Check surrounding burning cells
            ignition_score = 0.0

            for dr in (-1, 0, 1):
                for dc in (-1, 0, 1):

                    if dr == 0 and dc == 0:
                        continue

                    neighbor = cell_map.get(
                        (cell.row + dr, cell.col + dc)
                    )

                    if neighbor is None:
                        continue

                    if neighbor.fire_state != "burning":
                        continue

                    distance = math.sqrt(dr * dr + dc * dc)

                    # dr/dc point from the target cell back to the burning
                    # neighbour. Reverse that vector to measure spread direction.
                    alignment = (
                        -dr * wind_row - dc * wind_col
                    ) / distance

                    directional_factor = max(
                        0.25,
                        1.0 + alignment * wind_factor
                    )

                    fuel_factor = (
                        0.4 + cell.vegetation_density * 0.6
                    )

                    moisture_factor = 1.0 - (
                        cell.moisture * 0.7
                    )

                    weather_factor = (
                        1.0
                        + min(max(weather.temperature, 0), 50) / 100
                        + wind_factor * 0.4
                    )

                    slope_factor = (
                        1.0 + min(cell.slope_degrees, 45) / 90
                    )

                    rain_factor = 1.0 / (
                        1.0 + weather.precipitation * 0.15
                    )

                    score = (
                        neighbor.fire_intensity
                        * directional_factor
                        * fuel_factor
                        * moisture_factor
                        * weather_factor
                        * slope_factor
                        * rain_factor
                        / distance
                    )

                    ignition_score = max(
                        ignition_score,
                        score
                    )

            if ignition_score >= 0.65:

                updated_cell = cell.model_copy(
                    update={
                        "fire_state": "burning",
                        "fire_intensity": min(
                            1.0,
                            max(0.4, ignition_score)
                        )
                    }
                )

                updated_grid.append(updated_cell)

            else:
                updated_grid.append(cell)

        # Save updated grid
        self.manager.grids[simulation_id] = updated_grid

        # Update simulation time
        state.current_step += 1
        state.elapsed_minutes += state.timestep_minutes
        state.grid_version += 1

        # Calculate statistics
        burning = sum(
            1 for cell in updated_grid
            if cell.fire_state == "burning"
        )

        burned = sum(
            1 for cell in updated_grid
            if cell.fire_state == "burned"
        )

        state.statistics.burning_cells = burning
        state.statistics.burned_cells = burned
        state.statistics.burned_area_m2 = (
            burned * self.CELL_SIZE_METERS ** 2
        )
        active_fire_fronts = derive_active_fire_fronts(updated_grid)
        state.statistics.active_fire_zones = len(active_fire_fronts)

        # Track whether this run has ever observed ignition, independently
        # of fixed-duration completion status.
        has_ignited = getattr(state, "has_ignited", False)
        if any(cell.fire_state in ("burning", "burned") for cell in updated_grid):
            has_ignited = True
        state.has_ignited = has_ignited
        if (
            has_ignited
            and burning == 0
            and getattr(state, "containment_time_minutes", None) is None
        ):
            state.containment_time_minutes = state.elapsed_minutes

        # Fixed-duration simulations run for the configured number of steps,
        # even when no fire is currently burning (e.g. before ignition).
        if state.total_steps is not None:
            if state.current_step >= state.total_steps:
                state.status = "completed"
        # Open-ended simulations complete when no active fire remains.
        elif burning == 0:
            state.status = "completed"

        return {
            "simulation_id": simulation_id,
            "current_step": state.current_step,
            "total_steps": state.total_steps,
            "elapsed_minutes": state.elapsed_minutes,
            "grid_version": state.grid_version,
            "burning_cells": burning,
            "burned_cells": burned,
            "burned_area_m2": state.statistics.burned_area_m2,
            "active_fire_zones": state.statistics.active_fire_zones,
            "active_zones": active_fire_fronts,
            "has_ignited": state.has_ignited,
            "containment_time_minutes": getattr(state, "containment_time_minutes", None),
            # Delta contains only cells whose serialized state changed
            # during this timestep; unchanged burning/burned cells are excluded.
            "changed_cells": [
                cell.model_dump()
                for cell in updated_grid
                if previous_cells.get((cell.row, cell.col)) != cell.model_dump()
            ],
            "update_mode": "delta",
            "status": state.status
        }


simulation_engine = SimulationEngine(simulation_manager)
