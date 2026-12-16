import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();
  const row = db.prepare("SELECT * FROM helper_config WHERE id = 1").get() as Record<string, unknown> | undefined;
  if (!row) {
    return NextResponse.json({
      id: 1,
      service_name: process.env.NEXT_PUBLIC_HELPER_BRAND || "Harsh Computer",
      contact_person: process.env.NEXT_PUBLIC_HELPER_PERSON || "Harsh Tiwari",
      contact_phone: process.env.NEXT_PUBLIC_HELPER_PHONE || "8435273042",
      whatsapp_phone: `91${process.env.NEXT_PUBLIC_HELPER_PHONE || "8435273042"}`,
      working_hours: "सोमवार - शनिवार: सुबह 9:00 से शाम 7:00 बजे तक",
      is_available: 1,
      services: [],
      fee_schedule: [],
      disclaimer_hi: "यह एक स्वतंत्र निजी सहायता सेवा (Harsh Computer) है, कोई सरकारी हेल्पलाइन नहीं है।",
    });
  }
  return NextResponse.json({
    ...row,
    services: JSON.parse(String(row.services_json || "[]")),
    fee_schedule: JSON.parse(String(row.fee_schedule_json || "[]")),
  });
}
