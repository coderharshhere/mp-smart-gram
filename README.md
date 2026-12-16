# MP Smart Gram – डिजिटल गाँव, सशक्त किसान, समृद्ध मध्य प्रदेश

**MP Smart Gram** is a production-ready, mobile-first, bilingual (Hindi / English / Hinglish) digital village transparency, satellite crop monitoring, and farmer assistance platform covering every district, tehsil, block (Janpad Panchayat), Gram Panchayat, and revenue village of **Madhya Pradesh, India**.

- **Project Owner:** Harsh Tiwari
- **Brand:** Harsh Computer
- **Harsh Helper Contact:** `8435273042`
- **GitHub Repository:** https://github.com/coderharshhere/mp-smart-gram
- **Notice:** MP Smart Gram is an independent public-information and digital assistance initiative — **not** an official government portal. All public government information and portal links are freely accessible without charge.

---

## Key Modules Implemented

1. **Automatic LGD Village Selection & Personalized User Accounts** (`/`, `/auth`, `/mp/[district]/[block]/[gp]/[village]`, `/village/[lgdCode]`):
   - Full Madhya Pradesh LGD hierarchy (**55 Districts, 445 Tehsils, 313 Blocks / Janpad Panchayats, 23,011 Gram Panchayats, and 57,502 Revenue Villages**) synced from official Local Government Directory open-data snapshots.
   - Instant SQLite FTS5 Hindi/English/Pincode search, optional consent-based GPS nearest-village suggestion, and full District → Tehsil → Block → GP → Village onboarding during registration/login (`/auth`, `/api/auth/profile`) to personalize Weather, Mandi, Village Dashboard, and Gram Mitra AI across the whole app.
2. **Microsoft Planetary Computer STAC Satellite Crop Monitoring** (`/satellite`, `backend/satellite_service.py`):
   - Connects directly to `https://planetarycomputer.microsoft.com/api/stac/v1` using **Sentinel-2 L2A** (`sentinel-2-l2a`) with automatic **Landsat 8/9 Collection-2 Level-2** (`landsat-c2-l2`) fallback.
   - Uses **Python + Rasterio + NumPy** for windowed COG reads, pixel-level `SCL`/`QA_PIXEL` cloud & shadow masking, **NDVI, NDMI, EVI, and NDWI** calculations, signed SAS asset URLs, cropped AOI previews, NDVI Leaflet tile overlays, historical comparison, and **Hindi crop stress alerts**.
3. **Automated Statewide MP Government Ingestion Pipeline** (`/admin`, `backend/govt_pipeline.py`):
   - Replaces one-by-one manual Panchayat CSV uploads with **"Sync All Madhya Pradesh"** (`/api/admin/sync-all`):
     - LGD Statewide Hierarchy & incremental updates
     - NeGD India Stack Local MP Directory (`https://negd.gov.in/isl/Directory/statedata/337`)
     - Government of India Open Data API (`https://data.gov.in/`) paginated MP AGMARKNET sync
     - Authorized departmental connectors (`mppanchayatdarpan.gov.in`, `egramswaraj.gov.in`, `nrega.nic.in`) with non-bypassing status checks & an official **API Access Request Workflow**
     - **Statewide Bulk `.zip` / `.csv` Fallback Importer** (`/api/admin/bulk-import`) with deduplication
4. **Village Development & Transparency Dashboard** (`/village/[lgdCode]`, `/projects/[id]`):
   - Funds received, sanctioned budget, expenditure, balance (`NULL` vs `0` strictly distinguished), GPDP & AuditOnline links, and individual project detail pages separating **financial expenditure %** from **physical construction progress %**.
5. **AI Gram Mitra & AI Kisan Sahayak** (`/gram-mitra`, `/kisan-sahayak`):
   - Multilingual RAG chatbot with Web Speech API voice input & TTS output, strict source citations, anti-hallucination guardrails, Harsh Helper escalation, and ICAR-aligned Crop Disease Detection with uncertainty warnings.
6. **Farmer & Community Ecosystem**:
   - **Mandi Price Dashboard** (`/mandi`), **Live Open-Meteo Weather Dashboard** (`/weather`), **Scheme Eligibility Finder** (`/schemes`), **किसान सेवा केंद्र** (`/kisan-seva`), **Harsh Helper** (`/harsh-helper` + floating **"मदद चाहिए?"** widget), **Interactive OSM Village Map with Live Overpass POIs** (`/map`), **Complaints** (`/complaints`), **Notice Board** (`/notices`), **Rural Marketplace** (`/marketplace`), **Farmer Digital Diary (P&L)** (`/diary`), **Opt-In Notifications** (`/notifications`), **Universal Search** (`/search`), and **PWA + Dark/Light + Low-Bandwidth Modes**.

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 24+** (`node:sqlite` built-in)
- **Python 3.11+**

### Installation

```bash
# 1. Install Node dependencies
npm install

# 2. Install Python FastAPI, Rasterio, NumPy & STAC dependencies
pip install -r backend/requirements.txt

# 3. Configure environment variables
cp .env.example .env.local
# Optional: set DATA_GOV_API_KEY, GEMINI_API_KEY, AUTH_SECRET in .env.local

# 4. Sync official Madhya Pradesh LGD hierarchy (57,502 villages)
npm run sync:lgd

# 5. Seed verified schemes, Kisan Seva services, data source registry & baseline records
npm run seed

# 6. Start the Next.js app (automatically bridges Python modules; or optionally run FastAPI separately)
npm run dev
```

*(Optional dedicated FastAPI geospatial & ingestion server on port 8000)*:
```bash
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

Open `http://localhost:3000`.

### Production Build & Verification Tests

```bash
npm run build
npm run test
python tests/e2e_smoke.py
python tests/verify_all_pages.py
npm start
```

---

## Documentation Index

- [Database Migrations (SQLite & PostgreSQL + PostGIS + pgvector)](db/migrations/001_init_postgres.sql)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Data Sources & Integration Registry](docs/DATA_SOURCES_REGISTRY.md)
- [Deployment Guide (Vercel / FastAPI / PostgreSQL / Supabase)](docs/DEPLOYMENT.md)
- [Feature Status Report](docs/FEATURE_STATUS_REPORT.md)
