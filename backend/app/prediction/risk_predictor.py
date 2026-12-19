# 1. Calculate risk score

def calculate_risk_score(vegetation_density, moisture, weather, fire_intensity):

    vegetation = max(0, min(1, vegetation_density))
    moisture = max(0, min(1, moisture))

    temperature = max(0, min(1, weather["temperature"] / 50))
    wind = max(0, min(1, weather["wind_speed"] / 30))

    fire = max(0, min(1, fire_intensity))

    risk_score = (
        0.25 * vegetation +
        0.25 * (1 - moisture) +
        0.15 * temperature +
        0.15 * wind +
        0.20 * fire
    )

    return round(risk_score, 2)


# 2. Get risk category

def get_risk_category(risk_score):

    if risk_score < 0.25:
        return "low"

    elif risk_score < 0.50:
        return "medium"

    elif risk_score < 0.75:
        return "high"

    else:
        return "critical"


# 3. Predict multiple cells

def predict_multiple_cells(cells, weather):

    results = []

    for cell in cells:

        score = calculate_risk_score(
            cell["vegetation_density"],
            cell["moisture"],
            weather,
            cell["fire_intensity"]
        )

        result = {
            "row": cell["row"],
            "col": cell["col"],
            "risk_score": score,
            "risk_category": get_risk_category(score)
        }

        results.append(result)

    return results


# 4. Calculate 16 sector summaries

def calculate_sector_summaries(predictions):

    sectors = {}

    for row_letter in ["A", "B", "C", "D"]:

        for col_number in range(1, 5):

            sector_id = row_letter + str(col_number)

            sectors[sector_id] = []

    for prediction in predictions:

        row = prediction["row"]
        col = prediction["col"]

        if not (0 <= row <= 63 and 0 <= col <= 63):
            raise ValueError("Cell coordinates must be between 0 and 63")

        row_letter = ["A", "B", "C", "D"][row // 16]
        col_number = (col // 16) + 1

        sector_id = row_letter + str(col_number)

        sectors[sector_id].append(prediction)

    summaries = []

    for sector_id, cells in sectors.items():

        if len(cells) == 0:

            average_risk = 0
            maximum_risk = 0
            high_risk_cells = 0
            critical_cells = 0

        else:

            scores = [cell["risk_score"] for cell in cells]

            average_risk = round(sum(scores) / len(scores), 2)
            maximum_risk = max(scores)

            high_risk_cells = sum(
                1 for cell in cells
                if cell["risk_category"] == "high"
            )

            critical_cells = sum(
                1 for cell in cells
                if cell["risk_category"] == "critical"
            )

        summaries.append({
            "sector_id": sector_id,
            "average_risk": average_risk,
            "maximum_risk": maximum_risk,
            "high_risk_cells": high_risk_cells,
            "critical_cells": critical_cells
        })

    return summaries


# 5. Generate environmental drivers

def generate_environmental_drivers(weather, cells):

    drivers = []

    drivers.append({
        "factor": "temperature",
        "current_value": weather["temperature"],
        "unit": "°C",
        "impact": "increases_risk"
    })

    drivers.append({
        "factor": "wind_speed",
        "current_value": weather["wind_speed"],
        "unit": "m/s",
        "impact": "increases_risk"
    })

    drivers.append({
        "factor": "vegetation_density",
        "current_value": round(
            sum(cell["vegetation_density"] for cell in cells) / len(cells), 2
        ),
        "unit": "0-1",
        "impact": "increases_risk"
    })

    drivers.append({
        "factor": "moisture",
        "current_value": round(
            sum(cell["moisture"] for cell in cells) / len(cells), 2
        ),
        "unit": "0-1",
        "impact": "decreases_risk"
    })

    drivers.append({
        "factor": "fire_intensity",
        "current_value": round(
            sum(cell["fire_intensity"] for cell in cells) / len(cells), 2
        ),
        "unit": "0-1",
        "impact": "increases_risk"
    })

    return drivers


# 6. Generate complete prediction response

def generate_prediction_response(simulation_id, weather, cells):

    if not cells:
        raise ValueError("At least one cell is required")

    predictions = predict_multiple_cells(cells, weather)

    sector_summaries = calculate_sector_summaries(predictions)

    environmental_drivers = generate_environmental_drivers(
        weather, cells
    )

    response = {

        "simulation_id": simulation_id,

        "predictions": predictions,

        "sector_summaries": sector_summaries,

        "environmental_drivers": environmental_drivers,

        "confidence": None
    }

    return response