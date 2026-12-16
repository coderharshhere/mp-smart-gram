import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { checkRateLimit, getClientIp, maskPhone, sanitizeText } from "@/lib/security";

const ListingSchema = z.object({
  districtLgdCode: z.number().int().positive().nullable().optional(),
  districtName: z.string().min(2).max(100),
  villageName: z.string().min(2).max(120),
  category: z.enum([
    "produce", "vegetables", "fruits", "dairy",
    "equipment_rental", "tractor", "harvesting", "local_shop", "service", "handmade",
  ]),
  title: z.string().min(4).max(180),
  description: z.string().min(8).max(1200),
  priceText: z.string().min(2).max(80),
  quantityText: z.string().max(80).optional().default(""),
  sellerName: z.string().min(2).max(100),
  sellerPhone: z.string().regex(/^[6-9]\d{9}$/, "Valid 10-digit mobile number required"),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const district = sp.get("district") || "";
  const category = sp.get("category") || "";
  const q = sp.get("q") || "";
  const db = getDb();

  const filters = ["moderation_status = 'approved'"];
  const args: string[] = [];
  if (district) {
    filters.push("LOWER(district_name) LIKE LOWER(?)");
    args.push(`%${district}%`);
  }
  if (category) {
    filters.push("category = ?");
    args.push(category);
  }
  if (q) {
    filters.push("(LOWER(title) LIKE LOWER(?) OR LOWER(description) LIKE LOWER(?) OR LOWER(village_name) LIKE LOWER(?))");
    args.push(`%${q}%`, `%${q}%`, `%${q}%`);
  }

  // Never expose raw seller_phone in public feed without explicit user contact action; provide masked phone + WhatsApp action token
  const items = db
    .prepare(
      `SELECT id, district_lgd_code, district_name, village_name, category, title, description,
              price_text, quantity_text, seller_name, seller_contact_masked, report_count, created_at
       FROM marketplace_listings
       WHERE ${filters.join(" AND ")}
       ORDER BY id DESC LIMIT 60`
    )
    .all(...args);

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`mkt:${getClientIp(req)}`, 15, 60_000);
  if (!rl.allowed) return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });

  try {
    const body = await req.json();
    if (body.action === "report" && Number.isFinite(Number(body.id))) {
      const db = getDb();
      db.prepare(`UPDATE marketplace_listings SET report_count = report_count + 1 WHERE id = ?`).run(Number(body.id));
      return NextResponse.json({ ok: true, message: "Listing reported for admin review." });
    }

    const parsed = ListingSchema.parse(body);
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO marketplace_listings (
          district_lgd_code, district_name, village_name, category, title,
          description, price_text, quantity_text, seller_name, seller_contact_masked, seller_phone, moderation_status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'approved')`
      )
      .run(
        parsed.districtLgdCode ?? null,
        sanitizeText(parsed.districtName, 100),
        sanitizeText(parsed.villageName, 120),
        parsed.category,
        sanitizeText(parsed.title, 180),
        sanitizeText(parsed.description, 1200),
        sanitizeText(parsed.priceText, 80),
        sanitizeText(parsed.quantityText, 80),
        sanitizeText(parsed.sellerName, 100),
        maskPhone(parsed.sellerPhone),
        parsed.sellerPhone
      );

    return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
