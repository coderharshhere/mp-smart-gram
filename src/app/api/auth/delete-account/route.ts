import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, SESSION_COOKIE_NAME } from "@/lib/auth";
import { getDb, logAudit } from "@/lib/db";
import { getClientIp } from "@/lib/security";

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const db = getDb();
  db.prepare(
    `UPDATE users SET deletion_requested = 1, is_active = 0, full_name = 'Deleted User', phone = NULL, email = NULL
     WHERE id = ?`
  ).run(session.userId);
  logAudit(session.userId, "account_deletion_completed", "user", String(session.userId), "User requested privacy deletion", getClientIp(req));

  const res = NextResponse.json({ ok: true, message: "Your account and personal identifiers have been removed." });
  res.cookies.set(SESSION_COOKIE_NAME, "", { path: "/", maxAge: 0 });
  return res;
}
