import { getDb } from "../db.ts";

export interface MandiQueryResult {
  records: Array<Record<string, unknown>>;
  isLiveApi: boolean;
  freshnessNotice: string;
  sourceUrl: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function syncLiveMandiFromDataGov(overrideApiKey?: string): Promise<{ synced: number; message: string }> {
  const apiKey = (overrideApiKey || process.env.DATA_GOV_API_KEY || "").trim();
  const resourceId = process.env.DATA_GOV_MANDI_RESOURCE_ID || "9ef84268-d588-465a-a308-a864a43d0070";
  if (!apiKey) {
    return {
      synced: 0,
      message: "DATA_GOV_API_KEY is not configured; using verified cached/reference mandi records.",
    };
  }

  const url =
    `https://api.data.gov.in/resource/${encodeURIComponent(resourceId)}` +
    `?api-key=${encodeURIComponent(apiKey)}&format=json&limit=200&filters[state]=Madhya%20Pradesh`;

  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`data.gov.in returned ${res.status}`);
  }
  const payload = await res.json();
  const rows = Array.isArray(payload.records) ? payload.records : [];
  const db = getDb();
  const nowIso = new Date().toISOString();

  const insertStmt = db.prepare(
    `INSERT INTO mandi_prices (
      district_name, mandi_name, commodity_en, commodity_hi, variety,
      min_price, max_price, modal_price, reported_date, is_live_api,
      price_freshness_label, source_org, source_url, last_synced_at,
      verification_status, data_availability_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'Official data.gov.in AGMARKNET API', 'AGMARKNET / Data.gov.in', 'https://agmarknet.gov.in/', ?, 'verified', 'live_synced')`
  );

  let count = 0;
  for (const r of rows) {
    const minP = Number(r.min_price);
    const maxP = Number(r.max_price);
    const modP = Number(r.modal_price);
    if (!Number.isFinite(modP) || modP <= 0) continue;
    insertStmt.run(
      String(r.district || "Madhya Pradesh"),
      String(r.market || "MP Mandi"),
      String(r.commodity || "Commodity"),
      String(r.commodity || "फसल"),
      String(r.variety || "FAQ"),
      Number.isFinite(minP) ? minP : modP,
      Number.isFinite(maxP) ? maxP : modP,
      modP,
      String(r.arrival_date || nowIso.slice(0, 10)),
      nowIso
    );
    count++;
  }

  db.prepare(
    `UPDATE data_sources SET status='connected', last_synced_at=?, records_count=?, last_error=NULL WHERE id='agmarknet'`
  ).run(nowIso, count);

  db.prepare(
    `INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
     VALUES ('agmarknet', 'success', ?, ?, ?, 'api_connector', datetime('now'))`
  ).run(rows.length, count, `Synced ${count} AGMARKNET records from data.gov.in`);

  return { synced: count, message: `Synced ${count} records from data.gov.in AGMARKNET API.` };
}

export function queryMandiPrices(params: {
  district?: string;
  commodity?: string;
  userLat?: number;
  userLon?: number;
}): MandiQueryResult {
  const db = getDb();
  const filters: string[] = [];
  const args: (string | number)[] = [];

  if (params.district) {
    filters.push("LOWER(district_name) LIKE LOWER(?)");
    args.push(`%${params.district.trim()}%`);
  }
  if (params.commodity) {
    filters.push("(LOWER(commodity_en) LIKE LOWER(?) OR commodity_hi LIKE ?)");
    args.push(`%${params.commodity.trim()}%`, `%${params.commodity.trim()}%`);
  }

  const where = filters.length ? `WHERE ${filters.join(" AND ")}` : "";
  const rows = db
    .prepare(
      `SELECT * FROM mandi_prices ${where} ORDER BY is_live_api DESC, reported_date DESC, modal_price DESC LIMIT 100`
    )
    .all(...args) as Array<Record<string, unknown>>;

  const enriched: Array<Record<string, unknown>> = rows.map((row) => {
    let distanceKm: number | null = null;
    let estimatedTransportPerQuintal: number | null = null;
    if (
      params.userLat != null &&
      params.userLon != null &&
      typeof row.latitude === "number" &&
      typeof row.longitude === "number"
    ) {
      distanceKm = Math.round(haversineKm(params.userLat, params.userLon, row.latitude, row.longitude));
      // Approximate tractor/mini-truck transport estimate (~Rs 3.5/km/quintal min Rs 40)
      estimatedTransportPerQuintal = Math.max(40, Math.round(distanceKm * 2.2));
    }
    return {
      ...row,
      distance_km: distanceKm,
      estimated_transport_per_quintal: estimatedTransportPerQuintal,
    };
  });

  const hasLive = enriched.some((r) => Number(r.is_live_api) === 1);
  return {
    records: enriched,
    isLiveApi: hasLive,
    freshnessNotice: hasLive
      ? "Official AGMARKNET API synchronized records (check reported_date for latest mandi bulletin)."
      : "Reference / Historical Baseline Dataset — Live AGMARKNET API key (DATA_GOV_API_KEY) is not configured, so these prices must NOT be treated as live today's mandi rates. Verify on agmarknet.gov.in or mandiboard.mp.gov.in.",
    sourceUrl: "https://agmarknet.gov.in/",
  };
}
