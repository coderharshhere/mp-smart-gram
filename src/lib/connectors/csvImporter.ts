import { getDb } from "../db.ts";

export interface CsvImportResult {
  inserted: number;
  skipped: number;
  errors: string[];
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function importProjectsCsv(csvText: string, sourceOrg: string, sourceUrl: string): CsvImportResult {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    return { inserted: 0, skipped: 0, errors: ["CSV must contain a header row and at least one data row."] };
  }

  const headers = parseCsvLine(lines[0]).map((h) => h.toLowerCase());
  const db = getDb();
  const nowIso = new Date().toISOString();
  let inserted = 0;
  let skipped = 0;
  const errors: string[] = [];

  const stmt = db.prepare(
    `INSERT INTO development_projects (
      gp_lgd_code, village_lgd_code, district_lgd_code,
      title_en, title_hi, category, scheme_name, financial_year,
      sanctioned_amount, released_amount, expenditure_amount,
      physical_progress_pct, status, implementation_agency,
      administrative_approval_no, work_location,
      source_org, source_url, last_synced_at, gov_record_id,
      verification_status, data_availability_status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'verified_csv_import', 'csv_imported')`
  );

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = cols[idx] ?? "";
    });

    const districtLgd = Number(row.district_lgd_code);
    const titleEn = row.title_en || row.work_name || "";
    if (!Number.isFinite(districtLgd) || !titleEn) {
      skipped++;
      errors.push(`Row ${i + 1}: Missing required district_lgd_code or title_en.`);
      continue;
    }

    const gpLgd = row.gp_lgd_code ? Number(row.gp_lgd_code) : null;
    const villageLgd = row.village_lgd_code ? Number(row.village_lgd_code) : null;

    try {
      stmt.run(
        gpLgd && Number.isFinite(gpLgd) ? gpLgd : null,
        villageLgd && Number.isFinite(villageLgd) ? villageLgd : null,
        districtLgd,
        titleEn,
        row.title_hi || titleEn,
        row.category || "road",
        row.scheme_name || "eGramSwaraj / GPDP",
        row.financial_year || "2025-26",
        row.sanctioned_amount !== "" && row.sanctioned_amount != null ? Number(row.sanctioned_amount) : null,
        row.released_amount !== "" && row.released_amount != null ? Number(row.released_amount) : null,
        row.expenditure_amount !== "" && row.expenditure_amount != null ? Number(row.expenditure_amount) : null,
        row.physical_progress_pct !== "" && row.physical_progress_pct != null ? Number(row.physical_progress_pct) : null,
        row.status || "ongoing",
        row.implementation_agency || "Gram Panchayat",
        row.administrative_approval_no || null,
        row.work_location || null,
        sourceOrg || "Admin Verified CSV Upload",
        sourceUrl || "https://egramswaraj.gov.in/",
        nowIso,
        row.gov_record_id || null
      );
      inserted++;
    } catch (e) {
      skipped++;
      errors.push(`Row ${i + 1}: ${(e as Error).message}`);
    }
  }

  db.prepare(
    `INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
     VALUES ('egramswaraj', ?, ?, ?, ?, 'admin_csv_import', datetime('now'))`
  ).run(inserted > 0 ? "success" : "failed", lines.length - 1, inserted, `CSV import: ${inserted} inserted, ${skipped} skipped.`);

  return { inserted, skipped, errors };
}
