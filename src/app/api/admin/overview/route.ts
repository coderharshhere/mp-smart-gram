import { NextResponse } from "next/server";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { getSyncLogs, listDataSources } from "@/lib/connectors/registry";
import { getDb } from "@/lib/db";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  if (!hasRole(session, ["super_admin", "district_moderator", "village_moderator", "support_agent"])) {
    return NextResponse.json({ error: "Admin or moderator role required." }, { status: 403 });
  }

  const db = getDb();
  const counts = db
    .prepare(
      `SELECT
        (SELECT COUNT(*) FROM districts) AS districts,
        (SELECT COUNT(*) FROM blocks) AS blocks,
        (SELECT COUNT(*) FROM gram_panchayats) AS gram_panchayats,
        (SELECT COUNT(*) FROM villages) AS villages,
        (SELECT COUNT(*) FROM development_projects) AS projects,
        (SELECT COUNT(*) FROM helper_requests WHERE status = 'pending') AS pending_helper_requests,
        (SELECT COUNT(*) FROM complaints WHERE moderation_status = 'pending_review') AS pending_complaints,
        (SELECT COUNT(*) FROM map_pois WHERE moderation_status = 'pending_review') AS pending_pois,
        (SELECT COUNT(*) FROM ai_interactions) AS ai_queries,
        (SELECT COUNT(*) FROM ai_interactions WHERE escalated_to_helper = 1 OR confidence != 'grounded') AS ai_unanswered_or_escalated`
    )
    .get();

  const helperRequests = db
    .prepare(`SELECT * FROM helper_requests ORDER BY id DESC LIMIT 40`)
    .all();

  const pendingComplaints = db
    .prepare(`SELECT * FROM complaints ORDER BY CASE moderation_status WHEN 'pending_review' THEN 0 ELSE 1 END, id DESC LIMIT 30`)
    .all();

  const pendingPois = db
    .prepare(`SELECT * FROM map_pois WHERE moderation_status = 'pending_review' ORDER BY id DESC LIMIT 30`)
    .all();

  const reportedListings = db
    .prepare(`SELECT * FROM marketplace_listings WHERE report_count > 0 OR moderation_status != 'approved' ORDER BY report_count DESC, id DESC LIMIT 20`)
    .all();

  // Self-learning & quality improvement signals (strictly anonymized/aggregated)
  const topAiGaps = db
    .prepare(
      `SELECT query_text, confidence, rating, escalated_to_helper, created_at
       FROM ai_interactions
       WHERE rating = -1 OR escalated_to_helper = 1 OR confidence != 'grounded'
       ORDER BY id DESC LIMIT 20`
    )
    .all();

  const missingDataDistricts = db
    .prepare(
      `SELECT d.lgd_code, d.name_en, COUNT(v.lgd_code) AS village_count,
              (SELECT COUNT(*) FROM development_projects p WHERE p.district_lgd_code = d.lgd_code) AS project_count
       FROM districts d
       LEFT JOIN villages v ON v.district_lgd_code = d.lgd_code
       GROUP BY d.lgd_code
       HAVING project_count = 0
       ORDER BY village_count DESC LIMIT 15`
    )
    .all();

  const users = hasRole(session, ["super_admin"])
    ? db.prepare(`SELECT id, full_name, email, phone, role, is_active, created_at FROM users ORDER BY id DESC LIMIT 50`).all()
    : [];

  const auditLogs = hasRole(session, ["super_admin"])
    ? db.prepare(`SELECT * FROM audit_logs ORDER BY id DESC LIMIT 40`).all()
    : [];

  return NextResponse.json({
    counts,
    dataSources: listDataSources(),
    syncLogs: getSyncLogs(25),
    helperRequests,
    pendingComplaints,
    pendingPois,
    reportedListings,
    topAiGaps,
    missingDataDistricts,
    users,
    auditLogs,
  });
}
