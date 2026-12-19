def calculate_strategy_metrics(result):
    assignments = result.get("assignments", [])
    unassigned = result.get("unassigned_targets", [])

    total_distance = sum(
        item["estimated_travel_distance_m"] for item in assignments
    )
    total_time = sum(
        item["estimated_travel_time_seconds"] for item in assignments
    )
    total_capacity = sum(
        item["allocated_capacity"] for item in assignments
    )

    return {
        "deployed_units": len(assignments),
        "assigned_targets": len(assignments),
        "unassigned_targets": len(unassigned),
        "total_travel_distance_m": total_distance,
        "total_travel_time_seconds": round(total_time, 2),
        "total_allocated_capacity": total_capacity,
    }


def compare_strategies(original_result, adapted_result):
    if original_result.get("simulation_id") != adapted_result.get("simulation_id"):
        raise ValueError("Both strategy results must belong to the same simulation")

    original = calculate_strategy_metrics(original_result)
    adapted = calculate_strategy_metrics(adapted_result)

    differences = {
        key: adapted[key] - original[key]
        for key in original
    }

    return {
        "simulation_id": adapted_result["simulation_id"],
        "original_strategy": original,
        "adapted_strategy": adapted,
        "differences": differences,
    }
