import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  try {
    const db = getDb();
    const counts = db
      .prepare(
        `SELECT
          (SELECT COUNT(*) FROM districts) AS districts,
          (SELECT COUNT(*) FROM tehsils) AS tehsils,
          (SELECT COUNT(*) FROM blocks) AS blocks,
          (SELECT COUNT(*) FROM gram_panchayats) AS gram_panchayats,
          (SELECT COUNT(*) FROM villages) AS villages`
      )
      .get();
    return NextResponse.json({ ok: true, service: "MP Smart Gram", counts });
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
