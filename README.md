# THE FIRELINE — Frontend (Member 1)

Adaptive Wildfire Digital Twin & Autonomous Response Intelligence.

Built with **React + Vite, JavaScript, Tailwind CSS, HTML Canvas, Recharts, and Lucide React**.

## Quick Start

```bash
npm install
npm run dev
```

Configure the FastAPI backend URL in `.env` (see [.env.example](.env.example)):

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT_MS=4000
VITE_FORCE_DEMO_MODE=false
```

- **Frontend (Vite):** `http://localhost:5173`
- **Backend (FastAPI):** `http://localhost:8000`

## Contract v1 Integration

All five screens share a single React context (`src/context/FirelineContext.jsx`):

- **Grid:** `64×64`, each cell `100m × 100m`, zero-based `row`, `col`
- **Cell properties:** `elevation` (m), `slope` (°), `vegetation_density` (0–1), `moisture` (0–1), `fire_intensity` (0–1), `fire_state` (`unburned`, `burning`, `burned`, `firebreak`)
- **Simulation:** 10-minute timestep; status `idle`, `running`, `paused`, `completed`; tracks `simulation_id`, `current_step`, `elapsed_minutes`, and `statistics`
- **Delta updates:** Initial full grid load; subsequent steps merge `changed_cells` by `(row, col)` without replacing unaffected rows
- **Risk:** Score `0–1`; categories `low`, `medium`, `high`, `critical`
- **Units/Agents:** `id`, `type`, `position` (`{ row, col }`), `status`, `capacity`, `assigned_task`

## Services (`src/services/`)

- `apiClient.js` — Base HTTP client + `GET /api/v1/health` probe (matches `{ status: "healthy", backend: "operational" }`)
- `environmentService.js` — `GET /api/v1/environment`
- `simulationService.js` — `POST /api/v1/simulation/start`, `GET /api/v1/simulation/state`, `POST /api/v1/simulation/step`, `POST /api/v1/simulation/pause`, `POST /api/v1/simulation/resume`, `POST /api/v1/simulation/reset`
- `predictionService.js` — `POST /api/v1/prediction` (returns `unavailable` rather than fabricating backend AI predictions)
- `agentService.js` — `GET /api/v1/agents`, `POST /api/v1/agents/allocate`
- `scenarioService.js` — `POST /api/v1/scenarios/compare`
- `resourceService.js` — Thin compatibility facade delegating to `agentService` / `predictionService`

## Current Backend Status (verified against `team/main:backend/app/main.py`)

- **Implemented:** `GET /`, `GET /api/v1/health`
- **Pending backend implementation:** All Contract v1 routes above, `contracts/` schema directory, confirmed firebreak submission endpoint, and `CORSMiddleware` allowing `http://localhost:5173`.
