import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { logAudit } from "@/lib/db";
import { callFastApiOrPython } from "@/lib/pythonBridge";
import { getClientIp } from "@/lib/security";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!hasRole(session, ["super_admin", "district_moderator"])) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  try {
    const data = await callFastApiOrPython<Record<string, unknown>>(
      "/pipeline/status",
      "GET",
      null,
      "import json; from backend.govt_pipeline import _get_conn, compute_mp_coverage, OFFICIAL_API_ACCESS_CONTACTS; c=_get_conn(); jobs=[dict(r) for r in c.execute('SELECT * FROM govt_sync_jobs ORDER BY id DESC LIMIT 15').fetchall()]; cov=compute_mp_coverage(c); c.close(); print(json.dumps({'ok':True,'coverage':cov,'jobs':jobs,'api_access_contacts':OFFICIAL_API_ACCESS_CONTACTS}))"
    );
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!hasRole(session, ["super_admin", "district_moderator"])) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const dataGovApiKey = typeof body.dataGovApiKey === "string" ? body.dataGovApiKey.trim() : undefined;

    const result = await callFastApiOrPython<Record<string, unknown>>(
      "/pipeline/sync-all-mp",
      "POST",
      { triggered_by: session.fullName, data_gov_api_key: dataGovApiKey || null },
      "import sys, json; from backend.govt_pipeline import run_sync_all_mp; p=json.loads(sys.argv[1]); print(json.dumps(run_sync_all_mp(triggered_by=p.get('triggered_by','admin'), data_gov_api_key=p.get('data_gov_api_key'))))"
    );

    logAudit(
      session.userId,
      "sync_all_mp",
      "govt_pipeline",
      String(result.job_id || "sync"),
      `Status=${result.status}, upserted=${result.records_upserted}`,
      getClientIp(req)
    );
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json({ ok: false, error: (err as Error).message }, { status: 500 });
  }
}
