
from fastapi import FastAPI

app = FastAPI(
    title="THE FIRELINE",
    description="Adaptive Wildfire Digital Twin & Autonomous Response Intelligence",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "project": "THE FIRELINE",
        "message": "Wildfire Intelligence System is running",
        "status": "online"
    }


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "backend": "operational"
    }
[]