import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import {
  checkRateLimit,
  containsSensitiveCredentialAttempt,
  generateTrackingCode,
  getClientIp,
  sanitizeText,
} from "@/lib/security";

const RequestSchema = z.object({
  requesterName: z.string().min(2).max(120),
  requesterPhone: z.string().regex(/^[6-9]\d{9}$/, "Valid 10-digit Indian mobile number required"),
  districtName: z.string().max(100).optional().default(""),
  villageName: z.string().max(120).optional().default(""),
  villageLgdCode: z.number().int().positive().nullable().optional(),
  serviceType: z.string().min(2).max(200),
  requestMode: z.enum(["callback", "help_form", "document", "appointment", "voice_note", "kisan_seva"]).default("help_form"),
  description: z.string().min(4).max(2000),
  agreedFeeNote: z.string().max(300).optional().default(""),
  preferredTime: z.string().max(100).optional().default(""),
});

export async function GET(req: NextRequest) {
  const trackingCode = (req.nextUrl.searchParams.get("trackingCode") || "").trim().toUpperCase();
  const phone = (req.nextUrl.searchParams.get("phone") || "").trim();
  const db = getDb();

  if (trackingCode) {
    const item = db
      .prepare(
        `SELECT tracking_code, service_type, request_mode, district_name, village_name,
                status, agreed_fee_note, preferred_time, admin_notes, created_at, updated_at
         FROM helper_requests WHERE tracking_code = ?`
      )
      .get(trackingCode);
    return NextResponse.json({ item: item || null });
  }

  if (phone && /^[6-9]\d{9}$/.test(phone)) {
    const items = db
      .prepare(
        `SELECT tracking_code, service_type, request_mode, district_name, village_name,
                status, agreed_fee_note, preferred_time, created_at, updated_at
         FROM helper_requests WHERE requester_phone = ? ORDER BY id DESC LIMIT 10`
      )
      .all(phone);
    return NextResponse.json({ items });
  }

  return NextResponse.json({ items: [] });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(`helper:${getClientIp(req)}`, 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ error: "Too many requests, please wait a minute." }, { status: 429 });
  }

  try {
    const body = RequestSchema.parse(await req.json());
    if (containsSensitiveCredentialAttempt(body.description)) {
      return NextResponse.json(
        { error: "सुरक्षा नियम: कृपया विवरण में आधार नंबर, OTP, पिन या बैंक पासवर्ड न लिखें।" },
        { status: 400 }
      );
    }

    const trackingCode = generateTrackingCode("HH");
    const db = getDb();
    db.prepare(
      `INSERT INTO helper_requests (
        tracking_code, requester_name, requester_phone, district_name, village_name,
        village_lgd_code, service_type, request_mode, description, agreed_fee_note, preferred_time
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      trackingCode,
      sanitizeText(body.requesterName, 120),
      body.requesterPhone,
      sanitizeText(body.districtName, 100),
      sanitizeText(body.villageName, 120),
      body.villageLgdCode ?? null,
      sanitizeText(body.serviceType, 200),
      body.requestMode,
      sanitizeText(body.description, 2000),
      sanitizeText(body.agreedFeeNote, 300),
      sanitizeText(body.preferredTime, 100)
    );

    return NextResponse.json({ ok: true, trackingCode }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
