import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { getClientIp, sanitizeText } from "@/lib/security";

const ModerateSchema = z.object({
  entity: z.enum(["complaint", "map_poi", "helper_request", "listing", "user_role"]),
  id: z.number().int().positive(),
  status: z.string().min(2).max(50),
  note: z.string().max(400).optional(),
});

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!hasRole(session, ["super_admin", "district_moderator", "village_moderator", "support_agent"])) {
    return NextResponse.json({ error: "Moderator or admin role required" }, { status: 403 });
  }

  try {
    const body = ModerateSchema.parse(await req.json());
    const db = getDb();
    const ip = getClientIp(req);

    if (body.entity === "complaint") {
      db.prepare(`UPDATE complaints SET moderation_status = ? WHERE id = ?`).run(body.status, body.id);
    } else if (body.entity === "map_poi") {
      db.prepare(`UPDATE map_pois SET moderation_status = ? WHERE id = ?`).run(body.status, body.id);
    } else if (body.entity === "helper_request") {
      db.prepare(
        `UPDATE helper_requests SET status = ?, admin_notes = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(body.status, sanitizeText(body.note || "", 400), body.id);
    } else if (body.entity === "listing") {
      db.prepare(`UPDATE marketplace_listings SET moderation_status = ? WHERE id = ?`).run(body.status, body.id);
    } else if (body.entity === "user_role") {
      if (!hasRole(session, ["super_admin"])) {
        return NextResponse.json({ error: "Only super_admin can change roles." }, { status: 403 });
      }
      db.prepare(`UPDATE users SET role = ? WHERE id = ?`).run(body.status, body.id);
    }

    logAudit(session!.userId, `moderate_${body.entity}`, body.entity, String(body.id), `Status -> ${body.status}`, ip);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
