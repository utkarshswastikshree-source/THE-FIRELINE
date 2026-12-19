# Mission Analytics API Contract (v1)

**Status:** Proposed integration contract for Member 3 (simulation lifecycle) and Member 4 (optimization). This document does not claim the endpoint is implemented.

## Endpoint

`GET /api/v1/simulations/{simulation_id}/analytics`

- Read-only; no request body.
- Scoped to one simulation.
- Returns measurements from backend-owned simulation and unit state.
- The frontend must not substitute estimated values for unavailable measurements.
- Return HTTP 404 when the simulation does not exist.
- Return HTTP 200 when the simulation exists, even if some metric groups are not instrumented yet. Represent unavailable numeric measurements as JSON `null`, not zero.

## Response schema

```json
{
  "schema_version": "1.0",
  "simulation_id": "string",
  "simulation_status": "created|running|paused|completed",
  "current_step": 12,
  "total_steps": 37,
  "timestep_minutes": 10,
  "elapsed_minutes": 120,
  "fire": {
    "burned_cells": 85,
    "burning_cells": 14,
    "burned_area_ha": 85.0,
    "burning_area_ha": 14.0,
    "containment_time_minutes": null,
    "containment_percentage": 72.5
  },
  "resources": {
    "total_units": 10,
    "deployed_units": 6,
    "consumed_capacity": 2400.0,
    "capacity_unit": "litres"
  },
  "movement": {
    "cumulative_distance_m": null,
    "cumulative_travel_time_seconds": null
  },
  "protection": {
    "protected_cells": null,
    "protected_area_ha": null
  },
  "optimization": {
    "reallocation_count": null,
    "total_replanning_time_ms": null,
    "average_replanning_time_ms": null,
    "last_replanning_time_ms": null
  }
}
```

All numeric values above are illustrative examples only. Backend values must be computed from actual state. Use `null` for any metric that is not yet measured. Counts and durations should be non-negative; percentages must be in [0, 100].

## Metric definitions and ownership

| Field | Definition | Source / owner |
|---|---|---|
| `fire.burned_cells` | Current number of grid cells whose state is `burned`. | Simulation grid / M3 |
| `fire.burning_cells` | Current number of cells whose state is `burning`. | Simulation grid / M3 |
| `fire.burned_area_ha` | `burned_cells × (cell_size_meters² / 10,000)`; with 100 m cells, one cell is 1 ha. | Grid geometry / M3 |
| `fire.burning_area_ha` | Same area conversion for currently burning cells. | Grid geometry / M3 |
| `fire.containment_time_minutes` | Elapsed simulation minutes at the first timestep after at least one ignition has occurred and the active burning-cell count reaches zero. Do not equate fixed-duration completion with containment. | Fire lifecycle / M3 |
| `fire.containment_percentage` | The simulation's documented containment measure, in [0,100]. Must use one stable denominator and formula; do not silently change its meaning. | Simulation statistics / M3 |
| `resources.total_units` | Number of registered simulation units. | Persistent unit registry / M3 |
| `resources.deployed_units` | Number of units currently in `deployed` state. | Persistent unit registry / M3 |
| `resources.consumed_capacity` | Sum of recorded `consumed_capacity` for units, not reserved or merely allocated capacity. | Unit completion records / M3 |
| `resources.capacity_unit` | Unit shared by the reported consumed-capacity total. Return `null` if registered units use mixed units. | Unit registry / M3 |
| `movement.cumulative_distance_m` | Sum of actual movement segments traversed by units. Planned/estimated route length is not actual travel. | Movement telemetry / M3 |
| `movement.cumulative_travel_time_seconds` | Sum of actual movement durations. | Movement telemetry / M3 |
| `protection.protected_cells` / `protected_area_ha` | Cells in explicitly configured protected zones that remain unburned under a documented protection rule. Return null until protected zones and rule exist. | Protected-zone model / M3 + team |
| `optimization.reallocation_count` | Number of completed reallocation operations after the initial allocation. | Optimizer event log / M4 |
| `optimization.*_replanning_time_ms` | Wall-clock duration measured around the optimizer call, in milliseconds. Average is over completed re-planning calls only. | Optimizer instrumentation / M4 |

### Containment rule

Do not set containment time merely because a fixed-duration simulation reached `total_steps`. A simulation can finish its configured horizon while fire remains active. Record the first elapsed time when at least one ignition has occurred and no cells remain actively burning. If no ignition ever occurred, containment time remains null.

### Resource accounting

Use `consumed_capacity` only after a unit completion operation records actual consumption. `reserved_capacity` and `available_capacity` are not consumption. If units have different capacity units, do not sum them into one number.

### Movement accounting

The current optimizer returns estimated path distance/time. Those estimates must not be reported as cumulative actual travel. Actual movement needs explicit unit position updates or movement events and accumulated segment distances.

### Protected area

The current grid model does not define protected assets/zones. Do not infer protected area from all unburned cells. Add explicit protected-zone metadata and document whether a cell is protected by location, response assignment, or observed fire outcome before returning a value.

## Freshness and consistency

- Build the response from one consistent snapshot of the simulation state and persistent units.
- Include the current `current_step` and `elapsed_minutes` in every response.
- The endpoint is read-only and must not mutate prediction/resource-demand snapshot versions.
- After reset, simulation metrics tied to the simulation run must reset. If unit history is intentionally retained by the lifecycle implementation, distinguish lifetime unit totals from current-run metrics; do not mix them.
- The current state manager is in-memory. Analytics persistence across backend process restarts is out of scope unless durable storage is added.

## Error behavior

| HTTP | Meaning |
|---|---|
| 200 | Simulation exists; supported measurements returned, unsupported measurements null. |
| 404 | Simulation ID does not exist. |
| 500 | Unexpected server error; frontend retains last successful response and shows refresh failure. |

## Acceptance / validation cases

1. **Fresh simulation:** 4096-cell grid; counts and area match the grid; elapsed time is 0; unit counts reflect registered units; unmeasured metrics are null.
2. **Area conversion:** 1 burned cell = 1 ha and 10,000 m²; 10 burned cells = 10 ha.
3. **Step update:** After one successful 10-minute step, current step and elapsed time increase consistently; fire counts reflect the returned grid.
4. **Fixed-duration completion:** Reaching total_steps with active fire does not set containment time.
5. **Containment:** After an observed ignition, the first timestep with zero burning cells records containment time exactly once; later reads do not change it.
6. **No ignition:** A simulation with no ignition never reports a containment time.
7. **Resource accounting:** Completing a unit with 120 L consumed increases total consumed capacity by 120 L; reservation alone does not.
8. **Mixed units:** Mixed-capacity units produce null aggregate consumed capacity/unit rather than an invalid sum.
9. **Movement:** Estimated optimizer route length alone does not change cumulative actual distance; actual movement events do.
10. **Protected area:** Without configured protected zones, protected cells/area are null, not total unburned cells.
11. **Replanning:** Reallocation count increments only for a completed reallocation; timing is measured around the optimizer call.
12. **Reset:** Run-scoped metrics return to initial values; retained unit history is not accidentally counted as new-run consumption.
13. **Unknown ID:** Returns 404.
14. **Read-only:** Repeated GET requests do not mutate simulation, unit, prediction, or demand state.

## Frontend integration rules

- Call this endpoint only in backend mode and scope every request to the active simulation ID.
- Refresh after simulation step, reset, successful allocation/reallocation, and when Mission Analytics is opened.
- Ignore responses for a simulation ID that is no longer active.
- Show null as an em dash / “Not measured”; never coerce null to zero.
- Keep demo fixtures confined to explicit demo mode.
- If the endpoint returns 404/405 while it is not implemented, show a pending-instrumentation state and do not block the rest of the workspace.
