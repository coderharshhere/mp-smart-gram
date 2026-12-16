import { NextRequest, NextResponse } from "next/server";
import { fetchAgriWeather } from "@/lib/connectors/openMeteo";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  let lat = sp.get("lat") ? Number(sp.get("lat")) : 23.2599;
  let lon = sp.get("lon") ? Number(sp.get("lon")) : 77.4126;
  let locationLabel = "Bhopal, Madhya Pradesh";

  const villageLgd = sp.get("villageLgd") ? Number(sp.get("villageLgd")) : null;
  const districtLgd = sp.get("districtLgd") ? Number(sp.get("districtLgd")) : null;

  const db = getDb();
  if (villageLgd) {
    const v = db
      .prepare(
        `SELECT v.name_en, v.latitude, v.longitude, d.name_en AS district_name
         FROM villages v JOIN districts d ON v.district_lgd_code = d.lgd_code
         WHERE v.lgd_code = ?`
      )
      .get(villageLgd) as Record<string, unknown> | undefined;
    if (v?.latitude && v?.longitude) {
      lat = Number(v.latitude);
      lon = Number(v.longitude);
      locationLabel = `${v.name_en}, ${v.district_name}, MP`;
    }
  } else if (districtLgd) {
    const d = db
      .prepare(`SELECT name_en, latitude, longitude FROM districts WHERE lgd_code = ?`)
      .get(districtLgd) as Record<string, unknown> | undefined;
    if (d?.latitude && d?.longitude) {
      lat = Number(d.latitude);
      lon = Number(d.longitude);
      locationLabel = `${d.name_en}, MP`;
    }
  }

  try {
    const forecast = await fetchAgriWeather(lat, lon);
    return NextResponse.json({ ok: true, locationLabel, forecast });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message, locationLabel },
      { status: 502 }
    );
  }
}
