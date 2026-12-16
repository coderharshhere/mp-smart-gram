import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { getClientIp, sanitizeText } from "@/lib/security";

const ConfigSchema = z.object({
  serviceName: z.string().min(2).max(120),
  contactPerson: z.string().min(2).max(120),
  contactPhone: z.string().regex(/^[6-9]\d{9}$/),
  whatsappPhone: z.string().min(10).max(15),
  workingHours: z.string().min(4).max(200),
  isAvailable: z.boolean(),
  services: z.array(z.string()).optional(),
  feeSchedule: z.array(z.object({ service: z.string(), fee: z.string(), note: z.string() })).optional(),
});

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!hasRole(session, ["super_admin"])) {
    return NextResponse.json({ error: "Super Admin role required" }, { status: 403 });
  }
  try {
    const body = ConfigSchema.parse(await req.json());
    const db = getDb();
    db.prepare(
      `UPDATE helper_config SET
        service_name = ?, contact_person = ?, contact_phone = ?, whatsapp_phone = ?,
        working_hours = ?, is_available = ?,
        services_json = COALESCE(?, services_json),
        fee_schedule_json = COALESCE(?, fee_schedule_json),
        updated_at = datetime('now')
       WHERE id = 1`
    ).run(
      sanitizeText(body.serviceName, 120),
      sanitizeText(body.contactPerson, 120),
      body.contactPhone,
      sanitizeText(body.whatsappPhone, 15),
      sanitizeText(body.workingHours, 200),
      body.isAvailable ? 1 : 0,
      body.services ? JSON.stringify(body.services) : null,
      body.feeSchedule ? JSON.stringify(body.feeSchedule) : null
    );
    logAudit(session!.userId, "update_helper_config", "helper_config", "1", body.contactPhone, getClientIp(req));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
