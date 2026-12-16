-- ============================================================================
-- MP Smart Gram – Production PostgreSQL + PostGIS + pgvector Migration
-- Compatible with Supabase / Managed PostgreSQL 15+
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TABLE IF NOT EXISTS states (
  lgd_code INTEGER PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL UNIQUE,
  census_2011_code TEXT,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TIMESTAMPTZ,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);

CREATE TABLE IF NOT EXISTS districts (
  lgd_code INTEGER PRIMARY KEY,
  state_lgd_code INTEGER NOT NULL REFERENCES states(lgd_code),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL,
  census_2011_code TEXT,
  geom GEOGRAPHY(Point, 4326),
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TIMESTAMPTZ,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced',
  UNIQUE(state_lgd_code, slug)
);

CREATE TABLE IF NOT EXISTS tehsils (
  lgd_code INTEGER PRIMARY KEY,
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL,
  census_2011_code TEXT,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TIMESTAMPTZ,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);

CREATE TABLE IF NOT EXISTS blocks (
  lgd_code INTEGER PRIMARY KEY,
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL,
  janpad_panchayat_lgd_code INTEGER,
  janpad_panchayat_name TEXT,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TIMESTAMPTZ,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);

CREATE TABLE IF NOT EXISTS gram_panchayats (
  lgd_code INTEGER PRIMARY KEY,
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  block_lgd_code INTEGER REFERENCES blocks(lgd_code),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL,
  local_body_type TEXT DEFAULT 'Gram Panchayat',
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  financial_year TEXT,
  last_synced_at TIMESTAMPTZ,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);

CREATE TABLE IF NOT EXISTS villages (
  lgd_code INTEGER PRIMARY KEY,
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  tehsil_lgd_code INTEGER REFERENCES tehsils(lgd_code),
  block_lgd_code INTEGER REFERENCES blocks(lgd_code),
  gp_lgd_code INTEGER REFERENCES gram_panchayats(lgd_code),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL,
  census_2011_code TEXT,
  pincode TEXT,
  village_status TEXT DEFAULT 'Inhabited',
  is_revenue_village BOOLEAN NOT NULL DEFAULT TRUE,
  geom GEOGRAPHY(Point, 4326),
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TIMESTAMPTZ,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);

CREATE INDEX IF NOT EXISTS idx_pg_villages_trgm ON villages USING GIN (name_en gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_pg_villages_geom ON villages USING GIST (geom);

CREATE TABLE IF NOT EXISTS knowledge_embeddings (
  id BIGSERIAL PRIMARY KEY,
  doc_type TEXT NOT NULL,
  ref_id TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  source_url TEXT NOT NULL,
  embedding VECTOR(768),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_pg_knowledge_vec ON knowledge_embeddings USING ivfflat (embedding vector_cosine_ops);

CREATE TABLE IF NOT EXISTS gp_financial_summaries (
  id BIGSERIAL PRIMARY KEY,
  gp_lgd_code INTEGER NOT NULL REFERENCES gram_panchayats(lgd_code),
  financial_year TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  funds_received DOUBLE PRECISION,
  sanctioned_budget DOUBLE PRECISION,
  total_expenditure DOUBLE PRECISION,
  available_balance DOUBLE PRECISION,
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'official_sync',
  UNIQUE(gp_lgd_code, financial_year, scheme_name)
);

CREATE TABLE IF NOT EXISTS development_projects (
  id BIGSERIAL PRIMARY KEY,
  gp_lgd_code INTEGER REFERENCES gram_panchayats(lgd_code),
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  category TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  sanctioned_amount DOUBLE PRECISION,
  released_amount DOUBLE PRECISION,
  expenditure_amount DOUBLE PRECISION,
  physical_progress_pct DOUBLE PRECISION,
  status TEXT NOT NULL,
  implementation_agency TEXT,
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'official_sync'
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_pg_projects_dedup ON development_projects(source_org, gov_record_id, financial_year) WHERE gov_record_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public_assets (
  id BIGSERIAL PRIMARY KEY,
  gp_lgd_code INTEGER REFERENCES gram_panchayats(lgd_code),
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  asset_name_en TEXT NOT NULL,
  asset_name_hi TEXT,
  asset_type TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  estimated_cost DOUBLE PRECISION,
  actual_expenditure DOUBLE PRECISION,
  geom GEOGRAPHY(Point, 4326),
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  gov_record_id TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'official_sync',
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(source_org, gov_record_id, financial_year)
);

CREATE TABLE IF NOT EXISTS satellite_observations (
  id BIGSERIAL PRIMARY KEY,
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  bbox_hash TEXT NOT NULL,
  collection TEXT NOT NULL,
  scene_id TEXT NOT NULL,
  observation_date TIMESTAMPTZ NOT NULL,
  cloud_cover_pct DOUBLE PRECISION,
  valid_pixel_pct DOUBLE PRECISION,
  ndvi_mean DOUBLE PRECISION,
  ndvi_min DOUBLE PRECISION,
  ndvi_max DOUBLE PRECISION,
  ndmi_mean DOUBLE PRECISION,
  evi_mean DOUBLE PRECISION,
  ndwi_mean DOUBLE PRECISION,
  crop_health_status_hi TEXT,
  stress_alert_level TEXT NOT NULL DEFAULT 'normal',
  stress_alert_hi TEXT,
  signed_preview_url TEXT,
  stac_item_url TEXT,
  assets_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  source_org TEXT NOT NULL DEFAULT 'Microsoft Planetary Computer STAC',
  computed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(bbox_hash, scene_id)
);

CREATE TABLE IF NOT EXISTS govt_sync_jobs (
  id BIGSERIAL PRIMARY KEY,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL,
  total_sources INTEGER DEFAULT 0,
  completed_sources INTEGER DEFAULT 0,
  records_fetched INTEGER DEFAULT 0,
  records_upserted INTEGER DEFAULT 0,
  records_skipped_dup INTEGER DEFAULT 0,
  failed_requests INTEGER DEFAULT 0,
  coverage_json JSONB DEFAULT '{}'::jsonb,
  error_log TEXT,
  triggered_by TEXT DEFAULT 'admin',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);
