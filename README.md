# VulnPrior-Web

Explainable, point-in-time, context-aware web application vulnerability prioritization platform and evaluation workspace.

## Current Status
- **Frontend (`frontend/`)**: Complete (`CP-01`–`CP-08`). Next.js 14 + TypeScript + Tailwind + Recharts + offline `@fontsource/*` fonts. All 5 routes built cleanly with `npm run typecheck` and `npm run build`.
- **Backend (`src/`)**: FastAPI REST service, SQLite ORM, Layer B deterministic policy ranker, conflict detector, residual-risk checklist engine, deterministic template explainer, and offline CS1–CS4 demo fixtures matching the frontend API contract.
- **ML Pipeline (`src/ingestion`, `src/features`, `src/baselines`, `src/models`, `src/evaluation`)**: Pending Phase 1 & 2 implementation with historical NVD/EPSS/KEV archives.

## Documentation
- [PRD & Technical Blueprint](docs/PRD_and_Technical_Blueprint.md)

## Quick Start

### Setup (First Time)
Backend (Python 3.11+):
```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
```
*(On macOS/Linux, activate with `source .venv/bin/activate`.)*

Frontend (Node.js 18+):
```powershell
cd frontend
npm install
```

### One-Click Start (Windows)
Double-click [start.bat](start.bat) (or run `.\start.bat` in PowerShell) to launch both the FastAPI backend (`:8000`), the Next.js frontend (`:3000`), and open both browser tabs automatically.

### Manual Start — Backend API (FastAPI + SQLite, Offline-Ready)
```powershell
python -m uvicorn src.api.main:app --reload --port 8000
```
API docs: `http://localhost:8000/docs`

### Frontend Dashboard (Next.js)
```powershell
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`. By default the dashboard runs on built-in preview fixtures (`NEXT_PUBLIC_USE_MOCK_DATA=true`). To connect it to the live FastAPI backend, create `frontend/.env.local`:
```env
NEXT_PUBLIC_USE_MOCK_DATA=false
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
```

### Run Tests
```powershell
python -m unittest discover -s tests -v
```

## Academic Integrity Notes
- Raw signals (`CVSS`, `EPSS`, `ML P(KEV)`, `KEV`, `vendor_priority_raw`) are stored and displayed **independently**.
- KEV is an observed, **incomplete proxy** for exploitation — never equate `y = 0` with "safe".
- Benchmark Lab currently serves **PREVIEW / MOCK DATA** until real Phase 1–2 experiments populate `experiments/metrics.json`.
