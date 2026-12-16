import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get("category") || "";
  const db = getDb();
  const rows = category
    ? db.prepare(`SELECT * FROM kisan_services WHERE category = ? ORDER BY id`).all(category)
    : db.prepare(`SELECT * FROM kisan_services ORDER BY category, id`).all();

  const services = (rows as Array<Record<string, unknown>>).map((r) => ({
    ...r,
    steps_hi: JSON.parse(String(r.steps_hi_json || "[]")),
    required_docs: JSON.parse(String(r.required_docs_json || "[]")),
  }));

  return NextResponse.json({
    services,
    securityNotice:
      "सुरक्षा सूचना: MP Smart Gram किसी सरकारी विभाग का प्रतिनिधि नहीं है। कभी भी किसी को अपना आधार OTP, बैंकिंग पासवर्ड या सरकारी पोर्टल का पासवर्ड साझा न करें।",
  });
}
