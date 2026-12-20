# THE FIRELINE — Adaptive Wildfire Digital Twin

THE FIRELINE combines a React/Vite command interface with a FastAPI wildfire simulation and response backend.

## Architecture

- **Frontend:** React 18, Vite, Tailwind CSS, Canvas grid rendering, Recharts.
- **Backend:** FastAPI, Pydantic, in-memory simulation state, wildfire spread and response allocation engine.
- **Grid:** 64 × 64 cells; each cell represents 100 m × 100 m.
- **Simulation clock:** 10-minute timestep.
- **API base:** `http://localhost:8000/api/v1`.

## Run locally

### 1. Backend

```bash
cd backend
python -m venv .venv
```

Activate the environment, then install and start:

```bash
python -m pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Backend checks:

- Health: `http://localhost:8000/api/v1/health`
- Swagger: `http://localhost:8000/docs`

The default CORS allow-list includes `http://localhost:5173` and `http://127.0.0.1:5173`. Set `CORS_ORIGINS` to a comma-separated list of exact frontend origins when deploying.

### 2. Frontend

From the repository root:

```bash
npm ci
```

Copy `.env.example` to `.env` and configure:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT_MS=4000
VITE_FORCE_DEMO_MODE=false
```

Then run:

```bash
npm run dev
```

Frontend: `http://localhost:5173`.

## Live backend capabilities

- Create, read, start, step, pause, resume and reset simulation runs.
- Generate risk predictions against the current server-owned grid and weather snapshot.
- Generate and retrieve versioned resource-demand snapshots.
- Register firefighting units, allocate resources, and handle unit failure/reallocation.
- Retrieve simulation-scoped Mission Analytics, including observed fire area, containment time, current-run consumption and optimization telemetry.

## Analytics integrity

Metrics are computed from backend-owned state. Unsupported values remain `null` rather than being fabricated:

- Actual movement distance/time requires movement telemetry.
- Protected area requires configured protected-zone geometry and rules.
- Containment percentage remains unavailable until its formula is agreed.
- Scenario comparison cards may show clearly labelled demo fixtures when the backend comparison endpoint is unavailable; demo values are not live simulation measurements.

## Validation

Backend unit tests:

```bash
cd backend
python -m unittest discover -s tests -p "test_*.py" -v
```

Frontend production build:

```bash
npm ci
npm run build
```

GitHub Actions workflows run the backend test suite and frontend production build on relevant pull requests.
