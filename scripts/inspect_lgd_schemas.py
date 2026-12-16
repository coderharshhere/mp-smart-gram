import json
import urllib.request
import io
import pyarrow.parquet as pq

METADATA_URL = "https://ramseraph.github.io/opendata/lgd/data/metadata.json"

def main():
    req = urllib.request.Request(METADATA_URL, headers={"User-Agent": "MPSmartGram/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        meta = json.loads(resp.read().decode("utf-8"))

    targets = [
        "states", "districts", "subdistricts", "blocks",
        "pri_local_bodies", "gp_mapping", "villages",
        "villages_by_blocks", "pincode_villages", "changes"
    ]
    for key in targets:
        ds = meta["datasets"].get(key, {})
        info = ds.get("daily") or ds.get("monthly") or {}
        manifest_url = ds.get("manifest", {}).get("url")
        file_url = info.get("file", {}).get("url")
        print(f"\n=== {key} (rows={info.get('rows')}, observed={info.get('observed_on')}) ===")
        print(f"file_url: {file_url}")
        if manifest_url:
            mreq = urllib.request.Request(manifest_url, headers={"User-Agent": "MPSmartGram/1.0"})
            with urllib.request.urlopen(mreq, timeout=20) as mresp:
                m = json.loads(mresp.read().decode("utf-8"))
                cols = m.get("schema") or m.get("columns") or m
                print("manifest schema:", json.dumps(cols)[:1500])

if __name__ == "__main__":
    main()
