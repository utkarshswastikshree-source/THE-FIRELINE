
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.predictions import router as prediction_router
from app.api.agents import router as agents_router
from app.api.simulations import router as simulations_router
from app.api.scenarios import router as scenarios_router

app = FastAPI(
    title="THE WIND SHIFT",
    description="Adaptive Wildfire Simulation and Response Intelligence",
    version="1.0.0"
)

# Allow the local Vite frontend by default. Deployments can provide a
# comma-separated CORS_ORIGINS list with their exact frontend origin(s).
_allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=_allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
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
