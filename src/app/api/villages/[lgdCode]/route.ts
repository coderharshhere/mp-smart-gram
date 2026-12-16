import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(_req: NextRequest, context: { params: Promise<{ lgdCode: string }> }) {
  const { lgdCode } = await context.params;
  const code = Number(lgdCode);
  if (!Number.isFinite(code)) {
    return NextResponse.json({ error: "Invalid village LGD code" }, { status: 400 });
  }

  const db = getDb();
  const village = db
    .prepare(
      `SELECT v.*,
              d.name_en AS district_name_en, d.name_hi AS district_name_hi, d.slug AS district_slug,
              t.name_en AS tehsil_name_en, t.name_hi AS tehsil_name_hi, t.slug AS tehsil_slug,
              b.name_en AS block_name_en, b.name_hi AS block_name_hi, b.slug AS block_slug, b.janpad_panchayat_name,
              gp.name_en AS gp_name_en, gp.name_hi AS gp_name_hi, gp.slug AS gp_slug
       FROM villages v
       JOIN districts d ON v.district_lgd_code = d.lgd_code
       LEFT JOIN tehsils t ON v.tehsil_lgd_code = t.lgd_code
       LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
       LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
       WHERE v.lgd_code = ?`
    )
    .get(code) as Record<string, unknown> | undefined;

  if (!village) {
    return NextResponse.json({ error: "Village not found" }, { status: 404 });
  }

  const gpCode = village.gp_lgd_code ? Number(village.gp_lgd_code) : null;
  const financials = gpCode
    ? db.prepare(`SELECT * FROM gp_financial_summaries WHERE gp_lgd_code = ? ORDER BY financial_year DESC`).all(gpCode)
    : [];

  const projects = db
    .prepare(
      `SELECT * FROM development_projects
       WHERE village_lgd_code = ? OR (? IS NOT NULL AND gp_lgd_code = ?)
       ORDER BY financial_year DESC, id DESC`
    )
    .all(code, gpCode, gpCode);

  const documents = gpCode
    ? db.prepare(`SELECT * FROM gp_documents WHERE gp_lgd_code = ? ORDER BY financial_year DESC`).all(gpCode)
    : [];

  const notices = db
    .prepare(
      `SELECT * FROM notices
       WHERE village_lgd_code = ? OR (? IS NOT NULL AND gp_lgd_code = ?) OR district_lgd_code = ?
       ORDER BY id DESC LIMIT 10`
    )
    .all(code, gpCode, gpCode, Number(village.district_lgd_code));

  const pois = db
    .prepare(
      `SELECT * FROM map_pois
       WHERE moderation_status = 'approved' AND (village_lgd_code = ? OR district_lgd_code = ?)
       LIMIT 30`
    )
    .all(code, Number(village.district_lgd_code));

  const complaints = db
    .prepare(
      `SELECT id, tracking_code, category, title, description, moderation_status, resolution_status, created_at
       FROM complaints
       WHERE moderation_status = 'published' AND village_lgd_code = ?
       ORDER BY id DESC LIMIT 10`
    )
    .all(code);

  const siblingVillages = gpCode
    ? db.prepare(`SELECT lgd_code, name_en, name_hi, slug FROM villages WHERE gp_lgd_code = ? ORDER BY name_en`).all(gpCode)
    : [];

  return NextResponse.json({
    village,
    financials,
    projects,
    documents,
    notices,
    pois,
    complaints,
    siblingVillages,
  });
}
