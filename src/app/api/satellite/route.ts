import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { callFastApiOrPython } from "@/lib/pythonBridge";
import { sanitizeText } from "@/lib/security";

const BoundarySchema = z.object({
  sessionToken: z.string().min(4).max(120),
  villageLgdCode: z.number().int().positive().nullable().optional(),
  label: z.string().min(2).max(120),
  cropName: z.string().max(100).optional().default(""),
  geojsonPolygon: z.string().min(10).max(20000),
  areaHectares: z.number().min(0).max(5000).optional(),
});

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const lat = Number(sp.get("lat") || 23.2599);
  const lon = Number(sp.get("lon") || 77.4126);
  const villageLgdCode = sp.get("villageLgd") ? Number(sp.get("villageLgd")) : null;
  const sessionToken = sp.get("sessionToken") || "";
  const analyze = sp.get("analyze") === "true";
  const forceRefresh = sp.get("refresh") === "true";
  const polygonGeojson = sp.get("polygon") || null;

  const db = getDb();
  const savedBoundaries = sessionToken
    ? db.prepare(`SELECT * FROM farm_boundaries WHERE session_token = ? ORDER BY id DESC`).all(sessionToken)
    : [];

  let analysis: Record<string, unknown> | null = null;
  if (analyze) {
    try {
      analysis = await callFastApiOrPython<Record<string, unknown>>(
        "/satellite/analyze",
        "POST",
        {
          lat,
          lon,
          village_lgd_code: villageLgdCode,
          polygon_geojson: polygonGeojson,
          force_refresh: forceRefresh,
          history_limit: 5,
        },
        "import sys, json; from backend.satellite_service import analyze_village_satellite; p=json.loads(sys.argv[1]); print(json.dumps(analyze_village_satellite(lat=p['lat'], lon=p['lon'], village_lgd_code=p.get('village_lgd_code'), polygon_geojson=p.get('polygon_geojson'), force_refresh=p.get('force_refresh', False), history_limit=p.get('history_limit', 5))))"
      );
    } catch (err) {
      analysis = {
        ok: false,
        status: "error",
        error: (err as Error).message,
      };
    }
  } else if (villageLgdCode) {
    // Load any cached Planetary Computer observations immediately even before clicking Analyze
    const cached = db
      .prepare(`SELECT * FROM satellite_observations WHERE village_lgd_code = ? ORDER BY observation_date DESC LIMIT 5`)
      .all(villageLgdCode) as Array<Record<string, unknown>>;
    if (cached.length > 0) {
      const formatted = cached.map((r) => ({ ...r, assets: JSON.parse(String(r.assets_json || "{}")) }));
      analysis = {
        ok: true,
        status: "cached_db",
        latest: formatted[0],
        history: formatted,
        source: "Microsoft Planetary Computer STAC API",
      };
    }
  }

  return NextResponse.json({
    ok: true,
    stacEndpoint: "https://planetarycomputer.microsoft.com/api/stac/v1",
    collections: ["sentinel-2-l2a", "landsat-c2-l2"],
    coordinates: { lat, lon },
    analysis,
    limitationsHi: [
      "बादल (Cloud Cover) होने पर ऑप्टिकल उपग्रह छवियों में SCL/QA_PIXEL क्लाउड मास्किंग लागू की जाती है; 80%+ बादल होने पर डेटा नहीं दिखाया जाता।",
      "Sentinel-2 L2A का रिज़ॉल्यूशन 10m–20m और Landsat 8/9 का 30m है।",
      "उपग्रह डेटा केवल वास्तविक पास तिथि (Observation Date) के अनुसार उपलब्ध होता है (आमतौर पर 5 दिन अंतराल)।",
      "कानूनी चेतावनी: उपग्रह चित्रों का उपयोग भूमि स्वामित्व सिद्ध करने, ऋण पात्रता तय करने या उत्पादन गारंटी के लिए नहीं किया जा सकता।",
    ],
    officialPortals: [
      { name: "Microsoft Planetary Computer STAC", url: "https://planetarycomputer.microsoft.com/" },
      { name: "ISRO Bhuvan", url: "https://bhuvan.nrsc.gov.in/" },
      { name: "MP Bhulekh (Land Records)", url: "https://webgis2.mpbhulekh.gov.in/" },
    ],
    savedBoundaries,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = BoundarySchema.parse(await req.json());
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO farm_boundaries (session_token, village_lgd_code, label, crop_name, geojson_polygon, area_hectares)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        sanitizeText(body.sessionToken, 120),
        body.villageLgdCode ?? null,
        sanitizeText(body.label, 120),
        sanitizeText(body.cropName, 100),
        body.geojsonPolygon,
        body.areaHectares ?? null
      );
    return NextResponse.json({ ok: true, id: Number(info.lastInsertRowid) }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
