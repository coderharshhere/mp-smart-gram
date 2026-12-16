# MP Smart Gram – Feature Status Report

## 1. Fully Implemented and Tested
- **Automatic MP LGD Village Selection System** (`/`, `/api/locations`, `/mp/...`, `/village/[lgdCode]`): Full Madhya Pradesh hierarchy (**55 districts, 445 tehsils, 313 blocks, 23,011 Gram Panchayats, 57,502 revenue villages**) with Hindi/English FTS5 search, optional GPS nearest-village suggestion, saved preferred village, and separation of revenue village vs. Gram Panchayat.
- **User Account Village/District Onboarding & Personalization** (`/auth`, `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/profile`): Prompts users for District, Tehsil, Block, Gram Panchayat, and Village on registration/login and personalizes Homepage, Weather, Mandi, Map, and Gram Mitra AI automatically.
- **Microsoft Planetary Computer STAC Crop Monitoring** (`/satellite`, `/api/satellite`, `backend/satellite_service.py`, `backend/main.py`): Live Sentinel-2 L2A + Landsat 8/9 fallback, Rasterio + NumPy windowed processing, SCL/QA_PIXEL cloud masking, NDVI/NDMI/EVI/NDWI, signed SAS URLs, AOI previews, NDVI Leaflet overlay, historical comparison, SQLite/Postgres caching, and Hindi crop stress alerts.
- **Statewide Automated MP Govt Ingestion Pipeline** (`/admin`, `/api/admin/sync-all`, `/api/admin/bulk-import`, `backend/govt_pipeline.py`): Sync All Madhya Pradesh orchestrator, live LGD + NeGD ISL 337 + paginated `data.gov.in` AGMARKNET sync, retries, rate limiting, deduplication, coverage metrics, API Access Request workflow, and statewide bulk `.zip`/`.csv` fallback.
- **Village Development Transparency Dashboard & Project Details** (`/village/[lgdCode]`, `/projects/[id]`): Funds received, sanctioned, expenditure, balance (`NULL` vs `0` separated), physical progress % vs financial expenditure % separation, GPDP/Audit links, and provenance metadata.
- **Farmer Weather Dashboard** (`/weather`, `/api/weather`): Live Open-Meteo integration with Hindi heatwave/frost/heavy-rain/wind alerts and irrigation/harvesting/spraying advisories.
- **Harsh Helper – आपका डिजिटल साथी** (`/harsh-helper`, Floating "मदद चाहिए?" widget, `/api/helper`): Harsh Computer / Harsh Tiwari / `8435273042`, native `tel:`, prefilled WhatsApp consent message, callback/help/document/appointment/voice forms, tracking lookup, and transparent fee schedule.
- **Kisan Seva Kendra** (`/kisan-seva`) & **Government Scheme Eligibility Finder** (`/schemes`): 15+ Central/MP schemes & 17+ farmer service guides with official portal links and anti-OTP/anti-impersonation warnings.
- **AI Gram Mitra** (`/gram-mitra`) & **AI Kisan Sahayak** (`/kisan-sahayak`): Multilingual RAG with Web Speech API voice input/TTS, citations, feedback, and ICAR-aligned Crop Disease Detection with uncertainty warnings.
- **Community & Farmer Tools**: Interactive OSM Map with live Overpass POIs (`/map`), Complaints with moderation (`/complaints`), Village Notice Board (`/notices`), Rural Marketplace (`/marketplace`), Farmer Digital Diary with P&L (`/diary`), Opt-in Notifications (`/notifications`), Universal Search (`/search`), PWA (`manifest.json` + `sw.js`), Dark/Light & Low-Bandwidth modes, XML Sitemap & Robots.

## 2. Implemented & Optional Credentials for Enhanced Mode
- **LLM & Vision Enhancement** (`GEMINI_API_KEY` / `OPENAI_API_KEY`): Local grounded RAG and ICAR advisory rules work without keys; adding `GEMINI_API_KEY` upgrades to Gemini 2.5 Flash & Vision.
- **Live AGMARKNET (`DATA_GOV_API_KEY`)**: Tested live with `.env.local` (`1,000` MP records synced cleanly); falls back cleanly to labeled Reference dataset when unset.
- **WhatsApp Business Cloud Push** (`WHATSAPP_CLOUD_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID`): Click-to-chat WhatsApp works without credentials; server push requires Meta Cloud API tokens.

## 3. Requires Government Authorization
- **Direct APIs for MP Panchayat Darpan (`epanchayat@mp.gov.in`), eGramSwaraj, MGNREGA, AuditOnline, Gram Manchitra, MP Bhulekh, MP e-Uparjan, PFMS, e-NAM, API Setu**: Marked transparently as `requires_gov_auth` with verified NeGD contact details, formal API Access Request generator in `/admin`, and statewide bulk `.zip`/`.csv` import fallback.

## 4. Requires Additional Verified Data
- **GP-level Financial & Project Datasets across all 23,011 MP GPs**: Representative GP financial/project records are preloaded for Sidhi, Bhopal, Sehore, Rewa, and Indore; statewide GPs populate automatically as authorized API tokens or statewide bulk ZIP/CSV datasets are imported.
