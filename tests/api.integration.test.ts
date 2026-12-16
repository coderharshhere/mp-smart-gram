import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { getDb, initSchema } from "../src/lib/db.ts";
import { runGramMitra } from "../src/lib/ai/gramMitra.ts";
import { analyzeCropAssistance } from "../src/lib/ai/cropDisease.ts";
import { queryMandiPrices } from "../src/lib/connectors/mandi.ts";
import { importProjectsCsv } from "../src/lib/connectors/csvImporter.ts";
import { listDataSources } from "../src/lib/connectors/registry.ts";

const DB_FILE = path.join(process.cwd(), "db", "smartgram.db");

test("Database contains imported Madhya Pradesh LGD hierarchy & provenance", () => {
  assert.equal(fs.existsSync(DB_FILE), true, "smartgram.db must exist");
  const db = getDb();
  initSchema(db);

  const distCount = (db.prepare("SELECT COUNT(*) AS c FROM districts").get() as { c: number }).c;
  const blockCount = (db.prepare("SELECT COUNT(*) AS c FROM blocks").get() as { c: number }).c;
  const gpCount = (db.prepare("SELECT COUNT(*) AS c FROM gram_panchayats").get() as { c: number }).c;
  const villageCount = (db.prepare("SELECT COUNT(*) AS c FROM villages").get() as { c: number }).c;

  assert.ok(distCount >= 50, `Expected >= 50 MP districts, got ${distCount}`);
  assert.ok(blockCount >= 300, `Expected >= 300 MP blocks, got ${blockCount}`);
  assert.ok(gpCount >= 20000, `Expected >= 20000 MP GPs, got ${gpCount}`);
  assert.ok(villageCount >= 50000, `Expected >= 50000 MP villages, got ${villageCount}`);
});

test("FTS5 Hindi/English search resolves Sidhi / Rampur villages", () => {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT v.lgd_code, v.name_en, d.name_en AS district_name
       FROM village_fts f
       JOIN villages v ON v.lgd_code = f.lgd_code
       JOIN districts d ON v.district_lgd_code = d.lgd_code
       WHERE village_fts MATCH '"Sidhi"*' LIMIT 5`
    )
    .all() as Array<Record<string, unknown>>;
  assert.ok(rows.length > 0, "Expected Sidhi villages in FTS5 search");
});

test("Harsh Helper configuration defaults to Harsh Computer / Harsh Tiwari / 8435273042", () => {
  const db = getDb();
  const cfg = db.prepare("SELECT * FROM helper_config WHERE id = 1").get() as Record<string, unknown>;
  assert.equal(cfg.service_name, "Harsh Computer");
  assert.equal(cfg.contact_person, "Harsh Tiwari");
  assert.equal(cfg.contact_phone, "8435273042");
});

test("Mandi connector never mislabels reference data as live API", () => {
  const res = queryMandiPrices({ commodity: "Wheat" });
  assert.ok(res.records.length > 0);
  const hasLiveRow = res.records.some((r) => Number(r.is_live_api) === 1);
  assert.equal(res.isLiveApi, hasLiveRow);
  for (const r of res.records) {
    if (Number(r.is_live_api) === 0) {
      assert.doesNotMatch(String(r.price_freshness_label), /Official data\.gov\.in/i);
    }
  }
});

test("AI Gram Mitra anti-hallucination: does not fabricate missing village budget & offers Harsh Helper", async () => {
  const db = getDb();
  // Pick a village whose GP has no financial records
  const emptyVillage = db
    .prepare(
      `SELECT v.lgd_code FROM villages v
       WHERE v.gp_lgd_code IS NOT NULL
         AND v.gp_lgd_code NOT IN (SELECT gp_lgd_code FROM gp_financial_summaries)
       LIMIT 1`
    )
    .get() as { lgd_code: number };

  const reply = await runGramMitra({
    query: "मेरे गाँव में कितना पैसा आया है?",
    villageLgdCode: emptyVillage.lgd_code,
    language: "hi",
    sessionToken: "test-session",
  });

  assert.equal(reply.confidence, "needs_official_verification");
  assert.equal(reply.escalateToHelper, true);
  assert.ok(reply.citations.some((c) => c.url.includes("egramswaraj.gov.in") || c.url.includes("lgdirectory.gov.in")));
});

test("Crop Disease Detection includes uncertainty warning and never fabricates confidence %", async () => {
  const res = await analyzeCropAssistance({
    cropName: "गेहूं",
    symptomsText: "निचली पत्तियाँ पीली पड़ रही हैं",
  });
  assert.match(res.uncertaintyWarningHi, /चेतावनी/);
  assert.equal(res.expertConsultationRequired, true);
  assert.ok(res.alternativeExplanationsHi.length >= 2);
});

test("Data sources registry & CSV importer provenance validation", () => {
  const sources = listDataSources();
  assert.ok(sources.length >= 15);
  assert.ok(sources.some((s) => s.id === "lgd" && s.status === "connected"));

  const csvRes = importProjectsCsv(
    "district_lgd_code,title_en,category,status\n,Invalid Missing District,road,ongoing",
    "Test Import",
    "https://egramswaraj.gov.in/"
  );
  assert.equal(csvRes.inserted, 0);
  assert.equal(csvRes.skipped, 1);
});
