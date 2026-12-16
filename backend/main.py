"""
MP Smart Gram – Python FastAPI Geospatial & Govt Data Ingestion Backend
Exposes Microsoft Planetary Computer STAC + Rasterio/NumPy satellite monitoring
and statewide Madhya Pradesh government data ingestion endpoints.
"""

from __future__ import annotations

from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from backend.govt_pipeline import (
    OFFICIAL_API_ACCESS_CONTACTS,
    _get_conn,
    bulk_import_statewide_bytes,
    compute_mp_coverage,
    run_sync_all_mp,
)
from backend.satellite_service import analyze_village_satellite

app = FastAPI(
    title="MP Smart Gram Geospatial & Data Pipeline API",
    version="2.0.0",
    description="Microsoft Planetary Computer STAC + Rasterio/NumPy & Statewide MP Govt Data Ingestion",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class SatelliteRequest(BaseModel):
    lat: float = 23.2599
    lon: float = 77.4126
    village_lgd_code: Optional[int] = None
    polygon_geojson: Optional[str] = None
    force_refresh: bool = False
    history_limit: int = 4


class SyncAllRequest(BaseModel):
    triggered_by: str = "admin"
    data_gov_api_key: Optional[str] = None


@app.get("/health")
def health():
    return {"ok": True, "service": "MP Smart Gram FastAPI Geospatial & Ingestion Service"}


@app.post("/satellite/analyze")
def satellite_analyze(req: SatelliteRequest):
    return analyze_village_satellite(
        lat=req.lat,
        lon=req.lon,
        village_lgd_code=req.village_lgd_code,
        polygon_geojson=req.polygon_geojson,
        force_refresh=req.force_refresh,
        history_limit=req.history_limit,
    )


@app.post("/pipeline/sync-all-mp")
def pipeline_sync_all(req: SyncAllRequest):
    return run_sync_all_mp(
        triggered_by=req.triggered_by,
        data_gov_api_key=req.data_gov_api_key,
    )


@app.get("/pipeline/status")
def pipeline_status():
    conn = _get_conn()
    jobs = [
        dict(r)
        for r in conn.execute("SELECT * FROM govt_sync_jobs ORDER BY id DESC LIMIT 15").fetchall()
    ]
    coverage = compute_mp_coverage(conn)
    conn.close()
    return {
        "ok": True,
        "coverage": coverage,
        "jobs": jobs,
        "api_access_contacts": OFFICIAL_API_ACCESS_CONTACTS,
    }


@app.post("/pipeline/bulk-import")
async def pipeline_bulk_import(
    file: UploadFile = File(...),
    source_org: str = Form("Official Statewide Bulk Import"),
    source_url: str = Form("https://egramswaraj.gov.in/"),
):
    raw = await file.read()
    if len(raw) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File exceeds 50 MB limit.")
    return bulk_import_statewide_bytes(file.filename or "bulk.csv", raw, source_org, source_url)
