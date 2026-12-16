export type LanguageCode = "hi" | "en" | "hinglish";

export type UserRole =
  | "super_admin"
  | "district_moderator"
  | "village_moderator"
  | "verified_publisher"
  | "support_agent"
  | "user";

export type DataAvailabilityStatus =
  | "live_synced"
  | "csv_imported"
  | "official_portal_only"
  | "cached_reference"
  | "unavailable"
  | "user_submitted";

export interface ProvenanceFields {
  source_org: string;
  source_url: string;
  financial_year?: string | null;
  last_synced_at?: string | null;
  gov_record_id?: string | null;
  verification_status: string;
  data_availability_status: DataAvailabilityStatus | string;
}

export interface VillageHierarchyItem {
  lgd_code: number;
  name_en: string;
  name_hi: string | null;
  slug: string;
  district_lgd_code: number;
  district_name_en: string;
  district_name_hi: string | null;
  district_slug: string;
  tehsil_lgd_code: number | null;
  tehsil_name_en: string | null;
  tehsil_name_hi: string | null;
  block_lgd_code: number | null;
  block_name_en: string | null;
  block_name_hi: string | null;
  block_slug: string | null;
  gp_lgd_code: number | null;
  gp_name_en: string | null;
  gp_name_hi: string | null;
  gp_slug: string | null;
  pincode: string | null;
  census_2011_code: string | null;
  village_status: string | null;
  is_revenue_village: number;
  latitude: number | null;
  longitude: number | null;
  last_synced_at: string | null;
  source_org: string;
  source_url: string;
}

export interface HelperConfig {
  id: number;
  service_name: string;
  contact_person: string;
  contact_phone: string;
  whatsapp_phone: string;
  working_hours: string;
  is_available: number;
  services: string[];
  fee_schedule: Array<{ service: string; fee: string; note: string }>;
  disclaimer_hi: string;
  updated_at: string;
}
