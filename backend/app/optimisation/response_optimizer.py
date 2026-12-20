"""Constraint-aware deterministic resource allocation on the 64x64 grid."""

from heapq import heappop, heappush
from math import hypot, isfinite


GRID_SIZE = 64
CELL_SIZE_METERS = 100.0
DIRECTIONS = (
    (-1, 0, 1.0), (1, 0, 1.0), (0, -1, 1.0), (0, 1, 1.0),
    (-1, -1, 2 ** 0.5), (-1, 1, 2 ** 0.5),
    (1, -1, 2 ** 0.5), (1, 1, 2 ** 0.5),
)


def _position(value):
    if hasattr(value, "model_dump"):
        value = value.model_dump()
    row, col = value["row"], value["col"]
    if not (isinstance(row, int) and isinstance(col, int)
            and 0 <= row < GRID_SIZE and 0 <= col < GRID_SIZE):
        raise ValueError("Grid position must be within the 64x64 grid")
    return row, col


def find_shortest_path(start, target, blocked_cells):
    """Return metric path distance using 8-way Dijkstra; None if unreachable."""
    source, destination = _position(start), _position(target)
    blocked = {_position(cell) for cell in (blocked_cells or [])}
    if source in blocked or destination in blocked:
        return None
    if source == destination:
        return 0.0

    distances = {source: 0.0}
    queue = [(0.0, source)]
    while queue:
        distance, current = heappop(queue)
        if distance != distances[current]:
            continue
        if current == destination:
            return round(distance * CELL_SIZE_METERS, 2)
        for dr, dc, step_cost in DIRECTIONS:
            nxt = (current[0] + dr, current[1] + dc)
            if not (0 <= nxt[0] < GRID_SIZE and 0 <= nxt[1] < GRID_SIZE):
                continue
            # Prevent diagonal corner-cutting through blocked orthogonal cells.
            if dr and dc:
                if (current[0] + dr, current[1]) in blocked or (current[0], current[1] + dc) in blocked:
                    continue
            if nxt in blocked:
                continue
            candidate = distance + step_cost
            if candidate < distances.get(nxt, float("inf")):
                distances[nxt] = candidate
                heappush(queue, (candidate, nxt))
    return None


def calculate_travel_distance(path_steps):
    """Convert legacy orthogonal step count to metres."""
    return float(path_steps) * CELL_SIZE_METERS


def calculate_travel_time(distance, speed_mps):
    if not isfinite(float(distance)) or distance < 0:
        raise ValueError("Distance must be finite and non-negative")
    if not isfinite(float(speed_mps)) or speed_mps <= 0:
        return None
    return round(distance / speed_mps, 2)


def prioritise_targets(predictions):
    priority = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    return sorted(
        (item for item in predictions if item["risk_category"] in ("critical", "high")),
        key=lambda item: (priority[item["risk_category"]], -float(item["risk_score"]),
                          item["row"], item["col"]),
    )


def optimise_allocations(simulation_id, predictions, units, resource_demands, constraints=None):
    constraints = constraints or {}
    blocked_cells = constraints.get("blocked_cells", [])
    max_distance = constraints.get("max_travel_distance_m")
    if max_distance is not None and (not isfinite(float(max_distance)) or max_distance <= 0):
        raise ValueError("max_travel_distance_m must be positive and finite")

    demand_map = {}
    for demand in resource_demands:
        key = _position(demand)
        if key in demand_map:
            raise ValueError("Duplicate resource demand coordinates")
        amount = float(demand["required_capacity"])
        unit_name = str(demand["capacity_unit"]).strip()
        if not isfinite(amount) or amount <= 0 or not unit_name:
            raise ValueError("Resource demand must have positive finite capacity and a unit")
        demand_map[key] = (amount, unit_name)

    unit_ids = set()
    normalized_units = []
    for unit in units:
        unit_id = str(unit["unit_id"])
        if not unit_id or unit_id in unit_ids:
            raise ValueError("Unit IDs must be non-empty and unique")
        unit_ids.add(unit_id)
        position = _position(unit["position"])
        speed = float(unit["speed_mps"])
        capacity = float(unit["available_capacity"])
        if not isfinite(speed) or speed <= 0 or not isfinite(capacity) or capacity < 0:
            raise ValueError("Unit speed and available capacity must be valid")
        normalized_units.append((unit, position))

    assignments, unassigned = [], []
    assigned_units, assigned_targets = set(), set()
    targets = prioritise_targets(predictions)
    for target in targets:
        target_position = _position(target)
        if target_position in assigned_targets:
            continue
        assigned_targets.add(target_position)
        demand = demand_map.get(target_position)
        if demand is None:
            unassigned.append({
                "target": {"row": target_position[0], "col": target_position[1]},
                "risk_category": target["risk_category"],
                "required_capacity": None, "capacity_unit": None,
                "reason": "Resource demand not provided",
            })
            continue
        required, capacity_unit = demand
        best = None
        for unit, position in normalized_units:
            uid = str(unit["unit_id"])
            if uid in assigned_units or unit["status"] != "available":
                continue
            if unit["capacity_unit"] != capacity_unit or float(unit["available_capacity"]) < required:
                continue
            distance = find_shortest_path(
                {"row": position[0], "col": position[1]},
                {"row": target_position[0], "col": target_position[1]},
                blocked_cells,
            )
            if distance is None or (max_distance is not None and distance > max_distance):
                continue
            eta = calculate_travel_time(distance, float(unit["speed_mps"]))
            candidate = (eta, distance, uid, unit)
            if best is None or candidate[:3] < best[:3]:
                best = candidate

        if best is None:
            unassigned.append({
                "target": {"row": target_position[0], "col": target_position[1]},
                "risk_category": target["risk_category"],
                "required_capacity": required, "capacity_unit": capacity_unit,
                "reason": "No suitable available unit (capacity, status, route or range constraint)",
            })
            continue

        eta, distance, uid, unit = best
        assignments.append({
            "unit_id": uid,
            "target": {"row": target_position[0], "col": target_position[1]},
            "allocation_status": "assigned",
            "estimated_travel_distance_m": distance,
            "estimated_travel_time_seconds": eta,
            "allocated_capacity": required,
            "capacity_unit": capacity_unit,
        })
        assigned_units.add(uid)

    return {
        "simulation_id": simulation_id,
        "assignments": assignments,
        "unassigned_targets": unassigned,
        "summary": {
            "total_units": len(units),
            "deployed_units": len(assigned_units),
            "assigned_targets": len(assignments),
            "unassigned_targets": len(unassigned),
        },
    }
