# THE FIRELINE — Frontend (Member 1)

Adaptive Wildfire Digital Twin & Autonomous Response Intelligence.

Built with **React + Vite, JavaScript, Tailwind CSS, HTML Canvas, Recharts, and Lucide React**.

## Quick Start

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env` and configure the Python FastAPI backend URL:

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT_MS=4000
VITE_FORCE_DEMO_MODE=false
```

When the FastAPI backend is unreachable, the app automatically falls back to **explicitly labeled static Demo Mode** fixtures (`src/demo/*`). No fire physics, spread prediction models, or optimisation algorithms are implemented inside the frontend.

## Architecture

```
src/
├── constants/      # 64×64 grid spec, cell state codes, navigation, canvas palette
├── types/          # Shared JSDoc schemas & pure metric aggregation helpers
├── demo/           # Static demo fixtures (clearly separated from services)
├── services/       # FastAPI integration layer + demo fallback
│   ├── apiClient.js
│   ├── simulationService.js
│   ├── scenarioService.js
│   └── resourceService.js
├── hooks/          # Backend health status & simulation state controller
├── canvas/         # Pure HTML Canvas rendering engine (decoupled from simulation)
├── components/     # Modular reusable UI components (layout, common, twin, command, scenarios, analytics)
└── pages/          # 5 primary views
```

## Main Navigation

1. **Command Centre** — Operational dashboard (active fire zones, burned area, high-risk regions, available units, environment, runtime & backend status).
2. **Digital Twin** — Interactive 64×64 HTML Canvas (100m × 100m cells = 40.96 km²), start/pause/reset/step controls, timeline scrubber, zoom, grid toggle, predicted spread overlay, risk heat overlay, firebreak brush, unit markers, cell inspector.
3. **Risk Intelligence** — Sector risk drivers, adaptation signals, and tactical quadrant table (integration shell for Member 2 & Member 4).
4. **Response Laboratory** — Side-by-side counterfactual comparison of Baseline, Manual, and Optimised strategies.
5. **Mission Analytics** — Recharts analytics suite (integration shell for Member 2).

## Agreed FastAPI Contracts (Members 2, 3, 4)

- `GET  /api/v1/health` → `{ status: "ok", version: "v1" }`
- `GET  /api/v1/simulation/state?step=<n>` → `SimulationState` (`grid`: 64×64 matrix of `CELL_STATE` ints, `predictedSpread`: 64×64 float matrix 0..1, `riskMap`: 64×64 float matrix 0..1, `elevationMap`, `environment`, `units`, `activeZones`, `simTimeMinutes`)
- `POST /api/v1/simulation/step` → `{ currentStep, steps }` → `SimulationState`
- `POST /api/v1/simulation/reset` → `{ scenarioId }` → `SimulationState`
- `POST /api/v1/simulation/firebreak` → `{ x, y }` → `SimulationState`
- `GET  /api/v1/simulation/predict?horizonMin=15` → `{ horizonLabel, predictedSpread }`
- `GET  /api/v1/scenarios` → `{ scenarios: ScenarioResult[] }`
- `POST /api/v1/scenarios/compare` → `{ scenarioIds }` → `{ scenarios: ScenarioResult[] }`
- `GET  /api/v1/resources/units` → `{ units: FireUnit[] }`
- `GET  /api/v1/analytics/risk` → risk drivers, sector breakdown, adaptation signals
- `GET  /api/v1/analytics/mission` → spread timeline, resource allocation, risk distribution, KPIs

Canonical cell state codes (`src/constants/grid.js`):
`0` Sparse Fuel, `1` Dense Vegetation, `2` Active Fire, `3` Burned, `4` Firebreak, `5` Water Body, `6` Protected Safe Zone.
