#!/usr/bin/env python3
"""
Exports verified MP LGD districts, blocks, GPs, villages, schemes,
Kisan Seva services, Harsh Helper config, and reference mandi prices
into compact per-district JSON files in pages-data/ for GitHub Pages static mode.
"""

import json
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "db" / "smartgram.db"
OUT_DIR = ROOT / "pages-data"


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row

    districts = [
        dict(r)
        for r in conn.execute(
            "SELECT lgd_code, name_en, name_hi, slug, latitude, longitude FROM districts ORDER BY name_en"
        ).fetchall()
    ]
    (OUT_DIR / "districts.json").write_text(
        json.dumps(districts, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # Export per-district hierarchical JSONs so all 57,502 MP villages load quickly on demand
    for d in districts:
        dcode = d["lgd_code"]
        blocks = [
            dict(r)
            for r in conn.execute(
                "SELECT lgd_code, name_en, name_hi FROM blocks WHERE district_lgd_code = ? ORDER BY name_en",
                (dcode,),
            ).fetchall()
        ]
        gps = [
            dict(r)
            for r in conn.execute(
                "SELECT lgd_code, block_lgd_code, name_en, name_hi FROM gram_panchayats WHERE district_lgd_code = ? ORDER BY name_en",
                (dcode,),
            ).fetchall()
        ]
        villages = [
            [
                r["lgd_code"],
                r["name_en"],
                r["name_hi"],
                r["block_lgd_code"],
                r["gp_lgd_code"],
                r["pincode"],
                r["latitude"],
                r["longitude"],
            ]
            for r in conn.execute(
                """
                SELECT lgd_code, name_en, name_hi, block_lgd_code, gp_lgd_code, pincode, latitude, longitude
                FROM villages WHERE district_lgd_code = ? ORDER BY name_en
                """,
                (dcode,),
            ).fetchall()
        ]
        payload = {"district": d, "blocks": blocks, "gps": gps, "villages": villages}
        (OUT_DIR / f"d_{dcode}.json").write_text(
            json.dumps(payload, ensure_ascii=False, separators=(",", ":")),
            encoding="utf-8",
        )

    schemes = [
        {
            **dict(r),
            "required_docs": json.loads(r["required_docs_json"] or "[]"),
            "eligibility": json.loads(r["eligibility_json"] or "{}"),
        }
        for r in conn.execute(
            "SELECT id, name_en, name_hi, category, level, description_hi, benefits_hi, application_process_hi, official_url, required_docs_json, eligibility_json, latest_announcement_hi FROM schemes ORDER BY level, name_en"
        ).fetchall()
    ]
    kisan_services = [
        {
            **dict(r),
            "steps_hi": json.loads(r["steps_hi_json"] or "[]"),
            "required_docs": json.loads(r["required_docs_json"] or "[]"),
        }
        for r in conn.execute(
            "SELECT id, name_en, name_hi, category, description_hi, steps_hi_json, required_docs_json, official_url, disclaimer_hi, helper_fee_note FROM kisan_services ORDER BY category, id"
        ).fetchall()
    ]
    helper_row = dict(conn.execute("SELECT * FROM helper_config WHERE id = 1").fetchone())
    helper = {
        "service_name": helper_row["service_name"],
        "contact_person": helper_row["contact_person"],
        "contact_phone": helper_row["contact_phone"],
        "whatsapp_phone": helper_row["whatsapp_phone"],
        "working_hours": helper_row["working_hours"],
        "disclaimer_hi": helper_row["disclaimer_hi"],
        "services": json.loads(helper_row["services_json"] or "[]"),
        "fee_schedule": json.loads(helper_row["fee_schedule_json"] or "[]"),
    }
    mandis = [
        dict(r)
        for r in conn.execute(
            """
            SELECT district_name, mandi_name, mandi_contact, commodity_en, commodity_hi,
                   min_price, max_price, modal_price, reported_date, is_live_api
            FROM mandi_prices
            ORDER BY is_live_api DESC, reported_date DESC LIMIT 60
            """
        ).fetchall()
    ]

    (OUT_DIR / "catalog.json").write_text(
        json.dumps(
            {
                "counts": {
                    "districts": len(districts),
                    "villages": conn.execute("SELECT COUNT(*) FROM villages").fetchone()[0],
                    "gps": conn.execute("SELECT COUNT(*) FROM gram_panchayats").fetchone()[0],
                    "blocks": conn.execute("SELECT COUNT(*) FROM blocks").fetchone()[0],
                },
                "schemes": schemes,
                "kisan_services": kisan_services,
                "helper": helper,
                "mandis": mandis,
            },
            ensure_ascii=False,
            separators=(",", ":"),
        ),
        encoding="utf-8",
    )
    conn.close()
    print(f"Exported {len(districts)} districts + catalog.json to {OUT_DIR}")


if __name__ == "__main__":
    main()
