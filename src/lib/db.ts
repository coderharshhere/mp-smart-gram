import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DEFAULT_DB_PATH = path.join(/*turbopackIgnore: true*/ process.cwd(), process.env.SQLITE_DB_PATH || "db/smartgram.db");
const MIGRATION_PATH = path.join(/*turbopackIgnore: true*/ process.cwd(), "db/migrations/001_init_sqlite.sql");

let dbInstance: DatabaseSync | null = null;

function ensureDirectory(filePath: string) {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export function getDb(customPath?: string): DatabaseSync {
  if (customPath) {
    ensureDirectory(customPath);
    const customDb = new DatabaseSync(customPath);
    initSchema(customDb);
    return customDb;
  }
  if (!dbInstance) {
    ensureDirectory(DEFAULT_DB_PATH);
    dbInstance = new DatabaseSync(DEFAULT_DB_PATH);
    initSchema(dbInstance);
  }
  return dbInstance;
}

export function initSchema(db: DatabaseSync) {
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA journal_mode = WAL;");
  if (fs.existsSync(MIGRATION_PATH)) {
    const sql = fs.readFileSync(MIGRATION_PATH, "utf-8");
    db.exec(sql);
  }
  // Safe incremental column migrations for existing smartgram.db instances
  const userCols = (db.prepare("PRAGMA table_info(users)").all() as Array<{ name: string }>).map((c) => c.name);
  const extraUserCols = [
    ["preferred_district_lgd", "INTEGER"],
    ["preferred_tehsil_lgd", "INTEGER"],
    ["preferred_block_lgd", "INTEGER"],
    ["preferred_gp_lgd", "INTEGER"],
  ];
  for (const [col, colType] of extraUserCols) {
    if (!userCols.includes(col)) {
      db.exec(`ALTER TABLE users ADD COLUMN ${col} ${colType};`);
    }
  }
}

export function slugify(input: string): string {
  return (input || "")
    .toLowerCase()
    .trim()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || "entity";
}

export function logAudit(
  userId: number | null,
  action: string,
  targetType?: string,
  targetId?: string,
  details?: string,
  ipAddress?: string
) {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (user_id, action, target_type, target_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(userId, action, targetType ?? null, targetId ?? null, details ?? null, ipAddress ?? null);
  } catch {
    // Non-blocking audit logging
  }
}
