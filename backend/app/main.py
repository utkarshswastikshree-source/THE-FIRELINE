
from fastapi import FastAPI

from app.api.predictions import router as prediction_router
from app.api.agents import router as agents_router
from app.api.simulations import router as simulations_router
from app.api.scenarios import router as scenarios_router

app = FastAPI(
    title="THE WIND SHIFT",
    description="Adaptive Wildfire Simulation and Response Intelligence",
    version="1.0.0"
)

app.include_router(prediction_router)
app.include_router(agents_router)
app.include_router(simulations_router)
app.include_router(scenarios_router)


@app.get("/")
def home():
    return {
        "project": "THE WIND SHIFT",
        "message": "Wildfire Intelligence System is running",
        "status": "online"
    }


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "backend": "operational"
    }
