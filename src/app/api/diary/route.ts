import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { computeDiarySummary } from "@/lib/diaryCalc";

import { sanitizeText } from "@/lib/security";
const DiarySchema = z.object({
  sessionToken: z.string().min(4).max(120),
  farmName: z.string().min(2).max(120),
  cropName: z.string().min(2).max(100),
  season: z.enum(["Kharif", "Rabi", "Zaid"]),
  areaAcres: z.number().min(0.05).max(2000),
  sowingDate: z.string().max(30).optional().default(""),
  irrigationCost: z.number().min(0).default(0),
  fertilizerCost: z.number().min(0).default(0),
  seedCost: z.number().min(0).default(0),
  laborCost: z.number().min(0).default(0),
  machineryCost: z.number().min(0).default(0),
  otherCost: z.number().min(0).default(0),
  harvestQuintals: z.number().min(0).default(0),
  sellingPricePerQuintal: z.number().min(0).default(0),
  notes: z.string().max(1000).optional().default(""),
});

export async function GET(req: NextRequest) {
  const sessionToken = req.nextUrl.searchParams.get("sessionToken") || "";
  if (!sessionToken) {
    return NextResponse.json(computeDiarySummary([]));
  }
  const db = getDb();
  const rows = db
    .prepare(`SELECT * FROM farmer_diary_entries WHERE session_token = ? ORDER BY id DESC LIMIT 100`)
    .all(sessionToken) as Array<Record<string, unknown>>;
  return NextResponse.json(computeDiarySummary(rows));
}

export async function POST(req: NextRequest) {
  try {
    const body = DiarySchema.parse(await req.json());
    const computedRevenue = body.harvestQuintals * body.sellingPricePerQuintal;
    const db = getDb();
    const info = db
      .prepare(
        `INSERT INTO farmer_diary_entries (
          session_token, farm_name, crop_name, season, area_acres, sowing_date,
          irrigation_cost, fertilizer_cost, seed_cost, labor_cost, machinery_cost, other_cost,
          harvest_quintals, selling_price_per_quintal, total_revenue, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        sanitizeText(body.sessionToken, 120),
        sanitizeText(body.farmName, 120),
        sanitizeText(body.cropName, 100),
        body.season,
        body.areaAcres,
        sanitizeText(body.sowingDate, 30),
        body.irrigationCost,
        body.fertilizerCost,
        body.seedCost,
        body.laborCost,
        body.machineryCost,
        body.otherCost,
        body.harvestQuintals,
        body.sellingPricePerQuintal,
        computedRevenue,
        sanitizeText(body.notes, 1000)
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
  db.prepare(`DELETE FROM farmer_diary_entries WHERE id = ? AND session_token = ?`).run(id, sessionToken);
  return NextResponse.json({ ok: true });
}
