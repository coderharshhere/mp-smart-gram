import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { sanitizeText } from "@/lib/security";

const PoiSchema = z.object({
  villageLgdCode: z.number().int().positive().nullable().optional(),
  districtLgdCode: z.number().int().positive(),
  category: z.enum([
    "school", "anganwadi", "panchayat_bhawan", "hospital", "phc",
    "water_tank", "pond", "road", "ration_shop", "bank", "agri_center", "mandi", "project",
  ]),
  nameEn: z.string().min(2).max(150),
  nameHi: z.string().min(2).max(150),
  latitude: z.number().min(18).max(28),
  longitude: z.number().min(72).max(85),
  address: z.string().max(250).optional().default(""),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const districtLgd = sp.get("districtLgd") ? Number(sp.get("districtLgd")) : null;
  const villageLgd = sp.get("villageLgd") ? Number(sp.get("villageLgd")) : null;
  const category = sp.get("category") || "";
  const liveOsm = sp.get("liveOsm") === "true";
  const lat = sp.get("lat") ? Number(sp.get("lat")) : null;
  const lon = sp.get("lon") ? Number(sp.get("lon")) : null;
  const db = getDb();

  const filters = ["moderation_status = 'approved'"];
  const args: (string | number)[] = [];
  if (villageLgd) {
    filters.push("(village_lgd_code = ? OR district_lgd_code = ?)");
    args.push(villageLgd, districtLgd || 0);
  } else if (districtLgd) {
    filters.push("district_lgd_code = ?");
    args.push(districtLgd);
  }
  if (category) {
    filters.push("category = ?");
    args.push(category);
  }

  const items = db
    .prepare(`SELECT * FROM map_pois WHERE ${filters.join(" AND ")} ORDER BY id DESC LIMIT 120`)
    .all(...args) as Array<Record<string, unknown>>;

  // Optional live OpenStreetMap Overpass query for real nearby schools/hospitals/banks/markets (no key needed)
  let osmItems: Array<Record<string, unknown>> = [];
  if (liveOsm && lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon)) {
    try {
      const overpassQ = `[out:json][timeout:6];(node["amenity"~"school|hospital|clinic|bank|marketplace"](around:6000,${lat},${lon}););out body 25;`;
      const res = await fetch("https://overpass-api.de/api/interpreter", {
        method: "POST",
        body: `data=${encodeURIComponent(overpassQ)}`,
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        signal: AbortSignal.timeout(6500),
      });
      if (res.ok) {
        const data = await res.json();
        osmItems = (data.elements || []).map((el: { id: number; lat: number; lon: number; tags?: Record<string, string> }) => ({
          id: `osm-${el.id}`,
          category: el.tags?.amenity || "facility",
          name_en: el.tags?.name || el.tags?.amenity || "Public Facility",
          name_hi: el.tags?.["name:hi"] || el.tags?.name || el.tags?.amenity || "सार्वजनिक सुविधा",
          latitude: el.lat,
          longitude: el.lon,
          source_org: "OpenStreetMap Live (Overpass API)",
        }));
      }
    } catch {
      // Fall back silently to local DB POIs
    }
  }

  return NextResponse.json({ items: [...items, ...osmItems], liveOsmCount: osmItems.length });
}

export async function POST(req: NextRequest) {
  try {
    const body = PoiSchema.parse(await req.json());
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO map_pois (
          village_lgd_code, district_lgd_code, category, name_en, name_hi,
          latitude, longitude, address, moderation_status, source_org
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending_review', 'Community Submission (Pending Moderation)')`
      )
      .run(
        body.villageLgdCode ?? null,
        body.districtLgdCode,
        body.category,
        sanitizeText(body.nameEn, 150),
        sanitizeText(body.nameHi, 150),
        body.latitude,
        body.longitude,
        sanitizeText(body.address, 250)
      );
    return NextResponse.json(
      { ok: true, id: Number(info.lastInsertRowid), status: "pending_review" },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
