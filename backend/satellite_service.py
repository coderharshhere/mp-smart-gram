"""
MP Smart Gram – Microsoft Planetary Computer STAC Satellite Monitoring Service
Uses Sentinel-2 L2A (primary) and Landsat 8/9 Collection 2 Level 2 (fallback)
with Rasterio + NumPy for real cloud masking and NDVI, NDMI, EVI, NDWI calculation.
"""

from __future__ import annotations

import hashlib
import json
import os
import sqlite3
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

import numpy as np
import planetary_computer
import pystac_client
import rasterio
from rasterio.enums import Resampling
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds

STAC_URL = os.environ.get("PLANETARY_COMPUTER_STAC_URL", "https://planetarycomputer.microsoft.com/api/stac/v1")
ROOT_DIR = Path(__file__).resolve().parent.parent
DB_PATH = Path(os.environ.get("SQLITE_DB_PATH", ROOT_DIR / "db" / "smartgram.db"))


def _get_db() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def _bbox_from_point_or_polygon(
    lat: float,
    lon: float,
    polygon_geojson: str | None = None,
    half_deg: float = 0.008,
) -> tuple[list[float], str]:
    if polygon_geojson:
        try:
            poly = json.loads(polygon_geojson)
            coords = poly.get("coordinates", [[]])[0]
            if isinstance(coords, list) and len(coords) >= 3:
                lons = [float(c[0]) for c in coords]
                lats = [float(c[1]) for c in coords]
                bbox = [
                    round(min(lons) - 0.001, 5),
                    round(min(lats) - 0.001, 5),
                    round(max(lons) + 0.001, 5),
                    round(max(lats) + 0.001, 5),
                ]
                bhash = hashlib.sha256(json.dumps(bbox).encode()).hexdigest()[:16]
                return bbox, bhash
        except Exception:
            pass

    bbox = [
        round(lon - half_deg, 5),
        round(lat - half_deg, 5),
        round(lon + half_deg, 5),
        round(lat + half_deg, 5),
    ]
    bhash = hashlib.sha256(json.dumps(bbox).encode()).hexdigest()[:16]
    return bbox, bhash


def _read_window_band(
    href: str,
    bbox_4326: list[float],
    target_shape: tuple[int, int] | None = None,
    resampling: Resampling = Resampling.bilinear,
) -> tuple[np.ndarray, tuple[int, int]]:
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif,.TIF"):
        with rasterio.open(href) as src:
            dst_bounds = transform_bounds("EPSG:4326", src.crs, *bbox_4326, densify_pts=4)
            win = from_bounds(*dst_bounds, transform=src.transform)
            win = win.round_offsets().round_lengths()
            if win.width <= 0 or win.height <= 0:
                raise ValueError("AOI does not intersect raster bounds")

            out_shape = target_shape or (min(max(int(win.height), 8), 256), min(max(int(win.width), 8), 256))
            arr = src.read(1, window=win, out_shape=out_shape, resampling=resampling, boundless=True, fill_value=0)
            return arr.astype(np.float32), out_shape


def _classify_health_hindi(ndvi: float, ndmi: float, prev_ndvi: float | None = None) -> tuple[str, str, str]:
    alerts: list[str] = []
    level = "normal"

    if ndvi < 0.18:
        status = "खाली मिट्टी / बहुत कम वनस्पति (Very Low Vegetation / Bare Soil)"
        level = "watch"
        alerts.append("खेत क्षेत्र में हरियाली बहुत कम है (NDVI < 0.18) — यह बुवाई-पूर्व, कटाई के बाद या कमजोर अंकुरण की स्थिति हो सकती है।")
    elif ndvi < 0.35:
        status = "मध्यम या प्रारंभिक फसल वृद्धि (Moderate / Early Crop Growth)"
    elif ndvi < 0.6:
        status = "स्वस्थ हरी फसल (Healthy Vegetation)"
    else:
        status = "सघन और उत्कृष्ट फसल स्वास्थ्य (Dense Healthy Canopy)"

    if ndmi < -0.05:
        level = "high_stress"
        alerts.append(
            f"जल/नमी तनाव चेतावनी (Moisture Stress Alert): NDMI मान {ndmi:.3f} है, जो पत्तियों में नमी की कमी दर्शाता है। खेत में सिंचाई की आवश्यकता जांचें।"
        )
    elif ndmi < 0.05 and ndvi >= 0.25:
        if level == "normal":
            level = "watch"
        alerts.append(f"हल्का नमी तनाव (NDMI {ndmi:.3f}): आगामी दिनों में हल्की सिंचाई उपयोगी हो सकती है।")

    if prev_ndvi is not None and (prev_ndvi - ndvi) >= 0.12:
        level = "high_stress"
        alerts.append(
            f"ऐतिहासिक तुलना चेतावनी: पिछली तारीख की तुलना में NDVI में {(prev_ndvi - ndvi):.2f} की गिरावट देखी गई है — फसल तनाव, कीट या कटाई की जांच करें।"
        )

    if not alerts:
        alerts.append("वर्तमान उपग्रह सूचकांकों के अनुसार फसल में गंभीर जल या हरियाली तनाव नहीं दिखा।")

    return status, level, " ".join(alerts)


def _compute_sentinel2_indices(item: Any, bbox: list[float]) -> dict[str, Any]:
    assets = item.assets
    b04_raw, shape = _read_window_band(assets["B04"].href, bbox, resampling=Resampling.bilinear)
    b08_raw, _ = _read_window_band(assets["B08"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    b03_raw, _ = _read_window_band(assets["B03"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    b02_raw, _ = _read_window_band(assets["B02"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    b11_raw, _ = _read_window_band(assets["B11"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    scl_raw, _ = _read_window_band(assets["SCL"].href, bbox, target_shape=shape, resampling=Resampling.nearest)

    # Sentinel-2 L2A SCL valid classes: 4 (Vegetation), 5 (Bare/Non-veg), 6 (Water), 7 (Unclassified)
    scl_int = scl_raw.astype(np.int32)
    valid_mask = np.isin(scl_int, [4, 5, 6, 7]) & (b04_raw > 0) & (b08_raw > 0)
    valid_pct = float(np.mean(valid_mask) * 100.0)
    if valid_pct < 20.0:
        raise ValueError(f"AOI cloud/shadow masked (valid pixels only {valid_pct:.1f}%)")

    # Handle ESA baseline 04.00 (+1000 offset) vs older scenes cleanly using STAC processing:baseline if present
    baseline = str(item.properties.get("s2:processing_baseline", "04.00"))
    offset = 1000.0 if baseline >= "04.00" else 0.0

    red = np.clip((b04_raw - offset) / 10000.0, 0.0001, 1.0)
    nir = np.clip((b08_raw - offset) / 10000.0, 0.0001, 1.0)
    green = np.clip((b03_raw - offset) / 10000.0, 0.0001, 1.0)
    blue = np.clip((b02_raw - offset) / 10000.0, 0.0001, 1.0)
    swir1 = np.clip((b11_raw - offset) / 10000.0, 0.0001, 1.0)

    ndvi = (nir - red) / (nir + red + 1e-6)
    ndmi = (nir - swir1) / (nir + swir1 + 1e-6)
    ndwi = (green - nir) / (green + nir + 1e-6)
    evi = 2.5 * (nir - red) / (nir + 6.0 * red - 7.5 * blue + 1.0 + 1e-6)

    return {
        "valid_pixel_pct": round(valid_pct, 2),
        "ndvi_mean": round(float(np.nanmean(ndvi[valid_mask])), 4),
        "ndvi_min": round(float(np.nanmin(ndvi[valid_mask])), 4),
        "ndvi_max": round(float(np.nanmax(ndvi[valid_mask])), 4),
        "ndmi_mean": round(float(np.nanmean(ndmi[valid_mask])), 4),
        "evi_mean": round(float(np.clip(np.nanmean(evi[valid_mask]), -1.0, 2.0)), 4),
        "ndwi_mean": round(float(np.nanmean(ndwi[valid_mask])), 4),
    }


def _compute_landsat_indices(item: Any, bbox: list[float]) -> dict[str, Any]:
    assets = item.assets
    red_raw, shape = _read_window_band(assets["red"].href, bbox, resampling=Resampling.bilinear)
    nir_raw, _ = _read_window_band(assets["nir08"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    green_raw, _ = _read_window_band(assets["green"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    blue_raw, _ = _read_window_band(assets["blue"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    swir_raw, _ = _read_window_band(assets["swir16"].href, bbox, target_shape=shape, resampling=Resampling.bilinear)
    qa_raw, _ = _read_window_band(assets["qa_pixel"].href, bbox, target_shape=shape, resampling=Resampling.nearest)

    qa_int = qa_raw.astype(np.uint16)
    # Mask fill(0), dilated cloud(1), cirrus(2), cloud(3), cloud shadow(4)
    cloud_bits = (1 << 0) | (1 << 1) | (1 << 2) | (1 << 3) | (1 << 4)
    valid_mask = ((qa_int & cloud_bits) == 0) & (red_raw > 0) & (nir_raw > 0)
    valid_pct = float(np.mean(valid_mask) * 100.0)
    if valid_pct < 20.0:
        raise ValueError(f"Landsat AOI cloud masked (valid pixels only {valid_pct:.1f}%)")

    # USGS Collection 2 Level-2 surface reflectance scale: 0.0000275 * DN - 0.2
    red = np.clip(red_raw * 0.0000275 - 0.2, 0.0001, 1.0)
    nir = np.clip(nir_raw * 0.0000275 - 0.2, 0.0001, 1.0)
    green = np.clip(green_raw * 0.0000275 - 0.2, 0.0001, 1.0)
    blue = np.clip(blue_raw * 0.0000275 - 0.2, 0.0001, 1.0)
    swir1 = np.clip(swir_raw * 0.0000275 - 0.2, 0.0001, 1.0)

    ndvi = (nir - red) / (nir + red + 1e-6)
    ndmi = (nir - swir1) / (nir + swir1 + 1e-6)
    ndwi = (green - nir) / (green + nir + 1e-6)
    evi = 2.5 * (nir - red) / (nir + 6.0 * red - 7.5 * blue + 1.0 + 1e-6)

    return {
        "valid_pixel_pct": round(valid_pct, 2),
        "ndvi_mean": round(float(np.nanmean(ndvi[valid_mask])), 4),
        "ndvi_min": round(float(np.nanmin(ndvi[valid_mask])), 4),
        "ndvi_max": round(float(np.nanmax(ndvi[valid_mask])), 4),
        "ndmi_mean": round(float(np.nanmean(ndmi[valid_mask])), 4),
        "evi_mean": round(float(np.clip(np.nanmean(evi[valid_mask]), -1.0, 2.0)), 4),
        "ndwi_mean": round(float(np.nanmean(ndwi[valid_mask])), 4),
    }


def _signed_assets_dict(item: Any, collection: str, bbox: list[float]) -> dict[str, str]:
    out: dict[str, str] = {}
    keys = (
        ["rendered_preview", "visual", "B04", "B08", "B11", "SCL"]
        if collection == "sentinel-2-l2a"
        else ["rendered_preview", "red", "nir08", "swir16", "qa_pixel"]
    )
    for k in keys:
        if k in item.assets:
            out[k] = item.assets[k].href

    bbox_str = f"{bbox[0]},{bbox[1]},{bbox[2]},{bbox[3]}"
    if collection == "sentinel-2-l2a":
        out["aoi_preview_png"] = (
            f"https://planetarycomputer.microsoft.com/api/data/v1/item/crop/{bbox_str}.png"
            f"?collection=sentinel-2-l2a&item={item.id}&assets=visual&asset_bidx=visual%7C1%2C2%2C3&nodata=0"
        )
        out["ndvi_tile_url"] = (
            f"https://planetarycomputer.microsoft.com/api/data/v1/item/tiles/WebMercatorQuad/{{z}}/{{x}}/{{y}}@1x"
            f"?collection=sentinel-2-l2a&item={item.id}&expression=(B08-B04)/(B08%2BB04)&rescale=-0.2,0.85&colormap_name=rdylgn"
        )
    else:
        out["aoi_preview_png"] = (
            f"https://planetarycomputer.microsoft.com/api/data/v1/item/crop/{bbox_str}.png"
            f"?collection=landsat-c2-l2&item={item.id}&assets=red&assets=green&assets=blue&color_formula=gamma+RGB+2.7,+saturation+1.5,+sigmoidal+RGB+15+0.55"
        )
        out["ndvi_tile_url"] = (
            f"https://planetarycomputer.microsoft.com/api/data/v1/item/tiles/WebMercatorQuad/{{z}}/{{x}}/{{y}}@1x"
            f"?collection=landsat-c2-l2&item={item.id}&expression=(nir08-red)/(nir08%2Bred)&rescale=-0.2,0.85&colormap_name=rdylgn"
        )
    return out


def analyze_village_satellite(
    lat: float,
    lon: float,
    village_lgd_code: int | None = None,
    polygon_geojson: str | None = None,
    force_refresh: bool = False,
    history_limit: int = 4,
) -> dict[str, Any]:
    conn = _get_db()
    if village_lgd_code and not polygon_geojson:
        vrow = conn.execute(
            "SELECT latitude, longitude FROM villages WHERE lgd_code = ?",
            (village_lgd_code,),
        ).fetchone()
        if vrow and vrow["latitude"] is not None and vrow["longitude"] is not None:
            lat = float(vrow["latitude"])
            lon = float(vrow["longitude"])

    bbox, bbox_hash = _bbox_from_point_or_polygon(lat, lon, polygon_geojson)

    cached_rows = [
        dict(r)
        for r in conn.execute(
            """
            SELECT * FROM satellite_observations
            WHERE bbox_hash = ?
            ORDER BY observation_date DESC
            LIMIT 10
            """,
            (bbox_hash,),
        ).fetchall()
    ]

    # Fast cache path if analyzed within last 12 hours and not forced
    if cached_rows and not force_refresh:
        latest_computed = cached_rows[0].get("computed_at") or ""
        try:
            dt_comp = datetime.fromisoformat(str(latest_computed).replace("Z", "+00:00"))
            if dt_comp.tzinfo is None:
                dt_comp = dt_comp.replace(tzinfo=timezone.utc)
            if (datetime.now(timezone.utc) - dt_comp) < timedelta(hours=12):
                # Re-sign preview/STAC freshness if needed or serve cached indices
                return {
                    "ok": True,
                    "status": "cached_fresh",
                    "bbox": bbox,
                    "bbox_hash": bbox_hash,
                    "latest": _format_obs_row(cached_rows[0]),
                    "history": [_format_obs_row(r) for r in cached_rows[:history_limit]],
                    "source": "Microsoft Planetary Computer STAC API",
                    "stac_endpoint": STAC_URL,
                }
        except Exception:
            pass

    now_utc = datetime.now(timezone.utc)
    start_dt = (now_utc - timedelta(days=120)).strftime("%Y-%m-%dT00:00:00Z")
    end_dt = now_utc.strftime("%Y-%m-%dT23:59:59Z")

    try:
        catalog = pystac_client.Client.open(STAC_URL, modifier=planetary_computer.sign_inplace)
    except Exception as e:
        if cached_rows:
            return {
                "ok": True,
                "status": "cached_stac_unreachable",
                "warning": f"STAC API अस्थायी रूप से अनुपलब्ध है ({e}); अंतिम कैश किया गया अवलोकन दिखाया जा रहा है।",
                "bbox": bbox,
                "bbox_hash": bbox_hash,
                "latest": _format_obs_row(cached_rows[0]),
                "history": [_format_obs_row(r) for r in cached_rows[:history_limit]],
                "source": "Microsoft Planetary Computer STAC API",
                "stac_endpoint": STAC_URL,
            }
        return {
            "ok": False,
            "status": "stac_unreachable",
            "error": f"Microsoft Planetary Computer STAC API से संपर्क नहीं हो सका: {e}",
            "bbox": bbox,
        }

    # 1. Search primary Sentinel-2 L2A scenes with low cloud cover
    processed_new = 0
    errors: list[str] = []
    used_collection = "sentinel-2-l2a"

    def _search_and_process(collection: str, max_cloud: int, limit_scenes: int) -> list[dict[str, Any]]:
        nonlocal processed_new
        search = catalog.search(
            collections=[collection],
            bbox=bbox,
            datetime=f"{start_dt}/{end_dt}",
            query={"eo:cloud_cover": {"lt": max_cloud}},
            sortby=[{"field": "properties.datetime", "direction": "desc"}],
            max_items=12,
        )
        items = list(search.items())
        results: list[dict[str, Any]] = []
        existing_ids = {r["scene_id"] for r in cached_rows}

        for item in items:
            if len(results) >= limit_scenes:
                break
            if item.id in existing_ids and not force_refresh:
                match = next((r for r in cached_rows if r["scene_id"] == item.id), None)
                if match:
                    results.append(match)
                continue

            try:
                metrics = (
                    _compute_sentinel2_indices(item, bbox)
                    if collection == "sentinel-2-l2a"
                    else _compute_landsat_indices(item, bbox)
                )
            except Exception as exc:
                errors.append(f"{item.id}: {exc}")
                continue

            obs_date = str(item.properties.get("datetime") or "")[:19].replace("T", " ")
            cloud_pct = float(item.properties.get("eo:cloud_cover") or 0.0)
            prev_ndvi = results[-1]["ndvi_mean"] if results else None
            health_hi, alert_lvl, alert_hi = _classify_health_hindi(
                metrics["ndvi_mean"], metrics["ndmi_mean"], prev_ndvi
            )
            signed_assets = _signed_assets_dict(item, collection, bbox)
            preview_url = signed_assets.get("aoi_preview_png") or signed_assets.get("rendered_preview") or ""
            stac_item_url = f"{STAC_URL}/collections/{collection}/items/{item.id}"

            conn.execute(
                """
                INSERT INTO satellite_observations (
                  village_lgd_code, bbox_hash, collection, scene_id, observation_date,
                  cloud_cover_pct, valid_pixel_pct, ndvi_mean, ndvi_min, ndvi_max,
                  ndmi_mean, evi_mean, ndwi_mean, crop_health_status_hi,
                  stress_alert_level, stress_alert_hi, signed_preview_url,
                  stac_item_url, assets_json, source_org, computed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
                ON CONFLICT(bbox_hash, scene_id) DO UPDATE SET
                  signed_preview_url=excluded.signed_preview_url,
                  assets_json=excluded.assets_json,
                  computed_at=datetime('now')
                """,
                (
                    village_lgd_code,
                    bbox_hash,
                    collection,
                    item.id,
                    obs_date,
                    cloud_pct,
                    metrics["valid_pixel_pct"],
                    metrics["ndvi_mean"],
                    metrics["ndvi_min"],
                    metrics["ndvi_max"],
                    metrics["ndmi_mean"],
                    metrics["evi_mean"],
                    metrics["ndwi_mean"],
                    health_hi,
                    alert_lvl,
                    alert_hi,
                    preview_url,
                    stac_item_url,
                    json.dumps(signed_assets),
                    "Microsoft Planetary Computer STAC",
                ),
            )
            conn.commit()
            processed_new += 1
            row = conn.execute(
                "SELECT * FROM satellite_observations WHERE bbox_hash = ? AND scene_id = ?",
                (bbox_hash, item.id),
            ).fetchone()
            if row:
                results.append(dict(row))
        return results

    scenes = _search_and_process("sentinel-2-l2a", max_cloud=50, limit_scenes=history_limit)
    if not scenes:
        used_collection = "landsat-c2-l2"
        scenes = _search_and_process("landsat-c2-l2", max_cloud=55, limit_scenes=history_limit)

    all_rows = [
        dict(r)
        for r in conn.execute(
            "SELECT * FROM satellite_observations WHERE bbox_hash = ? ORDER BY observation_date DESC LIMIT ?",
            (bbox_hash, max(history_limit, 6)),
        ).fetchall()
    ]
    conn.close()

    if not all_rows:
        return {
            "ok": False,
            "status": "no_cloud_free_imagery",
            "error": "पिछले 120 दिनों में इस गाँव/खेत के ऊपर बादल-मुक्त Sentinel-2 या Landsat 8/9 उपग्रह छवि उपलब्ध नहीं हुई।",
            "details": errors[:4],
            "bbox": bbox,
        }

    return {
        "ok": True,
        "status": "live_stac_processed" if processed_new > 0 else "live_stac_verified_cache",
        "collection_used": used_collection,
        "processed_new_scenes": processed_new,
        "bbox": bbox,
        "bbox_hash": bbox_hash,
        "latest": _format_obs_row(all_rows[0]),
        "history": [_format_obs_row(r) for r in all_rows[:history_limit]],
        "skipped_cloudy_notes": errors[:3],
        "source": "Microsoft Planetary Computer STAC API",
        "stac_endpoint": STAC_URL,
    }


def _format_obs_row(row: dict[str, Any]) -> dict[str, Any]:
    return {
        **row,
        "assets": json.loads(row.get("assets_json") or "{}"),
    }
