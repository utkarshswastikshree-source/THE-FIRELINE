"""Default resource-demand policy; deployment teams can tune these values."""

DEFAULT_RESOURCE_DEMAND_POLICY = {
    "capacity_unit": "litres",
    "minimum_fire_intensity": 0.1,
    "risk_capacity": {
        "critical": 1000,
        "high": 600,
        "medium": 300,
        "low": 0
    }
}
