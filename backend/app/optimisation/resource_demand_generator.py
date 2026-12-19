def generate_resource_demands(cells, predictions, policy):
    """Build resource requirements by joining grid cells to predictions by coordinates."""
    required_policy_keys = {"capacity_unit", "minimum_fire_intensity", "risk_capacity"}
    if not required_policy_keys.issubset(policy):
        raise ValueError("Resource-demand policy is missing required fields")

    capacity_unit = policy["capacity_unit"]
    minimum_fire_intensity = policy["minimum_fire_intensity"]
    risk_capacity = policy["risk_capacity"]

    if not isinstance(capacity_unit, str) or not capacity_unit.strip():
        raise ValueError("Capacity unit cannot be empty")
    if not isinstance(minimum_fire_intensity, (int, float)) or not 0 <= minimum_fire_intensity <= 1:
        raise ValueError("Invalid minimum fire intensity")
    if not isinstance(risk_capacity, dict):
        raise ValueError("Risk capacity policy must be a mapping")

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

        if not isinstance(fire_intensity, (int, float)) or not 0 <= fire_intensity <= 1:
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
        if not isinstance(base_capacity, (int, float)) or base_capacity < 0:
            raise ValueError("Invalid capacity configured for risk category")
        if base_capacity == 0:
            continue

        required_capacity = base_capacity * (0.5 + 0.5 * fire_intensity)
        demands.append({
            "row": row,
            "col": col,
            "required_capacity": round(required_capacity, 2),
            "capacity_unit": capacity_unit
        })

    return demands
