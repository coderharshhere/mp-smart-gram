"""
MP Smart Gram – Scalable Statewide Government Data Ingestion Pipeline
Replaces manual one-by-one Panchayat CSV uploads with automated statewide
connectors, incremental daily sync, retries, rate-limiting, deduplication,
bulk ZIP/CSV fallback, and formal API Access Request workflows.
"""

from __future__ import annotations

import csv
import io
import json
import os
import sqlite3
import time
import zipfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import requests
from bs4 import BeautifulSoup

ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.environ.get("SQLITE_DB_PATH", ROOT_DIR / "db" / "smartgram.db"))
MIGRATION_PATH = ROOT_DIR / "db" / "migrations" / "001_init_sqlite.sql"

OFFICIAL_API_ACCESS_CONTACTS = {
    "mp_panchayat_darpan": {
        "agency": "Panchayat and Rural Development Department, Govt. of Madhya Pradesh / NIC MP",
        "contact_person": "V K Tripathi (Deputy Director, Panchayat & Rural Development)",
        "email": "epanchayat@mp.gov.in",
        "phone": "9425921500",
        "reference_url": "https://negd.gov.in/isl/Directory/statedata/337",
        "portal_url": "https://mppanchayatdarpan.gov.in/",
        "reason": "Panchayat Darpan internal Web APIs (Darpan API) require departmental & NIC authorization and TLS/token onboarding.",
    },
    "egramswaraj": {
        "agency": "Ministry of Panchayati Raj (MoPR), Govt. of India / NIC",
        "contact_person": "eGramSwaraj Technical Helpdesk / State Nodal Officer MP",
        "email": "egramswaraj@gov.in",
        "phone": "011-23389904",
        "reference_url": "https://egramswaraj.gov.in/",
        "portal_url": "https://egramswaraj.gov.in/",
        "reason": "eGramSwaraj exposes interactive reports via session/CAPTCHA forms; bulk API access requires MoPR partner authorization.",
    },
    "mgnrega": {
        "agency": "Ministry of Rural Development (MoRD), Govt. of India",
        "contact_person": "NREGA State MIS Cell, Madhya Pradesh",
        "email": "helpdesk-nrega@nic.in",
        "phone": "1800-345-2244",
        "reference_url": "https://nrega.nic.in/",
        "portal_url": "https://nrega.nic.in/",
        "reason": "MGNREGA public MIS endpoints throttle automated scrapers (HTTP 503); bulk ingestion requires authorized OGD/MoRD API feed.",
    },
    "data_gov_in": {
        "agency": "Open Government Data (OGD) Platform India (NIC / MeitY)",
        "contact_person": "OGD Developer Registration",
        "email": "ogd-support@nic.in",
        "phone": "N/A (Self-service portal)",
        "reference_url": "https://data.gov.in/",
        "portal_url": "https://data.gov.in/",
        "reason": "Requires free developer registration to obtain DATA_GOV_API_KEY and dataset resource IDs.",
    },
}


def _get_conn() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    if MIGRATION_PATH.exists():
        conn.executescript(MIGRATION_PATH.read_text(encoding="utf-8"))
    return conn


def _request_with_retry(
    url: str,
    headers: dict[str, str] | None = None,
    timeout: int = 15,
    retries: int = 2,
    rate_sleep: float = 0.25,
) -> requests.Response:
    last_exc: Exception | None = None
    merged_headers = {"User-Agent": "MPSmartGram-GovSync/2.0 (HarshComputer)", **(headers or {})}
    for attempt in range(retries + 1):
        try:
            time.sleep(rate_sleep)
            resp = requests.get(url, headers=merged_headers, timeout=timeout)
            resp.raise_for_status()
            return resp
        except Exception as exc:
            last_exc = exc
            if attempt < retries:
                time.sleep(0.8 * (attempt + 1))
    raise last_exc or RuntimeError(f"Failed to fetch {url}")


def _sync_negd_isl_mp(conn: sqlite3.Connection) -> dict[str, Any]:
    """
    Collects verified public Madhya Pradesh digital governance metadata
    from NeGD India Stack Local (statedata/337 and statewisedata/21).
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    fetched = 0
    upserted = 0
    errors: list[str] = []

    try:
        r337 = _request_with_retry("https://negd.gov.in/isl/Directory/statedata/337", timeout=15)
        soup = BeautifulSoup(r337.text, "html.parser")
        text_337 = " ".join(soup.get_text(" ").split())
        fetched += 1
        has_darpan = "PANCHAYAT DARPAN" in text_337.upper()
        has_contact = "epanchayat@mp.gov.in" in text_337.lower()

        conn.execute(
            """
            INSERT INTO data_sources (
              id, name, name_hi, category, official_url, integration_mode, status,
              description, limitation_note, last_synced_at, records_count
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET
              status=excluded.status, limitation_note=excluded.limitation_note,
              last_synced_at=excluded.last_synced_at, records_count=excluded.records_count
            """,
            (
                "negd_isl_mp",
                "NeGD India Stack Local (MP State Directory)",
                "NeGD इंडिया स्टैक लोकल (म.प्र. निर्देशिका)",
                "Government API & Solution Directory",
                "https://negd.gov.in/isl/Directory/statedata/337",
                "public_api",
                "connected",
                "Verified state digital governance directory & MP Panchayat Darpan official contact registry.",
                f"Verified Panchayat Darpan entry={has_darpan}, official contact epanchayat@mp.gov.in={has_contact}.",
                now_iso,
                1,
            ),
        )
        upserted += 1

        # Also check statewisedata/21 count of MP solutions
        try:
            r21 = _request_with_retry("https://negd.gov.in/isl/Home/statewisedata/21", timeout=15)
            s21 = BeautifulSoup(r21.text, "html.parser")
            cards = s21.select("a[href*='statedata']")
            fetched += len(cards)
            conn.execute(
                "UPDATE data_sources SET records_count = ? WHERE id = 'negd_isl_mp'",
                (max(1, len(cards)),),
            )
        except Exception as sub_err:
            errors.append(f"statewisedata/21: {sub_err}")

        conn.execute(
            """
            INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
            VALUES ('negd_isl_mp', 'success', ?, ?, ?, 'govt_pipeline', datetime('now'))
            """,
            (fetched, upserted, f"Synced NeGD India Stack Local MP registry ({fetched} entries checked)."),
        )
        conn.commit()
    except Exception as exc:
        errors.append(str(exc))
        conn.execute(
            """
            INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
            VALUES ('negd_isl_mp', 'failed', ?, ?, ?, 'govt_pipeline', datetime('now'))
            """,
            (fetched, upserted, str(exc)),
        )
        conn.commit()

    return {"source": "negd_isl_mp", "fetched": fetched, "upserted": upserted, "errors": errors}


def _sync_lgd_incremental_and_nofn(conn: sqlite3.Connection) -> dict[str, Any]:
    """
    Checks LGD open-data metadata for updates and ingests NOFN/BharatNet
    public Gram Panchayat broadband connectivity assets across MP.
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    meta_url = os.environ.get("LGD_METADATA_URL", "https://ramseraph.github.io/opendata/lgd/data/metadata.json")
    fetched = 0
    upserted = 0
    skipped_dup = 0
    errors: list[str] = []

    try:
        meta = _request_with_retry(meta_url, timeout=20).json()
        nofn_info = meta.get("datasets", {}).get("nofn_panchayats", {}).get("daily")
        if nofn_info and nofn_info.get("file", {}).get("url"):
            import pandas as pd
            import pyarrow.parquet as pq

            cache_file = ROOT_DIR / "data_cache" / "lgd" / "nofn_panchayats.parquet"
            cache_file.parent.mkdir(parents=True, exist_ok=True)
            if not cache_file.exists():
                resp = _request_with_retry(nofn_info["file"]["url"], timeout=60)
                cache_file.write_bytes(resp.content)
            df = pq.read_table(cache_file).to_pandas()
            if "state_code" in df.columns:
                mp_nofn = df[df["state_code"].astype(str) == "23"]
            elif "state_name" in df.columns:
                mp_nofn = df[df["state_name"].astype(str).str.upper() == "MADHYA PRADESH"]
            else:
                mp_nofn = df.iloc[0:0]

            fetched = len(mp_nofn)
            valid_gps = {r[0]: r[1] for r in conn.execute("SELECT lgd_code, district_lgd_code FROM gram_panchayats").fetchall()}
            for _, row in mp_nofn.iterrows():
                gp_raw = row.get("local_body_code") or row.get("gp_code")
                try:
                    gp_code = int(float(str(gp_raw)))
                except Exception:
                    continue
                d_code = valid_gps.get(gp_code)
                if not d_code:
                    continue
                gov_id = f"NOFN-GP-{gp_code}"
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO public_assets (
                      gp_lgd_code, district_lgd_code, asset_name_en, asset_name_hi,
                      asset_type, scheme_name, financial_year, source_org, source_url,
                      gov_record_id, verification_status, last_synced_at
                    ) VALUES (?, ?, ?, ?, 'broadband_nofn', 'BharatNet / NOFN', '2025-26',
                      'LGD / BharatNet Open Data', 'https://lgdirectory.gov.in/', ?, 'official_sync', ?)
                    """,
                    (
                        gp_code,
                        d_code,
                        f"BharatNet Optical Fiber Point – GP {gp_code}",
                        f"भारतनेट ऑप्टिकल फाइबर ग्राम पंचायत केंद्र – {gp_code}",
                        gov_id,
                        now_iso,
                    ),
                )
                if cur.rowcount > 0:
                    upserted += 1
                else:
                    skipped_dup += 1

        # Refresh LGD record count
        v_count = conn.execute("SELECT COUNT(*) FROM villages").fetchone()[0]
        conn.execute(
            "UPDATE data_sources SET status='connected', last_synced_at=?, records_count=? WHERE id='lgd'",
            (now_iso, v_count),
        )
        conn.execute(
            """
            INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
            VALUES ('lgd', 'success', ?, ?, ?, 'govt_pipeline', datetime('now'))
            """,
            (fetched or v_count, upserted, f"LGD verified ({v_count} MP villages) + BharatNet GP assets ({upserted} new, {skipped_dup} existing)."),
        )
        conn.commit()
    except Exception as exc:
        errors.append(str(exc))

    return {"source": "lgd", "fetched": fetched, "upserted": upserted, "skipped_dup": skipped_dup, "errors": errors}


def _sync_data_gov_in(conn: sqlite3.Connection, override_api_key: str | None = None) -> dict[str, Any]:
    """
    Paginated statewide ingestion from Government of India Open Data API (data.gov.in).
    Supports AGMARKNET mandi prices plus configurable MP rural resource IDs.
    """
    api_key = (override_api_key or os.environ.get("DATA_GOV_API_KEY") or "").strip()
    now_iso = datetime.now(timezone.utc).isoformat()
    if not api_key:
        conn.execute(
            "UPDATE data_sources SET status='requires_credentials', last_error='DATA_GOV_API_KEY missing' WHERE id='agmarknet'"
        )
        conn.commit()
        return {
            "source": "data_gov_in",
            "status": "requires_credentials",
            "fetched": 0,
            "upserted": 0,
            "errors": ["DATA_GOV_API_KEY not configured (register free at https://data.gov.in/)"],
        }

    mandi_rid = os.environ.get("DATA_GOV_MANDI_RESOURCE_ID", "9ef84268-d588-465a-a308-a864a43d0070")
    fetched = 0
    upserted = 0
    errors: list[str] = []

    try:
        offset = 0
        limit = 200
        while offset < 1000:
            url = (
                f"https://api.data.gov.in/resource/{mandi_rid}"
                f"?api-key={api_key}&format=json&limit={limit}&offset={offset}&filters[state]=Madhya%20Pradesh"
            )
            payload = _request_with_retry(url, timeout=20).json()
            records = payload.get("records") or []
            if not records:
                break
            fetched += len(records)
            for r in records:
                try:
                    mod_p = float(r.get("modal_price") or 0)
                    if mod_p <= 0:
                        continue
                    min_p = float(r.get("min_price") or mod_p)
                    max_p = float(r.get("max_price") or mod_p)
                except Exception:
                    continue
                conn.execute(
                    """
                    INSERT INTO mandi_prices (
                      district_name, mandi_name, commodity_en, commodity_hi, variety,
                      min_price, max_price, modal_price, reported_date, is_live_api,
                      price_freshness_label, source_org, source_url, last_synced_at,
                      verification_status, data_availability_status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 'Official data.gov.in AGMARKNET API',
                      'AGMARKNET / Data.gov.in', 'https://data.gov.in/', ?, 'verified', 'live_synced')
                    """,
                    (
                        str(r.get("district") or "Madhya Pradesh"),
                        str(r.get("market") or "MP Mandi"),
                        str(r.get("commodity") or "Commodity"),
                        str(r.get("commodity") or "फसल"),
                        str(r.get("variety") or "FAQ"),
                        min_p,
                        max_p,
                        mod_p,
                        str(r.get("arrival_date") or now_iso[:10]),
                        now_iso,
                    ),
                )
                upserted += 1
            if len(records) < limit:
                break
            offset += limit

        conn.execute(
            "UPDATE data_sources SET status='connected', last_synced_at=?, records_count=?, last_error=NULL WHERE id='agmarknet'",
            (now_iso, upserted),
        )
        conn.execute(
            """
            INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
            VALUES ('agmarknet', 'success', ?, ?, ?, 'govt_pipeline', datetime('now'))
            """,
            (fetched, upserted, f"Statewide data.gov.in AGMARKNET MP sync: {upserted} records."),
        )
        conn.commit()
        return {"source": "data_gov_in", "status": "connected", "fetched": fetched, "upserted": upserted, "errors": errors}
    except Exception as exc:
        errors.append(str(exc))
        conn.execute("UPDATE data_sources SET last_error=? WHERE id='agmarknet'", (str(exc),))
        conn.commit()
        return {"source": "data_gov_in", "status": "failed", "fetched": fetched, "upserted": upserted, "errors": errors}


def _check_authorized_departmental_sources(conn: sqlite3.Connection) -> list[dict[str, Any]]:
    """
    Checks authorized departmental APIs (MP Panchayat Darpan, eGramSwaraj, MGNREGA).
    If authorized endpoint credentials are configured, pulls normalized data.
    Otherwise marks `requires_gov_auth` cleanly without bypassing CAPTCHA/TLS/auth.
    """
    specs = [
        ("mp_panchayat_darpan", "DARPAN_API_URL", "DARPAN_API_TOKEN", "https://mppanchayatdarpan.gov.in/"),
        ("egramswaraj", "EGRAMSWARAJ_API_URL", "EGRAMSWARAJ_API_TOKEN", "https://egramswaraj.gov.in/"),
        ("mgnrega", "NREGA_API_URL", "NREGA_API_TOKEN", "https://nrega.nic.in/"),
    ]
    results: list[dict[str, Any]] = []
    for src_id, url_env, tok_env, official_url in specs:
        ep_url = os.environ.get(url_env, "").strip()
        ep_tok = os.environ.get(tok_env, "").strip()
        if ep_url and ep_tok:
            try:
                resp = _request_with_retry(ep_url, headers={"Authorization": f"Bearer {ep_tok}"}, timeout=20)
                payload = resp.json()
                rows = payload if isinstance(payload, list) else payload.get("records", [])
                upserted = 0
                skipped_dup = 0
                for item in rows:
                    gov_id = str(item.get("gov_record_id") or item.get("work_code") or "")
                    d_code = int(item.get("district_lgd_code") or 0)
                    if not gov_id or not d_code:
                        continue
                    cur = conn.execute(
                        """
                        INSERT OR IGNORE INTO development_projects (
                          gp_lgd_code, village_lgd_code, district_lgd_code,
                          title_en, title_hi, category, scheme_name, financial_year,
                          sanctioned_amount, released_amount, expenditure_amount,
                          physical_progress_pct, status, implementation_agency,
                          source_org, source_url, last_synced_at, gov_record_id,
                          verification_status, data_availability_status
                        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), ?, 'official_api', 'live_synced')
                        """,
                        (
                            item.get("gp_lgd_code"),
                            item.get("village_lgd_code"),
                            d_code,
                            item.get("title_en") or gov_id,
                            item.get("title_hi") or item.get("title_en") or gov_id,
                            item.get("category") or "rural_works",
                            item.get("scheme_name") or src_id,
                            item.get("financial_year") or "2025-26",
                            item.get("sanctioned_amount"),
                            item.get("released_amount"),
                            item.get("expenditure_amount"),
                            item.get("physical_progress_pct"),
                            item.get("status") or "ongoing",
                            item.get("implementation_agency") or "Gram Panchayat",
                            src_id,
                            official_url,
                            gov_id,
                        ),
                    )
                    if cur.rowcount > 0:
                        upserted += 1
                    else:
                        skipped_dup += 1
                conn.execute(
                    "UPDATE data_sources SET status='connected', last_synced_at=datetime('now'), records_count=? WHERE id=?",
                    (upserted, src_id),
                )
                conn.commit()
                results.append({"source": src_id, "status": "connected", "fetched": len(rows), "upserted": upserted, "skipped_dup": skipped_dup})
                continue
            except Exception as exc:
                results.append({"source": src_id, "status": "failed", "fetched": 0, "upserted": 0, "errors": [str(exc)]})
                continue

        # Not authorized yet -> mark honest authorization state + official portal contact
        contact_info = OFFICIAL_API_ACCESS_CONTACTS.get(src_id, {})
        conn.execute(
            "UPDATE data_sources SET status='requires_gov_auth', last_error=? WHERE id=?",
            (contact_info.get("reason", "Requires official departmental API authorization."), src_id),
        )
        conn.execute(
            """
            INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
            VALUES (?, 'skipped', 0, 0, ?, 'govt_pipeline', datetime('now'))
            """,
            (src_id, f"Authorization required ({contact_info.get('email', 'official portal')}). Bulk statewide CSV/ZIP import remains available."),
        )
        conn.commit()
        results.append(
            {
                "source": src_id,
                "status": "requires_authorization",
                "fetched": 0,
                "upserted": 0,
                "access_contact": contact_info,
            }
        )
    return results


def compute_mp_coverage(conn: sqlite3.Connection) -> dict[str, Any]:
    row = conn.execute(
        """
        SELECT
          (SELECT COUNT(*) FROM districts) AS total_districts,
          (SELECT COUNT(*) FROM gram_panchayats) AS total_gps,
          (SELECT COUNT(*) FROM villages) AS total_villages,
          (SELECT COUNT(DISTINCT district_lgd_code) FROM development_projects) AS districts_with_projects,
          (SELECT COUNT(DISTINCT gp_lgd_code) FROM development_projects WHERE gp_lgd_code IS NOT NULL) AS gps_with_projects,
          (SELECT COUNT(DISTINCT gp_lgd_code) FROM gp_financial_summaries) AS gps_with_finance,
          (SELECT COUNT(DISTINCT gp_lgd_code) FROM public_assets WHERE gp_lgd_code IS NOT NULL) AS gps_with_assets,
          (SELECT COUNT(*) FROM satellite_observations) AS cached_satellite_scenes
        """
    ).fetchone()
    d = dict(row)
    total_gps = max(1, d["total_gps"])
    d["gp_assets_coverage_pct"] = round((d["gps_with_assets"] / total_gps) * 100.0, 2)
    d["gp_finance_coverage_pct"] = round((d["gps_with_finance"] / total_gps) * 100.0, 2)
    return d


def run_sync_all_mp(triggered_by: str = "admin", data_gov_api_key: str | None = None) -> dict[str, Any]:
    conn = _get_conn()
    cur = conn.execute(
        "INSERT INTO govt_sync_jobs (job_type, status, total_sources, triggered_by) VALUES ('sync_all_mp', 'running', 6, ?)",
        (triggered_by,),
    )
    job_id = cur.lastrowid
    conn.commit()

    details: list[dict[str, Any]] = []
    details.append(_sync_lgd_incremental_and_nofn(conn))
    details.append(_sync_negd_isl_mp(conn))
    details.append(_sync_data_gov_in(conn, override_api_key=data_gov_api_key))
    details.extend(_check_authorized_departmental_sources(conn))

    fetched = sum(int(d.get("fetched") or 0) for d in details)
    upserted = sum(int(d.get("upserted") or 0) for d in details)
    skipped_dup = sum(int(d.get("skipped_dup") or 0) for d in details)
    failed = sum(1 for d in details if d.get("status") == "failed" or (d.get("errors") and d.get("status") != "requires_credentials"))
    errors = [f"{d['source']}: {'; '.join(d['errors'])}" for d in details if d.get("errors")]

    coverage = compute_mp_coverage(conn)
    status = "success" if failed == 0 else ("partial" if upserted > 0 or fetched > 0 else "failed")

    conn.execute(
        """
        UPDATE govt_sync_jobs SET
          status=?, completed_sources=?, records_fetched=?, records_upserted=?,
          records_skipped_dup=?, failed_requests=?, coverage_json=?, error_log=?, finished_at=datetime('now')
        WHERE id=?
        """,
        (status, len(details), fetched, upserted, skipped_dup, failed, json.dumps(coverage), "\n".join(errors), job_id),
    )
    conn.commit()
    conn.close()

    return {
        "ok": True,
        "job_id": job_id,
        "status": status,
        "records_fetched": fetched,
        "records_upserted": upserted,
        "records_skipped_dup": skipped_dup,
        "failed_requests": failed,
        "coverage": coverage,
        "details": details,
        "errors": errors,
    }


def bulk_import_statewide_bytes(
    filename: str,
    raw_bytes: bytes,
    source_org: str = "Official Statewide Bulk Import",
    source_url: str = "https://egramswaraj.gov.in/",
) -> dict[str, Any]:
    """
    Fallback statewide bulk CSV or ZIP importer replacing individual Panchayat CSV uploads.
    Supports mixed statewide records (projects, gp_financials, public_assets) with deduplication.
    """
    conn = _get_conn()
    now_iso = datetime.now(timezone.utc).isoformat()
    csv_files: list[tuple[str, str]] = []

    if filename.lower().endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(raw_bytes)) as zf:
            for name in zf.namelist():
                if name.lower().endswith(".csv") and not name.startswith("__MACOSX"):
                    csv_files.append((name, zf.read(name).decode("utf-8", errors="replace")))
    else:
        csv_files.append((filename, raw_bytes.decode("utf-8", errors="replace")))

    inserted = 0
    skipped_dup = 0
    errors: list[str] = []

    for fname, text in csv_files:
        reader = csv.DictReader(io.StringIO(text))
        for idx, row in enumerate(reader, start=2):
            norm = {str(k).strip().lower(): (v or "").strip() for k, v in row.items() if k}
            try:
                d_code = int(float(norm.get("district_lgd_code") or 0))
            except Exception:
                d_code = 0
            if not d_code:
                errors.append(f"{fname} row {idx}: missing district_lgd_code")
                continue

            gp_code = int(float(norm["gp_lgd_code"])) if norm.get("gp_lgd_code") else None
            v_code = int(float(norm["village_lgd_code"])) if norm.get("village_lgd_code") else None
            fy = norm.get("financial_year") or "2025-26"
            gov_id = norm.get("gov_record_id") or f"{fname}-{idx}"

            # Route by record schema: financial summary vs public asset vs project
            if "funds_received" in norm or "total_expenditure" in norm:
                if not gp_code:
                    errors.append(f"{fname} row {idx}: financial row requires gp_lgd_code")
                    continue
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO gp_financial_summaries (
                      gp_lgd_code, financial_year, scheme_name, funds_received,
                      sanctioned_budget, total_expenditure, available_balance,
                      source_org, source_url, last_synced_at, gov_record_id,
                      verification_status, data_availability_status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'statewide_bulk_import', 'csv_imported')
                    """,
                    (
                        gp_code,
                        fy,
                        norm.get("scheme_name") or "GPDP / eGramSwaraj",
                        float(norm["funds_received"]) if norm.get("funds_received") else None,
                        float(norm["sanctioned_budget"]) if norm.get("sanctioned_budget") else None,
                        float(norm["total_expenditure"]) if norm.get("total_expenditure") else None,
                        float(norm["available_balance"]) if norm.get("available_balance") else None,
                        source_org,
                        source_url,
                        now_iso,
                        gov_id,
                    ),
                )
            elif "asset_name_en" in norm or "asset_type" in norm:
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO public_assets (
                      gp_lgd_code, village_lgd_code, district_lgd_code,
                      asset_name_en, asset_name_hi, asset_type, scheme_name, financial_year,
                      estimated_cost, actual_expenditure, source_org, source_url,
                      gov_record_id, verification_status, last_synced_at
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'statewide_bulk_import', ?)
                    """,
                    (
                        gp_code,
                        v_code,
                        d_code,
                        norm.get("asset_name_en") or "Public Asset",
                        norm.get("asset_name_hi") or norm.get("asset_name_en"),
                        norm.get("asset_type") or "infrastructure",
                        norm.get("scheme_name") or "MGNREGA / GPDP",
                        fy,
                        float(norm["estimated_cost"]) if norm.get("estimated_cost") else None,
                        float(norm["actual_expenditure"]) if norm.get("actual_expenditure") else None,
                        source_org,
                        source_url,
                        gov_id,
                        now_iso,
                    ),
                )
            else:
                title_en = norm.get("title_en") or norm.get("work_name") or ""
                if not title_en:
                    errors.append(f"{fname} row {idx}: missing title_en")
                    continue
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO development_projects (
                      gp_lgd_code, village_lgd_code, district_lgd_code,
                      title_en, title_hi, category, scheme_name, financial_year,
                      sanctioned_amount, released_amount, expenditure_amount,
                      physical_progress_pct, status, implementation_agency,
                      source_org, source_url, last_synced_at, gov_record_id,
                      verification_status, data_availability_status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'statewide_bulk_import', 'csv_imported')
                    """,
                    (
                        gp_code,
                        v_code,
                        d_code,
                        title_en,
                        norm.get("title_hi") or title_en,
                        norm.get("category") or "road",
                        norm.get("scheme_name") or "eGramSwaraj / MGNREGA",
                        fy,
                        float(norm["sanctioned_amount"]) if norm.get("sanctioned_amount") else None,
                        float(norm["released_amount"]) if norm.get("released_amount") else None,
                        float(norm["expenditure_amount"]) if norm.get("expenditure_amount") else None,
                        float(norm["physical_progress_pct"]) if norm.get("physical_progress_pct") else None,
                        norm.get("status") or "ongoing",
                        norm.get("implementation_agency") or "Gram Panchayat",
                        source_org,
                        source_url,
                        now_iso,
                        gov_id,
                    ),
                )

            if cur.rowcount > 0:
                inserted += 1
            else:
                skipped_dup += 1

    conn.execute(
        """
        INSERT INTO govt_sync_jobs (
          job_type, status, total_sources, completed_sources,
          records_fetched, records_upserted, records_skipped_dup, failed_requests,
          error_log, triggered_by, finished_at
        ) VALUES ('bulk_zip', ?, 1, 1, ?, ?, ?, ?, ?, 'admin_bulk_upload', datetime('now'))
        """,
        (
            "success" if not errors else "partial",
            inserted + skipped_dup + len(errors),
            inserted,
            skipped_dup,
            len(errors),
            "\n".join(errors[:20]),
        ),
    )
    conn.commit()
    conn.close()
    return {
        "ok": True,
        "files_processed": [f[0] for f in csv_files],
        "inserted": inserted,
        "skipped_duplicates": skipped_dup,
        "errors": errors[:20],
    }
