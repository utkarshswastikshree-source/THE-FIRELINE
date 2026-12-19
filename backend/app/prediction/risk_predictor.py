def calculate_risk_score(vegetation_density, moisture, temperature, wind_speed, fire_intensity):

    vegetation = max(0, min(1, vegetation_density))
    moisture = max(0, min(1, moisture))
    temperature = max(0, min(1, temperature / 50))
    wind = max(0, min(1, wind_speed / 30))
    fire = max(0, min(1, fire_intensity))

    risk_score = (
        0.25 * vegetation +
        0.25 * (1 - moisture) +
        0.15 * temperature +
        0.15 * wind +
        0.20 * fire
    )

    return round(risk_score, 2)


def get_risk_category(risk_score):

    if risk_score < 0.25:
        return "low"
    elif risk_score < 0.50:
        return "medium"
    elif risk_score < 0.75:
        return "high"
    else:
        return "critical"


def predict_multiple_cells(cells):

    results = []

    for cell in cells:

        score = calculate_risk_score(
            cell["vegetation_density"],
            cell["moisture"],
            cell["temperature"],
            cell["wind_speed"],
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

def generate_prediction_response(simulation_id, cells):

    predictions = predict_multiple_cells(cells)

    response = {
        "simulation_id": simulation_id,
        "predictions": predictions
    }

    return response