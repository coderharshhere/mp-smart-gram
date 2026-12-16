# MP Smart Gram – Deployment Guide

## 1. Environment Configuration
Copy `.env.example` to `.env.local` (or set variables in Vercel / Railway / Render / VPS):
- **Required in Production:**
  - `AUTH_SECRET`: Long random 64-character hex string for HMAC session cookies.
  - `ADMIN_BOOTSTRAP_EMAIL` & `ADMIN_BOOTSTRAP_PASSWORD`: Super-admin credentials (change default immediately).
- **Optional Live External Integrations:**
  - `DATA_GOV_API_KEY`: Enables live daily AGMARKNET mandi price sync in `/api/admin/sync`.
  - `GEMINI_API_KEY` or `OPENAI_API_KEY`: Enhances Gram Mitra RAG phrasing & Crop Disease Vision analysis.
  - `COPERNICUS_CLIENT_ID` & `COPERNICUS_CLIENT_SECRET`: Enables Sentinel-2 scene API queries.
  - `WHATSAPP_CLOUD_TOKEN` & `WHATSAPP_PHONE_NUMBER_ID`: Enables server-side WhatsApp Business alerts.

## 2. Database Options
- **Zero-Setup / Single-Node VPS:** Uses built-in SQLite (`db/smartgram.db`) initialized via `db/migrations/001_init_sqlite.sql` with WAL mode & FTS5 full-text indexing.
- **Managed PostgreSQL / Supabase (Production Scale):** Run `db/migrations/001_init_postgres.sql` on Supabase/PostgreSQL 15+ (with `postgis`, `vector`, and `pg_trgm` extensions enabled) and configure `DATABASE_URL` / `SUPABASE_URL`.

## 3. Automated LGD Synchronization (Cron / GitHub Actions)
Schedule `scripts/sync_lgd_mp.py` weekly to fetch updated LGD Parquet snapshots from `LGD_METADATA_URL`, automatically detect Gram Panchayat / block reassignments into `lgd_boundary_changes`, and refresh the FTS5 search index.

## 4. Vercel + Backend Hosting
1. Push repository to GitHub.
2. Deploy Next.js app on Vercel (or Docker container on a persistent volume VPS if using local SQLite).
3. Ensure HTTPS is enforced (`NODE_ENV=production` enables `Secure` cookies).
4. Set up daily database backups (`sqlite3 db/smartgram.db ".backup backup.db"` or Supabase PITR).
