import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { sanitizeText } from "@/lib/security";

const SubSchema = z.object({
  sessionToken: z.string().min(4).max(120),
  villageLgdCode: z.number().int().positive().nullable().optional(),
  channel: z.enum(["web_push", "whatsapp"]).default("web_push"),
  whatsappNumber: z.string().max(20).optional().default(""),
  categories: z.array(z.string()).min(1),
});

export async function GET(req: NextRequest) {
  const sessionToken = req.nextUrl.searchParams.get("sessionToken") || "";
  if (!sessionToken) return NextResponse.json({ subscription: null });
  const db = getDb();
  const row = db
    .prepare(`SELECT * FROM notification_subscriptions WHERE session_token = ? AND is_active = 1 ORDER BY id DESC LIMIT 1`)
    .get(sessionToken) as Record<string, unknown> | undefined;
  return NextResponse.json({
    subscription: row ? { ...row, categories: JSON.parse(String(row.categories_json || "[]")) } : null,
    whatsappBusinessConfigured: Boolean(process.env.WHATSAPP_CLOUD_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = SubSchema.parse(await req.json());
    const db = getDb();
    db.prepare(`UPDATE notification_subscriptions SET is_active = 0 WHERE session_token = ?`).run(body.sessionToken);
    const info = db
      .prepare(
        `INSERT INTO notification_subscriptions (session_token, village_lgd_code, channel, whatsapp_number, categories_json, is_active)
         VALUES (?, ?, ?, ?, ?, 1)`
      )
      .run(
        sanitizeText(body.sessionToken, 120),
        body.villageLgdCode ?? null,
        body.channel,
        sanitizeText(body.whatsappNumber, 20),
        JSON.stringify(body.categories)
      );
    return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const sessionToken = req.nextUrl.searchParams.get("sessionToken") || "";
  if (!sessionToken) return NextResponse.json({ error: "Missing sessionToken" }, { status: 400 });
  const db = getDb();
  db.prepare(`UPDATE notification_subscriptions SET is_active = 0 WHERE session_token = ?`).run(sessionToken);
  return NextResponse.json({ ok: true });
}
