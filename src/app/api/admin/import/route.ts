import { NextRequest, NextResponse } from "next/server";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { importProjectsCsv } from "@/lib/connectors/csvImporter";
import { logAudit } from "@/lib/db";
import { getClientIp, sanitizeText } from "@/lib/security";

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!hasRole(session, ["super_admin", "district_moderator"])) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  try {
    const body = await req.json();
    const csvText = String(body.csvText || "");
    const sourceOrg = sanitizeText(String(body.sourceOrg || "eGramSwaraj / MP Panchayat Darpan"), 160);
    const sourceUrl = sanitizeText(String(body.sourceUrl || "https://egramswaraj.gov.in/"), 300);

    const result = importProjectsCsv(csvText, sourceOrg, sourceUrl);
    logAudit(
      session!.userId,
      "csv_imported",
      "development_projects",
      sourceOrg,
      `Inserted ${result.inserted}, skipped ${result.skipped}`,
      getClientIp(req)
    );
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
