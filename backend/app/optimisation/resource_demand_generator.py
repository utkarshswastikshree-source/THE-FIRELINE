def generate_resource_demands(cells, predictions, policy):

    capacity_unit = policy["capacity_unit"]
    minimum_fire_intensity = policy["minimum_fire_intensity"]
    risk_capacity = policy["risk_capacity"]

    if not 0 <= minimum_fire_intensity <= 1:
        raise ValueError("Invalid minimum fire intensity")

    if not capacity_unit:
        raise ValueError("Capacity unit cannot be empty")

    prediction_map = {}

    for prediction in predictions:

        if hasattr(prediction, "model_dump"):
            prediction = prediction.model_dump()

        position = (prediction["row"], prediction["col"])

        if position in prediction_map:
            raise ValueError("Duplicate prediction coordinates")

        prediction_map[position] = prediction

    demands = []

    for cell in cells:

        if hasattr(cell, "model_dump"):
            cell = cell.model_dump()

        row = cell["row"]
        col = cell["col"]
        fire_intensity = cell["fire_intensity"]

        if not 0 <= fire_intensity <= 1:
            raise ValueError("Invalid fire intensity")

        if fire_intensity < minimum_fire_intensity:
            continue

        prediction = prediction_map.get((row, col))

        if prediction is None:
            continue

        risk_category = prediction["risk_category"]

        if risk_category not in risk_capacity:
            raise ValueError("Invalid risk category")

        base_capacity = risk_capacity[risk_category]

        if base_capacity <= 0:
            continue

        required_capacity = base_capacity * (
            0.5 + 0.5 * fire_intensity
        )

        demands.append({
            "row": row,
            "col": col,
            "required_capacity": round(required_capacity, 2),
            "capacity_unit": capacity_unit
        })

    return demands