# THE FIRELINE
### Adaptive Wildfire Digital Twin & Response Intelligence

THE FIRELINE is a prototype decision-support platform that combines a grid-based wildfire simulation, risk intelligence, firefighting resource allocation, emergency-event handling, and mission analytics. It demonstrates how a response workflow can adapt as fire and environmental conditions change.

> **Scope note:** THE FIRELINE is a research/demo prototype. Its fire-spread and risk models are simplified and are not calibrated for operational wildfire forecasting or real emergency response.

## At a glance

| Item | Configuration |
|---|---|
| Spatial grid | 64 × 64 (4,096 cells) |
| Cell resolution | 100 m × 100 m |
| Represented area | 40.96 km² (4,096 ha) |
| Simulation interval | 10 minutes |
| Frontend | React 18, Vite, Tailwind CSS, Recharts |
| Backend | Python, FastAPI, Pydantic |
| Communication | REST API with JSON |
| State | Backend-owned in-memory simulation state |

## What the platform does

- **Wildfire simulation:** advances fire state over a 64 × 64 grid using terrain, vegetation, moisture, and weather inputs.
- **Risk intelligence:** generates cell-level risk estimates and visualizes risk categories. Risk scores are heuristic indices, not calibrated probabilities.
- **Resource planning:** represents firefighting units, resource demands, allocations, and operational constraints.
- **Emergency response:** supports wind reversal, wind surge, secondary ignition, resource limitation, and unit failure events.
- **Mission analytics:** reports observed fire-area metrics, elapsed time, deployment, supported resource-consumption telemetry, protected-asset footprint, and optimization telemetry.
- **Scenario comparison:** compares baseline, manual, and optimized response strategies from a common simulation snapshot using a simplified counterfactual model.

## Architecture

```mermaid
flowchart TB
    U[Operator] --> FE[React + Vite Interface]
    FE --> API[FastAPI REST API]
    API --> SIM[Simulation Engine]
    API --> RISK[Risk Prediction]
    API --> OPT[Resource Demand & Allocation]
    API --> EVT[Emergency Event Handling]
    API --> ANA[Mission Analytics]
    API --> CMP[Counterfactual Scenario Comparison]
    SIM --> STATE[(Simulation State)]
    RISK --> STATE
    OPT --> STATE
    EVT --> STATE
    ANA --> STATE
    CMP --> STATE
    ANA --> FE
    RISK --> FE
    OPT --> FE
```

The frontend communicates with the backend through JSON REST endpoints. Simulation-scoped data is tied to a simulation ID. Prediction and resource-demand snapshots carry timestep/grid-version information so results from different simulation states are not combined.

## Main workflow

1. Create or load a simulation.
2. Start the simulation and advance it in 10-minute steps.
3. Inspect the evolving fire grid and environmental conditions.
4. Trigger an emergency event such as wind reversal or secondary ignition.
5. Refresh risk intelligence and reconsider resource allocation.
6. Review Mission Analytics and compare response strategies in Response Laboratory.

## Emergency events

| Event | Intended effect |
|---|---|
| Wind reversal | Changes wind direction |
| Wind surge | Increases wind speed and adjusts humidity |
| Secondary ignition | Introduces another ignition location |
| Resource limitation | Reduces available capacity of eligible units |
| Unit failure | Marks a selected unit as failed/unavailable |

## Analytics: definitions and data integrity

| Metric | Interpretation |
|---|---|
| Burned area | Burned-cell count × 1 ha per cell |
| Active burning area | Currently burning-cell count × 1 ha per cell |
| Elapsed simulation | Current simulation time in minutes |
| Units deployed | Units currently reported as deployed |
| Containment time | First observed time after ignition with no active burning cells |
| Protected asset area | Mapped footprint of cells explicitly marked as protected assets; not area saved |
| Resource consumed | Capacity reported as consumed by completed assignments, retaining its reported unit |
| Actual travel distance | Recorded movement telemetry; planned route distance is not substituted |

Unavailable values remain unavailable rather than being fabricated as zero. Actual movement distance requires movement telemetry. Protected-area reporting requires protected cells in the input grid. Physical water and retardant quantities are only meaningful when unit capacities are explicitly expressed in those physical units.

## Technology stack

- **React 18 + Vite:** interactive single-page interface and development/build tooling.
- **Tailwind CSS:** UI styling.
- **Recharts:** analytics and comparison visualizations.
- **Lucide React:** interface icons.
- **FastAPI:** Python API layer.
- **Pydantic:** request/response data validation.
- **Python simulation modules:** wildfire state evolution, risk prediction, resource demand/allocation, emergency events, and counterfactual comparison.

## Run locally

### Prerequisites

- Python (the project requirements pin the backend dependencies)
- Node.js and npm
- Git

### 1. Start the backend (PowerShell)

From the repository root:

```powershell
cd backend
py -m pip install -r requirements.txt
py -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Keep this terminal running.

- Health endpoint: http://127.0.0.1:8000/api/v1/health
- Interactive API documentation: http://127.0.0.1:8000/docs

### 2. Start the frontend

Open a second terminal at the repository root:

```powershell
npm.cmd ci
```

Create a local `.env` file (do not commit secrets) with:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_API_TIMEOUT_MS=4000
VITE_FORCE_DEMO_MODE=false
```

Then run:

```powershell
npm.cmd run dev
```

Open the local URL printed by Vite (normally http://localhost:5173).

### 3. Production build

```powershell
npm.cmd run build
```

### 4. Backend tests

```powershell
cd backend
py -m unittest discover -s tests -p "test_*.py" -v
```

## API surface

The API is versioned under `/api/v1`. The main route groups include:

- `/health` — backend health
- `/simulations` — simulation lifecycle and state
- `/predictions` — risk prediction
- Simulation-scoped `/units` and `/resource-demands` — unit and demand data
- Simulation-scoped `/events` — emergency events
- Simulation-scoped `/analytics` — mission analytics
- `/scenarios/compare` — response strategy comparison

For exact request/response schemas, use the generated Swagger documentation at `/docs`.

## Validation and limitations

Automated backend tests and frontend production-build checks are configured in GitHub Actions. Check the latest workflow status before treating a commit as validated. A successful build does not replace browser-level demonstration testing.

Known limitations:
- Fire-spread and suppression assumptions are simplified and not field-calibrated.
- Risk indices are heuristic and not calibrated probabilities.
- The backend simulation state is in-memory; restarting the backend can invalidate a previously saved simulation ID.
- Actual movement telemetry may be unavailable.
- Protected-asset footprint depends on input-grid markings.
- Counterfactual results are comparative planning estimates, not operational forecasts.
- Real-time satellite, GIS, weather-station, and GPS integrations are not included in this prototype.

## Repository

- Source code: https://github.com/utkarshswastikshree-source/THE-FIRELINE
- Current integration work: [PR #13](https://github.com/utkarshswastikshree-source/THE-FIRELINE/pull/13)
