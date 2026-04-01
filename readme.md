# 🛰️ NASA Space Apps Challenge 2025 - From EarthData to Action: Cloud Computing with Earth Observation Data for Predicting Cleaner, Safer Skies

A full‑stack platform for real‑time air quality monitoring and smoke/fire threat assessment powered by NASA TEMPO satellite data, AirNow ground measurements, and NASA FIRMS fire detections.

## Live site

- Live site (Cloud Run, full‑stack entrypoint): [https://nasa-frontend-496817419557.us-central1.run.app/](https://nasa-frontend-496817419557.us-central1.run.app/)

## What’s inside

- **Pipeline (`pipeline/`)**: Python jobs that fetch, process, and merge TEMPO L3 NRT (e.g., HCHO/NO₂), AirNow, and FIRMS data into ready‑to‑serve JSON (e.g., `pipeline/data/json/merged_latest.json`). Designed to run manually or via cron.
- **Backend (`backend-fastapi/`)**: FastAPI service exposing REST endpoints for air quality, fire data, smoke/fire threat (WSTI), wind, temperature, humidity, and precipitation. Ships with OpenAPI docs.
- **Frontend (`tempo-air-quality/`)**: Next.js + TypeScript app with MapLibre maps for interactive visualization (heatmaps, clusters, layers, and panels).

## Quick start

1. Clone repository

```bash
git clone https://github.com/your-username/tempo-air-quality-platform.git
cd tempo-air-quality-platform
```

2. Backend (FastAPI)

```bash
cd backend-fastapi
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp env.example .env
# Edit .env with required keys, e.g.:
# NASA_FIRMS_API_KEY=...
# AIRNOW_API_KEY=...
python run.py
```

- API: `http://localhost:8000`
- Docs: `http://localhost:8000/docs`

3. Frontend (Next.js)

```bash
cd tempo-air-quality
npm install
# Create .env.local and set your map key
# NEXT_PUBLIC_MAPTILER_KEY=...
npm run dev
```

- App: `http://localhost:3000`

4. Pipeline (optional)

```bash
cd pipeline
pip install -r requirements.txt
# Run a job (example)
python get_latest_hcho.py
```

## Data sources

- **NASA TEMPO**: Tropospheric pollution observations (e.g., HCHO, NO₂)
- **AirNow**: Ground‑based air quality measurements
- **NASA FIRMS**: Active fire detections
- **MapTiler**: Base map tiles for visualization

## Tech stack

- **Frontend**: Next.js (App Router), TypeScript, MapLibre GL JS, React Query, Zustand, Supercluster, Tailwind CSS
- **Backend**: FastAPI, Pydantic, HTTPX, Uvicorn
- **Pipeline & Data processing**: Python, NumPy, Pandas, Xarray, NetCDF4
- **Mapping & tiles**: MapLibre, MapTiler
- **Containerization**: Dockerfiles for backend and frontend

## API highlights (v1)

- `GET /api/v1/air-quality/...` – Air quality data
- `GET /api/v1/fire-data/...` – Fire detections and statistics
- `GET /api/v1/fire-risk/...` – Smoke/Fire threat index (WSTI)
- `GET /api/v1/wind-field/...` – Wind field data
- `GET /api/v1/temperature/...` – Temperature
- `GET /api/v1/humidity/...` – Humidity
- `GET /api/v1/precipitation/...` – Precipitation
- OpenAPI/Swagger: `http://localhost:8000/docs`

## Project structure (short)

```
NASA/
├── backend-fastapi/       # FastAPI API service
├── pipeline/              # Data ingestion & processing jobs
└── tempo-air-quality/     # Next.js frontend (MapLibre UI)
```

## License

MIT — see `LICENSE` (or project root) for details.

## Acknowledgments

NASA (TEMPO, FIRMS), AirNow, MapTiler, and the open‑source community.
