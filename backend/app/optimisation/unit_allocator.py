# 1. Calculate distance

def calculate_distance(unit_position, target_position):

    row_difference = unit_position["row"] - target_position["row"]
    col_difference = unit_position["col"] - target_position["col"]

    distance = (row_difference ** 2 + col_difference ** 2) ** 0.5

    return round(distance, 2)


# 2. Get available units

def get_available_units(units):

    available_units = []

    for unit in units:

        if unit["status"] == "available" and unit["available_capacity"] > 0:
            available_units.append(unit)

    return available_units


# 3. Find nearest unit

def find_nearest_unit(units, target_position):

    available_units = get_available_units(units)

    if not available_units:
        return None

    nearest_unit = None
    minimum_distance = float("inf")

    for unit in available_units:

        distance = calculate_distance(
            unit["position"],
            target_position
        )

        if distance < minimum_distance:
            minimum_distance = distance
            nearest_unit = unit

    return nearest_unit


# 4. Assign unit

def assign_unit(unit, target_position):

    if unit is None:
        return None

    unit["status"] = "deployed"

    unit["assigned_target"] = {
        "row": target_position["row"],
        "col": target_position["col"]
    }

    return unit


# 5. Allocate nearest unit

def allocate_nearest_unit(units, target_position):

    unit = find_nearest_unit(units, target_position)

    if unit is None:
        return None

    return assign_unit(unit, target_position)