



from collections import deque


# 1. Find shortest traversable path using BFS

def find_shortest_path(start, target, blocked_cells):

    rows = 64
    cols = 64

    blocked = {
        (cell["row"], cell["col"])
        for cell in blocked_cells
    }

    start_position = (start["row"], start["col"])
    target_position = (target["row"], target["col"])

    if start_position in blocked or target_position in blocked:
        return None

    queue = deque([(start_position, 0)])

    visited = {start_position}

    directions = [
        (-1, 0),
        (1, 0),
        (0, -1),
        (0, 1)
    ]

    while queue:

        current, distance = queue.popleft()

        if current == target_position:
            return distance

        for row_change, col_change in directions:

            new_row = current[0] + row_change
            new_col = current[1] + col_change

            if 0 <= new_row < rows and 0 <= new_col < cols:

                new_position = (new_row, new_col)

                if new_position not in visited and new_position not in blocked:

                    visited.add(new_position)

                    queue.append((new_position, distance + 1))

    return None


# 2. Calculate travel distance

def calculate_travel_distance(path_steps):

    cell_size = 100

    return path_steps * cell_size


# 3. Calculate travel time

def calculate_travel_time(distance, speed_mps):

    if speed_mps <= 0:
        return None

    return round(distance / speed_mps, 2)


# 4. Prioritise fire targets

def prioritise_targets(predictions):

    priority = {
        "critical": 1,
        "high": 2,
        "medium": 3,
        "low": 4
    }

    targets = [
        prediction for prediction in predictions
        if prediction["risk_category"] in ["critical", "high"]
    ]

    targets.sort(
        key=lambda target: (
            priority[target["risk_category"]],
            -target["risk_score"]
        )
    )

    return targets


# 5. Main response optimisation function

def optimise_allocations(
    simulation_id,
    predictions,
    units,
    resource_demands,
    constraints=None
):

    if constraints is None:
        constraints = {}

    blocked_cells = constraints.get("blocked_cells", [])

    max_distance = constraints.get("max_travel_distance_m")

    assignments = []
    unassigned_targets = []

    assigned_units = set()

    targets = prioritise_targets(predictions)

    demand_map = {}

    for demand in resource_demands:

        key = (demand["row"], demand["col"])
        demand_map[key] = demand

    for target in targets:

        row = target["row"]
        col = target["col"]

        target_position = {
            "row": row,
            "col": col
        }

        demand = demand_map.get((row, col))

        if demand is None:

            unassigned_targets.append({
                "target": target_position,
                "risk_category": target["risk_category"],
                "required_capacity": None,
                "capacity_unit": None,
                "reason": "Resource demand not provided"
            })

            continue

        required_capacity = demand["required_capacity"]
        capacity_unit = demand["capacity_unit"]

        best_unit = None
        best_distance = float("inf")
        best_time = None

        available_units = [
            unit for unit in units
            if unit["status"] == "available"
            and unit["unit_id"] not in assigned_units
        ]

        for unit in available_units:

            if unit["available_capacity"] < required_capacity:
                continue

            if unit["capacity_unit"] != capacity_unit:
                continue

            if unit["speed_mps"] <= 0:
                continue

            path_steps = find_shortest_path(
                unit["position"],
                target_position,
                blocked_cells
            )

            if path_steps is None:
                continue

            distance = calculate_travel_distance(path_steps)

            if max_distance is not None and distance > max_distance:
                continue

            travel_time = calculate_travel_time(
                distance,
                unit["speed_mps"]
            )

            if distance < best_distance:

                best_distance = distance
                best_unit = unit
                best_time = travel_time

        if best_unit is None:

            unassigned_targets.append({
                "target": target_position,
                "risk_category": target["risk_category"],
                "required_capacity": required_capacity,
                "capacity_unit": capacity_unit,
                "reason": "No suitable available unit"
            })

            continue

        assignments.append({

            "unit_id": best_unit["unit_id"],

            "target": target_position,

            "allocation_status": "assigned",

            "estimated_travel_distance_m": best_distance,

            "estimated_travel_time_seconds": best_time,

            "allocated_capacity": required_capacity,

            "capacity_unit": capacity_unit

        })

        assigned_units.add(best_unit["unit_id"])

    summary = {

        "total_units": len(units),

        "deployed_units": len(assigned_units),

        "assigned_targets": len(assignments),

        "unassigned_targets": len(unassigned_targets)

    }

    return {

        "simulation_id": simulation_id,

        "assignments": assignments,
git add backend/app/optimisation/response_optimizer.py

        "unassigned_targets": unassigned_targets,

        "summary": summary

    }