-- ============================================================================
-- MP Smart Gram – SQLite Schema (with FTS5 & Provenance Metadata)
-- Designed to mirror the production PostgreSQL/PostGIS/pgvector schema.
-- ============================================================================

PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

-- 1. Administrative Hierarchy (LGD Verified)
CREATE TABLE IF NOT EXISTS states (
  lgd_code INTEGER PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL UNIQUE,
  census_2011_code TEXT,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TEXT,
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
  latitude REAL,
  longitude REAL,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TEXT,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced',
  UNIQUE(state_lgd_code, slug)
);
CREATE INDEX IF NOT EXISTS idx_districts_name ON districts(name_en);

CREATE TABLE IF NOT EXISTS tehsils (
  lgd_code INTEGER PRIMARY KEY,
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL,
  census_2011_code TEXT,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TEXT,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);
CREATE INDEX IF NOT EXISTS idx_tehsils_district ON tehsils(district_lgd_code);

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
  last_synced_at TEXT,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);
CREATE INDEX IF NOT EXISTS idx_blocks_district ON blocks(district_lgd_code);
CREATE INDEX IF NOT EXISTS idx_blocks_slug ON blocks(slug);

CREATE TABLE IF NOT EXISTS gram_panchayats (
  lgd_code INTEGER PRIMARY KEY,
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  block_lgd_code INTEGER REFERENCES blocks(lgd_code),
  name_en TEXT NOT NULL,
  name_hi TEXT,
  slug TEXT NOT NULL,
  local_body_type TEXT DEFAULT 'Gram Panchayat',
  sarpanch_name TEXT,
  secretary_name TEXT,
  gp_office_address TEXT,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  financial_year TEXT,
  last_synced_at TEXT,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);
CREATE INDEX IF NOT EXISTS idx_gp_district ON gram_panchayats(district_lgd_code);
CREATE INDEX IF NOT EXISTS idx_gp_block ON gram_panchayats(block_lgd_code);
CREATE INDEX IF NOT EXISTS idx_gp_slug ON gram_panchayats(slug);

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
  is_revenue_village INTEGER NOT NULL DEFAULT 1,
  latitude REAL,
  longitude REAL,
  population_2011 INTEGER,
  households_2011 INTEGER,
  source_org TEXT NOT NULL DEFAULT 'Local Government Directory (LGD)',
  source_url TEXT NOT NULL DEFAULT 'https://lgdirectory.gov.in/',
  last_synced_at TEXT,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'live_synced'
);
CREATE INDEX IF NOT EXISTS idx_villages_district ON villages(district_lgd_code);
CREATE INDEX IF NOT EXISTS idx_villages_tehsil ON villages(tehsil_lgd_code);
CREATE INDEX IF NOT EXISTS idx_villages_block ON villages(block_lgd_code);
CREATE INDEX IF NOT EXISTS idx_villages_gp ON villages(gp_lgd_code);
CREATE INDEX IF NOT EXISTS idx_villages_slug ON villages(slug);
CREATE INDEX IF NOT EXISTS idx_villages_name ON villages(name_en);

-- FTS5 Full-Text Search index for rapid Hindi/English/Hinglish village & GP lookup
CREATE VIRTUAL TABLE IF NOT EXISTS village_fts USING fts5(
  lgd_code UNINDEXED,
  village_name_en,
  village_name_hi,
  gp_name_en,
  block_name_en,
  tehsil_name_en,
  district_name_en,
  pincode
);

CREATE TABLE IF NOT EXISTS lgd_boundary_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL,
  entity_lgd_code INTEGER NOT NULL,
  change_type TEXT NOT NULL,
  effective_date TEXT,
  previous_value TEXT,
  new_value TEXT,
  source_url TEXT,
  detected_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Official Government Data Source & Connector Registry
CREATE TABLE IF NOT EXISTS data_sources (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  category TEXT NOT NULL,
  official_url TEXT NOT NULL,
  integration_mode TEXT NOT NULL, -- public_api | open_mirror | csv_import | portal_only | auth_required
  status TEXT NOT NULL,           -- connected | requires_credentials | requires_gov_auth | manual_import_ready
  description TEXT NOT NULL,
  limitation_note TEXT,
  last_synced_at TEXT,
  records_count INTEGER DEFAULT 0,
  last_error TEXT
);

CREATE TABLE IF NOT EXISTS sync_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source_id TEXT NOT NULL REFERENCES data_sources(id),
  status TEXT NOT NULL, -- success | partial | failed | skipped
  records_processed INTEGER DEFAULT 0,
  records_updated INTEGER DEFAULT 0,
  message TEXT,
  triggered_by TEXT DEFAULT 'system',
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);

-- 3. Panchayat Finance, GPDP, Audit Reports & Development Projects
CREATE TABLE IF NOT EXISTS gp_financial_summaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gp_lgd_code INTEGER NOT NULL REFERENCES gram_panchayats(lgd_code),
  financial_year TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  funds_received REAL,      -- NULL = not officially reported (never equate NULL with 0)
  sanctioned_budget REAL,
  total_expenditure REAL,
  available_balance REAL,
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_synced_at TEXT NOT NULL,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'unverified_import',
  data_availability_status TEXT NOT NULL DEFAULT 'csv_imported',
  UNIQUE(gp_lgd_code, financial_year, scheme_name)
);

CREATE TABLE IF NOT EXISTS development_projects (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gp_lgd_code INTEGER REFERENCES gram_panchayats(lgd_code),
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  category TEXT NOT NULL, -- road, drainage, drinking_water, streetlight, school, anganwadi, panchayat_bhawan, toilet, community_hall, pond, irrigation, mgnrega, housing, electricity, sanitation
  scheme_name TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  sanctioned_amount REAL,
  released_amount REAL,
  expenditure_amount REAL,
  physical_progress_pct REAL, -- Kept strictly separate from financial expenditure %
  status TEXT NOT NULL,       -- completed | ongoing | approved_upcoming | proposed | pending_delayed
  implementation_agency TEXT,
  administrative_approval_no TEXT,
  administrative_approval_date TEXT,
  work_location TEXT,
  latitude REAL,
  longitude REAL,
  photo_urls_json TEXT DEFAULT '[]',
  document_urls_json TEXT DEFAULT '[]',
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_synced_at TEXT NOT NULL,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'official_import',
  data_availability_status TEXT NOT NULL DEFAULT 'csv_imported'
);
CREATE INDEX IF NOT EXISTS idx_projects_gp ON development_projects(gp_lgd_code);
CREATE INDEX IF NOT EXISTS idx_projects_village ON development_projects(village_lgd_code);
CREATE INDEX IF NOT EXISTS idx_projects_district ON development_projects(district_lgd_code);

CREATE TABLE IF NOT EXISTS gp_documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gp_lgd_code INTEGER NOT NULL REFERENCES gram_panchayats(lgd_code),
  doc_type TEXT NOT NULL, -- gpdp | audit_report | payment_ledger | gram_sabha_resolution
  title_en TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  summary_hi TEXT,
  document_url TEXT NOT NULL,
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_synced_at TEXT NOT NULL,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'official_link',
  data_availability_status TEXT NOT NULL DEFAULT 'official_portal_only'
);

-- 4. Mandi Prices & Farmer Alerts
CREATE TABLE IF NOT EXISTS mandi_prices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  district_lgd_code INTEGER REFERENCES districts(lgd_code),
  district_name TEXT NOT NULL,
  mandi_name TEXT NOT NULL,
  mandi_contact TEXT,
  commodity_en TEXT NOT NULL,
  commodity_hi TEXT NOT NULL,
  variety TEXT,
  min_price REAL NOT NULL,
  max_price REAL NOT NULL,
  modal_price REAL NOT NULL,
  unit TEXT NOT NULL DEFAULT 'Rs/Quintal',
  arrivals_tonnes REAL,
  reported_date TEXT NOT NULL,
  is_live_api INTEGER NOT NULL DEFAULT 0,
  price_freshness_label TEXT NOT NULL DEFAULT 'Reference / Cached Dataset',
  latitude REAL,
  longitude REAL,
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_synced_at TEXT NOT NULL,
  gov_record_id TEXT,
  verification_status TEXT NOT NULL DEFAULT 'verified',
  data_availability_status TEXT NOT NULL DEFAULT 'cached_reference'
);
CREATE INDEX IF NOT EXISTS idx_mandi_district ON mandi_prices(district_name, commodity_en);

CREATE TABLE IF NOT EXISTS mandi_alerts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  session_token TEXT,
  district_name TEXT NOT NULL,
  commodity_en TEXT NOT NULL,
  target_modal_price REAL NOT NULL,
  direction TEXT NOT NULL DEFAULT 'above',
  is_favorite INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Government Schemes & Kisan Seva Kendra Services
CREATE TABLE IF NOT EXISTS schemes (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  category TEXT NOT NULL,
  level TEXT NOT NULL, -- central | state_mp
  description_en TEXT NOT NULL,
  description_hi TEXT NOT NULL,
  eligibility_json TEXT NOT NULL,
  benefits_hi TEXT NOT NULL,
  benefits_en TEXT NOT NULL,
  required_docs_json TEXT NOT NULL,
  application_process_hi TEXT NOT NULL,
  official_url TEXT NOT NULL,
  open_date TEXT,
  close_date TEXT,
  latest_announcement_hi TEXT,
  source_org TEXT NOT NULL,
  last_synced_at TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'verified'
);

CREATE TABLE IF NOT EXISTS kisan_services (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  category TEXT NOT NULL,
  description_hi TEXT NOT NULL,
  steps_hi_json TEXT NOT NULL,
  required_docs_json TEXT NOT NULL,
  official_url TEXT NOT NULL,
  disclaimer_hi TEXT NOT NULL,
  can_request_helper INTEGER NOT NULL DEFAULT 1,
  helper_fee_note TEXT
);

-- 6. Users, RBAC, Auth Sessions & Consent
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  phone TEXT UNIQUE,
  email TEXT UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user', -- super_admin | district_moderator | village_moderator | verified_publisher | support_agent | user
  assigned_district_lgd INTEGER,
  preferred_district_lgd INTEGER REFERENCES districts(lgd_code),
  preferred_tehsil_lgd INTEGER REFERENCES tehsils(lgd_code),
  preferred_block_lgd INTEGER REFERENCES blocks(lgd_code),
  preferred_gp_lgd INTEGER REFERENCES gram_panchayats(lgd_code),
  preferred_village_lgd INTEGER REFERENCES villages(lgd_code),
  preferred_language TEXT NOT NULL DEFAULT 'hi',
  consent_accepted INTEGER NOT NULL DEFAULT 1,
  consent_timestamp TEXT NOT NULL DEFAULT (datetime('now')),
  deletion_requested INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  details TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 7. Harsh Helper Config & Support Requests
CREATE TABLE IF NOT EXISTS helper_config (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  service_name TEXT NOT NULL DEFAULT 'Harsh Computer',
  contact_person TEXT NOT NULL DEFAULT 'Harsh Tiwari',
  contact_phone TEXT NOT NULL DEFAULT '8435273042',
  whatsapp_phone TEXT NOT NULL DEFAULT '918435273042',
  working_hours TEXT NOT NULL DEFAULT 'सोमवार - शनिवार: सुबह 9:00 से शाम 7:00 बजे तक',
  is_available INTEGER NOT NULL DEFAULT 1,
  services_json TEXT NOT NULL DEFAULT '[]',
  fee_schedule_json TEXT NOT NULL DEFAULT '[]',
  disclaimer_hi TEXT NOT NULL DEFAULT 'यह एक स्वतंत्र निजी सहायता सेवा (Harsh Computer) है, कोई सरकारी हेल्पलाइन नहीं है। सरकारी पोर्टल की जानकारी वेबसाइट पर निःशुल्क उपलब्ध है।',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS helper_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_code TEXT NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id),
  requester_name TEXT NOT NULL,
  requester_phone TEXT NOT NULL,
  district_name TEXT,
  village_name TEXT,
  village_lgd_code INTEGER,
  service_type TEXT NOT NULL,
  request_mode TEXT NOT NULL DEFAULT 'help_form', -- callback | help_form | document | appointment | voice_note | kisan_seva
  description TEXT NOT NULL,
  agreed_fee_note TEXT,
  preferred_time TEXT,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | contacted | in_progress | completed | closed
  admin_notes TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 8. Citizen Engagement: Complaints, Notices, Map POIs, Marketplace, Diary, Notifications
CREATE TABLE IF NOT EXISTS complaints (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tracking_code TEXT NOT NULL UNIQUE,
  user_id INTEGER REFERENCES users(id),
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  district_name TEXT,
  village_name TEXT,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  latitude REAL,
  longitude REAL,
  photo_data_url TEXT,
  moderation_status TEXT NOT NULL DEFAULT 'pending_review', -- pending_review | published | rejected | corrected
  resolution_status TEXT NOT NULL DEFAULT 'platform_reported', -- platform_reported | escalated_official | resolved
  official_grievance_ref TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notices (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  gp_lgd_code INTEGER REFERENCES gram_panchayats(lgd_code),
  district_lgd_code INTEGER REFERENCES districts(lgd_code),
  category TEXT NOT NULL,
  title_hi TEXT NOT NULL,
  title_en TEXT,
  body_hi TEXT NOT NULL,
  event_date TEXT,
  publisher_name TEXT NOT NULL,
  publisher_role TEXT NOT NULL DEFAULT 'verified_publisher',
  is_verified INTEGER NOT NULL DEFAULT 1,
  source_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS map_pois (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  district_lgd_code INTEGER REFERENCES districts(lgd_code),
  category TEXT NOT NULL, -- school | anganwadi | panchayat_bhawan | hospital | phc | water_tank | pond | road | ration_shop | bank | agri_center | mandi | project
  name_en TEXT NOT NULL,
  name_hi TEXT NOT NULL,
  latitude REAL NOT NULL,
  longitude REAL NOT NULL,
  address TEXT,
  moderation_status TEXT NOT NULL DEFAULT 'approved', -- approved | pending_review | rejected
  submitted_by INTEGER REFERENCES users(id),
  source_org TEXT NOT NULL DEFAULT 'Community / OpenStreetMap',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS marketplace_listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  district_lgd_code INTEGER REFERENCES districts(lgd_code),
  district_name TEXT NOT NULL,
  village_name TEXT NOT NULL,
  category TEXT NOT NULL, -- produce | vegetables | fruits | dairy | equipment_rental | tractor | harvesting | local_shop | service | handmade
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  price_text TEXT NOT NULL,
  quantity_text TEXT,
  seller_name TEXT NOT NULL,
  seller_contact_masked TEXT NOT NULL,
  seller_phone TEXT NOT NULL,
  moderation_status TEXT NOT NULL DEFAULT 'approved',
  report_count INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farmer_diary_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  session_token TEXT,
  farm_name TEXT NOT NULL,
  crop_name TEXT NOT NULL,
  season TEXT NOT NULL, -- Kharif | Rabi | Zaid
  area_acres REAL,
  sowing_date TEXT,
  irrigation_cost REAL DEFAULT 0,
  fertilizer_cost REAL DEFAULT 0,
  seed_cost REAL DEFAULT 0,
  labor_cost REAL DEFAULT 0,
  machinery_cost REAL DEFAULT 0,
  other_cost REAL DEFAULT 0,
  harvest_quintals REAL DEFAULT 0,
  selling_price_per_quintal REAL DEFAULT 0,
  total_revenue REAL DEFAULT 0,
  notes TEXT,
  photo_data_url TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notification_subscriptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  session_token TEXT,
  village_lgd_code INTEGER,
  channel TEXT NOT NULL DEFAULT 'web_push', -- web_push | whatsapp
  whatsapp_number TEXT,
  categories_json TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 9. AI Gram Mitra Knowledge Base, Interactions & Self-Learning Feedback
CREATE TABLE IF NOT EXISTS ai_interactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_token TEXT,
  village_lgd_code INTEGER,
  language TEXT NOT NULL DEFAULT 'hi',
  query_text TEXT NOT NULL,
  response_text TEXT NOT NULL,
  citations_json TEXT NOT NULL DEFAULT '[]',
  confidence TEXT NOT NULL DEFAULT 'grounded',
  escalated_to_helper INTEGER NOT NULL DEFAULT 0,
  rating INTEGER, -- 1 (helpful) or -1 (needs improvement)
  feedback_note TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS farm_boundaries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id),
  session_token TEXT,
  village_lgd_code INTEGER,
  label TEXT NOT NULL,
  crop_name TEXT,
  geojson_polygon TEXT NOT NULL,
  area_hectares REAL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 10. Microsoft Planetary Computer Satellite Observations Cache
CREATE TABLE IF NOT EXISTS satellite_observations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  bbox_hash TEXT NOT NULL,
  collection TEXT NOT NULL, -- sentinel-2-l2a | landsat-c2-l2
  scene_id TEXT NOT NULL,
  observation_date TEXT NOT NULL,
  cloud_cover_pct REAL,
  valid_pixel_pct REAL,
  ndvi_mean REAL,
  ndvi_min REAL,
  ndvi_max REAL,
  ndmi_mean REAL,
  evi_mean REAL,
  ndwi_mean REAL,
  crop_health_status_hi TEXT,
  stress_alert_level TEXT NOT NULL DEFAULT 'normal', -- normal | watch | high_stress
  stress_alert_hi TEXT,
  signed_preview_url TEXT,
  stac_item_url TEXT,
  assets_json TEXT NOT NULL DEFAULT '{}',
  source_org TEXT NOT NULL DEFAULT 'Microsoft Planetary Computer STAC',
  computed_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(bbox_hash, scene_id)
);
CREATE INDEX IF NOT EXISTS idx_sat_obs_village ON satellite_observations(village_lgd_code, observation_date DESC);

-- 11. Statewide Public Assets & Automated Govt Sync Jobs
CREATE TABLE IF NOT EXISTS public_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  gp_lgd_code INTEGER REFERENCES gram_panchayats(lgd_code),
  village_lgd_code INTEGER REFERENCES villages(lgd_code),
  district_lgd_code INTEGER NOT NULL REFERENCES districts(lgd_code),
  asset_name_en TEXT NOT NULL,
  asset_name_hi TEXT,
  asset_type TEXT NOT NULL,
  scheme_name TEXT NOT NULL,
  financial_year TEXT NOT NULL,
  estimated_cost REAL,
  actual_expenditure REAL,
  latitude REAL,
  longitude REAL,
  source_org TEXT NOT NULL,
  source_url TEXT NOT NULL,
  gov_record_id TEXT NOT NULL,
  verification_status TEXT NOT NULL DEFAULT 'official_sync',
  last_synced_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE(source_org, gov_record_id, financial_year)
);

CREATE TABLE IF NOT EXISTS govt_sync_jobs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_type TEXT NOT NULL,
  status TEXT NOT NULL, -- running | success | partial | requires_authorization | failed
  total_sources INTEGER DEFAULT 0,
  completed_sources INTEGER DEFAULT 0,
  records_fetched INTEGER DEFAULT 0,
  records_upserted INTEGER DEFAULT 0,
  records_skipped_dup INTEGER DEFAULT 0,
  failed_requests INTEGER DEFAULT 0,
  coverage_json TEXT DEFAULT '{}',
  error_log TEXT,
  triggered_by TEXT DEFAULT 'admin',
  started_at TEXT NOT NULL DEFAULT (datetime('now')),
  finished_at TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_dedup
  ON development_projects(source_org, gov_record_id, financial_year)
  WHERE gov_record_id IS NOT NULL;
