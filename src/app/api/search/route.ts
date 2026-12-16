import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

const HINGLISH_SYNONYMS: Record<string, string> = {
  gehu: "wheat",
  gehun: "wheat",
  dhan: "paddy",
  chawal: "paddy",
  chana: "gram",
  sarson: "mustard",
  mandi: "mandi",
  bhav: "mandi",
  khasra: "bhulekh",
  khatauni: "bhulekh",
  sadak: "road",
  pani: "drinking_water",
  talab: "pond",
  yojana: "scheme",
};

export async function GET(req: NextRequest) {
  const rawQ = (req.nextUrl.searchParams.get("q") || "").trim();
  if (rawQ.length < 2) {
    return NextResponse.json({ districts: [], gps: [], villages: [], schemes: [], services: [], projects: [], mandis: [] });
  }

  const db = getDb();
  const normalizedTerms = rawQ
    .toLowerCase()
    .split(/\s+/)
    .map((w) => HINGLISH_SYNONYMS[w] || w)
    .join(" ");

  const likeRaw = `%${rawQ}%`;
  const likeNorm = `%${normalizedTerms}%`;

  const districts = db
    .prepare(`SELECT lgd_code, name_en, name_hi, slug FROM districts WHERE LOWER(name_en) LIKE LOWER(?) OR name_hi LIKE ? LIMIT 8`)
    .all(likeRaw, likeRaw);

  const gps = db
    .prepare(
      `SELECT gp.lgd_code, gp.name_en, gp.name_hi, gp.slug, d.name_en AS district_name_en, d.slug AS district_slug, b.name_en AS block_name_en, b.slug AS block_slug
       FROM gram_panchayats gp
       JOIN districts d ON gp.district_lgd_code = d.lgd_code
       LEFT JOIN blocks b ON gp.block_lgd_code = b.lgd_code
       WHERE LOWER(gp.name_en) LIKE LOWER(?) OR gp.name_hi LIKE ?
       LIMIT 10`
    )
    .all(likeRaw, likeRaw);

  const cleanFts = rawQ.replace(/["'*:^{}()]/g, " ").trim();
  const ftsQuery = cleanFts
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => `"${t}"*`)
    .join(" ");

  let villages: unknown[] = [];
  if (ftsQuery) {
    try {
      villages = db
        .prepare(
          `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode,
                  d.name_en AS district_name_en, d.slug AS district_slug,
                  b.name_en AS block_name_en, b.slug AS block_slug,
                  gp.name_en AS gp_name_en, gp.slug AS gp_slug
           FROM village_fts f
           JOIN villages v ON v.lgd_code = f.lgd_code
           JOIN districts d ON v.district_lgd_code = d.lgd_code
           LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
           LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
           WHERE village_fts MATCH ? LIMIT 15`
        )
        .all(ftsQuery);
    } catch {
      villages = [];
    }
  }

  const schemes = db
    .prepare(
      `SELECT id, name_en, name_hi, category, official_url FROM schemes
       WHERE LOWER(name_en) LIKE LOWER(?) OR name_hi LIKE ? OR LOWER(description_en) LIKE LOWER(?) OR description_hi LIKE ?
       LIMIT 8`
    )
    .all(likeRaw, likeRaw, likeNorm, likeRaw);

  const services = db
    .prepare(
      `SELECT id, name_en, name_hi, category, official_url FROM kisan_services
       WHERE LOWER(name_en) LIKE LOWER(?) OR name_hi LIKE ? OR LOWER(id) LIKE LOWER(?) OR description_hi LIKE ?
       LIMIT 8`
    )
    .all(likeRaw, likeRaw, likeNorm, likeRaw);

  const projects = db
    .prepare(
      `SELECT p.id, p.title_en, p.title_hi, p.category, p.status, d.name_en AS district_name_en
       FROM development_projects p JOIN districts d ON p.district_lgd_code = d.lgd_code
       WHERE LOWER(p.title_en) LIKE LOWER(?) OR p.title_hi LIKE ? OR LOWER(p.category) LIKE LOWER(?)
       LIMIT 8`
    )
    .all(likeRaw, likeRaw, likeNorm);

  const mandis = db
    .prepare(
      `SELECT id, district_name, mandi_name, commodity_en, commodity_hi, modal_price, reported_date
       FROM mandi_prices
       WHERE LOWER(commodity_en) LIKE LOWER(?) OR commodity_hi LIKE ? OR LOWER(district_name) LIKE LOWER(?) OR LOWER(mandi_name) LIKE LOWER(?)
       LIMIT 8`
    )
    .all(likeNorm, likeRaw, likeRaw, likeRaw);

  return NextResponse.json({ districts, gps, villages, schemes, services, projects, mandis });
}
