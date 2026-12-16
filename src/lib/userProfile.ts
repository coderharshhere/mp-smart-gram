import { getDb } from "./db.ts";

export interface UserVillageContext {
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
  block_lgd_code: number | null;
  block_name_en: string | null;
  block_slug: string | null;
  gp_lgd_code: number | null;
  gp_name_en: string | null;
  gp_slug: string | null;
  latitude: number | null;
  longitude: number | null;
}

export function getUserProfileWithVillage(userId: number) {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT id, full_name, phone, email, role,
              preferred_district_lgd, preferred_tehsil_lgd, preferred_block_lgd,
              preferred_gp_lgd, preferred_village_lgd, preferred_language
       FROM users WHERE id = ? AND is_active = 1 AND deletion_requested = 0`
    )
    .get(userId) as Record<string, unknown> | undefined;

  if (!user) return null;

  let preferredVillage: UserVillageContext | null = null;
  if (user.preferred_village_lgd) {
    preferredVillage =
      (db
        .prepare(
          `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.latitude, v.longitude,
                  d.lgd_code AS district_lgd_code, d.name_en AS district_name_en, d.name_hi AS district_name_hi, d.slug AS district_slug,
                  t.lgd_code AS tehsil_lgd_code, t.name_en AS tehsil_name_en,
                  b.lgd_code AS block_lgd_code, b.name_en AS block_name_en, b.slug AS block_slug,
                  gp.lgd_code AS gp_lgd_code, gp.name_en AS gp_name_en, gp.slug AS gp_slug
           FROM villages v
           JOIN districts d ON v.district_lgd_code = d.lgd_code
           LEFT JOIN tehsils t ON v.tehsil_lgd_code = t.lgd_code
           LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
           LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
           WHERE v.lgd_code = ?`
        )
        .get(Number(user.preferred_village_lgd)) as unknown as UserVillageContext | undefined) || null;
  } else if (user.preferred_district_lgd) {
    const dist = db
      .prepare(`SELECT lgd_code, name_en, name_hi, slug, latitude, longitude FROM districts WHERE lgd_code = ?`)
      .get(Number(user.preferred_district_lgd)) as Record<string, unknown> | undefined;
    if (dist) {
      preferredVillage = {
        lgd_code: 0,
        name_en: String(dist.name_en),
        name_hi: (dist.name_hi as string | null) ?? null,
        slug: String(dist.slug),
        district_lgd_code: Number(dist.lgd_code),
        district_name_en: String(dist.name_en),
        district_name_hi: (dist.name_hi as string | null) ?? null,
        district_slug: String(dist.slug),
        tehsil_lgd_code: null,
        tehsil_name_en: null,
        block_lgd_code: null,
        block_name_en: null,
        block_slug: null,
        gp_lgd_code: null,
        gp_name_en: null,
        gp_slug: null,
        latitude: dist.latitude ? Number(dist.latitude) : null,
        longitude: dist.longitude ? Number(dist.longitude) : null,
      };
    }
  }

  return {
    user: {
      id: Number(user.id),
      fullName: String(user.full_name),
      phone: user.phone ? String(user.phone) : null,
      email: user.email ? String(user.email) : null,
      role: String(user.role),
      preferredDistrictLgd: user.preferred_district_lgd ? Number(user.preferred_district_lgd) : null,
      preferredTehsilLgd: user.preferred_tehsil_lgd ? Number(user.preferred_tehsil_lgd) : null,
      preferredBlockLgd: user.preferred_block_lgd ? Number(user.preferred_block_lgd) : null,
      preferredGpLgd: user.preferred_gp_lgd ? Number(user.preferred_gp_lgd) : null,
      preferredVillageLgd: user.preferred_village_lgd ? Number(user.preferred_village_lgd) : null,
    },
    preferredVillage,
    needsLocationSetup: !user.preferred_village_lgd,
  };
}
