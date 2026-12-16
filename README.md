# MP Smart Gram – डिजिटल गाँव, सशक्त किसान, समृद्ध मध्य प्रदेश

**MP Smart Gram** is a production-ready, mobile-first, bilingual (Hindi / English / Hinglish) digital village transparency and farmer assistance platform covering every district, tehsil, block (Janpad Panchayat), Gram Panchayat, and revenue village of **Madhya Pradesh, India**.

- **Project Owner:** Harsh Tiwari
- **Brand:** Harsh Computer
- **Harsh Helper Contact:** `8435273042`
- **Notice:** MP Smart Gram is an independent public-information and digital assistance initiative — **not** an official government portal. All public government information and portal links are freely accessible without charge.

---

## Key Modules Implemented

1. **Automatic LGD Village Selection & Public Pages** (`/`, `/mp/[district]/[block]/[gp]/[village]`, `/village/[lgdCode]`):
   - Full Madhya Pradesh LGD hierarchy (State -> District -> Tehsil -> Block / Janpad Panchayat -> Gram Panchayat -> Revenue Village) imported from official Local Government Directory open-data snapshots.
   - Instant SQLite FTS5 Hindi/English/Pincode search, optional consent-based GPS nearest-village suggestion, saved preferred village, and clear separation between revenue villages and their Gram Panchayat.
2. **Village Development & Transparency Dashboard** (`/village/[lgdCode]`, `/projects/[id]`):
   - Panchayat funds received, sanctioned budget, expenditure, available balance (`NULL` vs `0` strictly distinguished), scheme-wise & FY-wise breakdown, GPDP & AuditOnline links, and individual project detail pages separating **financial expenditure %** from **physical construction progress %**.
3. **Government Data Connector Registry** (`/admin`, `src/lib/connectors/`):
   - Modular connectors for LGD, Open-Meteo, AGMARKNET (`data.gov.in`), eGramSwaraj, MP Panchayat Darpan, MGNREGA, AuditOnline, Gram Manchitra, PMAY-G, Jal Jeevan Mission, PFMS, MP Bhulekh, MP e-Uparjan, API Setu, and Copernicus Sentinel-2.
4. **AI Gram Mitra & AI Kisan Sahayak** (`/gram-mitra`, `/kisan-sahayak`):
   - Multilingual RAG chatbot with Web Speech API voice input & TTS output, strict source citations, anti-hallucination guardrails, Harsh Helper escalation, and ICAR-aligned Crop Disease Detection with uncertainty warnings.
5. **Farmer Tools**:
   - **Live/Reference Mandi Price Dashboard** (`/mandi`) with transport cost estimator, favorites & price alerts.
   - **Live Farmer Weather Dashboard** (`/weather`) via Open-Meteo with Hindi heatwave/frost/rain alerts and irrigation/harvesting/spraying advisories.
   - **Government Scheme Eligibility Finder** (`/schemes`) covering 15+ Central & MP schemes.
   - **किसान सेवा केंद्र** (`/kisan-seva`) with 17+ verified service guides & official portal links.
   - **Harsh Helper – आपका डिजिटल साथी** (`/harsh-helper`) + global floating **"मदद चाहिए?"** button with direct `tel:`, prefilled WhatsApp, callback/appointment/voice forms, request tracking, and transparent fee schedule.
   - **Satellite Agri Monitoring** (`/satellite`), **OSM Village Map** (`/map`), **Complaints** (`/complaints`), **Village Notice Board** (`/notices`), **Rural Marketplace** (`/marketplace`), **Farmer Digital Diary (P&L)** (`/diary`), **Opt-In Notifications** (`/notifications`), **Universal Search** (`/search`), and **Super-Admin Dashboard** (`/admin`).

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js 24+** (`node:sqlite` built-in)
- **Python 3.11+** with `pandas` and `pyarrow` (`pip install pyarrow pandas`)

### Installation

```bash
# 1. Install Node dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local

# 3. Sync official Madhya Pradesh LGD hierarchy (Districts, Tehsils, Blocks, GPs, Villages)
npm run sync:lgd

# 4. Seed verified schemes, Kisan Seva services, data source registry & baseline records
npm run seed

# 5. Start development server
npm run dev
```

Open `http://localhost:3000`.

### Production Build & Tests

```bash
npm run test
npm run build
npm start
```

---

## Documentation Index

- [Architecture & Database Migrations](db/migrations/001_init_postgres.sql)
- [API Documentation](docs/API_DOCUMENTATION.md)
- [Data Sources & Integration Registry](docs/DATA_SOURCES_REGISTRY.md)
- [Deployment Guide (Vercel / PostgreSQL / Supabase)](docs/DEPLOYMENT.md)
- [Feature Status Report](docs/FEATURE_STATUS_REPORT.md)
