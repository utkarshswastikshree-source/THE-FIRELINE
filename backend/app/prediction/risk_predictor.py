"""Deterministic, explainable wildfire ignition-risk prediction.

The model is a heuristic decision-support score, not a calibrated probability.
Wind direction follows the simulation convention: direction the wind travels
(clockwise from north, with north represented by decreasing row).
"""

from math import cos, radians, sin, sqrt


def _clamp(value, low=0.0, high=1.0):
    return max(low, min(high, float(value)))


def _category(score):
    if score >= 0.80:
        return "critical"
    if score >= 0.60:
        return "high"
    if score >= 0.35:
        return "medium"
    return "low"


def _wind_vector(weather):
    angle = radians(float(weather.get("wind_direction", 0.0)) % 360.0)
    return -cos(angle), sin(angle)


def calculate_risk_score(vegetation_density, moisture, weather, fire_intensity):
    """Return a bounded 0..1 heuristic hazard score."""
    vegetation = _clamp(vegetation_density)
    moisture = _clamp(moisture)
    temperature = _clamp(float(weather.get("temperature", 25.0)) / 50.0)
    humidity = _clamp(float(weather.get("humidity", 50.0)) / 100.0)
    wind = _clamp(float(weather.get("wind_speed", 0.0)) / 30.0)
    rain = _clamp(float(weather.get("precipitation", 0.0)) / 20.0)
    fire = _clamp(fire_intensity)

    score = (
        0.20 * vegetation
        + 0.20 * (1.0 - moisture)
        + 0.12 * temperature
        + 0.10 * (1.0 - humidity)
        + 0.10 * wind
        + 0.08 * (1.0 - rain)
        + 0.20 * fire
    )
    return round(_clamp(score), 4)


def _spread_component(cell, cells_by_coordinate, weather):
    """Estimate local next-step spread pressure from currently burning neighbours."""
    wind_row, wind_col = _wind_vector(weather)
    wind_speed = _clamp(float(weather.get("wind_speed", 0.0)) / 30.0)
    fuel = _clamp(cell["vegetation_density"])
    dryness = 1.0 - _clamp(cell["moisture"])
    humidity_factor = 1.0 - 0.5 * _clamp(float(weather.get("humidity", 50.0)) / 100.0)
    temperature_factor = 0.75 + 0.5 * _clamp(float(weather.get("temperature", 25.0)) / 50.0)
    rain_factor = 1.0 / (1.0 + max(0.0, float(weather.get("precipitation", 0.0))) * 0.15)

    pressures = []
    for dr in (-1, 0, 1):
        for dc in (-1, 0, 1):
            if dr == 0 and dc == 0:
                continue
            neighbour = cells_by_coordinate.get((cell["row"] + dr, cell["col"] + dc))
            if not neighbour or neighbour["fire_intensity"] <= 0:
                continue
            distance = sqrt(dr * dr + dc * dc)
            # dr/dc point from the target cell to the burning neighbour;
            # spread direction is the opposite vector.
            alignment = (-dr * wind_row - dc * wind_col) / distance
            wind_factor = max(0.2, 1.0 + alignment * wind_speed)
            pressure = (
                _clamp(neighbour["fire_intensity"])
                * (0.35 + 0.65 * fuel)
                * (0.25 + 0.75 * dryness)
                * humidity_factor
                * temperature_factor
                * rain_factor
                * wind_factor
                / distance
            )
            pressures.append(pressure)

    # Independent neighbour contributions combine without exceeding 1.
    remaining = 1.0
    for pressure in pressures:
        remaining *= 1.0 - _clamp(pressure)
    return _clamp(1.0 - remaining)


def predict_multiple_cells(cells, weather):
    if not cells:
        raise ValueError("At least one cell is required")
    by_coordinate = {(cell["row"], cell["col"]): cell for cell in cells}
    if len(by_coordinate) != len(cells):
        raise ValueError("Duplicate cell coordinates")

    results = []
    for cell in cells:
        base = calculate_risk_score(
            cell["vegetation_density"], cell["moisture"], weather,
            cell["fire_intensity"]
        )
        spread = _spread_component(cell, by_coordinate, weather)
        # Blend environmental susceptibility and immediate spread pressure.
        score = _clamp(0.65 * base + 0.35 * spread)
        results.append({
            "row": cell["row"],
            "col": cell["col"],
            "risk_score": round(score, 4),
            "risk_category": _category(score),
        })
    return results


def calculate_sector_summaries(predictions):
    sectors = {
        f"{row_letter}{col_number}": []
        for row_letter in "ABCD" for col_number in range(1, 5)
    }
    for prediction in predictions:
        row, col = prediction["row"], prediction["col"]
        if not (0 <= row < 64 and 0 <= col < 64):
            raise ValueError("Cell coordinates must be between 0 and 63")
        sector_id = f"{'ABCD'[row // 16]}{col // 16 + 1}"
        sectors[sector_id].append(prediction)

    summaries = []
    for sector_id, sector_cells in sectors.items():
        scores = [item["risk_score"] for item in sector_cells]
        summaries.append({
            "sector_id": sector_id,
            "average_risk": round(sum(scores) / len(scores), 4) if scores else 0.0,
            "maximum_risk": max(scores, default=0.0),
            "high_risk_cells": sum(item["risk_category"] == "high" for item in sector_cells),
            "critical_cells": sum(item["risk_category"] == "critical" for item in sector_cells),
        })
    return summaries


def generate_environmental_drivers(weather, cells):
    if not cells:
        raise ValueError("At least one cell is required")
    return [
        {"factor": "temperature", "current_value": float(weather["temperature"]), "unit": "°C",
         "impact": "increases_risk" if weather["temperature"] >= 30 else "neutral"},
        {"factor": "wind_speed", "current_value": float(weather["wind_speed"]), "unit": "km/h",
         "impact": "increases_risk" if weather["wind_speed"] >= 15 else "neutral"},
        {"factor": "wind_direction", "current_value": float(weather["wind_direction"]) % 360, "unit": "degrees",
         "impact": "neutral"},
        {"factor": "humidity", "current_value": float(weather["humidity"]), "unit": "%",
         "impact": "decreases_risk" if weather["humidity"] >= 40 else "increases_risk"},
        {"factor": "precipitation", "current_value": float(weather["precipitation"]), "unit": "mm",
         "impact": "decreases_risk" if weather["precipitation"] > 0 else "neutral"},
        {"factor": "vegetation_density",
         "current_value": round(sum(c["vegetation_density"] for c in cells) / len(cells), 4),
         "unit": "0–1", "impact": "increases_risk"},
        {"factor": "moisture",
         "current_value": round(sum(c["moisture"] for c in cells) / len(cells), 4),
         "unit": "0–1", "impact": "decreases_risk"},
        {"factor": "fire_intensity",
         "current_value": round(sum(c["fire_intensity"] for c in cells) / len(cells), 4),
         "unit": "0–1", "impact": "increases_risk"},
    ]


def generate_adaptation_signals(weather, sector_summaries):
    """Create deterministic tactical alerts from observed weather and risk outputs."""
    signals = []
    wind_speed = float(weather.get("wind_speed", 0.0))
    humidity = float(weather.get("humidity", 100.0))

    if wind_speed >= 25:
        signals.append({
            "id": "high-wind-spread",
            "title": "High-wind spread potential",
            "severity": "warning",
            "detail": (
                f"Wind speed is {wind_speed:.1f} km/h. Monitor downwind fire growth "
                "and reassess exposed response positions."
            ),
            "time_label": "Current",
        })

    if humidity <= 25:
        signals.append({
            "id": "low-humidity-fuel-drying",
            "title": "Low humidity and dry-fuel conditions",
            "severity": "warning",
            "detail": (
                f"Relative humidity is {humidity:.1f}%. Dry conditions can increase "
                "fuel receptivity; prioritize monitoring of high-risk sectors."
            ),
            "time_label": "Current",
        })

    critical_sectors = [
        sector for sector in sector_summaries
        if int(sector.get("critical_cells", 0)) > 0
    ]
    for sector in critical_sectors[:4]:
        signals.append({
            "id": f"critical-sector-{sector['sector_id']}",
            "title": f"Critical risk in sector {sector['sector_id']}",
            "severity": "critical",
            "detail": (
                f"Sector {sector['sector_id']} contains "
                f"{int(sector['critical_cells'])} critical-risk cells. "
                "Prioritize verification and response planning in this sector."
            ),
            "time_label": "Current",
        })

    high_risk_sectors = [
        sector for sector in sector_summaries
        if int(sector.get("high_risk_cells", 0)) > 0
        and int(sector.get("critical_cells", 0)) == 0
    ]
    for sector in high_risk_sectors[:3]:
        signals.append({
            "id": f"elevated-sector-{sector['sector_id']}",
            "title": f"Elevated risk in sector {sector['sector_id']}",
            "severity": "info",
            "detail": (
                f"Sector {sector['sector_id']} contains "
                f"{int(sector['high_risk_cells'])} high-risk cells. "
                "Include it in the next monitoring and resource review."
            ),
            "time_label": "Current",
        })

    return signals


def generate_prediction_response(simulation_id, weather, cells):
    if len(cells) != 4096:
        raise ValueError("Prediction requires exactly 4096 grid cells")
    predictions = predict_multiple_cells(cells, weather)
    return {
        "simulation_id": simulation_id,
        "predictions": predictions,
        "sector_summaries": calculate_sector_summaries(predictions),
        "environmental_drivers": generate_environmental_drivers(weather, cells),
        "adaptation_signals": generate_adaptation_signals(
            weather, calculate_sector_summaries(predictions)
        ),
        # No calibration dataset is available; do not invent confidence.
        "confidence": None,
    }
