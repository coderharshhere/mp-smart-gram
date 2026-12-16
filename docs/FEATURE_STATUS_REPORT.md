# MP Smart Gram – Feature Status Report

## 1. Fully Implemented and Tested
- **Automatic MP LGD Village Selection System** (`/`, `/api/locations`, `/mp/...`, `/village/[lgdCode]`): Full Madhya Pradesh hierarchy (all MP Districts, Tehsils, Blocks/Janpad Panchayats, Gram Panchayats, and Revenue Villages) with Hindi/English FTS5 search, optional GPS nearest-village suggestion, saved preferred village, and separation of revenue village vs. Gram Panchayat.
- **Village Development Transparency Dashboard & Project Details** (`/village/[lgdCode]`, `/projects/[id]`): Funds received, sanctioned, expenditure, balance (`NULL` vs `0` separated), physical progress % vs financial expenditure % separation, GPDP/Audit links, and provenance metadata.
- **Farmer Weather Dashboard** (`/weather`, `/api/weather`): Live Open-Meteo integration with Hindi heatwave/frost/heavy-rain/wind alerts and irrigation/harvesting/spraying advisories.
- **Harsh Helper – आपका डिजिटल साथी** (`/harsh-helper`, Floating "मदद चाहिए?" widget, `/api/helper`): Harsh Computer / Harsh Tiwari / `8435273042`, native `tel:`, prefilled WhatsApp consent message, callback/help/document/appointment/voice forms, tracking lookup, and transparent fee schedule.
- **Kisan Seva Kendra** (`/kisan-seva`) & **Government Scheme Eligibility Finder** (`/schemes`): 15+ Central/MP schemes & 17+ farmer service guides with official portal links and anti-OTP/anti-impersonation warnings.
- **AI Gram Mitra** (`/gram-mitra`, `/api/ai/gram-mitra`): Multilingual RAG (Hindi/English/Hinglish), Web Speech API voice input & TTS, source citations, anti-hallucination guardrails, Harsh Helper escalation, and feedback rating.
- **AI Kisan Sahayak & Smart Crop Disease Detection** (`/kisan-sahayak`, `/api/ai/crop-disease`): Photo + symptom analysis, ICAR preventive guidance, alternative explanations, and mandatory uncertainty warnings.
- **Community & Farmer Tools**: Interactive OSM Map & POI submission (`/map`), Complaints with moderation (`/complaints`), Village Notice Board (`/notices`), Rural Marketplace with masked phone & reporting (`/marketplace`), Farmer Digital Diary with P&L & CSV export (`/diary`), Opt-in Notifications (`/notifications`), Universal Smart Search (`/search`), PWA (`manifest.json` + `sw.js`), Dark/Light & Low-Bandwidth modes, SEO `sitemap.xml` & `robots.txt`.
- **Super-Admin & Security** (`/admin`, `/auth`): PBKDF2 auth, signed HttpOnly cookies, RBAC, rate-limiting, XSS sanitization, CSV dataset importer, Harsh Helper live config editor, moderation queue, AI self-learning gap report, missing-data district report, and audit logs.

## 2. Implemented but Requires Credentials (for Live External Sync)
- **Live AGMARKNET Daily Mandi Prices** (`/mandi`, `/api/admin/sync`): Connector built for `api.data.gov.in`; requires `DATA_GOV_API_KEY`. Currently serves clearly labeled Reference/Cached MP Mandi records.
- **LLM & Vision Enhancement** (`src/lib/ai/`): Gemini (`GEMINI_API_KEY`) & OpenAI (`OPENAI_API_KEY`) connectors built; falls back cleanly to grounded local RAG and ICAR advisory rules when unset.
- **Satellite NDVI API** (`/satellite`): Copernicus Data Space integration requires `COPERNICUS_CLIENT_ID` and `COPERNICUS_CLIENT_SECRET`; interactive farm boundary mapping and caveats work out-of-the-box.
- **WhatsApp Business Cloud Push** (`/notifications`): Requires `WHATSAPP_CLOUD_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID` (click-to-chat WhatsApp works without credentials).

## 3. Requires Government Authorization
- **Direct Live APIs for eGramSwaraj, MP Panchayat Darpan, MGNREGA, AuditOnline, Gram Manchitra, MP Bhulekh, MP e-Uparjan, PFMS, e-NAM, API Setu**: Official portals restrict unauthenticated programmatic access via login/CAPTCHA/institutional onboarding. The platform strictly respects these boundaries and provides direct official links + verified CSV/report import workflows.

## 4. Requires Additional Verified Data
- **Gram Panchayat-level Financial & Project Datasets across all ~23,000+ MP GPs**: Representative sample GP financial/project datasets are preloaded for Sidhi, Bhopal, Sehore, Rewa, and Indore; remaining GPs honestly display "not yet uploaded" with official portal links until verified CSVs are imported via `/admin`.

## 5. Planned for Future Development
- Multi-state expansion beyond Madhya Pradesh (`states.lgd_code != 23`)
- Automated Celery/BullMQ worker cluster for scheduled daily `data.gov.in` and Sentinel-2 ingestion
- Native Android TWA / Play Store packaging of the PWA
