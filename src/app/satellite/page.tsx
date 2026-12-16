"use client";

import React, { useEffect, useState } from "react";
import { Satellite, AlertTriangle, ExternalLink, MapPin, RefreshCw, Activity } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { InteractiveMap } from "@/components/InteractiveMap";

export default function SatellitePage() {
  const { preferredVillage, sessionToken } = useApp();
  const [info, setInfo] = useState<Record<string, unknown> | null>(null);
  const [points, setPoints] = useState<Array<[number, number]>>([]);
  const [label, setLabel] = useState("मेरा खेत (My Farm)");
  const [cropName, setCropName] = useState("गेहूं / सोयाबीन");
  const [savedMsg, setSavedMsg] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [showNdviOverlay, setShowNdviOverlay] = useState(true);

  const lat = Number(preferredVillage?.latitude || 23.2599);
  const lon = Number(preferredVillage?.longitude || 77.4126);

  const loadData = async (analyze = false, refresh = false, customPoly?: string) => {
    if (analyze) setAnalyzing(true);
    try {
      const qs = new URLSearchParams({
        lat: String(lat),
        lon: String(lon),
        sessionToken,
      });
      if (preferredVillage?.lgd_code) qs.set("villageLgd", String(preferredVillage.lgd_code));
      if (analyze) qs.set("analyze", "true");
      if (refresh) qs.set("refresh", "true");
      if (customPoly) qs.set("polygon", customPoly);

      const res = await fetch(`/api/satellite?${qs.toString()}`);
      setInfo(await res.json());
    } finally {
      setAnalyzing(false);
    }
  };

  useEffect(() => {
    loadData(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionToken, lat, lon, preferredVillage?.lgd_code]);

  const saveBoundaryAndAnalyze = async () => {
    if (points.length < 3) {
      alert("नक्शे पर क्लिक करके कम से कम 3 कोने चुनें।");
      return;
    }
    const geojson = JSON.stringify({
      type: "Polygon",
      coordinates: [[...points.map((p) => [p[1], p[0]]), [points[0][1], points[0][0]]]],
    });
    const res = await fetch("/api/satellite", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        sessionToken,
        villageLgdCode: preferredVillage?.lgd_code ?? null,
        label,
        cropName,
        geojsonPolygon: geojson,
      }),
    });
    if (res.ok) {
      setSavedMsg("स्वैच्छिक खेत सीमा सहेजी गई — अब इस सीमा के लिए लाइव Sentinel-2 विश्लेषण चल रहा है...");
      await loadData(true, false, geojson);
    }
  };

  const analysis = (info?.analysis || null) as Record<string, unknown> | null;
  const latest = (analysis?.latest || null) as Record<string, unknown> | null;
  const history = (analysis?.history || []) as Array<Record<string, unknown>>;
  const latestAssets = (latest?.assets || {}) as Record<string, string>;

  return (
    <div className="space-y-6">
      <div className="card-surface p-6">
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div>
            <h1 className="text-2xl font-extrabold flex items-center gap-2 text-green-900 dark:text-green-300">
              <Satellite className="w-6 h-6 text-emerald-700" /> Microsoft Planetary Computer STAC फसल निगरानी
            </h1>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Sentinel-2 L2A (प्राथमिक) एवं Landsat 8/9 (बैकअप) से वास्तविक NDVI, NDMI, EVI, NDWI सूचकांक, क्लाउड मास्किंग व फसल तनाव अलर्ट।
            </p>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              स्थान:{" "}
              <strong>
                {preferredVillage
                  ? `${preferredVillage.name_hi || preferredVillage.name_en} (${preferredVillage.district_name_en})`
                  : `भोपाल संदर्भ (${lat.toFixed(4)}, ${lon.toFixed(4)})`}
              </strong>
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={analyzing}
              onClick={() => loadData(true, false)}
              className="btn-primary text-xs disabled:opacity-60"
            >
              <Activity className="w-4 h-4" />
              {analyzing ? "STAC + Rasterio विश्लेषण जारी..." : "लाइव उपग्रह विश्लेषण चलाएं"}
            </button>
            <button
              type="button"
              disabled={analyzing}
              onClick={() => loadData(true, true)}
              className="px-3 py-2.5 rounded-xl border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> नई छवि जांचें
            </button>
          </div>
        </div>

        {/* Limitations & STAC Info */}
        {info && (
          <div className="mt-4 p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-xs space-y-1.5">
            <div className="font-bold flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4 text-amber-700" />
              STAC Endpoint: {String(info.stacEndpoint)} (Collections: sentinel-2-l2a → fallback landsat-c2-l2)
            </div>
            <ul className="list-disc pl-5 space-y-0.5">
              {((info.limitationsHi as string[]) || []).map((lim, i) => (
                <li key={i}>{lim}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Live / Cached Computed Indices */}
      {analysis && analysis.ok === false && (
        <div className="card-surface p-5 border-2 border-red-300 bg-red-50 dark:bg-red-950/20 text-sm">
          <strong>उपग्रह छवि उपलब्ध नहीं:</strong> {String(analysis.error || "API त्रुटि")}
        </div>
      )}

      {latest && (
        <div className="card-surface p-6 space-y-5">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <div>
              <span className="text-xs font-bold px-2.5 py-0.5 rounded bg-green-100 text-green-900">
                स्रोत: {String(latest.collection)} • {String(latest.source_org)}
              </span>
              <h2 className="text-lg font-extrabold mt-1">
                अवलोकन तिथि (Observation Date): {String(latest.observation_date)} UTC
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Scene ID: {String(latest.scene_id)} • बादल: {Number(latest.cloud_cover_pct).toFixed(2)}% • क्लाउड-मुक्त वैध पिक्सेल:{" "}
                <strong>{String(latest.valid_pixel_pct)}%</strong>
              </p>
            </div>
            {Boolean(latest.stac_item_url) && (
              <a
                href={String(latest.stac_item_url)}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 rounded-xl border border-[var(--border)] text-xs font-semibold inline-flex items-center gap-1"
              >
                STAC Item JSON <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>

          {/* Crop Stress Alert */}
          <div
            className={`p-4 rounded-xl border text-sm ${
              latest.stress_alert_level === "high_stress"
                ? "bg-red-50 dark:bg-red-950/30 border-red-400"
                : latest.stress_alert_level === "watch"
                ? "bg-amber-50 dark:bg-amber-950/30 border-amber-300"
                : "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300"
            }`}
          >
            <div className="font-bold">{String(latest.crop_health_status_hi)}</div>
            <div className="text-xs mt-1">{String(latest.stress_alert_hi)}</div>
          </div>

          {/* 4 Spectral Indices */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-xs text-[var(--text-muted)]">NDVI (फसल हरियाली व वृद्धि)</div>
              <div className="text-2xl font-extrabold text-green-800 dark:text-green-300 mt-1">{String(latest.ndvi_mean)}</div>
              <div className="text-[11px] text-[var(--text-muted)]">Min {String(latest.ndvi_min)} • Max {String(latest.ndvi_max)}</div>
            </div>
            <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-xs text-[var(--text-muted)]">NDMI (फसल जल / नमी सूचकांक)</div>
              <div className="text-2xl font-extrabold text-sky-800 dark:text-sky-300 mt-1">{String(latest.ndmi_mean)}</div>
              <div className="text-[11px] text-[var(--text-muted)]">&lt; -0.05 = नमी तनाव संकेत</div>
            </div>
            <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-xs text-[var(--text-muted)]">EVI (उन्नत वनस्पति सूचकांक)</div>
              <div className="text-2xl font-extrabold mt-1">{String(latest.evi_mean)}</div>
              <div className="text-[11px] text-[var(--text-muted)]">वायुमंडलीय सुधार सहित हरियाली</div>
            </div>
            <div className="p-4 rounded-xl bg-[var(--surface-muted)]">
              <div className="text-xs text-[var(--text-muted)]">NDWI (जल सतह / सिंचाई नमी)</div>
              <div className="text-2xl font-extrabold mt-1">{String(latest.ndwi_mean)}</div>
              <div className="text-[11px] text-[var(--text-muted)]">तालाब व सतही जल सूचक</div>
            </div>
          </div>

          {/* Cropped Preview & Signed Asset URLs */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            {Boolean(latest.signed_preview_url) && (
              <div className="p-3 rounded-xl border border-[var(--border)] bg-[var(--bg)]">
                <div className="text-xs font-bold mb-2">वास्तविक उपग्रह दृश्य (Planetary Computer AOI Preview)</div>
                <img
                  src={String(latest.signed_preview_url)}
                  alt="Planetary Computer Village Satellite Preview"
                  className="w-full h-56 object-cover rounded-lg border"
                />
              </div>
            )}

            <div className="p-4 rounded-xl border border-[var(--border)] space-y-2 text-xs">
              <div className="font-bold text-sm">Signed Satellite Asset URLs (SAS Tokenized)</div>
              <p className="text-[var(--text-muted)]">
                नीचे दिए गए लिंक सीधे Microsoft Planetary Computer के अधिकृत GeoTIFF बैंड्स हैं:
              </p>
              <div className="flex flex-wrap gap-2">
                {Object.entries(latestAssets)
                  .filter(([k]) => !["ndvi_tile_url"].includes(k))
                  .map(([key, url]) => (
                    <a
                      key={key}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-2.5 py-1.5 rounded-lg bg-[var(--surface-muted)] border border-[var(--border)] font-semibold inline-flex items-center gap-1"
                    >
                      {key} <ExternalLink className="w-3 h-3" />
                    </a>
                  ))}
              </div>
            </div>
          </div>

          {/* Historical Comparison Table */}
          {history.length > 0 && (
            <div>
              <h3 className="font-bold text-base mb-2">ऐतिहासिक फसल स्वास्थ्य तुलना (Historical Observations)</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)] text-left">
                      <th className="p-2">तिथि (Observation Date)</th>
                      <th className="p-2">उपग्रह (Collection)</th>
                      <th className="p-2">वैध पिक्सेल</th>
                      <th className="p-2">NDVI</th>
                      <th className="p-2">NDMI</th>
                      <th className="p-2">EVI</th>
                      <th className="p-2">NDWI</th>
                      <th className="p-2">स्थिति</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={String(h.scene_id)} className="border-b border-[var(--border)]">
                        <td className="p-2 font-semibold">{String(h.observation_date)}</td>
                        <td className="p-2">{String(h.collection)}</td>
                        <td className="p-2">{String(h.valid_pixel_pct)}%</td>
                        <td className="p-2 font-bold text-green-800 dark:text-green-300">{String(h.ndvi_mean)}</td>
                        <td className="p-2">{String(h.ndmi_mean)}</td>
                        <td className="p-2">{String(h.evi_mean)}</td>
                        <td className="p-2">{String(h.ndwi_mean)}</td>
                        <td className="p-2">{String(h.crop_health_status_hi)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Interactive Crop Health Map & Boundary Drawer */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 card-surface p-5 space-y-3">
          <div className="flex flex-wrap justify-between items-center gap-2">
            <h2 className="font-bold text-base flex items-center gap-2">
              <MapPin className="w-4 h-4 text-green-700" /> इंटरैक्टिव फसल स्वास्थ्य मानचित्र (NDVI Tile Overlay + खेत सीमा)
            </h2>
            <div className="flex items-center gap-3 text-xs">
              {latestAssets.ndvi_tile_url && (
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer">
                  <input type="checkbox" checked={showNdviOverlay} onChange={(e) => setShowNdviOverlay(e.target.checked)} />
                  NDVI लेयर दिखाएं
                </label>
              )}
              <button type="button" onClick={() => setPoints([])} className="text-red-600 font-semibold">
                रीसेट ({points.length} बिंदु)
              </button>
            </div>
          </div>
          <InteractiveMap
            centerLat={lat}
            centerLon={lon}
            zoom={14}
            polygonCoords={points}
            overlayTileUrl={showNdviOverlay ? latestAssets.ndvi_tile_url : undefined}
            onMapClick={(la, lo) => setPoints((prev) => [...prev, [la, lo]])}
            heightClass="h-96"
          />
        </div>

        <div className="card-surface p-5 space-y-4">
          <h3 className="font-bold text-base">खेत सीमा सहेजें व विश्लेषण करें</h3>
          <div>
            <label className="block text-xs font-semibold mb-1">खेत का नाम</label>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">फसल</label>
            <input
              value={cropName}
              onChange={(e) => setCropName(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg)] text-sm"
            />
          </div>
          <button type="button" disabled={analyzing} onClick={saveBoundaryAndAnalyze} className="btn-primary w-full text-sm">
            सीमा सहेजें व NDVI निकालें
          </button>
          {savedMsg && <p className="text-xs text-emerald-700 font-bold">{savedMsg}</p>}

          <div className="pt-3 border-t border-[var(--border)] space-y-2 text-xs">
            <div className="font-bold">सहेजे गए खेत ({((info?.savedBoundaries as unknown[]) || []).length})</div>
            {((info?.savedBoundaries as Array<Record<string, unknown>>) || []).map((b) => (
              <button
                key={String(b.id)}
                type="button"
                onClick={() => loadData(true, false, String(b.geojson_polygon))}
                className="w-full text-left p-2.5 rounded-lg bg-[var(--surface-muted)] hover:underline"
              >
                <div className="font-semibold">{String(b.label)}</div>
                <div className="text-[var(--text-muted)]">{String(b.crop_name || "")} • विश्लेषण चलाएं →</div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
