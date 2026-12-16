# MP Smart Gram – Deployment Guide

## 1. Environment Configuration
Copy `.env.example` to `.env.local` (or configure secrets in Vercel / Railway / Render / VPS):
- **Required in Production:**
  - `AUTH_SECRET`: Long random 64-character hex string for HMAC session cookies.
  - `ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PASSWORD`: Super-admin credentials (change default immediately).
- **Live External Integrations:**
  - **Microsoft Planetary Computer STAC (`https://planetarycomputer.microsoft.com/api/stac/v1`):** Keyless by default!
  - **Open-Meteo Weather & OSM Overpass:** Keyless by default!
  - `DATA_GOV_API_KEY`: Enables live paginated AGMARKNET mandi & configurable OGD resource sync.
  - `GEMINI_API_KEY` or `OPENAI_API_KEY`: Enhances Gram Mitra RAG phrasing & Crop Disease Vision analysis.
  - `DARPAN_API_URL` / `DARPAN_API_TOKEN`, `EGRAMSWARAJ_API_URL` / `EGRAMSWARAJ_API_TOKEN`, `NREGA_API_URL` / `NREGA_API_TOKEN`: Optional departmental credentials once authorized.
  - `FASTAPI_BACKEND_URL`: URL of the Python FastAPI service (`http://127.0.0.1:8000` when running `uvicorn backend.main:app`).

## 2. Database Options
- **Local / Single-Node VPS:** Uses Node 24 built-in `node:sqlite` (`db/smartgram.db`) initialized via `db/migrations/001_init_sqlite.sql` with WAL mode & FTS5 indexing.
- **Managed PostgreSQL / Supabase (Production Scale):** Run `db/migrations/001_init_postgres.sql` on Supabase/PostgreSQL 15+ (with `postgis`, `vector`, and `pg_trgm` extensions enabled) and configure `DATABASE_URL` / `SUPABASE_URL`.

## 3. Running Frontend + Python FastAPI Backend
- **Frontend (Next.js 16):** `npm run build && npm start` (Vercel or Node VPS)
- **Geospatial & Ingestion Backend (FastAPI):**
  ```bash
  pip install -r backend/requirements.txt
  uvicorn backend.main:app --host 0.0.0.0 --port 8000
  ```
- **Scheduled Daily Synchronization:**
  - Call `POST /pipeline/sync-all-mp` (or `/api/admin/sync-all`) daily via Cron / GitHub Actions.
  - Run `python scripts/sync_lgd_mp.py` weekly to refresh LGD boundary changes.
