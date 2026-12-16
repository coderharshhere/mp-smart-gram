import { NextRequest, NextResponse } from "next/server";
import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { getCurrentSession, hasRole } from "@/lib/auth";
import { logAudit } from "@/lib/db";
import { getClientIp, sanitizeText } from "@/lib/security";

const execFileAsync = promisify(execFile);

export async function POST(req: NextRequest) {
  const session = await getCurrentSession();
  if (!session) return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  if (!hasRole(session, ["super_admin", "district_moderator"])) {
    return NextResponse.json({ error: "Admin role required" }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Missing CSV or ZIP file." }, { status: 400 });
    }
    const sourceOrg = sanitizeText(String(formData.get("sourceOrg") || "Statewide Bulk Import"), 160);
    const sourceUrl = sanitizeText(String(formData.get("sourceUrl") || "https://egramswaraj.gov.in/"), 300);

    const buf = Buffer.from(await file.arrayBuffer());
    if (buf.length > 50 * 1024 * 1024) {
      return NextResponse.json({ error: "File exceeds 50 MB limit." }, { status: 413 });
    }

    const tmpFile = path.join(os.tmpdir(), `mpsg-bulk-${Date.now()}-${path.basename(file.name)}`);
    fs.writeFileSync(tmpFile, buf);

    try {
      const { stdout } = await execFileAsync(
        "python",
        [
          "-c",
          "import sys, json; from backend.govt_pipeline import bulk_import_statewide_bytes; p=sys.argv[1]; data=open(p,'rb').read(); print(json.dumps(bulk_import_statewide_bytes(sys.argv[2], data, sys.argv[3], sys.argv[4])))",
          tmpFile,
          file.name,
          sourceOrg,
          sourceUrl,
        ],
        { cwd: process.cwd(), maxBuffer: 10 * 1024 * 1024, timeout: 120_000 }
      );
      const res = JSON.parse(stdout.trim());
      logAudit(
        session.userId,
        "statewide_bulk_import",
        "govt_pipeline",
        file.name,
        `Inserted=${res.inserted}, skipped_dup=${res.skipped_duplicates}`,
        getClientIp(req)
      );
      return NextResponse.json(res);
    } finally {
      fs.rmSync(tmpFile, { force: true });
    }
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 400 });
  }
}
