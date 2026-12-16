import { getDb } from "../db.ts";

export interface DataSourceRecord {
  id: string;
  name: string;
  name_hi: string;
  category: string;
  official_url: string;
  integration_mode: string;
  status: string;
  description: string;
  limitation_note: string | null;
  last_synced_at: string | null;
  records_count: number;
  last_error: string | null;
}

export function listDataSources(): DataSourceRecord[] {
  const db = getDb();
  return db
    .prepare(
      `SELECT id, name, name_hi, category, official_url, integration_mode, status,
              description, limitation_note, last_synced_at, records_count, last_error
       FROM data_sources
       ORDER BY CASE status
         WHEN 'connected' THEN 1
         WHEN 'manual_import_ready' THEN 2
         WHEN 'requires_credentials' THEN 3
         ELSE 4
       END, name ASC`
    )
    .all() as unknown as DataSourceRecord[];
}

export function getSyncLogs(limit = 30) {
  const db = getDb();
  return db
    .prepare(
      `SELECT sl.*, ds.name AS source_name
       FROM sync_logs sl
       LEFT JOIN data_sources ds ON sl.source_id = ds.id
       ORDER BY sl.id DESC
       LIMIT ?`
    )
    .all(limit);
}
