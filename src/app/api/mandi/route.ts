import { NextRequest, NextResponse } from "next/server";
import { queryMandiPrices } from "@/lib/connectors/mandi";

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const district = sp.get("district") || undefined;
  const commodity = sp.get("commodity") || undefined;
  const userLat = sp.get("lat") ? Number(sp.get("lat")) : undefined;
  const userLon = sp.get("lon") ? Number(sp.get("lon")) : undefined;

  const data = queryMandiPrices({ district, commodity, userLat, userLon });
  return NextResponse.json(data);
}
