import type { MetadataRoute } from "next";
import { getDb } from "@/lib/db";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const staticPaths = [
    "",
    "/gram-mitra",
    "/kisan-seva",
    "/kisan-sahayak",
    "/mandi",
    "/weather",
    "/schemes",
    "/harsh-helper",
    "/satellite",
    "/map",
    "/complaints",
    "/notices",
    "/marketplace",
    "/diary",
    "/search",
    "/notifications",
  ];

  const entries: MetadataRoute.Sitemap = staticPaths.map((p) => ({
    url: `${baseUrl}${p}`,
    changeFrequency: "daily",
    priority: p === "" ? 1.0 : 0.8,
  }));

  try {
    const db = getDb();
    // Index villages that have meaningful associated records (or sample primary villages) to avoid thin/empty spam indexing
    const villages = db
      .prepare(
        `SELECT DISTINCT v.lgd_code, v.slug, d.slug AS district_slug, b.slug AS block_slug, gp.slug AS gp_slug
         FROM villages v
         JOIN districts d ON v.district_lgd_code = d.lgd_code
         LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
         LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
         WHERE v.lgd_code IN (SELECT village_lgd_code FROM development_projects WHERE village_lgd_code IS NOT NULL)
            OR v.lgd_code IN (SELECT village_lgd_code FROM notices WHERE village_lgd_code IS NOT NULL)
         LIMIT 500`
      )
      .all() as Array<Record<string, string | number>>;

    for (const v of villages) {
      const url =
        v.district_slug && v.block_slug && v.gp_slug && v.slug
          ? `${baseUrl}/mp/${v.district_slug}/${v.block_slug}/${v.gp_slug}/${v.slug}?lgd=${v.lgd_code}`
          : `${baseUrl}/village/${v.lgd_code}`;
      entries.push({ url, changeFrequency: "weekly", priority: 0.7 });
    }
  } catch {
    // DB might not be seeded at build time
  }

  return entries;
}
