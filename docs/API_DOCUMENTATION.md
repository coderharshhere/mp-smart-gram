# MP Smart Gram – API Documentation

## 1. Next.js Full-Stack REST Endpoints

All endpoints validate inputs with Zod, sanitize text against XSS, enforce rate limits on write/AI routes, and track provenance fields (`source_org`, `source_url`, `financial_year`, `last_synced_at`, `verification_status`).

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Public | Health check & live MP LGD counts (`55` districts, `57,502` villages) |
| `/api/locations` | `GET` | Public | Cascading hierarchy (`districts`, `tehsils`, `blocks`, `gram_panchayats`, `villages`), `search` (FTS5), and `gps` nearest villages |
| `/api/villages/[lgdCode]` | `GET` | Public | Complete village + GP transparency payload (financials, projects, GPDP/audit docs, notices, POIs, complaints) |
| `/api/projects` & `/api/projects/[id]` | `GET` | Public | Filter development works & inspect individual project details |
| `/api/weather` | `GET` | Public | Live Open-Meteo 7-day forecast + Hindi alerts + irrigation/harvesting/spraying advisories |
| `/api/mandi` | `GET` | Public | Mandi prices with distance/transport estimate and explicit `isLiveApi` freshness notice |
| `/api/mandi/alerts` | `GET/POST/DELETE` | Session | Create/manage commodity price alerts and favorite crops |
| `/api/schemes` | `GET` | Public | Personalized scheme eligibility scoring across 15+ MP & Central schemes |
| `/api/kisan-seva` | `GET` | Public | Kisan Seva Kendra services, Hindi step-by-step guides & official portal URLs |
| `/api/helper` & `/api/helper/config` | `GET/POST` | Public | Submit Harsh Helper callback/help/appointment requests & track by `HH-...` code or phone |
| `/api/ai/gram-mitra` | `POST` | Public | Multilingual RAG assistant (Hindi/English/Hinglish) with citations & Harsh Helper escalation |
| `/api/ai/feedback` | `POST` | Public | Thumbs up/down AI quality feedback for human review |
| `/api/ai/crop-disease` | `POST` | Public | Crop symptom/photo analysis with ICAR guidance & uncertainty warnings |
| `/api/satellite` | `GET/POST` | Public/Session | Microsoft Planetary Computer STAC (`sentinel-2-l2a` / `landsat-c2-l2`) NDVI/NDMI/EVI/NDWI analysis, cached observations & farm polygon saving |
| `/api/map-pois` | `GET/POST` | Public | Fetch approved POIs + live OpenStreetMap Overpass facilities (`liveOsm=true`) & submit POIs to moderation |
| `/api/complaints` | `GET/POST` | Public | Submit/track village infrastructure complaints (`pending_review` moderation) |
| `/api/notices` | `GET/POST` | Public / Verified Publisher | List notices or publish verified Gram Panchayat notices |
| `/api/marketplace` | `GET/POST` | Public | Rural marketplace listings with masked seller phone & abuse reporting |
| `/api/diary` | `GET/POST/DELETE` | Session | Farmer digital diary entries & automatic P&L totals |
| `/api/notifications` | `GET/POST/DELETE` | Session | Opt-in notification preferences & one-click unsubscribe |
| `/api/search` | `GET` | Public | Universal Hindi/English/Hinglish search across all entities |
| `/api/auth/login`, `/register`, `/logout`, `/me`, `/profile`, `/delete-account` | `GET/POST` | Public/User | Authentication, full MP village/district onboarding, profile location update & privacy deletion |
| `/api/admin/overview`, `/sync`, `/sync-all`, `/bulk-import`, `/import`, `/moderate`, `/config` | `GET/POST` | Admin/Moderator | Statewide Sync All MP, bulk ZIP/CSV ingestion, moderation queue, Harsh Helper config, RBAC & audit logs |

## 2. Python FastAPI Geospatial & Ingestion Service (`backend/main.py`)

Run standalone with `uvicorn backend.main:app --host 127.0.0.1 --port 8000` (or let Next.js call it transparently via `src/lib/pythonBridge.ts`):

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/health` | `GET` | FastAPI service health check |
| `/satellite/analyze` | `POST` | Queries Planetary Computer STAC, signs SAS URLs, runs Rasterio/NumPy cloud masking + NDVI/NDMI/EVI/NDWI, caches in `satellite_observations` |
| `/pipeline/sync-all-mp` | `POST` | Runs all statewide MP connectors with retries, rate limiting, deduplication, and coverage metrics |
| `/pipeline/status` | `GET` | Returns recent `govt_sync_jobs`, statewide coverage percentages, and official API access contact details |
| `/pipeline/bulk-import` | `POST` | Multipart `.zip` / `.csv` statewide bulk ingestion fallback |
