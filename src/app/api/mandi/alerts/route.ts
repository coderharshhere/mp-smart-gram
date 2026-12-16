import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { sanitizeText } from "@/lib/security";

const AlertSchema = z.object({
  sessionToken: z.string().min(4).max(120),
  districtName: z.string().min(2).max(100),
  commodityEn: z.string().min(2).max(100),
  targetModalPrice: z.number().min(0).max(500000),
  direction: z.enum(["above", "below"]).default("above"),
  isFavorite: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const sessionToken = req.nextUrl.searchParams.get("sessionToken") || "";
  if (!sessionToken) return NextResponse.json({ items: [] });
  const db = getDb();
  const items = db
    .prepare(`SELECT * FROM mandi_alerts WHERE session_token = ? AND active = 1 ORDER BY id DESC`)
    .all(sessionToken);
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const body = AlertSchema.parse(await req.json());
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO mandi_alerts (session_token, district_name, commodity_en, target_modal_price, direction, is_favorite)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        sanitizeText(body.sessionToken, 120),
        sanitizeText(body.districtName, 100),
        sanitizeText(body.commodityEn, 100),
        body.targetModalPrice,
        body.direction,
        body.isFavorite ? 1 : 0
      );
    return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const id = Number(req.nextUrl.searchParams.get("id") || 0);
  const sessionToken = req.nextUrl.searchParams.get("sessionToken") || "";
  if (!id || !sessionToken) return NextResponse.json({ error: "Missing parameters" }, { status: 400 });
  const db = getDb();
  db.prepare(`UPDATE mandi_alerts SET active = 0 WHERE id = ? AND session_token = ?`).run(id, sessionToken);
  return NextResponse.json({ ok: true });
}
