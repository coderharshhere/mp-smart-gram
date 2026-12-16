import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const districtLgd = sp.get("districtLgd") ? Number(sp.get("districtLgd")) : null;
  const gpLgd = sp.get("gpLgd") ? Number(sp.get("gpLgd")) : null;
  const status = sp.get("status");
  const category = sp.get("category");

  const db = getDb();
  const filters: string[] = [];
  const args: (string | number)[] = [];

  if (districtLgd) {
    filters.push("p.district_lgd_code = ?");
    args.push(districtLgd);
  }
  if (gpLgd) {
    filters.push("p.gp_lgd_code = ?");
    args.push(gpLgd);
  }
  if (status) {
    filters.push("p.status = ?");
    args.push(status);
  }
  if (category) {
    filters.push("p.category = ?");
    args.push(category);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const items = db
    .prepare(
      `SELECT p.*, d.name_en AS district_name_en, gp.name_en AS gp_name_en, v.name_en AS village_name_en
       FROM development_projects p
       JOIN districts d ON p.district_lgd_code = d.lgd_code
       LEFT JOIN gram_panchayats gp ON p.gp_lgd_code = gp.lgd_code
       LEFT JOIN villages v ON p.village_lgd_code = v.lgd_code
       ${where}
       ORDER BY p.id DESC LIMIT 100`
    )
    .all(...args);

  return NextResponse.json({ items });
}
