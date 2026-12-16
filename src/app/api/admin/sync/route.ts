import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { syncLiveMandiFromDataGov } from "@/lib/connectors/mandi";
import { getDb, logAudit } from "@/lib/db";
import { getClientIp } from "@/lib/security";

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!hasRole(session, ["super_admin", "district_moderator"])) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  const body = await req.json().catch(() => ({}));
  const sourceId = String(body.sourceId || "agmarknet");
  const apiKey = typeof body.apiKey === "string" ? body.apiKey.trim() : undefined;
  const db = getDb();

  if (sourceId === "agmarknet") {
    try {
      const result = await syncLiveMandiFromDataGov(apiKey);
      logAudit(session!.userId, "sync_triggered", "data_source", "agmarknet", result.message, getClientIp(req));
      return NextResponse.json({ ok: true, ...result });
    } catch (err) {
      const msg = (err as Error).message;
      db.prepare(`UPDATE data_sources SET last_error = ? WHERE id = 'agmarknet'`).run(msg);
      db.prepare(
        `INSERT INTO sync_logs (source_id, status, message, triggered_by, finished_at)
         VALUES ('agmarknet', 'failed', ?, ?, datetime('now'))`
      ).run(msg, session!.fullName);
      return NextResponse.json({ ok: false, error: msg }, { status: 502 });
    }
  }

  db.prepare(
    `INSERT INTO sync_logs (source_id, status, message, triggered_by, finished_at)
     VALUES (?, 'skipped', 'Manual CSV upload or scheduled LGD Python sync (npm run sync:lgd) required for this source.', ?, datetime('now'))`
  ).run(sourceId, session!.fullName);

  return NextResponse.json({
    ok: true,
    message: "Source uses verified CSV import or scheduled LGD runner (`npm run sync:lgd`).",
  });
}
