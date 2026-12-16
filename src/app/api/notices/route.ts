import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { sanitizeText } from "@/lib/security";

const NoticeSchema = z.object({
  villageLgdCode: z.number().int().positive().nullable().optional(),
  gpLgdCode: z.number().int().positive().nullable().optional(),
  districtLgdCode: z.number().int().positive().nullable().optional(),
  category: z.string().min(2).max(60),
  titleHi: z.string().min(4).max(200),
  titleEn: z.string().max(200).optional().default(""),
  bodyHi: z.string().min(8).max(2000),
  eventDate: z.string().max(30).optional().default(""),
  sourceUrl: z.string().max(300).optional().default(""),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const districtLgd = sp.get("districtLgd") ? Number(sp.get("districtLgd")) : null;
  const villageLgd = sp.get("villageLgd") ? Number(sp.get("villageLgd")) : null;
  const category = sp.get("category") || "";
  const db = getDb();

  const filters: string[] = [];
  const args: (string | number)[] = [];
  if (villageLgd) {
    filters.push("(n.village_lgd_code = ? OR n.district_lgd_code = ?)");
    args.push(villageLgd, districtLgd || 0);
  } else if (districtLgd) {
    filters.push("n.district_lgd_code = ?");
    args.push(districtLgd);
  }
  if (category) {
    filters.push("n.category = ?");
    args.push(category);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const items = db
    .prepare(
      `SELECT n.*, d.name_en AS district_name_en, v.name_en AS village_name_en, gp.name_en AS gp_name_en
       FROM notices n
       LEFT JOIN districts d ON n.district_lgd_code = d.lgd_code
       LEFT JOIN villages v ON n.village_lgd_code = v.lgd_code
       LEFT JOIN gram_panchayats gp ON n.gp_lgd_code = gp.lgd_code
       ${where}
       ORDER BY n.id DESC LIMIT 50`
    )
    .all(...args);

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!hasRole(session, ["super_admin", "district_moderator", "village_moderator", "verified_publisher"])) {
    return NextResponse.json(
      { error: "Only verified Panchayat publishers or moderators can publish notices." },
      { status: 403 }
    );
  }
  try {
    const body = NoticeSchema.parse(await req.json());
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO notices (
          village_lgd_code, gp_lgd_code, district_lgd_code, category,
          title_hi, title_en, body_hi, event_date, publisher_name, publisher_role, is_verified, source_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`
      )
      .run(
        body.villageLgdCode ?? null,
        body.gpLgdCode ?? null,
        body.districtLgdCode ?? null,
        sanitizeText(body.category, 60),
        sanitizeText(body.titleHi, 200),
        sanitizeText(body.titleEn, 200),
        sanitizeText(body.bodyHi, 2000),
        sanitizeText(body.eventDate, 30),
        session!.fullName,
        session!.role,
        sanitizeText(body.sourceUrl, 300)
      );
    return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
