#!/usr/bin/env python3
"""
MP Smart Gram – LGD Official Open-Data Synchronizer
Downloads official Local Government Directory (LGD) Parquet snapshots
for Madhya Pradesh (State Code 23) and populates SQLite + FTS5 index.
"""

import io
import json
import os
import re
import sqlite3
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import pandas as pd
import pyarrow.parquet as pq

METADATA_URL = os.environ.get(
    "LGD_METADATA_URL",
    "https://ramseraph.github.io/opendata/lgd/data/metadata.json",
)
ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.environ.get("SQLITE_DB_PATH", ROOT_DIR / "db" / "smartgram.db"))
MIGRATION_PATH = ROOT_DIR / "db" / "migrations" / "001_init_sqlite.sql"
CACHE_DIR = ROOT_DIR / "data_cache" / "lgd"

# Verified district headquarters coordinates for Madhya Pradesh districts
MP_DISTRICT_COORDS = {
    "AGAR-MALWA": (23.7117, 76.0150),
    "ALIRAJPUR": (22.3033, 74.3567),
    "ANUPPUR": (23.1047, 81.6897),
    "ASHOKNAGAR": (24.5775, 77.7289),
    "BALAGHAT": (21.8047, 80.1847),
    "BARWANI": (22.0333, 74.9000),
    "BETUL": (21.9014, 77.8961),
    "BHIND": (26.5645, 78.7873),
    "BHOPAL": (23.2599, 77.4126),
    "BURHANPUR": (21.3145, 76.2180),
    "CHHATARPUR": (24.9178, 79.5910),
    "CHHINDWARA": (22.0574, 78.9382),
    "DAMOH": (23.8323, 79.4420),
    "DATIA": (25.6653, 78.4609),
    "DEWAS": (22.9676, 76.0534),
    "DHAR": (22.6013, 75.3025),
    "DINDORI": (22.9429, 81.0772),
    "EAST NIMAR": (21.8257, 76.3526),
    "KHANDWA": (21.8257, 76.3526),
    "GUNA": (24.6473, 77.3118),
    "GWALIOR": (26.2183, 78.1828),
    "HARDA": (22.3442, 77.0890),
    "NARMADAPURAM": (22.7470, 77.7270),
    "HOSHANGABAD": (22.7470, 77.7270),
    "INDORE": (22.7196, 75.8577),
    "JABALPUR": (23.1815, 79.9864),
    "JHABUA": (22.7676, 74.5909),
    "KATNI": (23.8343, 80.3894),
    "KHARGONE": (21.8245, 75.6102),
    "WEST NIMAR": (21.8245, 75.6102),
    "MANDLA": (22.5986, 80.3711),
    "MANDSAUR": (24.0734, 75.0679),
    "MAUGANJ": (24.6667, 81.8833),
    "MAIHAR": (24.2667, 80.7500),
    "MORENA": (26.4947, 77.9940),
    "NARSINGHPUR": (22.9482, 79.1904),
    "NEEMUCH": (24.4764, 74.8624),
    "NIWARI": (25.3710, 78.8020),
    "PANDHURNA": (21.5944, 78.5236),
    "PANNA": (24.7215, 80.1882),
    "RAISEN": (23.3315, 77.7897),
    "RAJGARH": (24.0056, 76.7270),
    "RATLAM": (23.3315, 75.0367),
    "REWA": (24.5362, 81.3037),
    "SAGAR": (23.8388, 78.7378),
    "SATNA": (24.6005, 80.8322),
    "SEHORE": (23.2032, 77.0844),
    "SEONI": (22.0869, 79.5435),
    "SHAHDOL": (23.2983, 81.3620),
    "SHAJAPUR": (23.4273, 76.2730),
    "SHEOPUR": (25.6695, 76.6975),
    "SHIVPURI": (25.4239, 77.6611),
    "SIDHI": (24.4050, 81.8814),
    "SINGRAULI": (24.1992, 82.6645),
    "TIKAMGARH": (24.7445, 78.8313),
    "UJJAIN": (23.1765, 75.7885),
    "UMARIA": (23.5245, 80.8365),
    "VIDISHA": (23.5251, 77.8081),
}

MP_DISTRICT_HINDI = {
    "AGAR-MALWA": "आगर मालवा",
    "ALIRAJPUR": "अलीराजपुर",
    "ANUPPUR": "अनूपपुर",
    "ASHOKNAGAR": "अशोकनगर",
    "BALAGHAT": "बालाघाट",
    "BARWANI": "बड़वानी",
    "BETUL": "बैतूल",
    "BHIND": "भिंड",
    "BHOPAL": "भोपाल",
    "BURHANPUR": "बुरहानपुर",
    "CHHATARPUR": "छतरपुर",
    "CHHINDWARA": "छिंदवाड़ा",
    "DAMOH": "दमोह",
    "DATIA": "दतिया",
    "DEWAS": "देवास",
    "DHAR": "धार",
    "DINDORI": "डिंडोरी",
    "GUNA": "गुना",
    "GWALIOR": "ग्वालियर",
    "HARDA": "हरदा",
    "NARMADAPURAM": "नर्मदापुरम",
    "INDORE": "इंदौर",
    "JABALPUR": "जबलपुर",
    "JHABUA": "झाबुआ",
    "KATNI": "कटनी",
    "KHANDWA": "खंडवा",
    "EAST NIMAR": "खंडवा (पूर्व निमाड़)",
    "KHARGONE": "खरगोन",
    "WEST NIMAR": "खरगोन (पश्चिम निमाड़)",
    "MAIHAR": "मैहर",
    "MANDLA": "मंडला",
    "MANDSAUR": "मंदसौर",
    "MAUGANJ": "मऊगंज",
    "MORENA": "मुरैना",
    "NARSINGHPUR": "नरसिंहपुर",
    "NEEMUCH": "नीमच",
    "NIWARI": "निवाड़ी",
    "PANDHURNA": "पांढुर्ना",
    "PANNA": "पन्ना",
    "RAISEN": "रायसेन",
    "RAJGARH": "राजगढ़",
    "RATLAM": "रतलाम",
    "REWA": "रीवा",
    "SAGAR": "सागर",
    "SATNA": "सतना",
    "SEHORE": "सीहोर",
    "SEONI": "सिवनी",
    "SHAHDOL": "शहडोल",
    "SHAJAPUR": "शाजापुर",
    "SHEOPUR": "श्योपुर",
    "SHIVPURI": "शिवपुरी",
    "SIDHI": "सीधी",
    "SINGRAULI": "सिंगरौली",
    "TIKAMGARH": "टीकमगढ़",
    "UJJAIN": "उज्जैन",
    "UMARIA": "उमरिया",
    "VIDISHA": "विदिशा",
}


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", (text or "").lower().replace("&", " and ")).strip("-")
    return s or "entity"


def to_int(val):
    try:
        if val is None or pd.isna(val) or str(val).strip() == "":
            return None
        return int(float(str(val).strip()))
    except Exception:
        return None


def download_parquet(url: str, name: str) -> pd.DataFrame:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    local_file = CACHE_DIR / f"{name}.parquet"
    if not local_file.exists():
        print(f"Downloading {name} from {url} ...")
        req = urllib.request.Request(url, headers={"User-Agent": "MPSmartGram/1.0"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            local_file.write_bytes(resp.read())
    else:
        print(f"Using cached {local_file.name}")
    table = pq.read_table(local_file)
    return table.to_pandas()


def main():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    if MIGRATION_PATH.exists():
        conn.executescript(MIGRATION_PATH.read_text(encoding="utf-8"))

    print("Fetching LGD metadata index...")
    req = urllib.request.Request(METADATA_URL, headers={"User-Agent": "MPSmartGram/1.0"})
    with urllib.request.urlopen(req, timeout=25) as resp:
        meta = json.loads(resp.read().decode("utf-8"))

    datasets = meta["datasets"]
    observed_at = datetime.now(timezone.utc).isoformat()
    source_org = "Local Government Directory (LGD)"
    source_url = "https://lgdirectory.gov.in/"

    def get_df(key: str) -> tuple[pd.DataFrame, str]:
        ds = datasets[key]
        info = ds.get("daily") or ds.get("monthly")
        url = info["file"]["url"]
        obs = info.get("observed_on") or observed_at
        return download_parquet(url, key), str(obs)

    states_df, obs_states = get_df("states")
    mp_state = states_df[states_df["state_code"].astype(str) == "23"].iloc[0]

    districts_df, obs_dist = get_df("districts")
    mp_districts = districts_df[districts_df["state_code"].astype(str) == "23"].copy()

    subdistricts_df, _ = get_df("subdistricts")
    mp_tehsils = subdistricts_df[subdistricts_df["state_code"].astype(str) == "23"].copy()

    blocks_df, _ = get_df("blocks")
    mp_blocks = blocks_df[blocks_df["state_code"].astype(str) == "23"].copy()

    pri_df, _ = get_df("pri_local_bodies")
    mp_pri = pri_df[pri_df["state_code"].astype(str) == "23"].copy()

    villages_df, obs_vill = get_df("villages")
    mp_villages = villages_df[villages_df["state_code"].astype(str) == "23"].copy()

    vbb_df, _ = get_df("villages_by_blocks")
    mp_vbb = vbb_df[vbb_df["state_code"].astype(str) == "23"].copy()

    gp_map_df, _ = get_df("gp_mapping")
    mp_gp_map = gp_map_df[gp_map_df["state_code"].astype(str) == "23"].copy()

    pin_df, _ = get_df("pincode_villages")
    mp_pins = pin_df[pin_df["state_code"].astype(str) == "23"].copy()

    print(
        f"MP counts -> districts={len(mp_districts)}, tehsils={len(mp_tehsils)}, "
        f"blocks={len(mp_blocks)}, pri={len(mp_pri)}, villages={len(mp_villages)}"
    )

    cur = conn.cursor()

    # Track previous villages for boundary change detection
    prev_villages = {
        row[0]: (row[1], row[2], row[3])
        for row in cur.execute("SELECT lgd_code, name_en, gp_lgd_code, block_lgd_code FROM villages").fetchall()
    }

    # 1. State
    cur.execute(
        """
        INSERT INTO states (lgd_code, name_en, name_hi, slug, census_2011_code, source_org, source_url, last_synced_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(lgd_code) DO UPDATE SET
          name_en=excluded.name_en, name_hi=excluded.name_hi, last_synced_at=excluded.last_synced_at
        """,
        (
            23,
            str(mp_state["state_name"]).title(),
            str(mp_state.get("state_name_local") or "मध्य प्रदेश"),
            "mp",
            str(mp_state.get("state_census_2011_code") or "23"),
            source_org,
            source_url,
            obs_states,
        ),
    )

    # 2. Districts
    dist_rows = []
    for _, r in mp_districts.iterrows():
        code = to_int(r["district_code"])
        if not code:
            continue
        name_raw = str(r["district_name"]).strip()
        upper = name_raw.upper()
        coords = MP_DISTRICT_COORDS.get(upper, (23.2599, 77.4126))
        name_hi = MP_DISTRICT_HINDI.get(upper)
        dist_rows.append(
            (
                code,
                23,
                name_raw.title(),
                name_hi,
                slugify(name_raw),
                str(r.get("district_census_2011_code") or ""),
                coords[0],
                coords[1],
                source_org,
                source_url,
                obs_dist,
                str(code),
            )
        )
    cur.executemany(
        """
        INSERT INTO districts (
          lgd_code, state_lgd_code, name_en, name_hi, slug, census_2011_code,
          latitude, longitude, source_org, source_url, last_synced_at, gov_record_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(lgd_code) DO UPDATE SET
          name_en=excluded.name_en, name_hi=excluded.name_hi, slug=excluded.slug,
          latitude=excluded.latitude, longitude=excluded.longitude, last_synced_at=excluded.last_synced_at
        """,
        dist_rows,
    )

    # 3. Tehsils (Subdistricts)
    tehsil_rows = []
    for _, r in mp_tehsils.iterrows():
        code = to_int(r["subdistrict_code"])
        dcode = to_int(r["district_code"])
        if not code or not dcode:
            continue
        name_raw = str(r["subdistrict_name"]).strip()
        tehsil_rows.append(
            (
                code,
                dcode,
                name_raw.title(),
                None,
                slugify(name_raw),
                str(r.get("subdistrict_census_2011_code") or ""),
                source_org,
                source_url,
                obs_dist,
                str(code),
            )
        )
    cur.executemany(
        """
        INSERT INTO tehsils (
          lgd_code, district_lgd_code, name_en, name_hi, slug, census_2011_code,
          source_org, source_url, last_synced_at, gov_record_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(lgd_code) DO UPDATE SET
          name_en=excluded.name_en, district_lgd_code=excluded.district_lgd_code, last_synced_at=excluded.last_synced_at
        """,
        tehsil_rows,
    )

    # Map Janpad Panchayat local bodies
    janpad_by_name = {}
    pri_lookup = {}
    for _, r in mp_pri.iterrows():
        lb_code = to_int(r["local_body_code"])
        if not lb_code:
            continue
        pri_lookup[lb_code] = r
        lb_type = str(r.get("local_body_type_name") or "").lower()
        if "intermediate" in lb_type or "janpad" in lb_type or "block" in lb_type:
            janpad_by_name[str(r["local_body_name"]).strip().upper()] = (
                lb_code,
                str(r["local_body_name"]).strip().title(),
            )

    # 4. Blocks / Janpad Panchayats
    block_rows = []
    for _, r in mp_blocks.iterrows():
        bcode = to_int(r["block_code"])
        dcode = to_int(r["district_code"])
        if not bcode or not dcode:
            continue
        bname = str(r["block_name"]).strip()
        bname_hi = str(r.get("block_name_local") or "").strip() or None
        jp = janpad_by_name.get(bname.upper())
        block_rows.append(
            (
                bcode,
                dcode,
                bname.title(),
                bname_hi,
                slugify(bname),
                jp[0] if jp else None,
                jp[1] if jp else f"Janpad Panchayat {bname.title()}",
                source_org,
                source_url,
                obs_dist,
                str(bcode),
            )
        )
    cur.executemany(
        """
        INSERT INTO blocks (
          lgd_code, district_lgd_code, name_en, name_hi, slug,
          janpad_panchayat_lgd_code, janpad_panchayat_name,
          source_org, source_url, last_synced_at, gov_record_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(lgd_code) DO UPDATE SET
          name_en=excluded.name_en, name_hi=excluded.name_hi, slug=excluded.slug,
          district_lgd_code=excluded.district_lgd_code, last_synced_at=excluded.last_synced_at
        """,
        block_rows,
    )

    # Build lookup maps from villages_by_blocks and gp_mapping
    vbb_map = {}
    gp_to_block_dist = {}
    for _, r in mp_vbb.iterrows():
        vcode = to_int(r["village_code"])
        bcode = to_int(r["block_code"])
        gpcode = to_int(r["local_body_code"])
        dcode = to_int(r["district_code"])
        tcode = to_int(r["subdistrict_code"])
        if vcode and vcode not in vbb_map:
            vbb_map[vcode] = (bcode, gpcode, dcode, tcode, str(r.get("local_body_name") or "").strip())
        if gpcode and dcode and gpcode not in gp_to_block_dist:
            gp_to_block_dist[gpcode] = (dcode, bcode, str(r.get("local_body_name") or "").strip())

    gp_fallback_map = {}
    for _, r in mp_gp_map.iterrows():
        vcode = to_int(r["village_code"])
        gpcode = to_int(r["local_body_code"])
        dcode = to_int(r["district_code"])
        tcode = to_int(r["subdistrict_code"])
        if vcode and vcode not in gp_fallback_map:
            gp_fallback_map[vcode] = (gpcode, dcode, tcode, str(r.get("local_body_name") or "").strip())
        if gpcode and dcode and gpcode not in gp_to_block_dist:
            gp_to_block_dist[gpcode] = (dcode, None, str(r.get("local_body_name") or "").strip())

    # 5. Gram Panchayats
    gp_rows = []
    seen_gp = set()
    for lb_code, r in pri_lookup.items():
        lb_type = str(r.get("local_body_type_name") or "").lower()
        if "village" in lb_type or "gram" in lb_type:
            meta_bd = gp_to_block_dist.get(lb_code)
            if not meta_bd:
                continue
            dcode, bcode, _ = meta_bd
            name_en = str(r["local_body_name"]).strip()
            name_hi = str(r.get("local_body_name_local") or "").strip() or None
            gp_rows.append(
                (
                    lb_code,
                    dcode,
                    bcode,
                    name_en.title(),
                    name_hi,
                    slugify(name_en),
                    str(r.get("local_body_type_name") or "Gram Panchayat"),
                    source_org,
                    source_url,
                    obs_vill,
                    str(lb_code),
                )
            )
            seen_gp.add(lb_code)

    for gpcode, (dcode, bcode, gpname) in gp_to_block_dist.items():
        if gpcode not in seen_gp and gpname:
            gp_rows.append(
                (
                    gpcode,
                    dcode,
                    bcode,
                    gpname.title(),
                    None,
                    slugify(gpname),
                    "Gram Panchayat",
                    source_org,
                    source_url,
                    obs_vill,
                    str(gpcode),
                )
            )
            seen_gp.add(gpcode)

    cur.executemany(
        """
        INSERT INTO gram_panchayats (
          lgd_code, district_lgd_code, block_lgd_code, name_en, name_hi, slug,
          local_body_type, source_org, source_url, last_synced_at, gov_record_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(lgd_code) DO UPDATE SET
          name_en=excluded.name_en, name_hi=COALESCE(excluded.name_hi, gram_panchayats.name_hi),
          block_lgd_code=COALESCE(excluded.block_lgd_code, gram_panchayats.block_lgd_code),
          last_synced_at=excluded.last_synced_at
        """,
        gp_rows,
    )

    # Pincode map
    pin_map = {}
    for _, r in mp_pins.iterrows():
        vcode = to_int(r["village_code"])
        pin = str(r.get("pincode") or "").strip()
        if vcode and pin and vcode not in pin_map:
            pin_map[vcode] = pin

    # District coords lookup for fallback village placement near district centroid
    dist_coord_by_code = {row[0]: (row[6], row[7]) for row in dist_rows}

    # 6. Villages
    village_rows = []
    change_rows = []
    valid_districts = {row[0] for row in dist_rows}
    valid_tehsils = {row[0] for row in tehsil_rows}
    valid_blocks = {row[0] for row in block_rows}

    for _, r in mp_villages.iterrows():
        vcode = to_int(r["village_code"])
        dcode = to_int(r["district_code"])
        tcode = to_int(r["subdistrict_code"])
        if not vcode or not dcode or dcode not in valid_districts:
            continue
        vbb = vbb_map.get(vcode)
        gpf = gp_fallback_map.get(vcode)
        bcode = vbb[0] if vbb and vbb[0] in valid_blocks else None
        gpcode = (vbb[1] if vbb and vbb[1] in seen_gp else None) or (
            gpf[0] if gpf and gpf[0] in seen_gp else None
        )
        if not tcode or tcode not in valid_tehsils:
            tcode = vbb[3] if vbb and vbb[3] in valid_tehsils else None

        vname = str(r["village_name"]).strip()
        vname_hi = str(r.get("village_name_local") or "").strip() or None
        vstatus = str(r.get("village_status") or "Inhabited").strip()
        census_2011 = str(r.get("village_census_2011_code") or "").strip() or None
        pin = pin_map.get(vcode)
        base_coords = dist_coord_by_code.get(dcode, (23.2599, 77.4126))
        # Deterministic small offset around district centroid when exact village point isn't published
        lat = round(base_coords[0] + (((vcode % 97) - 48) * 0.0022), 5)
        lon = round(base_coords[1] + (((vcode % 89) - 44) * 0.0024), 5)

        if vcode in prev_villages:
            old_name, old_gp, old_block = prev_villages[vcode]
            if old_gp != gpcode:
                change_rows.append(("village", vcode, "gp_reassigned", obs_vill, str(old_gp), str(gpcode), source_url))

        village_rows.append(
            (
                vcode,
                dcode,
                tcode,
                bcode,
                gpcode,
                vname.title(),
                vname_hi,
                slugify(vname),
                census_2011,
                pin,
                vstatus,
                1,
                lat,
                lon,
                source_org,
                source_url,
                obs_vill,
                str(vcode),
            )
        )

    cur.executemany(
        """
        INSERT INTO villages (
          lgd_code, district_lgd_code, tehsil_lgd_code, block_lgd_code, gp_lgd_code,
          name_en, name_hi, slug, census_2011_code, pincode, village_status,
          is_revenue_village, latitude, longitude, source_org, source_url, last_synced_at, gov_record_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(lgd_code) DO UPDATE SET
          name_en=excluded.name_en,
          name_hi=COALESCE(excluded.name_hi, villages.name_hi),
          tehsil_lgd_code=COALESCE(excluded.tehsil_lgd_code, villages.tehsil_lgd_code),
          block_lgd_code=COALESCE(excluded.block_lgd_code, villages.block_lgd_code),
          gp_lgd_code=COALESCE(excluded.gp_lgd_code, villages.gp_lgd_code),
          pincode=COALESCE(excluded.pincode, villages.pincode),
          last_synced_at=excluded.last_synced_at
        """,
        village_rows,
    )

    if change_rows:
        cur.executemany(
            """
            INSERT INTO lgd_boundary_changes (
              entity_type, entity_lgd_code, change_type, effective_date, previous_value, new_value, source_url
            ) VALUES (?, ?, ?, ?, ?, ?, ?)
            """,
            change_rows,
        )

    # 7. Rebuild FTS5 search index
    print("Rebuilding SQLite FTS5 search index for all MP villages...")
    cur.execute("DELETE FROM village_fts;")
    cur.execute(
        """
        INSERT INTO village_fts (
          lgd_code, village_name_en, village_name_hi, gp_name_en,
          block_name_en, tehsil_name_en, district_name_en, pincode
        )
        SELECT
          v.lgd_code,
          v.name_en,
          COALESCE(v.name_hi, ''),
          COALESCE(gp.name_en, ''),
          COALESCE(b.name_en, ''),
          COALESCE(t.name_en, ''),
          d.name_en,
          COALESCE(v.pincode, '')
        FROM villages v
        JOIN districts d ON v.district_lgd_code = d.lgd_code
        LEFT JOIN gram_panchayats gp ON v.gp_lgd_code = gp.lgd_code
        LEFT JOIN blocks b ON v.block_lgd_code = b.lgd_code
        LEFT JOIN tehsils t ON v.tehsil_lgd_code = t.lgd_code
        """
    )

    # Update LGD data_source & sync_logs
    cur.execute(
        """
        INSERT INTO data_sources (id, name, name_hi, category, official_url, integration_mode, status, description, limitation_note, last_synced_at, records_count)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          status=excluded.status, last_synced_at=excluded.last_synced_at, records_count=excluded.records_count
        """,
        (
            "lgd",
            "Local Government Directory (LGD)",
            "स्थानीय सरकार निर्देशिका (LGD)",
            "Administrative Hierarchy",
            "https://lgdirectory.gov.in/",
            "open_mirror",
            "connected",
            "Official state-to-village administrative & PRI hierarchy with unique LGD codes.",
            f"Synced from daily LGD Parquet archive (observed {obs_vill}). Village coordinates default to district centroid offsets where public village polygons are unavailable.",
            observed_at,
            len(village_rows),
        ),
    )
    cur.execute(
        """
        INSERT INTO sync_logs (source_id, status, records_processed, records_updated, message, triggered_by, finished_at)
        VALUES ('lgd', 'success', ?, ?, ?, 'sync_lgd_mp.py', datetime('now'))
        """,
        (
            len(village_rows),
            len(village_rows),
            f"Imported {len(dist_rows)} districts, {len(tehsil_rows)} tehsils, {len(block_rows)} blocks, {len(gp_rows)} GPs, {len(village_rows)} villages of MP.",
        ),
    )

    conn.commit()
    conn.close()
    print(
        f"DONE! Imported MP LGD: {len(dist_rows)} districts, {len(tehsil_rows)} tehsils, "
        f"{len(block_rows)} blocks, {len(gp_rows)} Gram Panchayats, {len(village_rows)} villages."
    )


if __name__ == "__main__":
    main()
