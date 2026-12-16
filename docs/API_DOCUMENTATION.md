# MP Smart Gram – API Documentation

All API endpoints validate input with Zod, sanitize user strings against XSS, enforce rate limits on public write/AI routes, and store provenance fields on official records.

| Endpoint | Method | Auth | Purpose |
| --- | --- | --- | --- |
| `/api/health` | `GET` | Public | Health check & live MP LGD counts |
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
| `/api/satellite` | `GET/POST` | Public/Session | Satellite status, caveats & voluntary farm GeoJSON boundary saving |
| `/api/map-pois` | `GET/POST` | Public | Fetch approved OSM POIs & submit community POIs into `pending_review` moderation queue |
| `/api/complaints` | `GET/POST` | Public | Submit/track village infrastructure complaints (`pending_review` moderation) |
| `/api/notices` | `GET/POST` | Public / Verified Publisher | List notices or publish verified Gram Panchayat notices |
| `/api/marketplace` | `GET/POST` | Public | Rural marketplace listings with masked seller phone & abuse reporting |
| `/api/diary` | `GET/POST/DELETE` | Session | Farmer digital diary entries & automatic P&L totals |
| `/api/notifications` | `GET/POST/DELETE` | Session | Opt-in notification preferences & one-click unsubscribe |
| `/api/search` | `GET` | Public | Universal Hindi/English/Hinglish search across all entities |
| `/api/auth/*` | `POST/GET` | Public/User | `login`, `register`, `logout`, `me`, `delete-account` |
| `/api/admin/*` | `GET/POST` | Admin/Moderator | `overview`, `sync`, `import` (CSV), `moderate`, `config` |
