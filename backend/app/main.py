import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.api.predictions import router as prediction_router
from app.api.agents import router as agents_router
from app.api.simulations import router as simulations_router
from app.api.scenarios import router as scenarios_router

app = FastAPI(
    title="THE WIND SHIFT",
    description="Adaptive Wildfire Simulation and Response Intelligence",
    version="1.0.0",
)

# Local development uses the Vite origin. Production frontend and API are
# served from one origin, so browser requests are same-origin in deployment.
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

FRONTEND_DIST_DIR = Path(
    os.getenv(
        "FRONTEND_DIST_DIR",
        str(Path(__file__).resolve().parents[2] / "frontend-dist"),
    )
).resolve()
FRONTEND_INDEX = FRONTEND_DIST_DIR / "index.html"


@app.get("/api/v1/health")
def health_check():
    return {
        "status": "healthy",
        "backend": "operational",
    }


@app.get("/", include_in_schema=False)
def home():
    # In Docker production, serve the compiled React application.
    # Keep a JSON response for backend-only local development.
    if FRONTEND_INDEX.is_file():
        return FileResponse(FRONTEND_INDEX)

    return {
        "project": "THE FIRELINE",
        "message": "Wildfire Intelligence System is running",
        "status": "online",
    }


@app.get("/{frontend_path:path}", include_in_schema=False)
def serve_frontend(frontend_path: str):
    # Unknown API/docs routes must remain 404s; never return index.html for them.
    if (
        frontend_path == "api"
        or frontend_path.startswith("api/")
        or frontend_path in {"docs", "redoc", "openapi.json"}
        or frontend_path.startswith(("docs/", "redoc/"))
    ):
        raise HTTPException(status_code=404, detail="Not found")

    if not FRONTEND_INDEX.is_file():
        raise HTTPException(status_code=404, detail="Frontend build not found")

    requested_file = (FRONTEND_DIST_DIR / frontend_path).resolve()

    # Prevent path traversal outside the compiled frontend directory.
    try:
        requested_file.relative_to(FRONTEND_DIST_DIR)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Not found") from exc

    # Serve an actual Vite asset when the path exists. Otherwise, return
    # index.html so client-side frontend routes can be refreshed directly.
    if requested_file.is_file():
        return FileResponse(requested_file)

    # A missing asset should return 404, not the SPA HTML document.
    if Path(frontend_path).suffix:
        raise HTTPException(status_code=404, detail="Frontend asset not found")

    return FileResponse(FRONTEND_INDEX)
