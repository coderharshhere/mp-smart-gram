import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const numId = Number(id);
  if (!Number.isFinite(numId)) {
    return NextResponse.json({ error: "Invalid project ID" }, { status: 400 });
  }
  const db = getDb();
  const project = db
    .prepare(
      `SELECT p.*, d.name_en AS district_name_en, d.slug AS district_slug,
              gp.name_en AS gp_name_en, gp.slug AS gp_slug,
              v.name_en AS village_name_en, v.slug AS village_slug
       FROM development_projects p
       JOIN districts d ON p.district_lgd_code = d.lgd_code
       LEFT JOIN gram_panchayats gp ON p.gp_lgd_code = gp.lgd_code
       LEFT JOIN villages v ON p.village_lgd_code = v.lgd_code
       WHERE p.id = ?`
    )
    .get(numId);

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  return NextResponse.json({ project });
}
