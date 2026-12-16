import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { checkRateLimit, generateTrackingCode, getClientIp, sanitizeText } from "@/lib/security";

const ComplaintSchema = z.object({
  villageLgdCode: z.number().int().positive().nullable().optional(),
  districtName: z.string().min(2).max(100),
  villageName: z.string().min(2).max(120),
  category: z.enum([
    "damaged_road", "water_shortage", "streetlight", "drainage",
    "sanitation", "electricity", "public_infrastructure", "incomplete_work",
  ]),
  title: z.string().min(4).max(180),
  description: z.string().min(10).max(2000),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
  photoDataUrl: z.string().max(1_500_000).nullable().optional(),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const trackingCode = (sp.get("trackingCode") || "").trim().toUpperCase();
  const villageLgd = sp.get("villageLgd") ? Number(sp.get("villageLgd")) : null;
  const db = getDb();

  if (trackingCode) {
    const item = db
      .prepare(
        `SELECT tracking_code, district_name, village_name, category, title, description,
                moderation_status, resolution_status, official_grievance_ref, created_at
         FROM complaints WHERE tracking_code = ?`
      )
      .get(trackingCode);
    return NextResponse.json({ item: item || null });
  }

  const items = villageLgd
    ? db
        .prepare(
          `SELECT id, tracking_code, district_name, village_name, category, title, description,
                  moderation_status, resolution_status, created_at
           FROM complaints WHERE moderation_status = 'published' AND village_lgd_code = ?
           ORDER BY id DESC LIMIT 30`
        )
        .all(villageLgd)
    : db
        .prepare(
          `SELECT id, tracking_code, district_name, village_name, category, title, description,
                  moderation_status, resolution_status, created_at
           FROM complaints WHERE moderation_status = 'published'
           ORDER BY id DESC LIMIT 30`
        )
        .all();

  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`cmp:${getClientIp(req)}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Rate limit exceeded" }, { status: 429 });
  }
  try {
    const body = ComplaintSchema.parse(await req.json());
    const trackingCode = generateTrackingCode("GRV");
    const db = getDb();
    db.prepare(
      `INSERT INTO complaints (
        tracking_code, village_lgd_code, district_name, village_name, category,
        title, description, latitude, longitude, photo_data_url,
        moderation_status, resolution_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', 'platform_reported')`
    ).run(
      trackingCode,
      body.villageLgdCode ?? null,
      sanitizeText(body.districtName, 100),
      sanitizeText(body.villageName, 120),
      body.category,
      sanitizeText(body.title, 180),
      sanitizeText(body.description, 2000),
      body.latitude ?? null,
      body.longitude ?? null,
      body.photoDataUrl ?? null
    );

    return NextResponse.json(
      {
        ok: true,
        trackingCode,
        moderationStatus: "pending_review",
        noteHi:
          "आपकी शिकायत मॉडरेशन समीक्षा में दर्ज हो गई है। ध्यान दें: यह प्लेटफॉर्म पर दर्ज सामुदायिक रिपोर्ट है, आधिकारिक सरकारी पोर्टल (CM हेल्पलाइन 181 / CPGRAMS) पर अलग से दर्ज करना आवश्यक हो सकता है।",
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
