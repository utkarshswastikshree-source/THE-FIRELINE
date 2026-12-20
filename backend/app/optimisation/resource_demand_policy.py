"""Default resource-demand policy calibrated to registered unit capacity.

Unit capacities in the live fleet are expressed on a 0–100 operational
capacity scale. Demands must use that same scale; these values are planning
requirements, not litres of water discharged.
"""

DEFAULT_RESOURCE_DEMAND_POLICY = {
    "capacity_unit": "capacity_points",
    "minimum_fire_intensity": 0.1,
    "risk_capacity": {
        "critical": 55,
        "high": 38,
        "medium": 22,
        "low": 0
    }
}
