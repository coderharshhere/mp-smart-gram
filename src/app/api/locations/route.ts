import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { checkRateLimit, getClientIp } from "@/lib/security";

export async function GET(req: NextRequest) {
  const rl = checkRateLimit(`loc:${getClientIp(req)}`, 180, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  const sp = req.nextUrl.searchParams;
  const type = sp.get("type") || "districts";
  const districtLgd = Number(sp.get("districtLgd") || 0);
  const tehsilLgd = Number(sp.get("tehsilLgd") || 0);
  const blockLgd = Number(sp.get("blockLgd") || 0);
  const gpLgd = Number(sp.get("gpLgd") || 0);
  const q = (sp.get("q") || "").trim();
  const lat = sp.get("lat") ? Number(sp.get("lat")) : null;
  const lon = sp.get("lon") ? Number(sp.get("lon")) : null;
  const db = getDb();

  if (type === "gps" && lat != null && lon != null && Number.isFinite(lat) && Number.isFinite(lon)) {
    const nearest = db
      .prepare(
        `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode, v.latitude, v.longitude,
                d.lgd_code AS district_lgd_code, d.name_en AS district_name_en, d.name_hi AS district_name_hi, d.slug AS district_slug,
                b.lgd_code AS block_lgd_code, b.name_en AS block_name_en, b.slug AS block_slug,
                gp.lgd_code AS gp_lgd_code, gp.name_en AS gp_name_en, gp.slug AS gp_slug,
                ((v.latitude - ?) * (v.latitude - ?) + (v.longitude - ?) * (v.longitude - ?)) AS dist_sq
         FROM villages v
         JOIN districts d ON v.district_lgd_code = d.lgd_code
         LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
         LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
         WHERE v.latitude IS NOT NULL AND v.longitude IS NOT NULL
         ORDER BY dist_sq ASC
         LIMIT 8`
      )
      .all(lat, lat, lon, lon);
    return NextResponse.json({ items: nearest });
  }

  if (type === "search" && q.length >= 2) {
    const cleanQ = q.replace(/["'*:^{}()]/g, " ").trim();
    const ftsQuery = cleanQ
      .split(/\s+/)
      .filter(Boolean)
      .map((t) => `"${t}"*`)
      .join(" ");

    let items: unknown[] = [];
    if (ftsQuery) {
      try {
        items = db
          .prepare(
            `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode, v.is_revenue_village,
                    d.lgd_code AS district_lgd_code, d.name_en AS district_name_en, d.name_hi AS district_name_hi, d.slug AS district_slug,
                    t.name_en AS tehsil_name_en,
                    b.lgd_code AS block_lgd_code, b.name_en AS block_name_en, b.slug AS block_slug,
                    gp.lgd_code AS gp_lgd_code, gp.name_en AS gp_name_en, gp.name_hi AS gp_name_hi, gp.slug AS gp_slug
             FROM village_fts f
             JOIN villages v ON v.lgd_code = f.lgd_code
             JOIN districts d ON v.district_lgd_code = d.lgd_code
             LEFT JOIN tehsils t ON v.tehsil_lgd_code = t.lgd_code
             LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
             LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
             WHERE village_fts MATCH ?
             LIMIT 30`
          )
          .all(ftsQuery);
      } catch {
        items = [];
      }
    }

    if (items.length === 0) {
      const like = `%${cleanQ}%`;
      items = db
        .prepare(
          `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode, v.is_revenue_village,
                  d.lgd_code AS district_lgd_code, d.name_en AS district_name_en, d.name_hi AS district_name_hi, d.slug AS district_slug,
                  t.name_en AS tehsil_name_en,
                  b.lgd_code AS block_lgd_code, b.name_en AS block_name_en, b.slug AS block_slug,
                  gp.lgd_code AS gp_lgd_code, gp.name_en AS gp_name_en, gp.name_hi AS gp_name_hi, gp.slug AS gp_slug
           FROM villages v
           JOIN districts d ON v.district_lgd_code = d.lgd_code
           LEFT JOIN tehsils t ON v.tehsil_lgd_code = t.lgd_code
           LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
           LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
           WHERE LOWER(v.name_en) LIKE LOWER(?) OR v.name_hi LIKE ? OR LOWER(d.name_en) LIKE LOWER(?) OR v.pincode = ?
           LIMIT 30`
        )
        .all(like, like, like, cleanQ);
    }
    return NextResponse.json({ items });
  }

  if (type === "districts") {
    const items = db
      .prepare(`SELECT lgd_code, name_en, name_hi, slug, latitude, longitude FROM districts ORDER BY name_en ASC`)
      .all();
    return NextResponse.json({ items });
  }

  if (type === "tehsils" && districtLgd) {
    const items = db
      .prepare(`SELECT lgd_code, name_en, name_hi, slug FROM tehsils WHERE district_lgd_code = ? ORDER BY name_en ASC`)
      .all(districtLgd);
    return NextResponse.json({ items });
  }

  if (type === "blocks" && districtLgd) {
    const items = db
      .prepare(
        `SELECT lgd_code, name_en, name_hi, slug, janpad_panchayat_name FROM blocks WHERE district_lgd_code = ? ORDER BY name_en ASC`
      )
      .all(districtLgd);
    return NextResponse.json({ items });
  }

  if (type === "gram_panchayats") {
    const items = blockLgd
      ? db
          .prepare(
            `SELECT lgd_code, name_en, name_hi, slug, block_lgd_code, district_lgd_code
             FROM gram_panchayats WHERE block_lgd_code = ? ORDER BY name_en ASC`
          )
          .all(blockLgd)
      : districtLgd
      ? db
          .prepare(
            `SELECT lgd_code, name_en, name_hi, slug, block_lgd_code, district_lgd_code
             FROM gram_panchayats WHERE district_lgd_code = ? ORDER BY name_en ASC LIMIT 500`
          )
          .all(districtLgd)
      : [];
    return NextResponse.json({ items });
  }

  if (type === "villages") {
    let items: unknown[] = [];
    if (gpLgd) {
      items = db
        .prepare(
          `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode, v.is_revenue_village,
                  d.slug AS district_slug, d.name_en AS district_name_en,
                  b.slug AS block_slug, b.name_en AS block_name_en,
                  gp.slug AS gp_slug, gp.name_en AS gp_name_en
           FROM villages v
           JOIN districts d ON v.district_lgd_code = d.lgd_code
           LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
           LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
           WHERE v.gp_lgd_code = ? ORDER BY v.name_en ASC`
        )
        .all(gpLgd);
    } else if (blockLgd) {
      items = db
        .prepare(
          `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode, v.is_revenue_village,
                  d.slug AS district_slug, d.name_en AS district_name_en,
                  b.slug AS block_slug, b.name_en AS block_name_en,
                  gp.slug AS gp_slug, gp.name_en AS gp_name_en
           FROM villages v
           JOIN districts d ON v.district_lgd_code = d.lgd_code
           LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
           LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
           WHERE v.block_lgd_code = ? ORDER BY v.name_en ASC LIMIT 500`
        )
        .all(blockLgd);
    } else if (tehsilLgd) {
      items = db
        .prepare(
          `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode, v.is_revenue_village,
                  d.slug AS district_slug, d.name_en AS district_name_en,
                  b.slug AS block_slug, b.name_en AS block_name_en,
                  gp.slug AS gp_slug, gp.name_en AS gp_name_en
           FROM villages v
           JOIN districts d ON v.district_lgd_code = d.lgd_code
           LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
           LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
           WHERE v.tehsil_lgd_code = ? ORDER BY v.name_en ASC LIMIT 500`
        )
        .all(tehsilLgd);
    } else if (districtLgd) {
      items = db
        .prepare(
          `SELECT v.lgd_code, v.name_en, v.name_hi, v.slug, v.pincode, v.is_revenue_village,
                  d.slug AS district_slug, d.name_en AS district_name_en,
                  b.slug AS block_slug, b.name_en AS block_name_en,
                  gp.slug AS gp_slug, gp.name_en AS gp_name_en
           FROM villages v
           JOIN districts d ON v.district_lgd_code = d.lgd_code
           LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
           LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
           WHERE v.district_lgd_code = ? ORDER BY v.name_en ASC LIMIT 250`
        )
        .all(districtLgd);
    }
    return NextResponse.json({ items });
  }

  return NextResponse.json({ items: [] });
}
